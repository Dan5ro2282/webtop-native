(function () {
  if (window.top !== window) return;
  if (window.__webtopNativeGlassInstalled) return;
  window.__webtopNativeGlassInstalled = true;

  var STYLE_ID = "wt-glass-style";
  var observer = null;
  var settings = { themeEnabled: false, opacity: 0.55, blurEnabled: false, blur: 8, wallpaperDataUrl: "" };
  var scanTimer = 0;
  var scanning = false;
  var animating = 0;
  var pending = false;
  var listenersOn = false;
  var glassSheet = null;
  var lastDiag = {};
  var inlineTouched = [];
  var MATERIAL = [
    "mat-sidenav-container",
    "mat-sidenav-content",
    "mat-drawer-container",
    "mat-drawer-content",
    "mat-drawer",
    "mat-sidenav",
    "mat-toolbar",
    "mat-card",
    ".mat-sidenav-container",
    ".mat-sidenav-content",
    ".mat-drawer-container",
    ".mat-drawer-content",
    ".mat-drawer",
    ".mat-toolbar",
    ".mat-card",
    ".mat-mdc-card",
    ".mdc-card",
    ".mat-app-background"
  ];

  function opacityCss() {
    var a = settings.opacity;
    if (!isFinite(a)) a = 0.55;
    return String(Math.round(a * 100) / 100);
  }

  function baseCss() {
    var a = opacityCss();
    var rules = [
      "html.wt-glass{background-color:transparent !important;background-image:var(--wt-wallpaper) !important;background-position:center center !important;background-size:cover !important;background-repeat:no-repeat !important;background-attachment:fixed !important;",
      "--mat-app-background-color:transparent;--mat-sidenav-content-background-color:rgba(255,255,255," + a + ");--mat-sidenav-container-background-color:transparent;--mat-toolbar-container-background-color:rgba(255,255,255," + a + ");--mdc-elevated-card-container-color:rgba(255,255,255," + a + ");--mdc-filled-card-container-color:rgba(255,255,255," + a + ");--mdc-outlined-card-container-color:rgba(255,255,255," + a + ");--mat-card-elevated-container-color:rgba(255,255,255," + a + ");}",
      "html.wt-glass body,html.wt-glass body>app-root,html.wt-glass body>*{background-color:transparent !important;background-image:none !important;}"
    ];
    for (var i = 0; i < MATERIAL.length; i++) {
      rules.push("html.wt-glass body " + MATERIAL[i] + "{background-color:rgba(255,255,255," + a + ") !important;background-image:none !important;}");
    }
    rules.push("html.wt-glass body .cdk-overlay-pane,html.wt-glass body .cdk-overlay-container .mat-mdc-dialog-surface,html.wt-glass body .mat-mdc-menu-panel{background-color:rgba(255,255,255,0.94) !important;}");
    return rules.join("");
  }

  function sheetPresent() {
    if (!glassSheet) return false;
    var list = document.adoptedStyleSheets || [];
    for (var i = 0; i < list.length; i++) if (list[i] === glassSheet) return true;
    return false;
  }

  function applyCss(css) {
    var error = "";
    if (window.CSSStyleSheet) {
      try {
        if (!glassSheet) glassSheet = new CSSStyleSheet();
        glassSheet.replaceSync(css);
        if (!sheetPresent()) {
          var current = document.adoptedStyleSheets || [];
          var next = [];
          for (var i = 0; i < current.length; i++) next.push(current[i]);
          next.push(glassSheet);
          document.adoptedStyleSheets = next;
        }
        if (sheetPresent()) return "";
      } catch (e) {
        error = String(e && e.message ? e.message : e);
        glassSheet = null;
      }
    }
    var style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      var nonceNode = document.querySelector("script[nonce], style[nonce]");
      if (nonceNode && nonceNode.nonce) style.nonce = nonceNode.nonce;
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = css;
    return error;
  }

  function removeCss() {
    clearInline();
    if (glassSheet) {
      try {
        var current = document.adoptedStyleSheets || [];
        var next = [];
        for (var i = 0; i < current.length; i++) {
          if (current[i] !== glassSheet) next.push(current[i]);
        }
        document.adoptedStyleSheets = next;
      } catch (e) {}
      glassSheet = null;
    }
    var style = document.getElementById(STYLE_ID);
    if (style && style.parentNode) style.parentNode.removeChild(style);
  }

  function clearInline() {
    for (var i = 0; i < inlineTouched.length; i++) {
      try { inlineTouched[i].style.removeProperty("background-color"); } catch (e) {}
    }
    inlineTouched = [];
  }

  function parseColor(value) {
    if (!value || value === "transparent") return null;
    var m = String(value).match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) return null;
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] == null ? 1 : Number(m[4]) };
  }

  function painted(el) {
    var cs = window.getComputedStyle(el);
    var color = parseColor(cs.backgroundColor);
    if (color && color.a >= 0.92) return color;
    var img = cs.backgroundImage || "";
    if (img && img !== "none" && /gradient/i.test(img)) {
      var stop = parseColor(img) || { r: 255, g: 255, b: 255, a: 1 };
      if (!color || color.a < 0.92) return stop;
    }
    return null;
  }

  function skipElement(el) {
    if (!el || el.nodeType !== 1) return true;
    var tag = el.tagName;
    if (/^(SCRIPT|STYLE|LINK|META|HEAD|INPUT|SELECT|TEXTAREA|BUTTON|IMG|SVG|CANVAS|VIDEO|IFRAME|OPTION|BR|HR)$/.test(tag)) return true;
    if (el.id === STYLE_ID || el.id === "wt-native-host") return true;
    var cls = String(el.className || "");
    if (/sr-only|visually-hidden|cdk-visually-hidden|screen-reader|skip-link|skipnav/i.test(cls)) return true;
    if (el.getAttribute("aria-hidden") === "true") return true;
    return false;
  }

  function isOverlay(el) {
    var role = (el.getAttribute("role") || "").toLowerCase();
    if (role === "menu" || role === "listbox" || role === "dialog" || role === "alertdialog" || role === "tooltip") return true;
    if (/^(TABLE|THEAD|TBODY|TR|TD|TH)$/.test(el.tagName)) return true;
    return /mat-menu|mat-dialog|cdk-overlay|dropdown|modal|tooltip/i.test(String(el.className || ""));
  }

  function isLargeSurface(el) {
    var tag = el.tagName;
    if (tag === "HEADER" || tag === "ASIDE" || tag === "NAV") return true;
    var role = (el.getAttribute("role") || "").toLowerCase();
    if (role === "navigation" || role === "banner") return true;
    return /sidenav|drawer|toolbar|header/i.test(String(el.className || "") + " " + tag);
  }

  function selectorFor(el) {
    var cls = String(el.className || "").trim();
    if (cls) {
      var parts = cls.split(/\s+/).filter(Boolean).slice(0, 2);
      if (parts.length) {
        var doubled = parts.map(function (p) {
          var safe = CSS.escape ? CSS.escape(p) : p;
          return safe + "." + safe;
        }).join(".");
        return "html.wt-glass body " + el.tagName.toLowerCase() + "." + doubled;
      }
    }
    if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) return "html.wt-glass body #" + el.id;
    var tag = el.tagName.toLowerCase();
    if (tag.indexOf("-") >= 0) return "html.wt-glass body " + tag;
    return "";
  }

  function scan() {
    if (!settings.themeEnabled || !document.body || scanning || animating > 0) {
      pending = settings.themeEnabled;
      return;
    }
    scanning = true;
    pending = false;
    var viewportArea = Math.max(1, window.innerWidth * window.innerHeight);
    var nodes = document.body.querySelectorAll("*");
    var rules = {};
    var matched = [];
    var opaque = 0;
    var i = 0;
    var cssError = "";

    function chunk(deadline) {
      var n = 0;
      while (i < nodes.length && n < 80) {
        var el = nodes[i++];
        n++;
        if (skipElement(el)) continue;
        var rect = el.getBoundingClientRect();
        if (rect.width < 40 || rect.height < 24) continue;
        var color = painted(el);
        if (!color) continue;
        opaque++;
        var sel = selectorFor(el);
        if (!sel || rules[sel]) continue;
        var area = rect.width * rect.height;
        var alpha = settings.opacity;
        if (area >= viewportArea * 0.8) alpha = 0;
        else if (isOverlay(el)) alpha = Math.max(settings.opacity, 0.88);
        var rule = sel + "{background-color:rgba(" + Math.round(color.r) + "," + Math.round(color.g) + "," + Math.round(color.b) + "," + alpha + ") !important;background-image:none !important;}";
        if (settings.blurEnabled && isLargeSurface(el) && area < viewportArea * 0.8) {
          rule += sel + "{backdrop-filter:blur(" + settings.blur + "px) !important;}";
        }
        rules[sel] = rule;
        matched.push({ el: el, alpha: alpha, color: color });
        if (deadline && deadline.timeRemaining && deadline.timeRemaining() < 3) break;
      }
      if (i < nodes.length && animating === 0) {
        idle(chunk);
        return;
      }
      var css = baseCss();
      Object.keys(rules).forEach(function (key) { css += rules[key]; });
      cssError = applyCss(css) || "";
      if (!sheetPresent()) {
        clearInline();
        for (var m = 0; m < matched.length; m++) {
          var item = matched[m];
          var c = item.color;
          item.el.style.setProperty("background-color", "rgba(" + Math.round(c.r) + "," + Math.round(c.g) + "," + Math.round(c.b) + "," + item.alpha + ")", "important");
          inlineTouched.push(item.el);
        }
      }
      scanning = false;
      lastDiag = collectDiag(Object.keys(rules).length, matched.length, opaque, cssError);
      if (window.__webtopNativeGlassSettled) window.__webtopNativeGlassSettled(lastDiag);
      if (pending && animating === 0) scheduleScan();
    }

    idle(chunk);
  }

  function shortCss(value) {
    value = String(value || "");
    return value.length > 80 ? value.slice(0, 80) : value;
  }

  function collectDiag(ruleCount, matchedCount, opaqueCount, error) {
    var html = document.documentElement;
    var body = document.body;
    var htmlCs = html ? window.getComputedStyle(html) : null;
    var bodyCs = body ? window.getComputedStyle(body) : null;
    var host = document.getElementById("wt-native-host");
    var badge = null;
    var badgeBox = null;
    var badgeCs = null;
    try {
      badge = host && host.shadowRoot ? host.shadowRoot.querySelector(".badge") : null;
      if (badge) {
        var rect = badge.getBoundingClientRect();
        badgeBox = { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) };
        badgeCs = window.getComputedStyle(badge);
      }
    } catch (e) {}
    var sheets = 0;
    var cssRules = ruleCount || 0;
    try { sheets = (document.adoptedStyleSheets || []).length; } catch (e2) {}
    try { if (glassSheet && glassSheet.cssRules) cssRules = glassSheet.cssRules.length; } catch (e3) {}
    return {
      sheets: sheets,
      sheet: sheetPresent() ? 1 : 0,
      rules: cssRules,
      matched: matchedCount || 0,
      opaque: opaqueCount || 0,
      wallpaper: htmlCs && /url\(/.test(htmlCs.backgroundImage || "") ? 1 : 0,
      htmlBg: htmlCs ? shortCss(htmlCs.backgroundColor + " " + htmlCs.backgroundImage) : "",
      bodyBg: bodyCs ? shortCss(bodyCs.backgroundColor) : "",
      htmlSize: html ? Math.round(html.getBoundingClientRect().width) + "x" + Math.round(html.getBoundingClientRect().height) : "",
      host: host && host.parentNode === html ? 1 : 0,
      badge: badgeBox ? badgeBox.w + "x" + badgeBox.h + "@" + badgeBox.x + "," + badgeBox.y : "none",
      badgeCss: badgeCs ? badgeCs.display + "/" + badgeCs.visibility + "/" + badgeCs.opacity : "",
      error: error || ""
    };
  }

  function idle(fn) {
    if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 700 });
    else setTimeout(fn, 50);
  }

  function scheduleScan() {
    if (!settings.themeEnabled) return;
    pending = true;
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(function () {
      scanTimer = 0;
      if (animating > 0) return;
      scan();
    }, 200);
  }

  function onAnimStart() { animating += 1; }
  function onAnimEnd() {
    animating = Math.max(0, animating - 1);
    if (animating === 0 && pending) scheduleScan();
  }

  function startWatch() {
    if (!observer) {
      observer = new MutationObserver(function (records) {
        for (var i = 0; i < records.length; i++) {
          if (records[i].addedNodes && records[i].addedNodes.length > 8) {
            scheduleScan();
            return;
          }
        }
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    if (!listenersOn) {
      document.addEventListener("transitionrun", onAnimStart, true);
      document.addEventListener("animationstart", onAnimStart, true);
      document.addEventListener("transitionend", onAnimEnd, true);
      document.addEventListener("animationend", onAnimEnd, true);
      listenersOn = true;
    }
  }

  function stopWatch() {
    if (observer) { observer.disconnect(); observer = null; }
    if (listenersOn) {
      document.removeEventListener("transitionrun", onAnimStart, true);
      document.removeEventListener("animationstart", onAnimStart, true);
      document.removeEventListener("transitionend", onAnimEnd, true);
      document.removeEventListener("animationend", onAnimEnd, true);
      listenersOn = false;
    }
    if (scanTimer) { clearTimeout(scanTimer); scanTimer = 0; }
  }

  function clearGlass() {
    stopWatch();
    scanning = false;
    pending = false;
    document.documentElement.classList.remove("wt-glass");
    document.documentElement.style.removeProperty("--wt-wallpaper");
    removeCss();
    lastDiag = collectDiag(0, 0, 0, "");
  }

  window.__webtopNativeGlassDiag = function () {
    return lastDiag && lastDiag.sheets != null ? lastDiag : collectDiag(0, 0, 0, "");
  };

  window.__webtopNativeApplyTheme = function (next) {
    try {
      settings = next || {};
      settings.opacity = Number(settings.opacity);
      if (!isFinite(settings.opacity)) settings.opacity = 0.55;
      settings.opacity = Math.max(0.25, Math.min(0.9, settings.opacity));
      settings.blur = Number(settings.blur);
      if (!isFinite(settings.blur)) settings.blur = 8;
      if (!settings.themeEnabled) {
        clearGlass();
        if (window.__webtopNativeGlassSettled) window.__webtopNativeGlassSettled(lastDiag);
        return;
      }
      var err = applyCss(baseCss());
      document.documentElement.classList.add("wt-glass");
      if (settings.wallpaperDataUrl) {
        document.documentElement.style.setProperty("--wt-wallpaper", "url(\"" + settings.wallpaperDataUrl + "\")");
      }
      lastDiag = collectDiag(0, 0, 0, err || "");
      startWatch();
      scheduleScan();
    } catch (e) {
      lastDiag = collectDiag(0, 0, 0, String(e && e.message ? e.message : e));
      if (window.__webtopNativeGlassSettled) window.__webtopNativeGlassSettled(lastDiag);
    }
  };

  window.__webtopNativeKillTheme = clearGlass;

  window.__webtopNativeDumpStructure = function () {
    var out = [];
    function walkNode(el, depth) {
      if (!el || el.nodeType !== 1 || depth > 18 || out.length > 2500) return;
      var rect = el.getBoundingClientRect();
      var item = {
        tag: el.tagName.toLowerCase(),
        depth: depth,
        bg: window.getComputedStyle(el).backgroundColor,
        box: { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) }
      };
      if (el.id) item.id = el.id;
      if (el.className && typeof el.className === "string") item.className = el.className;
      out.push(item);
      for (var i = 0; i < el.children.length; i++) walkNode(el.children[i], depth + 1);
    }
    walkNode(document.documentElement, 0);
    return out;
  };
})();
