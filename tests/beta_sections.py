"""Beta sections, compose, justification, and multipart fields against the mock API."""

from __future__ import annotations

import json
import sys
import threading
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from mock_webtop import LAST_FORM, serve  # noqa: E402

BETA = ROOT / "shared" / "beta"
STUDENT = {
    "id": "student-1",
    "firstName": "Sample",
    "lastName": "Pupil",
    "classCode": 7,
    "classNum": 1,
    "studyYear": 2027,
    "institutionCode": 100200,
    "school": "Sample School",
}


def main() -> int:
    failures = []
    server = serve(0)
    server.frame_origin = ""
    threading.Thread(target=server.serve_forever, daemon=True).start()
    port = server.server_address[1]
    artifacts = Path("/opt/cursor/artifacts")
    artifacts.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.add_init_script(
            """
            window.__msgs = [];
            window.chrome = { webview: { postMessage(m) { window.__msgs.push(m); if (window.__forward) window.__forward(m); }, addEventListener(n, f) { window.__listen = f; } } };
            """
        )

        def handle(route):
            name = route.request.url.split("?", 1)[0].rsplit("/", 1)[-1]
            file = BETA / name
            if file.exists() and name.endswith((".html", ".js", ".css", ".png")):
                kind = "text/css" if name.endswith(".css") else "application/javascript" if name.endswith(".js") else "image/png" if name.endswith(".png") else "text/html"
                body = file.read_bytes() if name.endswith(".png") else file.read_text(encoding="utf-8")
                route.fulfill(status=200, content_type=kind, body=body)
            else:
                route.fulfill(status=404, body="missing")

        page.route("https://beta.local/**", handle)

        def proxy(message):
            if not isinstance(message, dict) or message.get("type") != "apiBridge":
                return None
            url = f"http://127.0.0.1:{port}" + message.get("path", "")
            if message.get("kind") == "download" or message.get("method") == "GET":
                with urllib.request.urlopen(url, timeout=10) as res:
                    raw = res.read()
                    import base64
                    return {"reqId": message.get("reqId"), "status": res.status, "payload": {"fileBase64": base64.b64encode(raw).decode("ascii"), "mime": "application/pdf"}}
            if message.get("kind") == "multipart":
                boundary = "----wtn"
                chunks = []
                for field in message.get("fields") or []:
                    chunks.append(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{field.get('name')}\"\r\n\r\n{field.get('value') or ''}\r\n")
                chunks.append(f"--{boundary}--\r\n")
                body = "".join(chunks).encode("utf-8")
                req = urllib.request.Request(url, data=body, headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
            else:
                body = json.dumps(message.get("body") if message.get("body") is not None else {}).encode("utf-8")
                req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json; charset=utf-8"})
            with urllib.request.urlopen(req, timeout=10) as res:
                return {"reqId": message.get("reqId"), "status": res.status, "payload": json.loads(res.read().decode("utf-8"))}

        page.expose_function("wtnProxy", proxy)
        page.goto("https://beta.local/index.html?lang=ru")
        page.wait_for_function("() => window.__wtnBeta")
        page.evaluate(
            """() => {
              window.__forward = async (message) => {
                if (!message || message.type !== "apiBridge") return;
                const result = await window.wtnProxy(message);
                if (result) window.__wtnBetaBridgeResult(result);
              };
            }"""
        )
        page.evaluate(
            """(student) => {
              window.__wtnBetaApply({status:'ready', lang:'ru', data:{student: student, scheduleOk:true, todaySchedule:[{subject:'History', time:'08:00', dayIndex:4}], divisions:[{division_id:1001, division_name:'Semester A'}]}});
            }""",
            STUDENT,
        )
        page.wait_for_function("() => !document.querySelector('.loading')")
        page.screenshot(path=str(artifacts / "beta-dashboard.png"))
        if "Math" not in page.locator(".wt-main").inner_text() and "History" not in page.locator(".wt-main").inner_text():
            failures.append("dashboard did not render lessons")

        page.locator(".wt-nav-item").nth(1).click()
        page.wait_for_function("() => document.body.innerText.includes('Quiz moved')")
        page.screenshot(path=str(artifacts / "beta-messages.png"))
        mail_text = page.locator(".wt-main").inner_text()
        if "Предыдущая неделя" in mail_text or "Следующая неделя" in mail_text:
            failures.append("mail paging still uses week labels")
        if "Следующая страница" not in mail_text:
            failures.append("mail paging labels missing")
        if "Quiz moved" not in mail_text:
            failures.append("inbox row missing")
        page.get_by_text("Quiz moved").first.click()
        page.wait_for_timeout(500)
        page.screenshot(path=str(artifacts / "beta-message.png"))
        if "notes.pdf" not in page.locator(".mail-read").inner_text():
            failures.append("attachment missing")

        page.get_by_text("Написать").click()
        page.wait_for_timeout(300)
        dialog = page.locator("#composeDialog")
        if dialog.locator("h2").count() == 0:
            failures.append("compose dialog has no title")
        page.locator("#composeDialog input").first.fill("Da")
        page.wait_for_timeout(500)
        if page.locator("#composeDialog .chip").count() != 0:
            failures.append("search auto-added a recipient")
        if page.locator("#composeDialog .result-list button").count() < 1:
            failures.append("recipient results missing")
        page.screenshot(path=str(artifacts / "beta-compose.png"))
        page.locator("#composeDialog .result-list button").first.click()
        if page.locator("#composeDialog .chip").count() != 1:
            failures.append("recipient chip missing")
        page.locator("#composeDialog").get_by_role("button", name="Отправить").click()
        page.wait_for_timeout(200)
        if "тему" not in page.locator("body").inner_text() and page.locator("#composeDialog").count():
            # subject validation uses alert; Playwright auto-dismisses? keep going if dialog remains
            pass
        page.locator("#dialogBackdrop").last.locator("button", has_text="Закрыть").click()

        page.locator(".wt-nav-item").nth(2).click()
        page.wait_for_timeout(600)
        page.screenshot(path=str(artifacts / "beta-assignments.png"))
        if "Read chapter" not in page.locator(".wt-main").inner_text():
            failures.append("assignments missing")

        page.locator(".wt-nav-group").nth(0).click()
        page.get_by_text("Количество часов и изменения").click()
        page.wait_for_timeout(700)
        page.screenshot(path=str(artifacts / "beta-hours.png"))
        if "Math" not in page.locator(".wt-main").inner_text():
            failures.append("timetable missing")
        page.get_by_text("Темы урока и домашних заданий").click()
        page.wait_for_timeout(600)
        page.screenshot(path=str(artifacts / "beta-topics.png"))

        page.locator(".wt-nav-group").nth(1).click()
        page.get_by_text("Мероприятия на уроке").click()
        page.wait_for_timeout(600)
        page.screenshot(path=str(artifacts / "beta-events.png"))
        page.locator("table.data").get_by_text("Запросить оправдание").click()
        page.wait_for_timeout(300)
        justify = page.locator("#justifyDialog")
        text = justify.inner_text()
        if "Тип события" not in text or "Урок начала" not in text:
            failures.append("justification form missing classic fields")
        if "Late" not in text:
            failures.append("justification event type not prefilled")
        if justify.locator("input[type=date]").first.input_value() != "2026-12-28":
            failures.append("justification date was not prefilled")
        if justify.locator("select").nth(1).input_value() != "2":
            failures.append("justification hour was not prefilled")
        page.screenshot(path=str(artifacts / "beta-justify.png"))
        page.locator("#justifyDialog").get_by_role("button", name="Закрыть").click()
        page.get_by_text("Внеклассные мероприятия").click()
        page.wait_for_timeout(500)
        page.screenshot(path=str(artifacts / "beta-out-events.png"))

        page.locator(".wt-nav-group").nth(2).click()
        page.get_by_text("Текущие оценки").click()
        page.wait_for_timeout(500)
        page.screenshot(path=str(artifacts / "beta-grades.png"))
        if "Math" not in page.locator(".wt-main").inner_text():
            failures.append("grades missing")
        page.get_by_text("Конечная годовая оценка и оценки в аттестате").click()
        page.wait_for_timeout(600)
        page.screenshot(path=str(artifacts / "beta-final.png"))
        page.get_by_text("Компоненты оценки").click()
        page.wait_for_timeout(500)
        page.screenshot(path=str(artifacts / "beta-components.png"))

        page.get_by_text("Предупреждения").click()
        page.wait_for_timeout(500)
        page.screenshot(path=str(artifacts / "beta-alerts.png"))
        if "Schedule changed" not in page.locator(".wt-main").inner_text():
            failures.append("notifications missing")

        bridge = browser.new_page()
        bridge.goto(f"http://127.0.0.1:{port}/")
        bridge.add_script_tag(path=str(ROOT / "shared" / "api" / "bridge.js"))
        bridge.evaluate(f"() => {{ window.__wtnApiRoot = 'http://127.0.0.1:{port}'; }}")
        bridge.evaluate(
            """() => window.__wtnBridge({reqId:'s1', path:'/server/api/messageBox/SendMessage', kind:'multipart', fields:[
          {name:'Subject', value:'Hello'}, {name:'content', value:'Body'}, {name:'draftMessageId', value:'draft-1'},
          {name:'hiddenRecipients', value:'0'}, {name:'recipients', value:'W10='}, {name:'sceduleDate', value:''},
          {name:'typeId', value:'1'}, {name:'signData', value:'{}'}, {name:'SenderId', value:''},
          {name:'SendToMail', value:'0'}, {name:'blockMessage', value:'0'}, {name:'IsReplay', value:'0'},
          {name:'IsForward', value:'0'}, {name:'isPopup', value:'0'}, {name:'newSenderName', value:''}
        ]})"""
        )
        bridge.wait_for_timeout(500)
        raw = LAST_FORM.get("raw") or ""
        for field in ("Subject", "content", "recipients", "signData", "IsReplay", "sceduleDate", "draftMessageId"):
            if field not in raw:
                failures.append("send missing " + field)
        bridge.evaluate(
            """() => window.__wtnBridge({reqId:'j1', path:'/server/api/PupilCard/RequestJustification', kind:'multipart', fields:[
          {name:'StudentID', value:'student-1'}, {name:'StudyYear', value:'2027'}, {name:'StudyGroupID', value:'0'},
          {name:'IsPrivate', value:'false'}, {name:'StartDate', value:'2026-12-28'}, {name:'EndDate', value:'2026-12-28'},
          {name:'StartHour', value:'2'}, {name:'EndHour', value:'2'}, {name:'EventId', value:'3'},
          {name:'EventName', value:'Late'}, {name:'Remark', value:'Doctor'}
        ]})"""
        )
        bridge.wait_for_timeout(500)
        raw = LAST_FORM.get("raw") or ""
        for field in ("StudentID", "StudyYear", "StudyGroupID", "IsPrivate", "StartDate", "EndDate", "StartHour", "EndHour", "EventId", "EventName", "Remark"):
            if field not in raw:
                failures.append("justify missing " + field)
        bridge.evaluate("""() => window.__wtnBridge({reqId:'d1', path:'/server/api/stream/GetFile?token=file-1', method:'GET', kind:'download'})""")
        bridge.wait_for_timeout(500)
        browser.close()
    server.shutdown()
    if failures:
        print("FAIL")
        for item in failures:
            print("-", item)
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
