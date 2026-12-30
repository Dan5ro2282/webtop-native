(function () {
  var beta = window.__wtnBeta;
  if (!beta) return;
  var state = beta.state;
  var pending = {};
  var busy = false;
  var openGroups = { schedule: true, attendance: true, grades: true };
  var cache = {};

  var TEXT = {
    ru: { dashboard: "Концентрация информации", mail: "Почтовый ящик", assignments: "Задания и домашняя работа", lessons: "Расписание и уроки", hours: "Количество часов и изменения", topics: "Темы урока и домашних заданий", attend: "События и посещаемость", lessonEvents: "Мероприятия на уроке", outEvents: "Внеклассные мероприятия", assess: "Оценки и аттестация", current: "Текущие оценки", final: "Конечная годовая оценка и оценки в аттестате", components: "Компоненты оценки", alerts: "Предупреждения", inbox: "Входящие", sent: "Отправленные", drafts: "Черновики", deleted: "Удалённые", search: "Поиск", unread: "Непрочитанные", compose: "Написать", reply: "Ответить", replyAll: "Ответить всем", forward: "Переслать", send: "Отправить", draft: "Сохранить черновик", remove: "Удалить", recover: "Восстановить", markRead: "Прочитано", markUnread: "Не прочитано", justify: "Запросить оправдание", requests: "Запросы", cancel: "Отменить", done: "Сделано", classicPage: "Открыть эту страницу в обычном WebTop", denied: "Школа не разрешает это действие.", remarkNeed: "Нужен текст или файл.", confirmDelete: "Удалить это сообщение?" },
    en: { dashboard: "Dashboard", mail: "Mail", assignments: "Assignments and homework", lessons: "Schedule and lessons", hours: "Hours and changes", topics: "Lesson topics and homework", attend: "Events and attendance", lessonEvents: "Lesson events", outEvents: "Out-of-class events", assess: "Grades and assessment", current: "Current grades", final: "Final and matriculation grades", components: "Grade components", alerts: "Notifications", inbox: "Inbox", sent: "Sent", drafts: "Drafts", deleted: "Deleted", search: "Search", unread: "Unread", compose: "Compose", reply: "Reply", replyAll: "Reply all", forward: "Forward", send: "Send", draft: "Save draft", remove: "Delete", recover: "Recover", markRead: "Mark read", markUnread: "Mark unread", justify: "Request justification", requests: "Requests", cancel: "Cancel", done: "Done", classicPage: "Open this page in classic WebTop", denied: "The school does not allow this action.", remarkNeed: "Add a remark or a file.", confirmDelete: "Delete this message?" },
    he: { dashboard: "ריכוז מידע", mail: "תיבת הודעות", assignments: "מטלות ושיעורי בית", lessons: "מערכת ושיעורים", hours: "שעות ושינויים", topics: "נושאי שיעור ושיעורי בית", attend: "אירועים ונוכחות", lessonEvents: "אירועי שיעור", outEvents: "אירועים מחוץ לשיעור", assess: "ציונים והערכה", current: "ציונים שוטפים", final: "ציון שנתי ובגרות", components: "מרכיבי הערכה", alerts: "התראות", inbox: "נכנס", sent: "נשלח", drafts: "טיוטות", deleted: "נמחקו", search: "חיפוש", unread: "לא נקראו", compose: "כתיבה", reply: "תשובה", replyAll: "תשובה לכולם", forward: "העברה", send: "שליחה", draft: "שמירת טיוטה", remove: "מחיקה", recover: "שחזור", markRead: "סומן כנקרא", markUnread: "סומן כלא נקרא", justify: "בקשת הצדקה", requests: "בקשות", cancel: "ביטול", done: "בוצע", classicPage: "פתיחת הדף ב-WebTop הרגיל", denied: "בית הספר לא מאפשר פעולה זו.", remarkNeed: "יש להוסיף הערה או קובץ.", confirmDelete: "למחוק את ההודעה?" }
  };

  function tx(key) { return (TEXT[state.lang] || TEXT.en)[key] || beta.t(key); }
  function el(tag, cls, text) { return beta.el(tag, cls, text); }

  function call(path, body, extra) {
    return new Promise(function (resolve) {
      var reqId = "b" + Date.now() + Math.random().toString(16).slice(2);
      pending[reqId] = resolve;
      var message = Object.assign({ type: "apiBridge", reqId: reqId, path: path, body: body || {} }, extra || {});
      beta.post(message);
      setTimeout(function () {
        if (!pending[reqId]) return;
        delete pending[reqId];
        resolve({ status: 0, payload: null });
      }, 25000);
    });
  }

  window.__wtnBetaBridgeResult = function (message) {
    var wait = pending[message.reqId];
    if (!wait) return;
    delete pending[message.reqId];
    wait(message);
  };

  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", function (event) {
      var data = event.data;
      if (typeof data === "string") { try { data = JSON.parse(data); } catch (e) { return; } }
      if (data && data.type === "apiBridgeResult") window.__wtnBetaBridgeResult(data);
    });
  }

  function dataOf(result) {
    var payload = result && result.payload;
    if (!payload || payload.status === false) return null;
    return payload.data !== undefined ? payload.data : payload;
  }

  function classicButton(path) {
    var btn = el("button", "classic-btn", tx("classicPage"));
    btn.type = "button";
    btn.addEventListener("click", function () { beta.post({ type: "openClassic", path: path }); });
    return btn;
  }

  function failBox(path) {
    var box = el("div", "wt-card");
    box.appendChild(el("div", "meta", beta.t("error")));
    box.appendChild(classicButton(path));
    return box;
  }

  function student() { return (state.data && state.data.student) || {}; }

  function pupil(moduleID, periodID) {
    var s = student();
    return { studentID: s.id, studentName: ((s.lastName || "") + " " + (s.firstName || "")).trim(), classCode: s.classCode, classNum: s.classNum || s.classNumber, studyYear: s.studyYear, moduleID: moduleID, periodID: periodID || 0, viewType: 0, weekIndex: state.weekIndex || 0 };
  }

  var NAV = [
    { id: "dashboard", label: "dashboard" },
    { id: "mail", label: "mail" },
    { id: "assignments", label: "assignments" },
    { group: "schedule", label: "lessons", items: [{ id: "hours", label: "hours" }, { id: "topics", label: "topics", module: "lessonSubjectHomework" }] },
    { group: "attendance", label: "attend", items: [{ id: "lessonEvents", label: "lessonEvents", module: "lessonEvents" }, { id: "outEvents", label: "outEvents", module: "eventsOutsideClass" }] },
    { group: "grades", label: "assess", items: [{ id: "current", label: "current", module: "grades" }, { id: "final", label: "final", module: "matriculationGrades" }, { id: "components", label: "components", module: "evaluationComponent" }] },
    { id: "alerts", label: "alerts" }
  ];

  function moduleOn(name) {
    var list = state.modules;
    if (!list || !list.length || !name) return true;
    return list.some(function (row) { return row.universalTitle === name; });
  }

  window.__wtnRenderNav = function () {
    var box = document.getElementById("nav");
    box.textContent = "";
    NAV.forEach(function (item) {
      if (item.group) {
        var group = el("button", "wt-nav-group", tx(item.label));
        group.type = "button";
        group.addEventListener("click", function () { openGroups[item.group] = !openGroups[item.group]; beta.render(); });
        box.appendChild(group);
        if (!openGroups[item.group]) return;
        item.items.forEach(function (sub) {
          if (!moduleOn(sub.module)) return;
          box.appendChild(navButton(sub.id, tx(sub.label), true));
        });
        return;
      }
      var btn = navButton(item.id, tx(item.label), false);
      if (item.id === "alerts" && state.unreadAlerts) btn.appendChild(el("span", "wt-nav-count", String(state.unreadAlerts)));
      box.appendChild(btn);
    });
  };

  function navButton(id, label, sub) {
    var btn = el("button", "wt-nav-item" + (sub ? " wt-nav-sub" : "") + (state.view === id ? " active" : ""), label);
    btn.type = "button";
    btn.addEventListener("click", function () { state.view = id; state.message = null; beta.render(); });
    return btn;
  }

  function sanitize(html) {
    var box = document.createElement("div");
    box.innerHTML = String(html || "");
    box.querySelectorAll("script,iframe,object,embed,link,style").forEach(function (node) { node.remove(); });
    box.querySelectorAll("*").forEach(function (node) {
      Array.prototype.slice.call(node.attributes).forEach(function (attr) {
        var name = attr.name.toLowerCase();
        if (name.indexOf("on") === 0 || name === "style") node.removeAttribute(attr.name);
        if (name === "href" && !/^https?:/i.test(attr.value)) node.removeAttribute("href");
      });
    });
    return box.innerHTML;
  }

  function load(view) {
    if (cache[view]) return Promise.resolve(cache[view]);
    var s = student();
    var task;
    if (view === "mail") task = call("/server/api/messageBox/GetMessagesInbox", { PageId: state.page || 1, LabelId: state.labelId || 0, HasRead: state.unreadOnly ? false : null, SearchQuery: state.query || "" });
    else if (view === "assignments") task = call("/server/api/assignmentsHomework/GetByDue", { id: s.id, year: 0, previousLogin: null });
    else if (view === "hours") task = call("/server/api/shotef/ChangesAndMessagesData", { institutionCode: s.institutionCode, selectedValue: s.classCode + "|" + (s.classNum || 0), typeView: 1, todayOnly: false, startWeek: true });
    else if (view === "topics") task = call("/server/api/PupilCard/GetPupilLessonsAndHomework", pupil(11, 0));
    else if (view === "lessonEvents") task = call("/server/api/PupilCard/GetPupilDiciplineEvents", pupil(4, state.periodID || 0));
    else if (view === "outEvents") task = call("/server/api/PupilCard/GetOutClassDiciplines", pupil(5, state.periodID || 0));
    else if (view === "current") task = call("/server/api/PupilCard/GetPupilGrades", pupil(6, state.periodID || 0));
    else if (view === "final") task = call("/server/api/PupilCard/GetPupilPeriodGrades", pupil(8, state.periodID || 0));
    else if (view === "components") task = call("/server/api/PupilCard/GetPupilEvaluationList", pupil(9, state.periodID || 0));
    else if (view === "alerts") task = call("/server/api/Notification/GetNotificationList", { id: s.id });
    else task = Promise.resolve({ status: 200, payload: { status: true, data: state.data } });
    return task.then(function (result) {
      var data = dataOf(result);
      if (data != null) cache[view] = data;
      return data;
    });
  }

  var PATHS = { dashboard: "/dashboard", mail: "/Messages", assignments: "/Assignments", hours: "/Timetable_Changes", topics: "/Student_Card", lessonEvents: "/Student_Card", outEvents: "/Student_Card", current: "/Student_Card", final: "/Student_Card", components: "/Student_Card", alerts: "/notification" };

  window.__wtnRenderSection = function (main) {
    main.classList.add("section");
    var view = state.view;
    if (state.sectionPreview && state.sectionPreview[view]) {
      paint(main, view, state.sectionPreview[view]);
      return;
    }
    main.appendChild(el("div", "meta", beta.t("loading")));
    load(view).then(function (data) {
      if (state.view !== view) return;
      main.textContent = "";
      if (data == null) main.appendChild(failBox(PATHS[view] || "/"));
      else paint(main, view, data);
    });
  };

  function paint(main, view, data) {
    if (view === "mail") paintMail(main, data);
    else if (view === "assignments") paintAssignments(main, data);
    else if (view === "lessonEvents") paintEvents(main, data);
    else if (view === "alerts") paintAlerts(main, data);
    else paintList(main, view, data);
  }

  function paintList(main, view, data) {
    var rows = Array.isArray(data) ? data : (data.items || data.events || data.grades || data.changes || data.evaluations || []);
    var card = el("section", "wt-card");
    card.appendChild(el("div", "wt-card-title", tx(view)));
    if (!rows.length) card.appendChild(el("div", "meta", beta.t("empty")));
    rows.slice(0, 40).forEach(function (row) {
      var item = el("div", "hw");
      item.appendChild(el("div", "", row.subject || row.subject_name || row.subjectName || row.title || row.content || row.examFullName || row.text || ""));
      item.appendChild(el("div", "meta", row.date || row.eventDate || row.lessonDate || row.grade || row.final_grade || ""));
      card.appendChild(item);
    });
    main.appendChild(card);
  }

  function paintMail(main, rows) {
    var bar = el("div", "wt-card");
    ["inbox", "sent", "drafts", "deleted"].forEach(function (folder) {
      var btn = el("button", "ghost", tx(folder));
      btn.type = "button";
      btn.addEventListener("click", function () { state.folder = folder; cache.mail = null; beta.render(); });
      bar.appendChild(btn);
    });
    var search = document.createElement("input");
    search.placeholder = tx("search");
    search.value = state.query || "";
    search.addEventListener("change", function () { state.query = search.value; cache.mail = null; beta.render(); });
    var unread = el("button", "ghost", tx("unread"));
    unread.type = "button";
    unread.addEventListener("click", function () { state.unreadOnly = !state.unreadOnly; cache.mail = null; beta.render(); });
    var compose = el("button", "classic-btn", tx("compose"));
    compose.type = "button";
    compose.addEventListener("click", function () { openCompose(null); });
    var prev = el("button", "ghost", beta.t("prev"));
    var next = el("button", "ghost", beta.t("next"));
    prev.type = "button"; next.type = "button";
    prev.addEventListener("click", function () { state.page = Math.max(1, (state.page || 1) - 1); cache.mail = null; beta.render(); });
    next.addEventListener("click", function () { state.page = (state.page || 1) + 1; cache.mail = null; beta.render(); });
    bar.appendChild(search); bar.appendChild(unread); bar.appendChild(compose); bar.appendChild(prev); bar.appendChild(next);
    main.appendChild(bar);
    var list = el("section", "wt-card");
    (Array.isArray(rows) ? rows : []).forEach(function (row) {
      var item = el("button", "msg");
      item.type = "button";
      item.appendChild(el("div", "", ((row.student_L_name || "") + " " + (row.student_F_name || "")).trim() || row.subject || ""));
      item.appendChild(el("div", "meta", row.subject || ""));
      item.addEventListener("click", function () { openMessage(row); });
      list.appendChild(item);
    });
    main.appendChild(list);
  }

  function openMessage(row) {
    call("/server/api/messageBox/GetMessagesInboxData", { MessageId: row.messageId, FilterId: 0, IsInbox: true, hasRead: null }).then(function (result) {
      var data = dataOf(result) || {};
      var message = data.messageData || {};
      var main = document.getElementById("main");
      main.textContent = "";
      var card = el("section", "wt-card");
      card.appendChild(el("div", "wt-card-title", message.subject || row.subject || ""));
      var body = el("div", "msg-html");
      body.innerHTML = sanitize(message.messageContent || "");
      card.appendChild(body);
      (message.filesList || []).forEach(function (file) {
        var link = el("button", "ghost", file.fileName || "file");
        link.type = "button";
        link.addEventListener("click", function () { download(file.fileKey, file.fileName); });
        card.appendChild(link);
      });
      [["reply", true, false], ["replyAll", true, true], ["forward", false, false]].forEach(function (action) {
        var btn = el("button", "ghost", tx(action[0]));
        btn.type = "button";
        btn.addEventListener("click", function () { startReply(row, action[1], action[2]); });
        card.appendChild(btn);
      });
      var del = el("button", "ghost", tx("remove"));
      del.type = "button";
      del.addEventListener("click", function () {
        if (!window.confirm(tx("confirmDelete"))) return;
        write("/server/api/messageBox/DeleteMessages", { ChangeType: "inbox", MessageList: [row.messageId] });
      });
      card.appendChild(del);
      main.appendChild(card);
    });
  }

  function startReply(row, reply, all) {
    call("/server/api/messageBox/ReplyAndForwardMessage", { MessageId: row.messageId, MessageType: "Inbox", IsReplay: reply, ToAll: all, FolderId: 0, fromInbox: 1 }).then(function (result) {
      var data = dataOf(result) || {};
      if (reply && data.IsAllowdToReplay === false) {
        window.alert(tx("denied"));
        return;
      }
      openCompose({ reply: reply, forward: !reply, senderId: (data.messageData && data.messageData.senderId) || "", recipients: data.recipients || [], subject: row.subject || "" });
    });
  }

  function openCompose(seed) {
    seed = seed || {};
    var dialog = el("div", "dialog");
    dialog.id = "composeDialog";
    var subject = document.createElement("input");
    subject.value = seed.subject || "";
    var content = document.createElement("textarea");
    var search = document.createElement("input");
    search.placeholder = tx("search");
    var picked = seed.recipients ? seed.recipients.slice() : [];
    var chosen = el("div", "meta", picked.map(function (row) { return ((row.firstName || "") + " " + (row.lastName || "")).trim(); }).join(", "));
    search.addEventListener("change", function () {
      if (search.value.length < 2) return;
      call("/server/api/messageBox/RecipientsAutoComplete", { SearchQuery: search.value, IsManual: false, UserType: null, searchParentName: false }).then(function (result) {
        var rows = dataOf(result) || [];
        if (rows[0]) { picked.push(rows[0]); chosen.textContent = picked.map(function (row) { return ((row.firstName || "") + " " + (row.lastName || "")).trim(); }).join(", "); }
      });
    });
    var file = document.createElement("input");
    file.type = "file";
    dialog.appendChild(search);
    dialog.appendChild(chosen);
    dialog.appendChild(subject);
    dialog.appendChild(content);
    dialog.appendChild(file);
    var send = el("button", "classic-btn", tx("send"));
    send.type = "button";
    send.addEventListener("click", function () { submitMessage(false, subject.value, content.value, picked, file, seed, dialog); });
    var draft = el("button", "ghost", tx("draft"));
    draft.type = "button";
    draft.addEventListener("click", function () { submitMessage(true, subject.value, content.value, picked, file, seed, dialog); });
    dialog.appendChild(send);
    dialog.appendChild(draft);
    document.body.appendChild(dialog);
  }

  function encodeRecipients(rows) {
    var json = JSON.stringify(rows.map(function (row) {
      return { mailType: row.mailType || row.type, lastName: row.lastName || "", firstName: row.firstName || "", type: row.type || row.mailType, itemId: row.itemId, userImageToken: row.userImageToken || "", avatarId: row.avatarId || "", item: null };
    }));
    return btoa(unescape(encodeURIComponent(json)));
  }

  function submitMessage(draft, subject, content, recipients, fileInput, seed, dialog) {
    if (busy) return;
    busy = true;
    var fields = [
      { name: "Subject", value: subject },
      { name: "content", value: content },
      { name: "draftMessageId", value: "" },
      { name: "hiddenRecipients", value: "0" },
      { name: "recipients", value: encodeRecipients(recipients) },
      { name: "sceduleDate", value: "" },
      { name: "typeId", value: "1" },
      { name: "signData", value: "{}" },
      { name: "SenderId", value: seed.senderId || "" },
      { name: "SendToMail", value: "0" },
      { name: "blockMessage", value: "0" }
    ];
    if (!draft) {
      fields.push({ name: "newSenderName", value: "" });
      fields.push({ name: "IsReplay", value: seed.reply ? "1" : "0" });
      fields.push({ name: "IsForward", value: seed.forward ? "1" : "0" });
      fields.push({ name: "isPopup", value: "0" });
    }
    readFile(fileInput).then(function (file) {
      if (file) fields.push(file);
      return call(draft ? "/server/api/messageBox/SaveDraft" : "/server/api/messageBox/SendMessage", {}, { kind: "multipart", fields: fields });
    }).then(function (result) {
      busy = false;
      var payload = result && result.payload;
      if (payload && payload.status && payload.data) dialog.remove();
      else window.alert(beta.t("error"));
    }).catch(function () { busy = false; });
  }

  function readFile(input) {
    var file = input && input.files && input.files[0];
    if (!file) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || "");
        resolve({ name: "file1", fileName: file.name, mime: file.type, fileBase64: text.split(",")[1] || "" });
      };
      reader.readAsDataURL(file);
    });
  }

  function write(path, body) {
    if (busy) return;
    busy = true;
    call(path, body).then(function (result) {
      busy = false;
      var payload = result && result.payload;
      if (!payload || payload.status === false) window.alert(beta.t("error"));
      else { cache = {}; beta.render(); }
    });
  }

  function download(token, name) {
    call("/server/api/stream/GetFile?token=" + encodeURIComponent(token || ""), {}, { method: "GET", kind: "download" }).then(function (result) {
      var payload = result && result.payload;
      if (!payload || !payload.fileBase64) return;
      var link = document.createElement("a");
      link.href = "data:" + (payload.mime || "application/octet-stream") + ";base64," + payload.fileBase64;
      link.download = name || "file";
      link.click();
    });
  }

  function paintAssignments(main, data) {
    var card = el("section", "wt-card");
    (data.items || []).forEach(function (row) {
      var item = el("div", "hw");
      item.appendChild(el("div", "", (row.subjectName || "") + " · " + (row.text || "")));
      var btn = el("button", "ghost", tx("done"));
      btn.type = "button";
      btn.disabled = !!row.readOnly;
      btn.addEventListener("click", function () {
        write("/server/api/assignmentsHomework/SetDone", { id: student().id, year: 0, historyId: row.id, isDone: !row.isDone });
      });
      item.appendChild(btn);
      card.appendChild(item);
    });
    main.appendChild(card);
  }

  function paintEvents(main, data) {
    var can = data.canRequestJustification === true;
    var bar = el("div", "wt-card");
    if (can) {
      var add = el("button", "classic-btn", tx("justify"));
      add.type = "button";
      add.addEventListener("click", function () { openJustify(data, null); });
      var list = el("button", "ghost", tx("requests"));
      list.type = "button";
      list.addEventListener("click", showRequests);
      bar.appendChild(add); bar.appendChild(list);
    } else {
      bar.appendChild(el("div", "meta", tx("denied")));
    }
    main.appendChild(bar);
    var card = el("section", "wt-card");
    (data.diciplineEvents || []).forEach(function (row) {
      var item = el("div", "hw");
      item.appendChild(el("div", "", (row.eventType || "") + " · " + (row.subjectName || "")));
      item.appendChild(el("div", "meta", row.eventDate || ""));
      if (can && row.allowJustification && !row.isJustified && !row.notJustified && !row.isRequestJustification) {
        var btn = el("button", "ghost", tx("justify"));
        btn.type = "button";
        btn.addEventListener("click", function () { openJustify(data, row); });
        item.appendChild(btn);
      }
      card.appendChild(item);
    });
    main.appendChild(card);
  }

  function openJustify(data, row) {
    var dialog = el("div", "dialog");
    dialog.id = "justifyDialog";
    var start = document.createElement("input");
    start.type = "date";
    start.value = ((row && row.eventDate) || "").slice(0, 10);
    var end = document.createElement("input");
    end.type = "date";
    end.value = start.value;
    var remark = document.createElement("textarea");
    var file = document.createElement("input");
    file.type = "file";
    dialog.appendChild(start); dialog.appendChild(end); dialog.appendChild(remark); dialog.appendChild(file);
    var send = el("button", "classic-btn", tx("justify"));
    send.type = "button";
    send.addEventListener("click", function () {
      if (start.value > end.value) { window.alert(tx("remarkNeed")); return; }
      if (!remark.value && !(file.files && file.files[0])) { window.alert(tx("remarkNeed")); return; }
      if (busy) return;
      busy = true;
      var type = (data.eventsTypes || [])[0] || {};
      var fields = [
        { name: "StudentID", value: student().id },
        { name: "StudyYear", value: String(student().studyYear || "") },
        { name: "StudyGroupID", value: row && row.studyGroupID != null ? String(row.studyGroupID) : "0" },
        { name: "IsPrivate", value: "false" },
        { name: "StartDate", value: start.value },
        { name: "EndDate", value: end.value },
        { name: "StartHour", value: String((row && row.hourNum) || 1) },
        { name: "EndHour", value: String((row && row.hourNum) || 1) },
        { name: "EventId", value: String((row && row.eventCode) || type.id || "") },
        { name: "EventName", value: (row && row.eventType) || type.name || "" },
        { name: "Remark", value: remark.value }
      ];
      readFile(file).then(function (picked) {
        if (picked) { picked.name = "file1"; fields.push(picked); }
        return call("/server/api/PupilCard/RequestJustification", {}, { kind: "multipart", fields: fields });
      }).then(function (result) {
        busy = false;
        var payload = result && result.payload;
        if (payload && payload.status) dialog.remove();
        else window.alert(beta.t("error"));
      }).catch(function () { busy = false; });
    });
    dialog.appendChild(send);
    document.body.appendChild(dialog);
  }

  function showRequests() {
    call("/server/api/PupilCard/GetPupilJustificationRequestList", pupil(4, 0)).then(function (result) {
      var rows = dataOf(result) || [];
      var main = document.getElementById("main");
      var card = el("section", "wt-card");
      rows.forEach(function (row) {
        var item = el("div", "hw");
        item.appendChild(el("div", "", (row.eventName || "") + " · " + (row.status || "")));
        var btn = el("button", "ghost", tx("cancel"));
        btn.type = "button";
        btn.addEventListener("click", function () {
          if (!window.confirm(tx("cancel"))) return;
          write("/server/api/PupilCard/CancelJustificationRequest", { StudentID: student().id, JustificationReqID: row.id });
        });
        item.appendChild(btn);
        card.appendChild(item);
      });
      main.appendChild(card);
    });
  }

  function paintAlerts(main, rows) {
    state.unreadAlerts = (rows || []).filter(function (row) { return !row.read_date; }).length;
    var card = el("section", "wt-card");
    (rows || []).forEach(function (row) {
      var item = el("button", "msg");
      item.type = "button";
      item.appendChild(el("div", "", row.message || ""));
      item.addEventListener("click", function () {
        write("/server/api/Notification/UpdateNotificationReadStatus", { isRead: true, notifiactionsList: [row.itemId] });
      });
      card.appendChild(item);
    });
    main.appendChild(card);
  }

  window.__wtnSectionCall = call;
  beta.render();
})();
