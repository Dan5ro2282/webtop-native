(function () {
  if (window.__webtopNativeLayoutInstalled) {
    return;
  }
  window.__webtopNativeLayoutInstalled = true;

  var DESKTOP_MIN = 960;
  var nativeMatchMedia = window.matchMedia ? window.matchMedia.bind(window) : null;

  function desktopWidth() {
    return Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0);
  }

  function wantsDesktop() {
    return desktopWidth() >= DESKTOP_MIN;
  }

  function fakeMql(query, matches) {
    return {
      matches: matches,
      media: query,
      onchange: null,
      addListener: function () {},
      removeListener: function () {},
      addEventListener: function () {},
      removeEventListener: function () {},
      dispatchEvent: function () { return false; }
    };
  }

  if (nativeMatchMedia) {
    window.matchMedia = function (query) {
      try {
        if (wantsDesktop() && typeof query === "string") {
          var max = /max-width\s*:\s*(\d+)px/i.exec(query);
          if (max && Number(max[1]) < 1400) {
            return fakeMql(query, false);
          }
          var min = /min-width\s*:\s*(\d+)px/i.exec(query);
          if (min && Number(min[1]) <= 1280) {
            return fakeMql(query, true);
          }
        }
      } catch (e) {}
      return nativeMatchMedia(query);
    };
  }

  function ensureStyle() {
    if (document.getElementById("wt-layout-style")) {
      return;
    }
    var style = document.createElement("style");
    style.id = "wt-layout-style";
    style.textContent = [
      "html.wt-desktop, html.wt-desktop body {",
      "  max-width: 100% !important;",
      "  overflow-x: hidden !important;",
      "}",
      "html.wt-desktop body, html.wt-desktop app-root, html.wt-desktop #root, html.wt-desktop .app, html.wt-desktop main {",
      "  width: 100% !important;",
      "  max-width: 100% !important;",
      "  box-sizing: border-box !important;",
      "}",
      "html.wt-desktop img, html.wt-desktop video, html.wt-desktop canvas, html.wt-desktop svg, html.wt-desktop table {",
      "  max-width: 100% !important;",
      "}",
      "html.wt-desktop mat-sidenav, html.wt-desktop mat-drawer, html.wt-desktop .mat-drawer, html.wt-desktop .mat-sidenav,",
      "html.wt-desktop [class*='sidenav'], html.wt-desktop [class*='side-nav'], html.wt-desktop [class*='drawer'], html.wt-desktop aside {",
      "  min-width: 260px !important;",
      "}",
      "html.wt-desktop mat-sidenav .mat-list-item-content, html.wt-desktop .mat-drawer .mat-list-item-content,",
      "html.wt-desktop nav a, html.wt-desktop aside a, html.wt-desktop [class*='menu'] a, html.wt-desktop [class*='nav'] a {",
      "  justify-content: flex-start !important;",
      "}",
      "html.wt-desktop .wt-force-label {",
      "  display: inline !important;",
      "  visibility: visible !important;",
      "  opacity: 1 !important;",
      "  width: auto !important;",
      "  max-width: none !important;",
      "  height: auto !important;",
      "  overflow: visible !important;",
      "  clip: auto !important;",
      "  clip-path: none !important;",
      "  font-size: 14px !important;",
      "  line-height: 1.3 !important;",
      "  position: static !important;",
      "  white-space: nowrap !important;",
      "}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(style);
  }

  function textOf(el) {
    return (el && (el.textContent || "")).replace(/\s+/g, " ").trim();
  }

  function looksHidden(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }
    var cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) {
      return true;
    }
    if (parseFloat(cs.fontSize) === 0) {
      return true;
    }
    if (el.offsetWidth === 0 && textOf(el).length > 0) {
      return true;
    }
    return false;
  }

  function revealMenuLabels() {
    var roots = document.querySelectorAll(
      "mat-sidenav, mat-drawer, .mat-drawer, .mat-sidenav, aside, nav, [role='navigation'], [class*='sidenav'], [class*='side-nav'], [class*='drawer'], [class*='sidebar'], [class*='menu']"
    );
    for (var r = 0; r < roots.length; r++) {
      var root = roots[r];
      var rect = root.getBoundingClientRect();
      if (rect.width > 0 && rect.width < 140) {
        root.style.setProperty("width", "280px", "important");
        root.style.setProperty("min-width", "260px", "important");
        root.style.setProperty("max-width", "320px", "important");
      }
      var nodes = root.querySelectorAll("span, p, label, div, a, strong, b");
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        var text = textOf(el);
        if (!text || text.length > 80) {
          continue;
        }
        if (el.querySelector("svg, img, mat-icon, i, .material-icons") && text.length < 2) {
          continue;
        }
        if (looksHidden(el) || (el.parentElement && el.parentElement.getBoundingClientRect().width < 120 && text.length > 1)) {
          el.classList.add("wt-force-label");
        }
      }
    }
  }

  function fitOverflow() {
    var doc = document.documentElement;
    var body = document.body;
    if (!body) {
      return;
    }
    doc.style.setProperty("max-width", "100%", "important");
    body.style.setProperty("max-width", "100%", "important");
    var wide = Math.max(body.scrollWidth || 0, doc.scrollWidth || 0);
    if (wide > desktopWidth() + 8) {
      var nodes = body.querySelectorAll("div, section, main, article, header, mat-sidenav-content, .mat-drawer-content");
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        var box = el.getBoundingClientRect();
        if (box.width > desktopWidth() + 8 || box.right > desktopWidth() + 8) {
          el.style.setProperty("max-width", "100%", "important");
          el.style.setProperty("box-sizing", "border-box", "important");
        }
      }
    }
  }

  function applyLayout() {
    try {
      ensureStyle();
      if (wantsDesktop()) {
        document.documentElement.classList.add("wt-desktop");
      } else {
        document.documentElement.classList.remove("wt-desktop");
      }
      revealMenuLabels();
      fitOverflow();
    } catch (e) {}
  }

  function start() {
    applyLayout();
    window.addEventListener("resize", function () {
      applyLayout();
      try { window.dispatchEvent(new Event("orientationchange")); } catch (e) {}
    });
    var obs = new MutationObserver(function () {
      applyLayout();
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
    setInterval(applyLayout, 1500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
