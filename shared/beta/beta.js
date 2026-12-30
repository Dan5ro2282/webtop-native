(function () {
  var I18N = {
    ru: { home: "Главная", schedule: "Расписание", homework: "Домашние задания", messages: "Сообщения", grades: "Оценки", events: "События", attendance: "Посещаемость", today: "Расписание на сегодня", classic: "Обычный WebTop", beta: "Бета нового вида", loading: "Загрузка…", empty: "Пока пусто", error: "Не удалось загрузить", openClassic: "Открыть в обычном WebTop", settings: "Настройки", refresh: "Обновить", updated: "Обновлено", prev: "Предыдущая неделя", next: "Следующая неделя", login: "Сначала войдите в WebTop", record: "Записывать карту API", saveMap: "Сохранить карту API", glass: "Стекло", opacity: "Прозрачность", custom: "Своё изображение", chooseImage: "Выбрать изображение", blur: "Размытие", notifications: "Уведомления", preview: "Прослушать", testNotify: "Проверить уведомление", tray: "Оставлять в трее", autoUpdate: "Проверять обновления автоматически", checkUpdates: "Проверить обновления", copyLog: "Скопировать журнал" },
    en: { home: "Home", schedule: "Schedule", homework: "Homework", messages: "Messages", grades: "Grades", events: "Events", attendance: "Attendance", today: "Today's schedule", classic: "Classic WebTop", beta: "New GUI beta", loading: "Loading…", empty: "Nothing here yet", error: "Could not load", openClassic: "Open in classic WebTop", settings: "Settings", refresh: "Refresh", updated: "Updated", prev: "Previous week", next: "Next week", login: "Sign in to WebTop first", record: "Record API map", saveMap: "Save API map", glass: "Glass", opacity: "Opacity", custom: "Custom image", chooseImage: "Choose image", blur: "Blur", notifications: "Notifications", preview: "Preview sound", testNotify: "Test notification", tray: "Keep running in tray", autoUpdate: "Check for updates automatically", checkUpdates: "Check for updates", copyLog: "Copy debug log" },
    he: { home: "ראשי", schedule: "מערכת", homework: "שיעורי בית", messages: "הודעות", grades: "ציונים", events: "אירועים", attendance: "נוכחות", today: "מערכת להיום", classic: "WebTop רגיל", beta: "בטא של התצוגה החדשה", loading: "טוען…", empty: "אין עדיין נתונים", error: "הטעינה נכשלה", openClassic: "פתיחה ב-WebTop הרגיל", settings: "הגדרות", refresh: "רענון", updated: "עודכן", prev: "שבוע קודם", next: "שבוע הבא", login: "קודם יש להיכנס ל-WebTop", record: "הקלטת מפת API", saveMap: "שמירת מפת API", glass: "זכוכית", opacity: "שקיפות", custom: "תמונה מותאמת", chooseImage: "בחירת תמונה", blur: "טשטוש", notifications: "התראות", preview: "השמעה", testNotify: "בדיקת התראה", tray: "השאר במגש", autoUpdate: "בדיקת עדכונים אוטומטית", checkUpdates: "בדיקת עדכונים", copyLog: "העתקת יומן" }
  };
  var days = { ru: ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri"], he: ["א", "ב", "ג", "ד", "ה", "ו"] };
  var state = { lang: "ru", view: "home", data: null, status: "loading", glass: false, wallpaper: "", opacity: 55, message: null };
  var params = new URLSearchParams(location.search);
  if (params.get("lang") && I18N[params.get("lang")]) state.lang = params.get("lang");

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
  function fmt(value) {
    if (!value) return "";
    var date = new Date(value);
    if (isNaN(date.getTime())) return value;
    return date.toLocaleDateString(state.lang === "he" ? "he-IL" : state.lang === "ru" ? "ru-RU" : "en-GB");
  }
  function fmtTime(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return value;
    return date.toLocaleString(state.lang === "he" ? "he-IL" : state.lang === "ru" ? "ru-RU" : "en-GB", { dateStyle: "short", timeStyle: "short" });
  }
  function todayLessons(rows) {
    var now = new Date();
    var iso = now.toISOString().slice(0, 10);
    var index = now.getDay() + 1;
    return (rows || []).filter(function (row) { return (row.date && row.date.slice(0, 10) === iso) || (!row.date && row.dayIndex === index); });
  }

  function applyChrome() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === "he" ? "rtl" : "ltr";
    document.getElementById("betaBadge").textContent = t("beta");
    document.getElementById("classicBtn").textContent = t("classic");
    document.getElementById("refreshBtn").textContent = t("refresh");
    var view = document.getElementById("viewport");
    view.classList.toggle("glass", state.glass);
    view.style.backgroundImage = state.wallpaper ? "url(" + JSON.stringify(state.wallpaper) + ")" : "";
    var alpha = Math.max(0.55, Math.min(0.92, (state.opacity || 55) / 100 + 0.2));
    document.querySelectorAll(".wt-card, .day, .wt-header, .wt-sidebar").forEach(function (node) {
      if (state.glass) node.style.background = "rgba(255,255,255," + alpha + ")";
      else node.style.background = "";
    });
  }

  function nav() {
    var box = document.getElementById("nav");
    box.textContent = "";
    ["home", "schedule", "homework", "messages", "grades", "events", "attendance"].forEach(function (name) {
      var btn = el("button", "wt-nav-item" + (state.view === name ? " active" : ""), t(name));
      btn.type = "button";
      btn.addEventListener("click", function () { state.view = name; state.message = null; render(); });
      box.appendChild(btn);
    });
  }

  function sectionState(ok) {
    if (state.status === "loading") return t("loading");
    if (state.status === "login") return t("login");
    if (state.status === "error" || ok === false) return t("error");
    return "";
  }

  function card(title, meta, body) {
    var box = el("section", "wt-card");
    var head = el("div", "wt-card-title");
    head.appendChild(el("span", "", title));
    head.appendChild(el("span", "", meta || ""));
    box.appendChild(head);
    box.appendChild(body);
    return box;
  }

  function openClassic() {
    var btn = el("button", "classic-btn", t("openClassic"));
    btn.type = "button";
    btn.addEventListener("click", function () { post({ type: "classic" }); });
    return btn;
  }

  function lessonNode(row) {
    var node = el("div", "lesson" + (row.changed ? " changed" : ""));
    var line = el("div");
    if (row.time) line.appendChild(el("span", "time-chip", String(row.time).split("-")[0]));
    line.appendChild(document.createTextNode(row.subject || ""));
    node.appendChild(line);
    node.appendChild(el("div", "meta", [row.teacher, row.room].filter(Boolean).join(" · ")));
    return node;
  }

  function renderHome(main, data) {
    var scheduleBody = el("div");
    var problem = sectionState(data.scheduleOk);
    if (problem) { scheduleBody.appendChild(el("div", "meta", problem)); scheduleBody.appendChild(openClassic()); }
    else {
      var today = (data.todaySchedule && data.todaySchedule.length) ? data.todaySchedule : todayLessons(data.schedule);
      if (!today.length) scheduleBody.appendChild(el("div", "meta", t("empty")));
      today.forEach(function (row) { scheduleBody.appendChild(lessonNode(row)); });
    }
    main.appendChild(card(t("today"), fmt(new Date().toISOString()), scheduleBody));

    var hw = el("div");
    problem = sectionState(data.homeworkOk);
    if (problem) { hw.appendChild(el("div", "meta", problem)); hw.appendChild(openClassic()); }
    else if (!(data.homework || []).length) hw.appendChild(el("div", "meta", t("empty")));
    (data.homework || []).slice(0, 6).forEach(function (row) {
      var item = el("div", "hw");
      item.appendChild(el("div", "", row.subject || ""));
      item.appendChild(el("div", "meta", row.text || ""));
      hw.appendChild(item);
    });
    main.appendChild(card(t("homework"), String((data.homework || []).length), hw));

    var msgs = el("div");
    problem = sectionState(data.messagesOk);
    if (problem) { msgs.appendChild(el("div", "meta", problem)); msgs.appendChild(openClassic()); }
    (data.messages || []).slice(0, 5).forEach(function (row) {
      var item = el("button", "msg");
      item.type = "button";
      item.className = "msg";
      item.appendChild(el("div", "", row.from || ""));
      item.appendChild(el("div", "meta", row.subject || ""));
      item.addEventListener("click", function () { post({ type: "readMessage", id: row.id }); });
      msgs.appendChild(item);
    });
    main.appendChild(card(t("messages"), "", msgs));

    var ev = el("div");
    problem = sectionState(data.eventsOk);
    if (problem) { ev.appendChild(el("div", "meta", problem)); ev.appendChild(openClassic()); }
    else if (!(data.events || []).length) ev.appendChild(el("div", "meta", t("empty")));
    (data.events || []).slice(0, 5).forEach(function (row) {
      var item = el("div", "hw");
      item.appendChild(el("div", "", row.title || ""));
      item.appendChild(el("div", "meta", fmt(row.when)));
      ev.appendChild(item);
    });
    main.appendChild(card(t("events"), "", ev));
  }

  function renderSchedule(main, data) {
    var bar = el("div", "wt-card week-nav");
    bar.appendChild(el("span", "meta", (data.weekStart || "") + " – " + (data.weekEnd || "")));
    var prev = el("button", "ghost", t("prev"));
    var next = el("button", "ghost", t("next"));
    prev.type = "button"; next.type = "button";
    prev.addEventListener("click", function () { post({ type: "week", delta: -1 }); });
    next.addEventListener("click", function () { post({ type: "week", delta: 1 }); });
    bar.appendChild(prev); bar.appendChild(next);
    main.appendChild(bar);
    var grid = el("div", "week");
    (days[state.lang] || days.en).forEach(function (label, index) {
      var col = el("div", "day");
      col.appendChild(el("div", "meta", label));
      (data.schedule || []).filter(function (row) { return Number(row.dayIndex) === index + 1; }).forEach(function (row) { col.appendChild(lessonNode(row)); });
      grid.appendChild(col);
    });
    main.appendChild(grid);
  }

  function render() {
    applyChrome();
    nav();
    var main = document.getElementById("main");
    main.textContent = "";
    var data = state.data || {};
    var student = data.student || {};
    var name = ((student.firstName || "") + " " + (student.lastName || "")).trim();
    var who = document.getElementById("who");
    who.textContent = name;
    if (student.classLabel) {
      who.appendChild(document.createTextNode(" · "));
      var label = document.createElement("bdi");
      label.textContent = student.classLabel;
      who.appendChild(label);
    }
    document.getElementById("avatar").textContent = name ? name.slice(0, 1) : "";
    document.getElementById("school").textContent = student.school || "";
    document.getElementById("updated").textContent = data.updated ? t("updated") + " " + fmtTime(data.updated) : "";
    if (state.message) {
      var detail = el("section", "wt-card detail");
      detail.appendChild(el("div", "wt-card-title", state.message.subject || ""));
      detail.appendChild(el("div", "", state.message.body || ""));
      main.appendChild(detail);
      return;
    }
    if (state.view === "home") renderHome(main, data);
    else if (state.view === "schedule") {
      var scheduleProblem = sectionState(data.scheduleOk);
      if (scheduleProblem) {
        var scheduleBox = el("div");
        scheduleBox.appendChild(el("div", "meta", scheduleProblem));
        scheduleBox.appendChild(openClassic());
        main.appendChild(card(t("schedule"), "", scheduleBox));
      } else renderSchedule(main, data);
    }
    else if (state.view === "grades") {
      var groups = {};
      (data.grades || []).forEach(function (row) { (groups[row.subject] = groups[row.subject] || []).push(row); });
      var gradesProblem = sectionState(data.gradesOk);
      if (gradesProblem || !Object.keys(groups).length) {
        var gradesBox = el("div");
        gradesBox.appendChild(el("div", "meta", gradesProblem || t("empty")));
        if (gradesProblem) gradesBox.appendChild(openClassic());
        main.appendChild(card(t("grades"), "", gradesBox));
      }
      Object.keys(groups).forEach(function (subject) {
        var body = el("div");
        groups[subject].forEach(function (row) {
          var item = el("div", "grade");
          item.appendChild(el("div", "", row.grade + (row.title ? " · " + row.title : "")));
          item.appendChild(el("div", "meta", fmt(row.date)));
          body.appendChild(item);
        });
        main.appendChild(card(subject, "", body));
      });
    } else {
      var key = state.view === "attendance" ? "attendance" : state.view;
      var body = el("div");
      var listProblem = sectionState(data[key + "Ok"]);
      if (listProblem) { body.appendChild(el("div", "meta", listProblem)); body.appendChild(openClassic()); }
      else if (!(data[key] || []).length && key !== "messages") body.appendChild(el("div", "meta", t("empty")));
      (data[key] || []).forEach(function (row) {
        var item = el("div", "hw");
        item.appendChild(el("div", "", row.subject || row.title || row.text || ""));
        item.appendChild(el("div", "meta", row.text || row.remark || fmt(row.when || row.due) || ""));
        body.appendChild(item);
      });
      main.appendChild(card(t(state.view), "", body));
    }
  }

  window.__wtnBetaApply = function (payload) {
    payload = payload || {};
    if (payload.lang && I18N[payload.lang]) state.lang = payload.lang;
    state.glass = !!payload.glass;
    state.wallpaper = payload.wallpaper || "";
    state.opacity = payload.opacity || 55;
    state.blur = !!payload.blur;
    state.notifications = payload.notifications !== false;
    state.tray = payload.tray !== false;
    state.autoUpdate = payload.autoUpdate !== false;
    state.sound = payload.sound || "notify";
    state.wallpaperName = payload.wallpaperName || "lagoon";
    state.recordApi = !!payload.recordApi;
    state.status = payload.status || "ready";
    state.data = payload.data || state.data;
    if (payload.type === "messageBody") {
      state.message = payload;
      state.view = "messages";
    }
    render();
  };

  document.getElementById("classicBtn").addEventListener("click", function () { post({ type: "classic" }); });
  document.getElementById("refreshBtn").addEventListener("click", function () { post({ type: "refresh" }); });
  function sendSettings(partial) {
    post(Object.assign({ type: "settings" }, partial));
  }

  function toggleRow(panel, label, on, change) {
    var row = el("label", "toggle");
    var input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !!on;
    input.addEventListener("change", function () { change(input.checked); });
    row.appendChild(document.createTextNode(label));
    row.appendChild(input);
    panel.appendChild(row);
  }

  document.getElementById("logoBtn").addEventListener("click", function () {
    var panel = document.getElementById("settingsPanel");
    panel.hidden = !panel.hidden;
    if (panel.hidden) return;
    panel.textContent = "";
    panel.appendChild(el("strong", "", t("settings")));
    toggleRow(panel, t("glass"), state.glass, function (on) { state.glass = on; sendSettings({ themeEnabled: on }); render(); });
    var wall = document.createElement("select");
    [["lagoon", "Lagoon"], ["dusk", "Dusk"], ["sand", "Sand"], ["night", "Night"], ["custom", t("custom")]].forEach(function (pair) {
      var option = document.createElement("option");
      option.value = pair[0];
      option.textContent = pair[1];
      wall.appendChild(option);
    });
    wall.value = state.wallpaperName || "lagoon";
    wall.addEventListener("change", function () { sendSettings({ wallpaper: wall.value, themeEnabled: true }); });
    panel.appendChild(wall);
    var image = el("button", "ghost", t("chooseImage"));
    image.type = "button";
    image.addEventListener("click", function () { post({ type: "chooseImage" }); });
    panel.appendChild(image);
    var opacityLabel = el("label", "field");
    opacityLabel.appendChild(document.createTextNode(t("opacity")));
    var opacity = document.createElement("input");
    opacity.type = "range";
    opacity.min = "30";
    opacity.max = "90";
    opacity.value = String(state.opacity || 55);
    opacity.setAttribute("aria-label", t("opacity"));
    opacity.addEventListener("change", function () { sendSettings({ opacity: Number(opacity.value) }); });
    opacityLabel.appendChild(opacity);
    panel.appendChild(opacityLabel);
    toggleRow(panel, t("blur"), state.blur, function (on) { sendSettings({ blurEnabled: on }); });
    toggleRow(panel, t("notifications"), state.notifications, function (on) { sendSettings({ notificationsEnabled: on }); });
    var sound = document.createElement("select");
    [["notify", "Notify"], ["ding", "Ding"], ["chimes", "Chimes"], ["silent", "Silent"]].forEach(function (pair) {
      var option = document.createElement("option");
      option.value = pair[0];
      option.textContent = pair[1];
      sound.appendChild(option);
    });
    sound.value = state.sound || "notify";
    sound.addEventListener("change", function () { sendSettings({ sound: sound.value }); });
    panel.appendChild(sound);
    var preview = el("button", "ghost", t("preview"));
    preview.type = "button";
    preview.addEventListener("click", function () { post({ type: "previewSound" }); });
    var test = el("button", "ghost", t("testNotify"));
    test.type = "button";
    test.addEventListener("click", function () { post({ type: "testNotify" }); });
    panel.appendChild(preview);
    panel.appendChild(test);
    if (!/Linux/i.test(navigator.userAgent)) {
      toggleRow(panel, t("tray"), state.tray, function (on) { sendSettings({ keepRunningInTray: on }); });
    }
    toggleRow(panel, t("autoUpdate"), state.autoUpdate, function (on) { sendSettings({ checkUpdatesAutomatically: on }); });
    var check = el("button", "ghost", t("checkUpdates"));
    check.type = "button";
    check.addEventListener("click", function () { post({ type: "checkUpdates" }); });
    var copy = el("button", "ghost", t("copyLog"));
    copy.type = "button";
    copy.addEventListener("click", function () { post({ type: "copyLog" }); });
    panel.appendChild(check);
    panel.appendChild(copy);
    [["ru", "Русский"], ["en", "English"], ["he", "עברית"]].forEach(function (pair) {
      var btn = el("button", "ghost", pair[1]);
      btn.type = "button";
      btn.addEventListener("click", function () { state.lang = pair[0]; post({ type: "lang", lang: pair[0] }); render(); });
      panel.appendChild(btn);
    });
    toggleRow(panel, t("record"), state.recordApi, function (on) { post({ type: "recordApi", enabled: on }); });
    var save = el("button", "ghost", t("saveMap"));
    save.type = "button";
    save.addEventListener("click", function () { post({ type: "saveApiMap" }); });
    var classic = el("button", "classic-btn", t("classic"));
    classic.type = "button";
    classic.addEventListener("click", function () { post({ type: "classic" }); });
    panel.appendChild(save);
    panel.appendChild(classic);
  });

  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", function (event) {
      var data = event.data;
      if (typeof data === "string") { try { data = JSON.parse(data); } catch (e) { return; } }
      if (data && (data.type === "betaState" || data.type === "messageBody")) window.__wtnBetaApply(data);
    });
  }
  window.addEventListener("keydown", function (event) {
    if (event.ctrlKey && event.shiftKey && event.code === "KeyB") {
      event.preventDefault();
      post({ type: "toggleBeta" });
    }
  });
  render();
  post({ type: "betaReady" });
})();
