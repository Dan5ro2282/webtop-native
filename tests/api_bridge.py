"""Client loads mocked WebTop routes and returns a request-id result to the host."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    failures = []
    responses = {
        "/server/api/dashboard/CheckToken": {"status": True, "data": True},
        "/server/api/dashboard/InitDashboard": {"status": True, "data": {"childrens": None}},
        "/server/api/PupilCard/GetSettingsList": {"status": True, "data": {"isParent": False, "currentStudyYear": 2027, "children": [{"id": "enc", "firstName": "Test", "lastName": "Student", "classCode": 8, "classNum": 2}]}},
        "/server/api/user/GetBasicData": {"status": True, "data": {"institutionCode": 440123, "class_code": 8, "class_num": 2}},
        "/server/api/user/GetInstitutionName": {"status": True, "data": "Sample School"},
        "/server/api/user/GetMultipleUsersForUser": {"status": True, "data": []},
        "/server/api/shotef/ChangesAndMessagesData": {"status": True, "data": {"exams": [{"title": "Math exam", "date": "2027-01-04", "textualType": "exam", "rooms": "204"}], "events": [], "allowToViewThis": True}},
        "/server/api/shotef/EventsTestsBoard": {"status": True, "data": {"exams": None, "events": None, "vactications": None, "hours": None}},
        "/server/api/dashboard/GetPupilDiciplineEvents": {"status": True, "data": {"diciplineEvents": [{"eventType": "Late", "eventDate": "2026-12-28", "subjectName": "Math"}]}},
        "/server/api/PupilCard/GetPupilLessonsAndHomework": {"status": True, "data": [{"date": "2026-12-30", "dayIndex": 4, "hoursData": [{"hour": 1, "hourName": "08:30-09:15", "scheduale": [{"subject_name": "Math", "teacherPrivateName": "Dana", "teacherLastName": "Cohen", "room": "204"}]}]}]},
        "/server/api/dashboard/GetHomeWork": {"status": True, "data": {"dataTable": [{"lesson": "Algebra", "homeworkData": "Page 4"}]}},
        "/server/api/messageBox/GetMessagesInbox": {"status": True, "data": [{"messageId": "m1", "subject": "Hello", "student_F_name": "Dana", "student_L_name": "Cohen", "hasRead": 0}]},
        "/server/api/PupilCard/GetPupilGrades": {"status": True, "data": [{"subject": "Math", "grade": 90, "title": "Quiz"}]},
    }
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page()
        page.add_init_script("window.__msgs=[]; window.chrome={webview:{postMessage(m){window.__msgs.push(m)}}};")

        def handle(route):
            path = route.request.url.split("smartschool.co.il", 1)[-1]
            body = responses.get(path)
            if body is None:
                route.fulfill(status=404, content_type="application/json", body="{}")
                return
            route.fulfill(status=200, content_type="application/json", body=json.dumps(body))

        page.route("https://webtopserver.smartschool.co.il/**", handle)
        page.goto("about:blank")
        page.add_script_tag(path=str(ROOT / "shared" / "api" / "parse.js"))
        page.add_script_tag(path=str(ROOT / "shared" / "api" / "client.js"))
        page.evaluate("() => window.__wtnApiLoad('req-1', 0)")
        page.wait_for_function("() => window.__msgs.some(m => m.type === 'apiResult')")
        result = page.evaluate("() => window.__msgs.find(m => m.type === 'apiResult')")
        browser.close()

    if result.get("reqId") != "req-1" or not result.get("ok"):
        failures.append("bridge result missing")
    data = result.get("data") or {}
    if not data.get("schedule") or data["schedule"][0]["subject"] != "Math":
        failures.append("schedule not parsed")
    if not data.get("messages") or not data["messages"][0]["unread"]:
        failures.append("messages not parsed")
    if failures:
        print("FAIL")
        for item in failures:
            print("-", item)
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
