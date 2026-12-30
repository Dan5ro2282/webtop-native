"""Beta dashboard renders fixture data and can switch back to classic."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BETA = ROOT / "shared" / "beta"
FIXTURE = json.loads((ROOT / "tests" / "fixtures" / "dashboard.json").read_text(encoding="utf-8"))


def main() -> int:
    failures = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 760})
        page.add_init_script("window.__msgs=[]; window.chrome={webview:{postMessage(m){window.__msgs.push(m)}, addEventListener(){}}};")

        def handle(route):
            name = route.request.url.split("?", 1)[0].rsplit("/", 1)[-1]
            file = BETA / name
            if name == "logo.png":
                route.fulfill(status=200, content_type="image/png", body=(BETA / "logo.png").read_bytes())
                return
            wall = ROOT / "shared" / "wallpapers" / name
            if wall.exists():
                route.fulfill(status=200, content_type="image/jpeg", body=wall.read_bytes())
                return
            if name == "sections.js":
                route.fulfill(status=200, content_type="application/javascript", body=(BETA / "sections.js").read_text(encoding="utf-8"))
                return
            if file.exists():
                kind = "text/css" if name.endswith(".css") else "application/javascript" if name.endswith(".js") else "text/html"
                route.fulfill(status=200, content_type=kind, body=file.read_text(encoding="utf-8"))
            else:
                route.fulfill(status=404, body="missing")

        page.route("https://beta.local/**", handle)
        page.goto("https://beta.local/index.html?lang=ru")
        page.wait_for_function("() => window.__wtnBetaApply")
        page.evaluate("(data) => window.__wtnBetaApply({status:'ready', lang:'ru', glass:false, data:data})", FIXTURE)
        nav_text = page.locator("#nav").inner_text()
        if "Концентрация информации" not in nav_text or "Почтовый ящик" not in nav_text:
            failures.append("sidebar missing")
        if page.locator(".wt-nav-group").count() < 3:
            failures.append("sidebar groups missing")
        if "Math" not in page.locator(".wt-main").inner_text():
            failures.append("schedule fixture not shown")
        if "ета" not in page.locator("#betaBadge").inner_text() and "beta" not in page.locator("#betaBadge").inner_text().lower():
            failures.append("beta label missing")
        page.locator("#logoBtn").click()
        if page.locator("#settingsPanel").get_attribute("hidden") is not None:
            failures.append("settings panel did not open")
        settings_text = page.locator("#settingsPanel").inner_text()
        for label in ("Стекло", "Русский", "English", "עברית", "Проверить обновления"):
            if label not in settings_text:
                failures.append("settings missing " + label)
        page.locator("#settingsPanel input[type=checkbox]").first.click()
        posted = page.evaluate("() => window.__msgs")
        if not any(item.get("type") == "settings" and "themeEnabled" in item for item in posted):
            failures.append("glass toggle did not post settings")
        page.locator("#logoBtn").click()
        page.locator("#classicBtn").click()
        messages = page.evaluate("() => window.__msgs")
        if not any(item.get("type") == "classic" for item in messages):
            failures.append("classic switch missing")

        page.evaluate("(data) => window.__wtnBetaApply({status:'ready', lang:'en', glass:true, data:data})", FIXTURE)
        if "glass" not in (page.locator("#viewport").get_attribute("class") or ""):
            failures.append("glass mode missing")
        artifacts = ROOT / "artifacts"
        artifacts.mkdir(parents=True, exist_ok=True)
        page.evaluate("(data) => window.__wtnBetaApply({status:'ready', lang:'ru', glass:false, data:data})", FIXTURE)
        page.screenshot(path=str(artifacts / "beta-light.png"))
        page.evaluate("(payload) => window.__wtnBetaApply(payload)", {"status": "ready", "lang": "ru", "glass": True, "wallpaper": "https://beta.local/dusk.jpg", "data": FIXTURE})
        page.screenshot(path=str(artifacts / "beta-glass.png"))
        page.evaluate("(data) => window.__wtnBetaApply({status:'ready', lang:'ru', glass:false, data:data})", FIXTURE)
        page.locator(".wt-nav-group").first.click()
        page.get_by_text("Количество часов и изменения").click()
        page.screenshot(path=str(artifacts / "beta-week.png"))
        page.evaluate("() => window.__wtnBetaApply({type:'messageBody', subject:'Quiz moved', body:'The quiz is on Friday.'})")
        if "active" not in (page.locator(".wt-nav-item").nth(1).get_attribute("class") or ""):
            failures.append("message view did not highlight Messages")
        page.screenshot(path=str(artifacts / "beta-message.png"))
        page.evaluate("(data) => window.__wtnBetaApply({status:'ready', lang:'ru', glass:false, data:data})", FIXTURE)
        page.locator("#logoBtn").click()
        page.screenshot(path=str(artifacts / "beta-settings.png"))
        browser.close()

    if failures:
        print("FAIL")
        for item in failures:
            print("-", item)
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
