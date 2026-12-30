"""Local WebTop stand-in used only by the smoke tests."""

from __future__ import annotations

import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TODAY = "2026-12-30"

RESPONSES = {
    "/server/api/dashboard/CheckToken": {"status": True, "data": True},
    "/server/api/dashboard/InitDashboard": {"status": True, "data": {"childrens": None, "allowGetHomeWork": True, "allowGetGrades": True, "allowGetPupilDiciplineEvents": True}},
    "/server/api/PupilCard/GetSettingsList": {"status": True, "data": {"isParent": False, "currentStudyYear": 2027, "children": [{"id": "enc-student", "firstName": "Test", "lastName": "Student", "classCode": 8, "classNum": 2}]}},
    "/server/api/user/GetBasicData": {"status": True, "data": {"institutionCode": 440123, "class_code": 8, "class_num": 2, "private_name": "Test", "family_name": "Student"}},
    "/server/api/user/GetInstitutionName": {"status": True, "data": "Sample School"},
    "/server/api/shotef/ChangesAndMessagesData": {"status": True, "data": {"messages": [], "events": [], "changes": [], "exams": [{"title": "Math exam", "date": "2027-01-04", "textualType": "exam", "rooms": "204"}], "allowToViewThis": True}},
    "/server/api/user/GetMultipleUsersForUser": {"status": True, "data": [{"institutionCode": 440123}]},
    "/server/api/PupilCard/GetPupilLessonsAndHomework": {"status": True, "data": [{"date": TODAY, "dayIndex": 4, "hoursData": [{"hour": 1, "hourName": "08:30-09:15", "scheduale": [{"subject_name": "Math", "teacherPrivateName": "Dana", "teacherLastName": "Cohen", "room": "204", "homeWork": "Page 4"}]}]}]},
    "/server/api/dashboard/GetHomeWork": {"status": True, "data": {"dataTable": [{"lesson": "Algebra", "homeworkData": "Exercises 4-6", "teacher": "Cohen"}]}},
    "/server/api/messageBox/GetMessagesInbox": {"status": True, "data": [{"messageId": "m1", "subject": "Quiz moved", "student_F_name": "Dana", "student_L_name": "Cohen", "hasRead": 0, "sendingDate": "2026-12-29T08:00:00"}]},
    "/server/api/PupilCard/GetPupilGrades": {"status": True, "data": [{"subject": "Math", "grade": 90, "title": "Quiz", "date": "2026-12-20"}]},
    "/server/api/PupilCard/GetPupilDiciplineEvents": {"status": True, "data": {"diciplineEvents": [{"eventType": "Late", "eventDate": "2026-12-28", "subjectName": "Math", "remark": ""}]}},
    "/server/api/shotef/EventsTestsBoard": {"status": True, "data": {"exams": [{"title": "Math exam", "date": "2027-01-04", "type": "exam", "roomName": "204"}], "events": [], "vactications": None, "hours": []}},
    "/server/api/messageBox/GetMessagesInboxData": {"status": True, "data": {"messageData": {"subject": "Quiz moved", "messageContent": "<p>The quiz is on Friday.</p>"}}},
}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_args) -> None:
        return

    def _send(self, code: int, body: bytes, content_type: str) -> None:
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self._send(204, b"", "text/plain")

    def do_GET(self) -> None:
        delay = float(os.environ.get("WEBTOP_MOCK_DELAY") or 0)
        if delay > 0 and not self.path.startswith("/frame"):
            time.sleep(delay)
        if self.path.startswith("/frame"):
            html = b"<!DOCTYPE html><html><head><title>Checking your Browser...</title></head><body>frame</body></html>"
            self._send(200, html, "text/html; charset=utf-8")
            return
        frame = getattr(self.server, "frame_origin", "")
        html = ("<!DOCTYPE html><html><body><h1>WebTop test session</h1>"
                "<iframe src=\"" + frame + "/frame\" title=\"Checking your Browser...\"></iframe>"
                "</body></html>").encode("utf-8")
        self._send(200, html, "text/html; charset=utf-8")

    def do_POST(self) -> None:
        content_type = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b""
        if content_type != "application/json" or not raw or raw.startswith(b"\xef\xbb\xbf"):
            self._send(400, b'{"title":"invalid request"}', "application/json")
            return
        try:
            json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send(400, b'{"title":"invalid json"}', "application/json")
            return
        payload = RESPONSES.get(self.path.split("?", 1)[0], {"status": False, "errorDescription": "missing"})
        self._send(200, json.dumps(payload).encode("utf-8"), "application/json")


def serve(port: int = 0) -> ThreadingHTTPServer:
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    return server


if __name__ == "__main__":
    import threading
    frame = serve(8766)
    threading.Thread(target=frame.serve_forever, daemon=True).start()
    httpd = serve(8765)
    httpd.frame_origin = "http://127.0.0.1:8766"
    httpd.serve_forever()
