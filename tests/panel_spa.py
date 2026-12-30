"""SPA harness: one panel, host-owned state, iframe, body replace, second navigation."""

from __future__ import annotations

import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CSP = "default-src 'self'; script-src 'self' 'nonce-webtoptest'; style-src 'self'; frame-src 'self'"


def bundle_files() -> list[str]:
    text = (ROOT / "windows" / "ScriptBundle.cs").read_text(encoding="utf-8")
    match = re.search(r"Files = \{([^}]+)\}", text)
    if not match:
        raise SystemExit("ScriptBundle.cs does not list injected files")
    return re.findall(r'"([^"]+\.js)"', match.group(1))


def bootstrap() -> str:
    parts = []
    for name in bundle_files():
        parts.append((ROOT / "shared" / name).read_text(encoding="utf-8"))
    return "\n".join(parts)


PAGE = """<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>WebTop mock SPA</title>
  <script nonce="webtoptest" src="/app.js"></script>
  <link rel="stylesheet" href="/app.css">
</head>
<body>
  <div id="mock-label">mock spa</div>
  <iframe src="/frame" title="inner"></iframe>
  <main class="surface" id="app">route home</main>
</body>
</html>
"""
FRAME = """<!DOCTYPE html><html><body><p>inner frame</p></body></html>"""
APP_JS = """
window.__route = function (name) {
  document.body.innerHTML = '<div id="mock-label">mock spa</div><main class="surface" id="app">' + name + '</main>';
};
window.__mockReady = true;
"""
APP_CSS = "body{margin:0;background:#dfe7ea;font:16px sans-serif} .surface{margin:40px;padding:24px;background:#fff;min-height:240px} iframe{width:120px;height:40px;border:0}\n"

HOST = r"""
window.__hostMessages = [];
window.__injectCount = (window.__injectCount || 0) + 1;
window.__hostSeq = 0;
window.__hostState = {
  type: "state",
  seq: 0,
  themeEnabled: false,
  wallpaper: "lagoon",
  opacity: 55,
  blurEnabled: false,
  showFps: true,
  showPing: true,
  notificationsEnabled: true,
  keepRunningInTray: true,
  checkUpdatesAutomatically: true,
  sound: "notify",
  version: "1.0.0",
  fpsText: "FPS 60",
  pingText: "Ping 12 ms",
  wallpaperDataUrl: "",
  copyStatus: ""
};
function __deliver(state) {
  var copy = JSON.parse(JSON.stringify(state));
  if (window.chrome && window.chrome.webview && window.chrome.webview.__listeners) {
    window.chrome.webview.__listeners.forEach(function (fn) { fn({ data: copy }); });
  }
  if (copy.themeEnabled && !copy.wallpaperDataUrl) {
    copy.wallpaperDataUrl = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#0E7490"/></svg>');
  }
  if (window.__webtopNativePanelApply) window.__webtopNativePanelApply(copy);
}
function __push(delay) {
  window.__hostSeq += 1;
  window.__hostState.seq = window.__hostSeq;
  var snap = JSON.parse(JSON.stringify(window.__hostState));
  setTimeout(function () { __deliver(snap); }, delay || 0);
}
window.chrome = {
  webview: {
    __listeners: [],
    addEventListener: function (type, fn) {
      if (type === "message") window.chrome.webview.__listeners.push(fn);
    },
    postMessage: function (message) {
      var msg = typeof message === "string" ? JSON.parse(message) : message;
      window.__hostMessages.push(msg);
      if (msg.type === "panelReady") {
        __push(0);
        return;
      }
      if (msg.type === "settings") {
        var stale = JSON.parse(JSON.stringify(window.__hostState));
        stale.seq = window.__hostSeq;
        window.__hostState.themeEnabled = !!msg.themeEnabled;
        window.__hostState.wallpaper = msg.wallpaper || "lagoon";
        window.__hostState.opacity = Number(msg.opacity || 55);
        window.__hostState.blurEnabled = !!msg.blurEnabled;
        window.__hostState.showFps = !!msg.showFps;
        window.__hostState.showPing = !!msg.showPing;
        window.__hostState.fpsText = window.__hostState.showFps ? "FPS 60" : "";
        window.__hostState.pingText = window.__hostState.showPing ? "Ping 12 ms" : "";
        __push(20);
        setTimeout(function () { __deliver(stale); }, 80);
        return;
      }
      if (msg.type === "copyLog") {
        window.__hostState.copyStatus = "Copied";
        __push(0);
      }
    }
  }
};
"""


def shadow(page, selector: str):
    return page.locator("#wt-native-host").locator(selector)


def main() -> int:
    failures: list[str] = []
    files = bundle_files()
    if files != ["glass.js", "notify.js", "fps.js", "api/parse.js", "api/client.js", "api/bridge.js", "panel.js"]:
        failures.append("unexpected bootstrap order: %s" % files)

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
            elif url.endswith("/frame"):
                route.fulfill(status=200, content_type="text/html", body=FRAME, headers={"Content-Security-Policy": CSP})
            else:
                route.fulfill(status=200, content_type="text/html", body=PAGE, headers={"Content-Security-Policy": CSP})

        page.route("https://mock.local/**", handle)
        page.goto("https://mock.local/")
        page.wait_for_function("() => window.__mockReady")
        page.wait_for_timeout(300)

        ready = page.evaluate("() => window.__hostMessages.filter(m => m.type === 'panelReady').length")
        hosts = page.evaluate("() => document.querySelectorAll('#wt-native-host').length")
        frames = page.evaluate("() => window.frames.length")
        if ready != 1:
            failures.append("expected one panelReady, got %s" % ready)
        if hosts != 1:
            failures.append("expected one shadow host, got %s" % hosts)
        if frames < 1:
            failures.append("iframe missing")

        shadow(page, "button.btn").click()
        shadow(page, "#design").select_option("glass")
        page.wait_for_timeout(250)
        design = shadow(page, "#design").input_value()
        glass = page.evaluate("() => document.documentElement.classList.contains('wt-glass')")
        if design != "glass" or not glass:
            failures.append("glass flipped back: design=%s glass=%s" % (design, glass))

        badge = shadow(page, ".badge")
        box = badge.bounding_box()
        text = badge.inner_text()
        if not box or box["width"] < 8 or box["height"] < 8 or "FPS" not in text or "Ping" not in text:
            failures.append("badge not visible: %s %s" % (box, text))

        page.evaluate("() => window.__route('route two')")
        page.wait_for_timeout(200)
        hosts_after = page.evaluate("() => document.querySelectorAll('#wt-native-host').length")
        if hosts_after != 1:
            failures.append("host missing after body replace: %s" % hosts_after)
        if shadow(page, "#design").input_value() != "glass":
            failures.append("glass control lost after body replace")

        shadow(page, "#copyLog").click()
        page.wait_for_timeout(150)
        copied = page.evaluate("() => document.getElementById('wt-native-host').shadowRoot.textContent")
        if "Copied" not in copied:
            failures.append("copy confirmation missing")

        page.goto("https://mock.local/next")
        page.wait_for_function("() => window.__mockReady")
        page.wait_for_timeout(300)
        ready2 = page.evaluate("() => window.__hostMessages.filter(m => m.type === 'panelReady').length")
        hosts2 = page.evaluate("() => document.querySelectorAll('#wt-native-host').length")
        if ready2 != 1:
            failures.append("second navigation panelReady count %s" % ready2)
        if hosts2 != 1:
            failures.append("second navigation host count %s" % hosts2)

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
