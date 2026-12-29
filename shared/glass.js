(function () {
  if (window.__webtopNativeGlassInstalled) {
    return;
  }
  window.__webtopNativeGlassInstalled = true;

  var STYLE_ID = "wt-glass-style";
  var observer = null;
  var scheduled = false;
  var settings = { themeEnabled: false, opacity: 0.55, blurEnabled: false, blur: 8, wallpaperDataUrl: "" };
  var originals = typeof WeakMap === "function" ? new WeakMap() : null;

  function cssText() {
    return [
      "html.wt-glass{",
      "background-color:transparent !important;",
      "background-image:var(--wt-wallpaper) !important;",
      "background-position:center center !important;",
      "background-size:cover !important;",
      "background-repeat:no-repeat !important;",
      "background-attachment:fixed !important;",
      "}",
      "html.wt-glass body{",
      "background-color:transparent !important;",
      "background-image:none !important;",
      "}"
    ].join("");
  }

  function ensureStyle() {
    var style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }
    style.textContent = cssText();
  }

  function parseColor(value) {
    if (!value || value === "transparent") {
      return null;
    }
    var m = String(value).match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!m) {
      return null;
    }
    return {
      r: Number(m[1]),
      g: Number(m[2]),
      b: Number(m[3]),
      a: m[4] == null ? 1 : Number(m[4])
    };
  }

  function luminance(c) {
    return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  }

  function skipElement(el) {
    if (!el || el.nodeType !== 1) {
      return true;
    }
    var tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "LINK" || tag === "META" || tag === "HEAD" ||
        tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || tag === "BUTTON" ||
        tag === "IMG" || tag === "SVG" || tag === "CANVAS" || tag === "VIDEO" || tag === "IFRAME" ||
        tag === "OPTION" || tag === "BR" || tag === "HR") {
      return true;
    }
    if (el.id === STYLE_ID || el.id === "wt-wallpaper") {
      return true;
    }
    var cls = String(el.className || "");
    if (/sr-only|visually-hidden|cdk-visually-hidden|screen-reader|skip-link|skipnav/i.test(cls)) {
      return true;
    }
    if (el.getAttribute("aria-hidden") === "true") {
      return true;
    }
    if (el.closest && el.closest(".sr-only, .visually-hidden, .cdk-visually-hidden, [aria-hidden='true']")) {
      return true;
    }
    return false;
  }

  function isOverlay(el) {
    var role = (el.getAttribute("role") || "").toLowerCase();
    if (role === "menu" || role === "listbox" || role === "dialog" || role === "alertdialog" || role === "tooltip") {
      return true;
    }
    var tag = el.tagName;
    if (tag === "TABLE" || tag === "THEAD" || tag === "TBODY" || tag === "TR" || tag === "TD" || tag === "TH") {
      return true;
    }
    var cls = String(el.className || "");
    return /mat-menu|mat-dialog|cdk-overlay|dropdown|modal|tooltip/i.test(cls);
  }

  function remember(el) {
    if (!originals || originals.has(el)) {
      return;
    }
    originals.set(el, {
      backgroundColor: el.style.getPropertyValue("background-color"),
      backgroundColorPriority: el.style.getPropertyPriority("background-color"),
      boxShadow: el.style.getPropertyValue("box-shadow"),
      boxShadowPriority: el.style.getPropertyPriority("box-shadow"),
      backdrop: el.style.getPropertyValue("backdrop-filter"),
      backdropPriority: el.style.getPropertyPriority("backdrop-filter"),
      textShadow: el.style.getPropertyValue("text-shadow"),
      textShadowPriority: el.style.getPropertyPriority("text-shadow"),
      borderColor: el.style.getPropertyValue("border-color"),
      borderColorPriority: el.style.getPropertyPriority("border-color")
    });
  }

  function restoreElement(el) {
    if (!originals || !originals.has(el)) {
      return;
    }
    var prev = originals.get(el);
    function put(name, value, priority) {
      if (value) {
        el.style.setProperty(name, value, priority || "");
      } else {
        el.style.removeProperty(name);
      }
    }
    put("background-color", prev.backgroundColor, prev.backgroundColorPriority);
    put("box-shadow", prev.boxShadow, prev.boxShadowPriority);
    put("backdrop-filter", prev.backdrop, prev.backdropPriority);
    put("text-shadow", prev.textShadow, prev.textShadowPriority);
    put("border-color", prev.borderColor, prev.borderColorPriority);
    originals.delete(el);
    el.removeAttribute("data-wt-glass");
  }

  function applyElement(el, viewportArea) {
    if (skipElement(el)) {
      return;
    }
    var rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 24) {
      return;
    }
    var computed = window.getComputedStyle(el);
    var color = parseColor(computed.backgroundColor);
    if (!color || color.a < 0.92) {
      return;
    }

    var area = rect.width * rect.height;
    var alpha = settings.opacity;
    if (area >= viewportArea * 0.8) {
      alpha = 0;
    } else if (isOverlay(el)) {
      alpha = Math.max(settings.opacity, 0.85);
    }

    remember(el);
    el.style.setProperty("background-color", "rgba(" + Math.round(color.r) + "," + Math.round(color.g) + "," + Math.round(color.b) + "," + alpha + ")", "important");

    var radius = parseFloat(computed.borderRadius) || 0;
    if (radius >= 4 && area < viewportArea * 0.8) {
      el.style.setProperty("border-color", "rgba(255,255,255,0.45)", "important");
      el.style.setProperty("box-shadow", "0 8px 24px rgba(8,30,40,0.12)", "important");
    }

    if (settings.blurEnabled && area < viewportArea * 0.8) {
      el.style.setProperty("backdrop-filter", "blur(" + settings.blur + "px)", "important");
    }

    var text = parseColor(computed.color);
    if (text && Math.abs(luminance(text) - luminance(color)) < 0.28) {
      el.style.setProperty("text-shadow", "0 1px 1px rgba(255,255,255,0.55)", "important");
    }

    el.setAttribute("data-wt-glass", "1");
  }

  function walk() {
    scheduled = false;
    if (!settings.themeEnabled || !document.body) {
      return;
    }
    var viewportArea = Math.max(1, window.innerWidth * window.innerHeight);
    var nodes = document.body.querySelectorAll("*");
    var i = 0;
    function batch(deadline) {
      var count = 0;
      while (i < nodes.length && count < 80) {
        applyElement(nodes[i], viewportArea);
        i += 1;
        count += 1;
        if (deadline && deadline.timeRemaining && deadline.timeRemaining() < 2) {
          break;
        }
      }
      if (i < nodes.length) {
        schedule(batch);
      }
    }
    batch();
  }

  function schedule(fn) {
    if (window.requestIdleCallback) {
      window.requestIdleCallback(fn || run, { timeout: 400 });
    } else {
      setTimeout(fn || run, 40);
    }
  }

  function run() {
    scheduled = false;
    walk();
  }

  function requestWalk() {
    if (scheduled || !settings.themeEnabled) {
      return;
    }
    scheduled = true;
    schedule(run);
  }

  function startObserver() {
    if (observer || !document.documentElement) {
      return;
    }
    observer = new MutationObserver(function () {
      requestWalk();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function clearGlass() {
    stopObserver();
    document.documentElement.classList.remove("wt-glass");
    document.documentElement.style.removeProperty("--wt-wallpaper");
    var style = document.getElementById(STYLE_ID);
    if (style && style.parentNode) {
      style.parentNode.removeChild(style);
    }
    if (!document.body) {
      return;
    }
    var marked = document.body.querySelectorAll("[data-wt-glass]");
    for (var i = 0; i < marked.length; i++) {
      restoreElement(marked[i]);
    }
  }

  window.__webtopNativeApplyTheme = function (next) {
    try {
      settings = next || {};
      settings.opacity = Number(settings.opacity);
      if (!isFinite(settings.opacity)) {
        settings.opacity = 0.55;
      }
      settings.opacity = Math.max(0.25, Math.min(0.9, settings.opacity));
      settings.blur = Number(settings.blur);
      if (!isFinite(settings.blur)) {
        settings.blur = 8;
      }
      if (!settings.themeEnabled) {
        clearGlass();
        return;
      }
      ensureStyle();
      document.documentElement.classList.add("wt-glass");
      if (settings.wallpaperDataUrl) {
        document.documentElement.style.setProperty("--wt-wallpaper", "url('" + settings.wallpaperDataUrl + "')");
      }
      startObserver();
      requestWalk();
    } catch (e) {}
  };

  window.__webtopNativeKillTheme = clearGlass;

  window.__webtopNativeDumpStructure = function () {
    var out = [];
    function walkNode(el, depth) {
      if (!el || el.nodeType !== 1 || depth > 18 || out.length > 2500) {
        return;
      }
      var rect = el.getBoundingClientRect();
      var item = {
        tag: el.tagName.toLowerCase(),
        depth: depth,
        bg: window.getComputedStyle(el).backgroundColor,
        box: {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          w: Math.round(rect.width),
          h: Math.round(rect.height)
        }
      };
      if (el.id) item.id = el.id;
      if (el.className && typeof el.className === "string") item.className = el.className;
      if (el.getAttribute("role")) item.role = el.getAttribute("role");
      if (el.getAttribute("aria-hidden")) item.ariaHidden = el.getAttribute("aria-hidden");
      out.push(item);
      var children = el.children || [];
      for (var i = 0; i < children.length; i++) {
        walkNode(children[i], depth + 1);
      }
    }
    walkNode(document.documentElement, 0);
    return out;
  };
})();
