(function () {
  if (window.__webtopNativePanelInstalled) {
    return;
  }
  window.__webtopNativePanelInstalled = true;

  var host = null;
  var shadow = null;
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

  function post(message) {
    var payload = JSON.stringify(message);
    try {
      if (window.chrome && window.chrome.webview && window.chrome.webview.postMessage) {
        window.chrome.webview.postMessage(payload);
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

  function ensure() {
    if (host) return;
    host = document.createElement("div");
    host.id = "wt-native-host";
    host.setAttribute("dir", "ltr");
    host.style.cssText = "all:initial;position:fixed;left:0;bottom:0;z-index:2147483646;pointer-events:none;";
    shadow = host.attachShadow({ mode: "closed" });
    var style = document.createElement("style");
    style.textContent = [
      ":host{all:initial}",
      ".btn{pointer-events:auto;position:fixed;left:16px;bottom:16px;width:40px;height:40px;border:1px solid #c5d0d6;border-radius:20px;background:#f7fbfc;color:#16343c;font:600 16px/40px Segoe UI,sans-serif;text-align:center;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.12)}",
      ".panel{pointer-events:auto;position:fixed;left:16px;bottom:66px;width:280px;max-height:70vh;overflow:auto;background:#f8fbfc;color:#16343c;border:1px solid #c5d0d6;border-radius:10px;padding:12px;font:13px/1.35 Segoe UI,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.14);display:none}",
      ".panel.open{display:block}",
      "h2{margin:0 0 8px;font-size:14px}",
      "label{display:flex;align-items:center;gap:8px;margin:6px 0}",
      "select,button{font:13px Segoe UI,sans-serif}",
      "select{flex:1}",
      ".row{display:flex;gap:6px;margin:6px 0}",
      "button{border:1px solid #c5d0d6;background:#fff;border-radius:6px;padding:4px 8px;cursor:pointer}",
      ".badge{pointer-events:none;position:fixed;right:12px;bottom:12px;background:rgba(16,32,40,.82);color:#fff;border-radius:6px;padding:4px 8px;font:12px Segoe UI,sans-serif;display:none}",
      ".muted{color:#4d6a74;font-size:12px;margin-top:8px}"
    ].join("");
    shadow.appendChild(style);

    var button = el("button", { className: "btn", type: "button", title: "Settings" }, "S");
    var panel = el("div", { className: "panel" });
    var badge = el("div", { className: "badge" });
    panel.appendChild(el("h2", null, "WebTop Native"));

    function addCheck(id, label) {
      var wrap = el("label");
      var input = el("input", { type: "checkbox", id: id });
      wrap.appendChild(input);
      wrap.appendChild(document.createTextNode(label));
      panel.appendChild(wrap);
      return input;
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
    var chooseImage = el("button", { type: "button" }, "Choose image...");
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
    var preview = el("button", { type: "button" }, "Preview");
    var test = el("button", { type: "button" }, "Test notification");
    var chooseSound = el("button", { type: "button" }, "Choose .wav");
    soundButtons.appendChild(preview);
    soundButtons.appendChild(test);
    soundButtons.appendChild(chooseSound);
    panel.appendChild(soundButtons);

    var zoomRow = el("div", { className: "row" });
    var zoomOut = el("button", { type: "button" }, "Zoom -");
    var zoomIn = el("button", { type: "button" }, "Zoom +");
    var zoomAuto = el("button", { type: "button" }, "Auto zoom");
    zoomRow.appendChild(zoomOut);
    zoomRow.appendChild(zoomIn);
    zoomRow.appendChild(zoomAuto);
    panel.appendChild(zoomRow);

    var updateRow = el("div", { className: "row" });
    var check = el("button", { type: "button" }, "Check for updates");
    var save = el("button", { type: "button" }, "Save page structure");
    updateRow.appendChild(check);
    updateRow.appendChild(save);
    panel.appendChild(updateRow);

    var about = el("div", { className: "muted" });
    panel.appendChild(about);

    shadow.appendChild(button);
    shadow.appendChild(panel);
    shadow.appendChild(badge);
    (document.documentElement || document.body).appendChild(host);

    function sendSettings() {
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

    button.addEventListener("click", function () {
      panel.classList.toggle("open");
    });
    [design, wallpaper, opacity, blur, fps, ping, notify, tray, auto, sound].forEach(function (node) {
      node.addEventListener("change", sendSettings);
    });
    chooseImage.addEventListener("click", function () { post({ type: "chooseImage" }); });
    chooseSound.addEventListener("click", function () { post({ type: "chooseSound" }); });
    preview.addEventListener("click", function () { post({ type: "previewSound" }); });
    test.addEventListener("click", function () { post({ type: "testNotify" }); });
    check.addEventListener("click", function () { post({ type: "checkUpdates" }); });
    save.addEventListener("click", function () { post({ type: "saveStructure" }); });
    zoomOut.addEventListener("click", function () { post({ type: "zoom", delta: -10 }); });
    zoomIn.addEventListener("click", function () { post({ type: "zoom", delta: 10 }); });
    zoomAuto.addEventListener("click", function () { post({ type: "zoomAuto" }); });

    window.__webtopNativePanelApply = function (next) {
      state = Object.assign(state, next || {});
      design.value = state.themeEnabled ? "glass" : "normal";
      wallpaper.value = state.wallpaper || "lagoon";
      opacity.value = String(state.opacity || 55);
      blur.checked = !!state.blurEnabled;
      fps.checked = !!state.showFps;
      ping.checked = !!state.showPing;
      notify.checked = state.notificationsEnabled !== false;
      tray.checked = state.keepRunningInTray !== false;
      auto.checked = state.checkUpdatesAutomatically !== false;
      sound.value = state.sound || "notify";
      about.textContent = "Version " + (state.version || "") + ". Unofficial app.";
      var bits = [];
      if (state.showFps && state.fpsText) bits.push(state.fpsText);
      if (state.showPing && state.pingText) bits.push(state.pingText);
      badge.textContent = bits.join("   ");
      badge.style.display = bits.length ? "block" : "none";
    };

    window.__webtopNativeOpenPanel = function () {
      panel.classList.add("open");
    };
  }

  function start() {
    ensure();
    post({ type: "panelReady" });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
