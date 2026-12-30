(function () {
  if (window.top !== window) {
    return;
  }
  if (window.__wtn) {
    return;
  }
  window.__wtn = true;
  try {
    var mark = Symbol.for("webtop-native");
    if (window[mark]) return;
    window[mark] = true;
  } catch (e0) {}
  if (window.__webtopNativePanelInstalled) {
    return;
  }
  window.__webtopNativePanelInstalled = true;
  window.addEventListener("keydown", function (event) {
    if (event.ctrlKey && event.shiftKey && event.code === "KeyB") {
      event.preventDefault();
      post({ type: "toggleBeta" });
    }
  }, true);

  var nativeAdd = EventTarget.prototype.addEventListener;
  var host = null;
  var shadow = null;
  var started = false;
  var applying = false;
  var lastSeq = 0;
  var copyNote = null;
  var state = {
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
    zoomPercent: 100,
    version: "",
    fpsText: "",
    pingText: ""
  };

  function on(node, type, fn) {
    nativeAdd.call(node, type, fn, false);
  }

  function post(message) {
    var payload = JSON.stringify(message);
    try {
      if (window.chrome && window.chrome.webview && window.chrome.webview.postMessage) {
        try {
          window.chrome.webview.postMessage(message);
        } catch (e1) {
          window.chrome.webview.postMessage(payload);
        }
        return;
      }
    } catch (e) {}
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.webtop) {
        window.webkit.messageHandlers.webtop.postMessage(payload);
      }
    } catch (e2) {}
  }

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === "className") node.className = attrs[key];
        else node.setAttribute(key, attrs[key]);
      });
    }
    if (text) node.textContent = text;
    return node;
  }

  function svgNode(name, attrs) {
    var node = document.createElementNS("http://www.w3.org/2000/svg", name);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    }
    return node;
  }

  function logoSvg() {
    var svg = svgNode("svg", { viewBox: "0 0 512 512", width: "40", height: "40", "aria-hidden": "true" });
    svg.appendChild(svgNode("rect", { width: "512", height: "512", rx: "112", fill: "#0E7490" }));
    svg.appendChild(svgNode("rect", { x: "86", y: "168", width: "340", height: "248", rx: "28", fill: "#F0FDFF" }));
    svg.appendChild(svgNode("path", { d: "M86 196c0-15.5 12.5-28 28-28h284c15.5 0 28 12.5 28 28v28H86v-28z", fill: "#0C4A5A" }));
    svg.appendChild(svgNode("circle", { cx: "118", cy: "182", r: "7", fill: "#67E8F9" }));
    svg.appendChild(svgNode("circle", { cx: "142", cy: "182", r: "7", fill: "#22D3EE" }));
    svg.appendChild(svgNode("circle", { cx: "166", cy: "182", r: "7", fill: "#0891B2" }));
    svg.appendChild(svgNode("rect", { x: "110", y: "216", width: "138", height: "84", rx: "14", fill: "#67E8F9" }));
    svg.appendChild(svgNode("rect", { x: "264", y: "216", width: "138", height: "84", rx: "14", fill: "#22D3EE" }));
    svg.appendChild(svgNode("rect", { x: "110", y: "314", width: "138", height: "78", rx: "14", fill: "#06B6D4" }));
    svg.appendChild(svgNode("rect", { x: "264", y: "314", width: "138", height: "78", rx: "14", fill: "#0E7490" }));
    var cap = svgNode("g", { transform: "translate(256 118)" });
    cap.appendChild(svgNode("path", { d: "M-86 8 L0 -28 L86 8 L0 44 Z", fill: "#F8FAFC", stroke: "#E2F4F8", "stroke-width": "3" }));
    cap.appendChild(svgNode("path", { d: "M-34 20 v22 c0 16 15 28 34 28 s34-12 34-28 V20", fill: "#E8F6FA", stroke: "#C5E4EC", "stroke-width": "3" }));
    cap.appendChild(svgNode("circle", { cx: "0", cy: "8", r: "7", fill: "#F5C542" }));
    cap.appendChild(svgNode("path", { d: "M0 8 C28 18 46 42 52 78", fill: "none", stroke: "#F5C542", "stroke-width": "6", "stroke-linecap": "round" }));
    svg.appendChild(cap);
    return svg;
  }

  var PANEL_CSS = [
    ":host{all:initial;position:fixed;left:0;bottom:0;z-index:2147483647;pointer-events:none}",
    ".btn{pointer-events:auto;position:fixed;left:16px;bottom:16px;width:40px;height:40px;padding:0;border:0;border-radius:20px;background:transparent;cursor:pointer;box-shadow:0 2px 8px rgba(4,47,58,.28);transition:transform .15s ease}",
    ".btn:hover{transform:scale(1.08)}",
    ".btn svg{display:block;width:40px;height:40px;border-radius:20px}",
    ".panel{pointer-events:auto;position:fixed;left:16px;bottom:66px;width:280px;max-height:70vh;overflow:auto;background:#f8fbfc;color:#16343c;border:1px solid #c5d0d6;border-radius:10px;padding:12px;font:13px/1.35 Segoe UI,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.14);display:none}",
    ".panel.open{display:block}",
    "h2{margin:0 0 8px;font-size:14px}",
    "label{display:flex;align-items:center;gap:8px;margin:6px 0}",
    "select,button{font:13px Segoe UI,sans-serif}",
    "select{flex:1}",
    ".row{display:flex;gap:6px;margin:6px 0;flex-wrap:wrap}",
    "button.act{border:1px solid #c5d0d6;background:#fff;border-radius:6px;padding:4px 8px;cursor:pointer}",
    ".badge{pointer-events:none;position:fixed;right:12px;bottom:12px;z-index:2147483647;min-width:48px;min-height:18px;background:rgba(16,32,40,.82);color:#fff;border-radius:6px;padding:4px 8px;font:12px Segoe UI,sans-serif;display:none}",
    ".badge.show{display:block}",
    ".muted{color:#4d6a74;font-size:12px;margin-top:8px}"
  ].join("");

  function applyPanelCss(root) {
    if (window.CSSStyleSheet) {
      try {
        var sheet = new CSSStyleSheet();
        sheet.replaceSync(PANEL_CSS);
        root.adoptedStyleSheets = [sheet];
        return;
      } catch (e) {}
    }
    var style = document.createElement("style");
    var nonceNode = document.querySelector("script[nonce], style[nonce]");
    if (nonceNode && nonceNode.nonce) style.nonce = nonceNode.nonce;
    style.textContent = PANEL_CSS;
    root.appendChild(style);
  }

  function ensure() {
    if (host) return true;
    var root = document.documentElement;
    if (!root) return false;
    host = document.createElement("div");
    host.id = "wt-native-host";
    host.setAttribute("dir", "ltr");
    shadow = host.attachShadow({ mode: "open" });
    applyPanelCss(shadow);

    var button = el("button", { className: "btn", type: "button", title: "Settings", "aria-label": "Settings" });
    button.appendChild(logoSvg());
    var panel = el("div", { className: "panel" });
    var badge = el("div", { className: "badge" });
    panel.appendChild(el("h2", null, "WebTop Native"));
    var beta = addCheck("betaGui", "New GUI beta test");
    var openBeta = el("button", { className: "act", type: "button", id: "openBeta" }, "Open New GUI beta test");
    panel.appendChild(openBeta);
    var recordApi = addCheck("recordApi", "Record API map");

    function addCheck(id, label) {
      var wrap = el("label");
      var input = el("input", { type: "checkbox", id: id });
      wrap.appendChild(input);
      wrap.appendChild(document.createTextNode(label));
      panel.appendChild(wrap);
      return input;
    }

    function act(text) {
      return el("button", { className: "act", type: "button" }, text);
    }

    var design = el("select", { id: "design" });
    design.appendChild(el("option", { value: "normal" }, "Normal"));
    design.appendChild(el("option", { value: "glass" }, "Glass"));
    var designRow = el("label");
    designRow.appendChild(document.createTextNode("Design"));
    designRow.appendChild(design);
    panel.appendChild(designRow);

    var wallpaper = el("select", { id: "wallpaper" });
    ["lagoon", "dusk", "sand", "night", "custom"].forEach(function (name) {
      wallpaper.appendChild(el("option", { value: name }, name === "custom" ? "Custom image" : name.charAt(0).toUpperCase() + name.slice(1)));
    });
    var wallRow = el("label");
    wallRow.appendChild(document.createTextNode("Wallpaper"));
    wallRow.appendChild(wallpaper);
    panel.appendChild(wallRow);
    var chooseImage = act("Choose image...");
    chooseImage.id = "chooseImage";
    panel.appendChild(chooseImage);

    var opacity = el("input", { type: "range", min: "30", max: "90", id: "opacity" });
    var opacityRow = el("label");
    opacityRow.appendChild(document.createTextNode("Glass opacity"));
    opacityRow.appendChild(opacity);
    panel.appendChild(opacityRow);

    var blur = addCheck("blur", "Blur (slower)");
    var fps = addCheck("fps", "Show FPS");
    var ping = addCheck("ping", "Show ping");
    var notify = addCheck("notify", "Notifications");
    var tray = addCheck("tray", "Keep running in tray");
    var auto = addCheck("auto", "Check for updates automatically");
    var sound = el("select", { id: "sound" });
    [["notify", "Windows Notify"], ["ding", "Windows Ding"], ["chimes", "Chimes"], ["exclaim", "Exclamation"], ["asterisk", "Asterisk"], ["custom", "Custom wav"], ["silent", "Silent"]].forEach(function (pair) {
      sound.appendChild(el("option", { value: pair[0] }, pair[1]));
    });
    var soundRow = el("label");
    soundRow.appendChild(document.createTextNode("Sound"));
    soundRow.appendChild(sound);
    panel.appendChild(soundRow);

    var soundButtons = el("div", { className: "row" });
    var preview = act("Preview");
    preview.id = "previewSound";
    var test = act("Test notification");
    test.id = "testNotify";
    var chooseSound = act("Choose .wav");
    chooseSound.id = "chooseSound";
    soundButtons.appendChild(preview);
    soundButtons.appendChild(test);
    soundButtons.appendChild(chooseSound);
    panel.appendChild(soundButtons);

    var zoomRow = el("div", { className: "row" });
    var zoomOut = act("Zoom -");
    zoomOut.id = "zoomOut";
    var zoomIn = act("Zoom +");
    zoomIn.id = "zoomIn";
    var zoomAuto = act("Auto zoom");
    zoomAuto.id = "zoomAuto";
    zoomRow.appendChild(zoomOut);
    zoomRow.appendChild(zoomIn);
    zoomRow.appendChild(zoomAuto);
    panel.appendChild(zoomRow);

    var updateRow = el("div", { className: "row" });
    var check = act("Check for updates");
    check.id = "checkUpdates";
    var save = act("Save page structure");
    save.id = "saveStructure";
    updateRow.appendChild(check);
    updateRow.appendChild(save);
    panel.appendChild(updateRow);

    var about = el("div", { className: "muted" });
    about.id = "about";
    panel.appendChild(about);
    copyNote = el("div", { className: "muted", id: "copyStatus" });
    panel.appendChild(copyNote);
    var copyLog = act("Copy debug log");
    copyLog.id = "copyLog";
    panel.appendChild(copyLog);

    shadow.appendChild(button);
    shadow.appendChild(panel);
    shadow.appendChild(badge);
    root.appendChild(host);
    watchHost();

    function sendSettings() {
      if (applying) return;
      post({
        type: "settings",
        themeEnabled: design.value === "glass",
        wallpaper: wallpaper.value,
        opacity: Number(opacity.value),
        blurEnabled: blur.checked,
        showFps: fps.checked,
        showPing: ping.checked,
        notificationsEnabled: notify.checked,
        keepRunningInTray: tray.checked,
        checkUpdatesAutomatically: auto.checked,
        sound: sound.value
      });
    }

    function togglePanel(event) {
      if (event) {
        if (event.__wtnPanelClick) return;
        event.__wtnPanelClick = true;
        event.preventDefault();
        event.stopPropagation();
      }
      panel.classList.toggle("open");
    }
    on(button, "click", togglePanel);
    // The page can swallow clicks in a capture handler before they reach the
    // button, so take the click at the window first when it hits the button.
    nativeAdd.call(window, "click", function (event) {
      var path = event.composedPath ? event.composedPath() : [];
      if (path.indexOf(button) >= 0) togglePanel(event);
    }, true);
    on(openBeta, "click", function () {
      beta.checked = true;
      panel.classList.remove("open");
      post({ type: "betaGui", enabled: true });
    });
    [design, wallpaper, opacity, blur, fps, ping, notify, tray, auto, sound].forEach(function (node) {
      on(node, "change", sendSettings);
    });
    on(beta, "change", function () { post({ type: "betaGui", enabled: beta.checked }); });
    on(recordApi, "change", function () { post({ type: "recordApi", enabled: recordApi.checked }); });
    on(chooseImage, "click", function () { post({ type: "chooseImage" }); });
    on(chooseSound, "click", function () { post({ type: "chooseSound" }); });
    on(preview, "click", function () { post({ type: "previewSound" }); });
    on(test, "click", function () { post({ type: "testNotify" }); });
    on(check, "click", function () { post({ type: "checkUpdates" }); });
    on(save, "click", function () { post({ type: "saveStructure" }); });
    on(copyLog, "click", function () { post({ type: "copyLog" }); });
    on(zoomOut, "click", function () { post({ type: "zoom", delta: -10 }); });
    on(zoomIn, "click", function () { post({ type: "zoom", delta: 10 }); });
    on(zoomAuto, "click", function () { post({ type: "zoomAuto" }); });

    window.__webtopNativePanelApply = function (next) {
      next = next || {};
      var seq = Number(next.seq || 0);
      if (seq && seq < lastSeq) return;
      if (seq) lastSeq = seq;
      applying = true;
      state = Object.assign(state, next);
      design.value = state.themeEnabled ? "glass" : "normal";
      wallpaper.value = state.wallpaper || "lagoon";
      opacity.value = String(state.opacity || 55);
      blur.checked = !!state.blurEnabled;
      fps.checked = !!state.showFps;
      ping.checked = !!state.showPing;
      notify.checked = state.notificationsEnabled !== false;
      tray.checked = state.keepRunningInTray !== false;
      auto.checked = state.checkUpdatesAutomatically !== false;
      beta.checked = !!state.betaGui;
      recordApi.checked = !!state.recordApi;
      sound.value = state.sound || "notify";
      about.textContent = "Version " + (state.version || "") + ". Unofficial app.";
      var bits = [];
      if (state.showFps && state.fpsText) bits.push(state.fpsText);
      if (state.showPing && state.pingText) bits.push(state.pingText);
      badge.textContent = bits.join("   ");
      if (bits.length) badge.classList.add("show");
      else badge.classList.remove("show");
      if (copyNote && next.copyStatus) copyNote.textContent = next.copyStatus;
      if (window.__webtopNativeApplyTheme) {
        window.__webtopNativeApplyTheme({
          themeEnabled: !!state.themeEnabled,
          blurEnabled: !!state.blurEnabled,
          blur: 8,
          opacity: (Number(state.opacity) || 55) / 100,
          wallpaperDataUrl: state.wallpaperDataUrl || ""
        });
      }
      applying = false;
      reportApplied(bits.length ? 1 : 0);
    };

    function reportApplied(badgeOn) {
      var diag = window.__webtopNativeGlassDiag ? window.__webtopNativeGlassDiag() : {};
      var rect = badge.getBoundingClientRect();
      var cs = window.getComputedStyle(badge);
      post({
        type: "applied",
        seq: lastSeq,
        glass: state.themeEnabled ? 1 : 0,
        badge: badgeOn,
        sheets: diag.sheets || 0,
        sheet: diag.sheet || 0,
        rules: diag.rules || 0,
        matched: diag.matched || 0,
        opaque: diag.opaque || 0,
        wallpaper: diag.wallpaper || 0,
        htmlBg: diag.htmlBg || "",
        bodyBg: diag.bodyBg || "",
        htmlSize: diag.htmlSize || "",
        host: host && host.parentNode === document.documentElement ? 1 : 0,
        badgeBox: Math.round(rect.width) + "x" + Math.round(rect.height) + "@" + Math.round(rect.x) + "," + Math.round(rect.y),
        badgeCss: cs.display + "/" + cs.visibility + "/" + cs.opacity,
        error: diag.error || ""
      });
    }

    window.__webtopNativeGlassSettled = function () {
      if (!state.themeEnabled) return;
      reportApplied(badge.classList.contains("show") ? 1 : 0);
    };

    window.__webtopNativeBadge = function (fpsText, pingText) {
      state.fpsText = fpsText || "";
      state.pingText = pingText || "";
      var bits = [];
      if (state.showFps && state.fpsText) bits.push(state.fpsText);
      if (state.showPing && state.pingText) bits.push(state.pingText);
      badge.textContent = bits.join("   ");
      if (bits.length) badge.classList.add("show");
      else badge.classList.remove("show");
    };

    window.__webtopNativeOpenPanel = function () {
      panel.classList.add("open");
    };
    return true;
  }

  function attachHost() {
    if (!host || !document.documentElement) return;
    if (host.parentNode !== document.documentElement) {
      document.documentElement.appendChild(host);
    }
  }

  function watchHost() {
    if (!document.documentElement || window.__wtnWatch) return;
    window.__wtnWatch = true;
    var observer = new MutationObserver(function () { attachHost(); });
    observer.observe(document.documentElement, { childList: true });
  }

  function onHostMessage(event) {
    var data = event && event.data;
    if (typeof data === "string") {
      try { data = JSON.parse(data); } catch (e) { return; }
    }
    if (data && data.type === "badge" && window.__webtopNativeBadge) {
      window.__webtopNativeBadge(data.fpsText, data.pingText);
      return;
    }
    if (data && data.type === "state" && window.__webtopNativePanelApply) {
      window.__webtopNativePanelApply(data);
    }
  }

  try {
    if (window.chrome && window.chrome.webview && window.chrome.webview.addEventListener) {
      window.chrome.webview.addEventListener("message", onHostMessage);
    }
  } catch (e4) {}

  function start() {
    if (started) return;
    if (!ensure()) {
      setTimeout(start, 20);
      return;
    }
    started = true;
    attachHost();
    post({ type: "panelReady" });
  }

  if (document.readyState === "loading" || !document.documentElement) {
    on(document, "DOMContentLoaded", start);
    if (!document.documentElement) setTimeout(start, 0);
  } else {
    start();
  }
})();
