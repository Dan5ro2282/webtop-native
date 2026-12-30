"""Headless Chromium check: the settings panel works under a strict CSP."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SHARED = ROOT / "shared"
CSP = "default-src 'self'; script-src 'self' 'nonce-webtoptest'; style-src 'self'"
PAGE = """<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>WebTop mock</title>
  <script nonce="webtoptest" src="/app.js"></script>
  <link rel="stylesheet" href="/app.css">
</head>
<body>
  <div id="mock-label">mock</div>
  <main class="surface">School page</main>
</body>
</html>
"""
APP_JS = "window.__mockReady = true;\n"
APP_CSS = "body{margin:0;background:#dfe7ea;font:16px sans-serif} .surface{margin:40px;padding:24px;background:#ffffff;min-height:240px} #mock-label{position:fixed;top:8px;left:8px;background:#16343c;color:#fff;padding:2px 8px;border-radius:4px}\n"

HOST = """
window.__hostMessages = [];
window.__hostState = {
  themeEnabled: false,
  wallpaper: "lagoon",
  opacity: 55,
  blurEnabled: false,
  showFps: false,
  showPing: false,
  notificationsEnabled: true,
  keepRunningInTray: true,
  checkUpdatesAutomatically: true,
  sound: "notify",
  version: "1.0.0",
  fpsText: "",
  pingText: ""
};
function __push() {
  if (window.__webtopNativePanelApply) window.__webtopNativePanelApply(window.__hostState);
  if (window.__webtopNativeApplyTheme) {
    window.__webtopNativeApplyTheme({
      themeEnabled: window.__hostState.themeEnabled,
      blurEnabled: window.__hostState.blurEnabled,
      blur: 8,
      opacity: window.__hostState.opacity / 100,
      wallpaperDataUrl: window.__hostState.themeEnabled ? "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#0E7490"/></svg>') : ""
    });
  }
  if (window.__webtopNativeSetFps) window.__webtopNativeSetFps(!!window.__hostState.showFps);
}
function __onHostMessage(raw) {
  var message = typeof raw === "string" ? JSON.parse(raw) : raw;
  window.__hostMessages.push(message);
  if (message.type === "panelReady") {
    __push();
    return;
  }
  if (message.type === "settings") {
    window.__hostState.themeEnabled = !!message.themeEnabled;
    window.__hostState.wallpaper = message.wallpaper || "lagoon";
    window.__hostState.opacity = Number(message.opacity || 55);
    window.__hostState.blurEnabled = !!message.blurEnabled;
    window.__hostState.showFps = !!message.showFps;
    window.__hostState.showPing = !!message.showPing;
    window.__hostState.notificationsEnabled = !!message.notificationsEnabled;
    window.__hostState.keepRunningInTray = !!message.keepRunningInTray;
    window.__hostState.checkUpdatesAutomatically = !!message.checkUpdatesAutomatically;
    window.__hostState.sound = message.sound || "notify";
    window.__hostState.fpsText = window.__hostState.showFps ? "FPS 60" : "";
    window.__hostState.pingText = window.__hostState.showPing ? "Ping 12 ms" : "";
    __push();
    return;
  }
  if (message.type === "chooseImage") {
    window.__hostState.wallpaper = "custom";
    window.__hostState.themeEnabled = true;
    __push();
  }
}
window.chrome = {
  webview: {
    postMessage: function (message) { __onHostMessage(message); }
  }
};
"""


def bootstrap() -> str:
    parts = []
    for name in ("glass.js", "notify.js", "fps.js", "panel.js"):
        parts.append((SHARED / name).read_text(encoding="utf-8"))
    return "\n".join(parts)


def shadow(page, selector: str):
    return page.locator("#wt-native-host").locator(selector)


def main() -> int:
    failures: list[str] = []
    linux = (ROOT / "linux" / "webtop-native").read_text(encoding="utf-8")
    classic = linux.split('if kind == "panelReady":', 1)[-1]
    for needed in ('kind == "toggleBeta"', 'kind == "betaGui"'):
        if needed not in classic:
            failures.append("linux classic handler missing %s" % needed)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1100, "height": 760})
        page.add_init_script(HOST)
        page.add_init_script(bootstrap())

        def handle(route):
            url = route.request.url
            if url.endswith("/app.js"):
                route.fulfill(status=200, content_type="application/javascript", body=APP_JS, headers={"Content-Security-Policy": CSP})
            elif url.endswith("/app.css"):
                route.fulfill(status=200, content_type="text/css", body=APP_CSS, headers={"Content-Security-Policy": CSP})
            else:
                route.fulfill(status=200, content_type="text/html", body=PAGE, headers={"Content-Security-Policy": CSP})

        page.route("https://mock.local/**", handle)
        page.goto("https://mock.local/")
        page.wait_for_function("() => window.__mockReady && window.__webtopNativePanelApply")

        button = shadow(page, "button.btn")
        box = button.bounding_box()
        if not box or abs(box["width"] - 40) > 1 or abs(box["height"] - 40) > 1:
            failures.append("logo button is not 40px: %s" % box)
        if shadow(page, "button.btn svg").count() != 1:
            failures.append("logo button is missing the app svg")

        # The round button opens settings. It must work even when the page
        # swallows clicks in a document capture handler.
        page.evaluate(
            "() => { window.__swallowClicks = (e) => e.stopPropagation();"
            " document.addEventListener('click', window.__swallowClicks, true); }"
        )
        button.click()
        page.evaluate(
            "() => document.removeEventListener('click', window.__swallowClicks, true)"
        )
        panel = shadow(page, ".panel")
        if "open" not in (panel.get_attribute("class") or ""):
            failures.append("settings panel did not open")

        # The transition inside settings: the open button and the checkbox
        # both post betaGui enabled.
        shadow(page, "#openBeta").click()
        beta_msgs = [
            item for item in page.evaluate("() => window.__hostMessages")
            if item.get("type") == "betaGui"
        ]
        if not beta_msgs or beta_msgs[-1].get("enabled") is not True:
            failures.append("open beta button did not post betaGui: %s" % beta_msgs)
        page.evaluate("() => window.__webtopNativeOpenPanel()")
        shadow(page, "#betaGui").uncheck()
        shadow(page, "#betaGui").check()
        beta_msgs = [
            item for item in page.evaluate("() => window.__hostMessages")
            if item.get("type") == "betaGui"
        ]
        if not beta_msgs or beta_msgs[-1].get("enabled") is not True:
            failures.append("beta checkbox did not post betaGui: %s" % beta_msgs)
        shadow(page, "#betaGui").uncheck()

        shadow(page, "#design").select_option("glass")
        page.wait_for_function("() => document.documentElement.classList.contains('wt-glass')")
        page.wait_for_timeout(900)
        glass = page.evaluate(
            """() => ({
              glass: document.documentElement.classList.contains('wt-glass'),
              bg: getComputedStyle(document.documentElement).backgroundImage,
              card: getComputedStyle(document.querySelector('.surface')).backgroundColor,
              sheets: document.adoptedStyleSheets.length
            })"""
        )
        if not glass["glass"] or "url(" not in glass["bg"]:
            failures.append("glass wallpaper was not applied: %s" % glass)
        if "rgba" not in glass["card"] and glass["card"] != "rgba(0, 0, 0, 0)":
            # opacity scan should make the white surface translucent
            if glass["card"] in ("rgb(255, 255, 255)", "rgba(255, 255, 255, 1)"):
                failures.append("glass did not change the page surface: %s" % glass)

        shadow(page, "#wallpaper").select_option("dusk")
        shadow(page, "#opacity").fill("40")
        shadow(page, "#opacity").dispatch_event("change")
        shadow(page, "#blur").check()
        shadow(page, "#fps").check()
        shadow(page, "#ping").check()
        page.wait_for_function("() => document.querySelector('#wt-native-host').shadowRoot.querySelector('.badge').classList.contains('show')")
        badge = shadow(page, ".badge").inner_text()
        if "FPS" not in badge or "Ping" not in badge:
            failures.append("fps/ping badge missing: %r" % badge)

        shadow(page, "#design").select_option("normal")
        page.wait_for_function("() => !document.documentElement.classList.contains('wt-glass')")

        for selector in ("#chooseImage", "#previewSound", "#testNotify", "#chooseSound", "#checkUpdates", "#saveStructure", "#copyLog", "#zoomOut", "#zoomIn", "#zoomAuto"):
            shadow(page, selector).click()

        messages = page.evaluate("() => window.__hostMessages")
        types = [item.get("type") for item in messages]
        for needed in ("panelReady", "settings", "chooseImage", "previewSound", "testNotify", "chooseSound", "checkUpdates", "saveStructure", "copyLog", "zoom", "zoomAuto"):
            if needed not in types:
                failures.append("missing message %s in %s" % (needed, types))

        settings = [item for item in messages if item.get("type") == "settings"]
        if not any(item.get("themeEnabled") is True for item in settings):
            failures.append("glass setting was not sent")
        if not any(item.get("wallpaper") == "dusk" for item in settings):
            failures.append("wallpaper setting was not sent")
        if not any(item.get("opacity") == 40 for item in settings):
            failures.append("opacity setting was not sent")
        if not any(item.get("showFps") is True and item.get("showPing") is True for item in settings):
            failures.append("fps/ping setting was not sent")

        artifacts = ROOT / "artifacts"
        artifacts.mkdir(parents=True, exist_ok=True)
        shadow(page, "#design").select_option("glass")
        page.wait_for_timeout(200)
        if "open" not in (panel.get_attribute("class") or ""):
            page.evaluate("() => window.__webtopNativeOpenPanel()")
        page.screenshot(path=str(artifacts / "mock-settings-panel.png"))
        browser.close()

    if failures:
        print("FAIL")
        for item in failures:
            print("-", item)
        return 1
    print("PASS", json.dumps({"messages": len(messages)}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
