"""Glass must beat Angular Material CSS variables and !important backgrounds."""

from __future__ import annotations

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CSP = "default-src 'self'; script-src 'self' 'nonce-webtoptest'; style-src 'self'"
PAGE = """<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <script nonce="webtoptest" src="/app.js"></script>
  <link rel="stylesheet" href="/app.css">
</head>
<body>
  <div id="mock-label">mock material</div>
  <mat-sidenav-container class="mat-sidenav-container">
    <mat-sidenav-content class="mat-sidenav-content surface">School page</mat-sidenav-content>
  </mat-sidenav-container>
</body>
</html>
"""
APP_JS = "window.__mockReady = true;\n"
APP_CSS = """
:root {
  --mat-app-background-color: #fafafa;
  --mat-sidenav-content-background-color: #ffffff;
  --mdc-elevated-card-container-color: #ffffff;
}
html, body { margin: 0; background: var(--mat-app-background-color) !important; }
.mat-sidenav-container, .mat-sidenav-content {
  display: block;
  min-height: 420px;
  background: var(--mat-sidenav-content-background-color) !important;
  background-image: linear-gradient(#ffffff, #ffffff) !important;
}
.surface { margin: 24px; padding: 24px; }
"""
WALL = "data:image/svg+xml," + "%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='8' height='8' fill='%230E7490'/%3E%3C/svg%3E"


def bootstrap() -> str:
    return "\n".join((ROOT / "shared" / name).read_text(encoding="utf-8") for name in ("glass.js", "notify.js", "fps.js", "panel.js"))


def boxes(page):
    return page.evaluate(
        """() => [...document.querySelectorAll('.mat-sidenav-container, .mat-sidenav-content, .surface')].map(el => {
          const r = el.getBoundingClientRect();
          return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
        })"""
    )


def main() -> int:
    failures = []
    host = (ROOT / "windows" / "MainForm.cs").read_text(encoding="utf-8")
    fps_block = host.split('if (message.Type == "fps")', 1)[1].split("if (message.Type ==", 1)[0]
    if "PushHostStateAsync" in fps_block or "PushBadge" not in fps_block:
        failures.append("fps messages still post full state")

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1000, "height": 720})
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
        page.wait_for_function("() => window.__mockReady && window.__webtopNativeApplyTheme")
        before = boxes(page)
        page.evaluate(
            """(wall) => window.__webtopNativeApplyTheme({
              themeEnabled: true, blurEnabled: false, blur: 8, opacity: 0.55, wallpaperDataUrl: wall
            })""",
            WALL,
        )
        page.wait_for_timeout(900)
        after = boxes(page)
        if before != after:
            failures.append("glass changed layout boxes: %s -> %s" % (before, after))

        info = page.evaluate(
            """() => {
              const html = getComputedStyle(document.documentElement);
              const content = getComputedStyle(document.querySelector('.mat-sidenav-content'));
              const diag = window.__webtopNativeGlassDiag();
              return {
                htmlBg: html.backgroundImage,
                contentBg: content.backgroundColor,
                contentImg: content.backgroundImage,
                diag
              };
            }"""
        )
        if "url(" not in info["htmlBg"]:
            failures.append("wallpaper missing on html: %s" % info["htmlBg"])
        if info["contentBg"] in ("rgb(255, 255, 255)", "rgba(255, 255, 255, 1)"):
            failures.append("material surface stayed opaque: %s" % info["contentBg"])
        if info["contentImg"] != "none":
            failures.append("white gradient still covering surface: %s" % info["contentImg"])
        if not info["diag"].get("sheet") or info["diag"].get("rules", 0) < 1:
            failures.append("glass diagnostics missing rules: %s" % info["diag"])

        page.locator("#wt-native-host button.btn svg").wait_for()
        if page.locator("#wt-native-host button.btn svg rect").count() < 1:
            failures.append("logo svg was not built with DOM nodes")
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
