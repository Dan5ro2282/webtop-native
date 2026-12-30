"""Local WebTop stand-in used only by the smoke tests."""

from __future__ import annotations

import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TODAY = "2026-12-30"

LAST_FORM = {}

RESPONSES = {
    "/server/api/messageBox/GetMessagesOutbox": {"status": True, "data": []},
    "/server/api/messageBox/GetMessagesDraft": {"status": True, "data": []},
    "/server/api/messageBox/GetMessagesDeleted": {"status": True, "data": []},
    "/server/api/messageBox/RecipientsAutoComplete": {"status": True, "data": [{"itemId": "teacher-1", "firstName": "Dana", "lastName": "Cohen", "type": "Teacher", "mailType": "Teacher"}]},
    "/server/api/messageBox/ReplyAndForwardMessage": {"status": True, "data": {"IsAllowdToReplay": True, "messageData": {"senderId": "teacher-1"}, "recipients": [{"itemId": "teacher-1", "firstName": "Dana", "lastName": "Cohen", "type": "Teacher"}]}},
    "/server/api/messageBox/SendMessage": {"status": True, "data": True},
    "/server/api/messageBox/SaveDraft": {"status": True, "data": "draft-1"},
    "/server/api/messageBox/DeleteMessages": {"status": True, "data": True},
    "/server/api/assignmentsHomework/GetByDue": {"status": True, "data": {"progress": {"done": 0, "total": 1}, "items": [{"id": "a1", "subjectName": "History", "teacherName": "Dana Cohen", "text": "Read chapter", "lessonTopic": "Sources", "due": "2026-12-31", "isDone": False}]}},
    "/server/api/assignmentsHomework/SetDone": {"status": True, "data": {"id": "a1", "isDone": True}},
    "/server/api/PupilCard/GetOutClassDiciplines": {"status": True, "data": {"events": [{"eventName": "Trip", "eventType": "Positive", "eventDate": "2026-12-20", "creatorFirstName": "Dana", "creatorLastName": "Cohen", "remark": "Helped organize"}]}},
    "/server/api/PupilCard/GetPupilPeriodGrades": {"status": True, "data": [{"subject_name": "History", "weighted_grade": 87, "final_grade": 88, "assesment": "Very Good"}]},
    "/server/api/PupilCard/GetPupilEvaluationList": {"status": True, "data": {"isLocked": True, "lockedDate": "2026-12-20", "assesmentBank": [{"id": 1, "maleAssesment": "Excellent"}], "evaluations": [{"id": 10, "subject_name": "History", "numeric_grade": 90, "assesment_id": 1, "text": "Good work"}]}},
    "/server/api/PupilCard/GetPupilJustificationRequestList": {"status": True, "data": [{"id": 7, "eventName": "Late", "status": "pending"}]},
    "/server/api/PupilCard/RequestJustification": {"status": True, "data": {"id": 8}},
    "/server/api/PupilCard/CancelJustificationRequest": {"status": True, "data": True},
    "/server/api/Notification/GetNotificationList": {"status": True, "data": [{"itemId": "n1", "message": "Schedule changed", "date": "2026-12-29T08:00:00", "read_date": None}]},
    "/server/api/Notification/UpdateNotificationReadStatus": {"status": True, "data": True},
    "/server/api/dashboard/CheckToken": {"status": True, "data": True},
    "/server/api/dashboard/InitDashboard": {"status": True, "data": {"childrens": None, "allowGetHomeWork": True, "allowGetGrades": True, "allowGetPupilDiciplineEvents": True}},
    "/server/api/PupilCard/GetSettingsList": {"status": True, "data": {"isParent": False, "currentStudyYear": 2027, "children": [{"id": "enc-student", "firstName": "Test", "lastName": "Student", "classCode": 8, "classNum": 2}]}},
    "/server/api/user/GetBasicData": {"status": True, "data": {"institutionCode": 440123, "class_code": 8, "class_num": 2, "private_name": "Test", "family_name": "Student"}},
    "/server/api/user/GetInstitutionName": {"status": True, "data": "Sample School"},
    "/server/api/shotef/ChangesAndMessagesData": {"status": True, "data": {"messages": [], "events": [], "changes": [], "exams": [{"title": "Math exam", "date": "2027-01-04", "textualType": "exam", "rooms": "204"}], "allowToViewThis": True}},
    "/server/api/user/GetMultipleUsersForUser": {"status": True, "data": [{"institutionCode": 440123}]},
    "/server/api/PupilCard/GetPupilLessonsAndHomework": {"status": True, "data": [{"date": TODAY, "dayIndex": 4, "hoursData": [{"hour": 1, "hourName": "08:30-09:15", "scheduale": [{"subject_name": "Math", "teacher": "Dana Cohen", "descClass": "Linear equations", "room": "204", "homeWork": "Page 4", "files": [], "lessonFiles": []}]}]}]},
    "/server/api/dashboard/GetHomeWork": {"status": True, "data": {"dataTable": [{"lesson": "Algebra", "homeworkData": "Exercises 4-6", "teacher": "Cohen"}]}},
    "/server/api/messageBox/GetMessagesInbox": {"status": True, "data": [{"messageId": "m1", "subject": "Quiz moved", "student_F_name": "Dana", "student_L_name": "Cohen", "hasRead": 0, "sendingDate": "2026-12-29T08:00:00"}]},
    "/server/api/PupilCard/GetPupilGrades": {"status": True, "data": [{"subject": "Math", "grade": 90, "title": "Quiz", "date": "2026-12-20"}]},
    "/server/api/PupilCard/GetPupilDiciplineEvents": {"status": True, "data": {"viewRemarkForParentPupil": True, "canRequestJustification": True, "hours": [{"hour": 1, "name": "1", "fromTime": "08:15", "toTime": "09:00"}, {"hour": 2, "name": "2", "fromTime": "09:00", "toTime": "09:45"}], "eventsTypes": [{"id": 3, "name": "Late", "enable_justification": True}], "diciplineEvents": [{"eventType": "Late", "eventCode": 3, "eventDate": "2026-12-28", "subjectName": "Math", "teacherName": "Dana Cohen", "hourNum": 2, "hourName": "2", "allowJustification": True, "isJustified": False, "notJustified": False, "isRequestJustification": False, "studyGroupID": 9, "remark": "Arrived late"}]}},
    "/server/api/shotef/EventsTestsBoard": {"status": True, "data": {"exams": [{"title": "Math exam", "date": "2027-01-04", "type": "exam", "roomName": "204"}], "events": [], "vactications": None, "hours": []}},
    "/server/api/messageBox/GetMessagesInboxData": {"status": True, "data": {"messageData": {"msgId": "m1", "subject": "Quiz moved", "messageContent": "<p>The quiz is on Friday.</p>", "sendingDate": "2026-12-29T08:00:00", "privateName": "Dana", "lastName": "Cohen", "senderId": "teacher-1", "recipientsName": "Test Student", "filesList": [{"fileName": "notes.pdf", "fileKey": "file-1"}]}}},
    "/server/api/messageBox/GetMessagesOutboxData": {"status": True, "data": {"messageData": {"subject": "Sent note", "messageContent": "<p>Sent</p>", "filesList": []}}},
    "/server/api/messageBox/GetMessageFolders": {"status": True, "data": [{"id": 12, "title": "Homework", "itemsCount": 1}]},
    "/server/api/messageBox/InitData": {"status": True, "data": {"recipientsListData": {"teachers": [{"itemId": "teacher-1", "firstName": "Dana", "lastName": "Cohen"}], "classes": [{"itemId": "class-8", "title": "8-2"}], "mailingGroups": [], "userStudyGroups": [], "parentClasses": []}}},
    "/server/api/messageBox/LoadDraftData": {"status": True, "data": {"msgId": "draft-1", "subject": "Draft subject", "messageContent": "Line one<br>Line two", "recipientsList": [{"recipientId": "teacher-1", "firstName": "Dana", "lastName": "Cohen", "userType": "Teacher"}], "filesList": []}},
    "/server/api/messageBox/MarkMessagesAsRead": {"status": True, "data": True},
    "/server/api/messageBox/MessageRecovery": {"status": True, "data": True},
    "/server/api/messageBox/MoveToFolder": {"status": True, "data": True},
    "/server/api/messageBox/InserEditFolder": {"status": True, "data": 13},
    "/server/api/messageBox/DeleteFolder": {"status": True, "data": True},
    "/server/api/assignmentsHomework/GetAccess": {"status": True, "data": {"allowed": True, "gradeCode": 8}},
    "/server/api/assignmentsHomework/GetSubjects": {"status": True, "data": [{"subjectId": 101, "subjectName": "History", "openCount": 1}]},
    "/server/api/assignmentsHomework/GetBySubject": {"status": True, "data": {"items": [{"id": "a1", "subjectId": 101, "subjectName": "History", "teacherName": "Dana Cohen", "text": "Read chapter", "lessonTopic": "Sources", "due": "2026-12-31", "isDone": False}], "nextCursor": None}},
    "/server/api/assignmentsHomework/GetAssignment": {"status": True, "data": {"id": "a1", "subjectName": "History", "teacherName": "Dana Cohen", "text": "Read chapter", "lessonTopic": "Sources", "lessonDate": "2026-12-28", "lessonHour": 2, "due": "2026-12-31", "dueHour": 2, "files": [{"fileName": "chapter.pdf", "fileKey": "file-1"}], "lessonFiles": []}},
    "/server/api/assignmentsHomework/GetFiles": {"status": True, "data": {"items": [{"fileName": "chapter.pdf", "fileKey": "file-1", "subjectName": "History"}], "nextCursor": None}},
    "/server/api/assignmentsHomework/GetHomeCard": {"status": True, "data": {"progress": {"done": 1, "total": 2}, "items": [{"subjectName": "History", "text": "Read chapter"}]}},
    "/server/api/shotef/GetViewPermissions": {"status": True, "data": {"changesAndExamsTab": True, "timeTable": True, "testsAndEvents": True, "schoolChanges": False}},
    "/server/api/shotef/ShotefSchedualeData": {"status": True, "data": [
        {"date": "2026-12-27", "dayIndex": 1, "hoursData": [{"hour": 1, "hourName": "08:30", "scheduale": [], "changes": []}]},
        {"date": "2026-12-28", "dayIndex": 2, "hoursData": [{"hour": 1, "hourName": "08:30", "scheduale": [], "changes": []}]},
        {"date": "2026-12-29", "dayIndex": 3, "hoursData": [{"hour": 1, "hourName": "08:30", "scheduale": [], "changes": []}]},
        {"date": "2026-12-30", "dayIndex": 4, "hoursData": [{"hour": 1, "hourName": "08:30", "scheduale": [{"subject": "Math", "teacherPrivateName": "Dana", "teacherLastName": "Cohen", "room": "204"}], "changes": [{"content": "Room change"}]}]},
        {"date": "2026-12-31", "dayIndex": 5, "hoursData": [{"hour": 1, "hourName": "08:30", "scheduale": [], "changes": []}]},
        {"date": "2027-01-01", "dayIndex": 6, "hoursData": [{"hour": 1, "hourName": "08:30", "scheduale": [], "changes": []}]},
    ]},
    "/server/api/PupilCard/GetPupilMatriculaionGrades": {"status": True, "data": {"grades": [{"examCode": 35581, "examFullName": "History", "magenGrade": 86, "bagrutGrade": 90, "finalGrade": 88}], "numBackYears": 1}},
    "/server/api/dashboard/ShotefSchedualeDataForToday": {"status": True, "data": {"allowToViewThis": True, "scheduale": [{"date": TODAY, "dayIndex": 4, "hoursData": [{"hour": 1, "hourName": "08:30", "scheduale": [{"subject": "Math", "teacherPrivateName": "Dana", "teacherLastName": "Cohen", "room": "204"}]}]}]}},
    "/server/api/dashboard/GetGrades": {"status": True, "data": {"allowToViewThis": True, "dataTable": [{"subject": "Math", "grade": 90, "title": "Quiz", "date": "2026-12-20"}]}},
    "/server/api/dashboard/GetPupilDiciplineEvents": {"status": True, "data": {"allowToViewThis": True, "dataTable": {"canRequestJustification": True, "diciplineEvents": [{"eventType": "Late", "eventDate": "2026-12-28", "subjectName": "Math"}]}}},
    "/server/api/dashboard/ChangesAndMessagesDataForToday": {"status": True, "data": {"allowToViewThis": True, "changes": [], "exams": [{"title": "Math exam", "date": "2027-01-04", "rooms": "204"}], "messages": [], "events": []}},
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
        if self.path.startswith("/server/api/stream/GetFile"):
            body = b"mock-attachment"
            self.send_response(200)
            self.send_header("Content-Type", "application/pdf")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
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
        full_type = self.headers.get("Content-Type") or ""
        content_type = full_type.split(";")[0].strip().lower()
        if content_type == "multipart/form-data":
            length = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(length) if length else b""
            LAST_FORM.clear()
            LAST_FORM["path"] = self.path.split("?", 1)[0]
            LAST_FORM["raw"] = raw.decode("utf-8", "replace")
            payload = RESPONSES.get(LAST_FORM["path"], {"status": False})
            self._send(200, json.dumps(payload).encode("utf-8"), "application/json")
            return
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b""
        if content_type != "application/json" or not raw or raw.startswith(b"\xef\xbb\xbf"):
            self._send(400, b'{"title":"invalid request"}', "application/json")
            return
        path = self.path.split("?", 1)[0]
        if "multipart/form-data" in (self.headers.get("Content-Type") or ""):
            LAST_FORM.clear()
            LAST_FORM["path"] = path
            LAST_FORM["raw"] = raw.decode("utf-8", "replace")
            payload = RESPONSES.get(path, {"status": False, "errorDescription": "missing"})
            self._send(200, json.dumps(payload).encode("utf-8"), "application/json")
            return
        try:
            json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send(400, b'{"title":"invalid json"}', "application/json")
            return
        payload = RESPONSES.get(path, {"status": False, "errorDescription": "missing"})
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
