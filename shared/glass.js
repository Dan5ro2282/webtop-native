(function () {
  if (window.__webtopNativeGlassInstalled) {
    return;
  }
  window.__webtopNativeGlassInstalled = true;

  var STYLE_ID = "wt-glass-style";
  var observer = null;
  var settings = { themeEnabled: false, opacity: 0.55, blurEnabled: false, blur: 8, wallpaperDataUrl: "" };
  var scanTimer = 0;
  var scanning = false;
  var animating = 0;
  var pending = false;
  var listenersOn = false;

  function baseCss() {
    return [
      "html.wt-glass{background-color:transparent !important;background-image:var(--wt-wallpaper) !important;background-position:center center !important;background-size:cover !important;background-repeat:no-repeat !important;background-attachment:fixed !important;}",
      "html.wt-glass body{background-color:transparent !important;background-image:none !important;}"
    ].join("");
  }

  var glassSheet = null;

  function applyCss(css) {
    // A <style> tag is blocked by style-src 'self'. Constructable sheets are not.
    if (window.CSSStyleSheet) {
      try {
        if (!glassSheet) {
          glassSheet = new CSSStyleSheet();
          var current = document.adoptedStyleSheets || [];
          var next = [];
          for (var i = 0; i < current.length; i++) next.push(current[i]);
          next.push(glassSheet);
          document.adoptedStyleSheets = next;
        }
        glassSheet.replaceSync(css);
        return;
      } catch (e) {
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
  }

  function removeCss() {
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

  function parseColor(value) {
    if (!value || value === "transparent") return null;
    var m = String(value).match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) return null;
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] == null ? 1 : Number(m[4]) };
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
    return /sidenav|drawer|toolbar|header/i.test(String(el.className || ""));
  }

  function selectorFor(el) {
    var cls = String(el.className || "").trim();
    if (cls) {
      var parts = cls.split(/\s+/).filter(Boolean).slice(0, 3);
      if (parts.length) {
        return el.tagName.toLowerCase() + "." + parts.map(function (p) { return CSS.escape ? CSS.escape(p) : p; }).join(".");
      }
    }
    if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) {
      return "#" + el.id;
    }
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
    var i = 0;

    function chunk(deadline) {
      var n = 0;
      while (i < nodes.length && n < 60) {
        var el = nodes[i++];
        n++;
        if (skipElement(el)) continue;
        var rect = el.getBoundingClientRect();
        if (rect.width < 40 || rect.height < 24) continue;
        var color = parseColor(window.getComputedStyle(el).backgroundColor);
        if (!color || color.a < 0.92) continue;
        var sel = selectorFor(el);
        if (!sel || rules[sel]) continue;
        var area = rect.width * rect.height;
        var alpha = settings.opacity;
        if (area >= viewportArea * 0.8) alpha = 0;
        else if (isOverlay(el)) alpha = Math.max(settings.opacity, 0.85);
        var rule = sel + "{background-color:rgba(" + Math.round(color.r) + "," + Math.round(color.g) + "," + Math.round(color.b) + "," + alpha + ") !important;}";
        if (settings.blurEnabled && isLargeSurface(el) && area < viewportArea * 0.8) {
          rule += sel + "{backdrop-filter:blur(" + settings.blur + "px) !important;}";
        }
        rules[sel] = rule;
        if (deadline && deadline.timeRemaining && deadline.timeRemaining() < 3) break;
      }
      if (i < nodes.length && animating === 0) {
        idle(chunk);
        return;
      }
      var css = baseCss();
      Object.keys(rules).forEach(function (key) { css += rules[key]; });
      applyCss(css);
      scanning = false;
      if (pending && animating === 0) scheduleScan();
    }

    idle(chunk);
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
    }, 550);
  }

  function onAnimStart() {
    animating += 1;
  }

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
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (listenersOn) {
      document.removeEventListener("transitionrun", onAnimStart, true);
      document.removeEventListener("animationstart", onAnimStart, true);
      document.removeEventListener("transitionend", onAnimEnd, true);
      document.removeEventListener("animationend", onAnimEnd, true);
      listenersOn = false;
    }
    if (scanTimer) {
      clearTimeout(scanTimer);
      scanTimer = 0;
    }
  }

  function clearGlass() {
    stopWatch();
    scanning = false;
    pending = false;
    document.documentElement.classList.remove("wt-glass");
    document.documentElement.style.removeProperty("--wt-wallpaper");
    removeCss();
  }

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
        return;
      }
      applyCss(baseCss());
      document.documentElement.classList.add("wt-glass");
      if (settings.wallpaperDataUrl) {
        document.documentElement.style.setProperty("--wt-wallpaper", "url('" + settings.wallpaperDataUrl + "')");
      }
      startWatch();
      scheduleScan();
    } catch (e) {}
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
      if (el.getAttribute("role")) item.role = el.getAttribute("role");
      if (el.getAttribute("aria-hidden")) item.ariaHidden = el.getAttribute("aria-hidden");
      out.push(item);
      for (var i = 0; i < el.children.length; i++) walkNode(el.children[i], depth + 1);
    }
    walkNode(document.documentElement, 0);
    return out;
  };
})();
