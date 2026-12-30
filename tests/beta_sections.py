"""Beta sections, compose, justification, and multipart fields against the mock API."""

from __future__ import annotations

import json
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from mock_webtop import LAST_FORM, serve  # noqa: E402

BETA = ROOT / "shared" / "beta"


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
        page.add_init_script("window.__msgs=[]; window.chrome={webview:{postMessage(m){window.__msgs.push(m)}, addEventListener(n,f){window.__listen=f}}};")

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
        page.goto("https://beta.local/index.html?lang=ru")
        page.wait_for_function("() => window.__wtnBeta")
        page.evaluate("""() => {
          window.__wtnBetaApply({status:'ready', lang:'ru', data:{student:{id:'student-1', firstName:'Sample', lastName:'Pupil', classCode:7, classNum:1, studyYear:2027, institutionCode:100200, school:'Sample School'}, scheduleOk:true, todaySchedule:[{subject:'History', time:'08:00', dayIndex:4}]}});
        }""")
        page.screenshot(path=str(artifacts / "beta-dashboard.png"))
        page.locator(".wt-nav-item").nth(1).click()
        page.evaluate("""(rows) => { window.__wtnBeta.state.sectionPreview = {mail: rows}; window.__wtnBeta.render(); }""", [{"messageId": "m1", "subject": "Quiz", "student_F_name": "Dana", "student_L_name": "Cohen"}])
        page.screenshot(path=str(artifacts / "beta-messages.png"))
        page.evaluate("() => { document.getElementById('composeDialog') && document.getElementById('composeDialog').remove(); }")
        page.get_by_text("Написать").click()
        page.screenshot(path=str(artifacts / "beta-compose.png"))
        page.evaluate("""() => {
          window.__wtnBeta.state.view = 'lessonEvents';
          window.__wtnBeta.state.sectionPreview = {lessonEvents: {canRequestJustification:true, eventsTypes:[{id:3, name:'Late'}], diciplineEvents:[{eventType:'Late', subjectName:'History', eventDate:'2026-12-28', allowJustification:true, hourNum:2, eventCode:3}]}};
          window.__wtnBeta.render();
        }""")
        page.get_by_text("Запросить оправдание").first.click()
        page.screenshot(path=str(artifacts / "beta-justify.png"))

        bridge = browser.new_page()
        bridge.goto(f"http://127.0.0.1:{port}/")
        bridge.add_script_tag(path=str(ROOT / "shared" / "api" / "bridge.js"))
        bridge.evaluate(f"() => {{ window.__wtnApiRoot = 'http://127.0.0.1:{port}'; }}")
        bridge.evaluate("""() => window.__wtnBridge({reqId:'s1', path:'/server/api/messageBox/SendMessage', kind:'multipart', fields:[
          {name:'Subject', value:'Hello'}, {name:'content', value:'Body'}, {name:'draftMessageId', value:''},
          {name:'hiddenRecipients', value:'0'}, {name:'recipients', value:'W10='}, {name:'sceduleDate', value:''},
          {name:'typeId', value:'1'}, {name:'signData', value:'{}'}, {name:'SenderId', value:''},
          {name:'SendToMail', value:'0'}, {name:'blockMessage', value:'0'}, {name:'IsReplay', value:'0'},
          {name:'IsForward', value:'0'}, {name:'isPopup', value:'0'}, {name:'newSenderName', value:''}
        ]})""")
        bridge.wait_for_timeout(500)
        raw = LAST_FORM.get("raw") or ""
        for field in ("Subject", "content", "recipients", "signData", "IsReplay", "sceduleDate"):
            if field not in raw:
                failures.append("send missing " + field)
        bridge.evaluate("""() => window.__wtnBridge({reqId:'j1', path:'/server/api/PupilCard/RequestJustification', kind:'multipart', fields:[
          {name:'StudentID', value:'student-1'}, {name:'StudyYear', value:'2027'}, {name:'StudyGroupID', value:'0'},
          {name:'IsPrivate', value:'false'}, {name:'StartDate', value:'2026-12-28'}, {name:'EndDate', value:'2026-12-28'},
          {name:'StartHour', value:'2'}, {name:'EndHour', value:'2'}, {name:'EventId', value:'3'},
          {name:'EventName', value:'Late'}, {name:'Remark', value:'Doctor'}
        ]})""")
        bridge.wait_for_timeout(500)
        raw = LAST_FORM.get("raw") or ""
        for field in ("StudentID", "StudyYear", "StudyGroupID", "IsPrivate", "StartDate", "EndDate", "StartHour", "EndHour", "EventId", "EventName", "Remark"):
            if field not in raw:
                failures.append("justify missing " + field)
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
