(function () {
  var I18N = {
    ru: { home: "Главная", schedule: "Расписание", homework: "Домашние задания", messages: "Сообщения", grades: "Оценки", events: "События", today: "Расписание на сегодня", classic: "Обычный WebTop", beta: "New GUI beta test", loading: "Загрузка…", empty: "Пока пусто", error: "Не удалось загрузить", openClassic: "Открыть в обычном WebTop", settings: "Настройки", gui: "Вид", language: "Язык" },
    en: { home: "Home", schedule: "Schedule", homework: "Homework", messages: "Messages", grades: "Grades", events: "Events", today: "Today's schedule", classic: "Classic WebTop", beta: "New GUI beta test", loading: "Loading…", empty: "Nothing here yet", error: "Could not load", openClassic: "Open in classic WebTop", settings: "Settings", gui: "View", language: "Language" },
    he: { home: "ראשי", schedule: "מערכת", homework: "שיעורי בית", messages: "הודעות", grades: "ציונים", events: "אירועים", today: "מערכת להיום", classic: "WebTop רגיל", beta: "New GUI beta test", loading: "טוען…", empty: "אין עדיין נתונים", error: "הטעינה נכשלה", openClassic: "פתיחה ב-WebTop הרגיל", settings: "הגדרות", gui: "תצוגה", language: "שפה" }
  };

  var state = { lang: "ru", view: "home", data: null, status: "loading", glass: false, wallpaper: "" };
  var params = new URLSearchParams(location.search);
  if (params.get("lang") && I18N[params.get("lang")]) state.lang = params.get("lang");
  if (params.get("glass") === "1") state.glass = true;

  function t(key) { return (I18N[state.lang] || I18N.en)[key] || key; }
  function post(message) {
    if (window.chrome && window.chrome.webview) window.chrome.webview.postMessage(message);
    else if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.webtop) window.webkit.messageHandlers.webtop.postMessage(JSON.stringify(message));
  }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) { node.textContent = text; node.setAttribute("dir", "auto"); }
    return node;
  }

  function applyChrome() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === "he" ? "rtl" : "ltr";
    document.getElementById("betaBadge").textContent = t("beta");
    document.getElementById("classicBtn").textContent = t("classic");
    document.getElementById("viewport").classList.toggle("glass", state.glass);
    if (state.wallpaper) document.getElementById("viewport").style.backgroundImage = "url(" + JSON.stringify(state.wallpaper) + ")";
  }

  function nav() {
    var box = document.getElementById("nav");
    box.textContent = "";
    [["home", "home"], ["schedule", "schedule"], ["homework", "homework"], ["messages", "messages"], ["grades", "grades"], ["events", "events"]].forEach(function (pair) {
      var btn = el("button", "wt-nav-item" + (state.view === pair[0] ? " active" : ""), t(pair[1]));
      btn.type = "button";
      btn.addEventListener("click", function () { state.view = pair[0]; render(); });
      if (pair[0] === "messages" && state.data && state.data.messages) {
        var unread = state.data.messages.filter(function (m) { return m.unread; }).length;
        if (unread) btn.appendChild(el("span", "wt-nav-count", String(unread)));
      }
      box.appendChild(btn);
    });
  }

  function card(title, rows, kind) {
    var box = el("section", "wt-card");
    box.appendChild(el("div", "wt-card-title", title));
    if (state.status === "loading") { box.appendChild(el("div", "muted", t("loading"))); return box; }
    if (state.status === "error") {
      box.appendChild(el("div", "muted", t("error")));
      var open = el("button", "classic-btn", t("openClassic"));
      open.type = "button";
      open.addEventListener("click", function () { post({ type: "classic" }); });
      box.appendChild(open);
      return box;
    }
    if (!rows || !rows.length) { box.appendChild(el("div", "muted", t("empty"))); return box; }
    rows.slice(0, 8).forEach(function (row) {
      if (kind === "messages") {
        var msg = el("div", "wt-msg");
        msg.appendChild(el("div", "wt-msg-from", row.from || ""));
        msg.appendChild(el("div", "wt-msg-text", row.subject || ""));
        msg.addEventListener("click", function () { post({ type: "readMessage", id: row.id }); });
        box.appendChild(msg);
      } else {
        var line = el("div", "wt-row");
        var left = el("div");
        if (row.time) left.appendChild(el("span", "wt-time", row.time));
        left.appendChild(el("span", "", row.subject || row.title || row.text || ""));
        line.appendChild(left);
        line.appendChild(el("span", "wt-room", row.room || row.due || row.grade || row.when || ""));
        box.appendChild(line);
      }
    });
    return box;
  }

  function render() {
    applyChrome();
    nav();
    var main = document.getElementById("main");
    main.textContent = "";
    var data = state.data || {};
    var student = data.student || {};
    var name = ((student.firstName || "") + " " + (student.lastName || "")).trim();
    document.getElementById("who").textContent = name + (student.classLabel ? " · " + student.classLabel : "");
    document.getElementById("avatar").textContent = name ? name.slice(0, 1) : "";
    document.getElementById("school").textContent = student.school || "";
    if (state.view === "home") {
      main.appendChild(card(t("today"), data.schedule, "schedule"));
      main.appendChild(card(t("homework"), data.homework, "homework"));
      main.appendChild(card(t("messages"), data.messages, "messages"));
      main.appendChild(card(t("events"), data.events, "events"));
    } else if (state.view === "schedule") main.appendChild(card(t("schedule"), data.schedule, "schedule"));
    else if (state.view === "homework") main.appendChild(card(t("homework"), data.homework, "homework"));
    else if (state.view === "messages") main.appendChild(card(t("messages"), data.messages, "messages"));
    else if (state.view === "grades") main.appendChild(card(t("grades"), data.grades, "grades"));
    else main.appendChild(card(t("events"), data.events, "events"));
  }

  window.__wtnBetaApply = function (payload) {
    payload = payload || {};
    if (payload.lang && I18N[payload.lang]) state.lang = payload.lang;
    state.glass = !!payload.glass;
    state.wallpaper = payload.wallpaper || "";
    state.status = payload.status || "ready";
    state.data = payload.data || null;
    render();
  };

  document.getElementById("classicBtn").addEventListener("click", function () { post({ type: "classic" }); });
  document.getElementById("logoBtn").addEventListener("click", function () {
    var panel = document.getElementById("settingsPanel");
    panel.hidden = !panel.hidden;
    panel.textContent = "";
    panel.appendChild(el("div", "", t("settings")));
    var classic = el("button", "classic-btn", t("classic"));
    classic.type = "button";
    classic.addEventListener("click", function () { post({ type: "classic" }); });
    panel.appendChild(classic);
    ["ru", "en", "he"].forEach(function (lang) {
      var btn = el("button", "classic-btn", lang);
      btn.type = "button";
      btn.addEventListener("click", function () { state.lang = lang; post({ type: "lang", lang: lang }); render(); });
      panel.appendChild(btn);
    });
  });

  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", function (event) {
      var data = event.data;
      if (typeof data === "string") { try { data = JSON.parse(data); } catch (e) { return; } }
      if (data && data.type === "betaState") window.__wtnBetaApply(data);
    });
  }

  render();
  post({ type: "betaReady" });
})();
