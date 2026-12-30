(function () {
  var beta = window.__wtnBeta;
  if (!beta) return;
  var state = beta.state;
  var pending = {};
  var chunks = {};
  var busy = false;
  var openGroups = {};
  var cache = {};
  var navSeq = 0;
  var FILE_LIMIT = 5;
  var JUSTIFY_FILES = 3;

  var TEXT = {
    ru: {
      dashboard: "Концентрация информации", mail: "Почтовый ящик", assignments: "Задания и домашняя работа", lessons: "Расписание и уроки", hours: "Количество часов и изменения", topics: "Темы урока и домашних заданий", attend: "События и посещаемость", lessonEvents: "Мероприятия на уроке", outEvents: "Внеклассные мероприятия", assess: "Оценки и аттестация", current: "Текущие оценки", final: "Конечная годовая оценка и оценки в аттестате", components: "Компоненты оценки", alerts: "Предупреждения",
      inbox: "Входящие", sent: "Отправленные", drafts: "Черновики", deleted: "Удалённые", search: "Поиск", unread: "Непрочитанные", all: "Все", compose: "Написать", reply: "Ответить", replyAll: "Ответить всем", forward: "Переслать", send: "Отправить", draft: "Сохранить черновик", remove: "Удалить", recover: "Восстановить", markRead: "Прочитано", markUnread: "Не прочитано", justify: "Запросить оправдание", requests: "Запросы", cancel: "Отменить", close: "Закрыть", done: "Сделано", notDone: "Не сделано", classicPage: "Открыть эту страницу в обычном WebTop", denied: "Школа не разрешает это действие.", remarkNeed: "Нужен текст или файл.", confirmDelete: "Удалить это сообщение?",
      prevPage: "Предыдущая страница", nextPage: "Следующая страница", prevWeek: "Предыдущая неделя", nextWeek: "Следующая неделя", folders: "Папки", manageFolders: "Управление папками", newFolder: "Новая папка", rename: "Переименовать", move: "Переместить", mainFolder: "Основная папка", to: "Кому", subject: "Тема", body: "Текст", attach: "Вложить файл", recipientsNeed: "Выберите хотя бы одного получателя.", subjectNeed: "Укажите тему.", confirmSend: "Отправить сообщение", confirmJustify: "Отправить запрос на оправдание", confirm: "Подтвердить", back: "Назад",
      teachers: "Учителя", classmates: "Одноклассники", groups: "Группы", mailing: "Списки рассылки", classes: "Классы", pickRecipient: "Выберите получателя из списка", noResults: "Ничего не найдено",
      byDue: "По сроку", bySubject: "По предмету", files: "Файлы", details: "Подробности", due: "Срок", teacher: "Учитель", topic: "Тема урока", homework: "Домашнее задание", progress: "Выполнено",
      timetable: "Расписание", changes: "Изменения", exams: "Контрольные и события", cancelled: "Отменён", room: "Кабинет", hour: "Урок",
      semester: "Период", yearAll: "Весь год", date: "Дата", type: "Тип", grade: "Оценка", weight: "Вес", remark: "Замечание", status: "Статус",
      startDate: "Дата начала", endDate: "Дата окончания", startHour: "Урок начала", endHour: "Урок окончания", eventType: "Тип события", subject: "Предмет", pickMessage: "Выберите сообщение",
      justified: "Оправдано", unjustified: "Не оправдано", requested: "Запрос отправлен", rejected: "Запрос отклонён",
      periodGrades: "Оценки периода", matriculation: "Оценки в аттестате", weighted: "Средний", finalGrade: "Итоговая", assessment: "Оценка словами",
      magen: "Подача", bagrut: "Экзамен", locked: "Редактирование закрыто", unlocked: "Можно редактировать",
      markAllRead: "Отметить прочитанным", empty: "Пока пусто", loading: "Загрузка…", saved: "Файл сохранён", download: "Скачать", from: "От", when: "Когда"
    },
    en: {
      dashboard: "Dashboard", mail: "Mail", assignments: "Assignments and homework", lessons: "Schedule and lessons", hours: "Hours and changes", topics: "Lesson topics and homework", attend: "Events and attendance", lessonEvents: "Lesson events", outEvents: "Out-of-class events", assess: "Grades and assessment", current: "Current grades", final: "Final and matriculation grades", components: "Grade components", alerts: "Notifications",
      inbox: "Inbox", sent: "Sent", drafts: "Drafts", deleted: "Deleted", search: "Search", unread: "Unread", all: "All", compose: "Compose", reply: "Reply", replyAll: "Reply all", forward: "Forward", send: "Send", draft: "Save draft", remove: "Delete", recover: "Recover", markRead: "Mark read", markUnread: "Mark unread", justify: "Request justification", requests: "Requests", cancel: "Cancel", close: "Close", done: "Done", notDone: "Not done", classicPage: "Open this page in classic WebTop", denied: "The school does not allow this action.", remarkNeed: "Add a remark or a file.", confirmDelete: "Delete this message?",
      prevPage: "Previous page", nextPage: "Next page", prevWeek: "Previous week", nextWeek: "Next week", folders: "Folders", manageFolders: "Manage folders", newFolder: "New folder", rename: "Rename", move: "Move", mainFolder: "Main folder", to: "To", subject: "Subject", body: "Message", attach: "Attach file", recipientsNeed: "Choose at least one recipient.", subjectNeed: "Enter a subject.", confirmSend: "Send this message", confirmJustify: "Send this justification request", confirm: "Confirm", back: "Back",
      teachers: "Teachers", classmates: "Classmates", groups: "Groups", mailing: "Mailing lists", classes: "Classes", pickRecipient: "Choose a recipient from the list", noResults: "No matches",
      byDue: "By due date", bySubject: "By subject", files: "Files", details: "Details", due: "Due", teacher: "Teacher", topic: "Lesson topic", homework: "Homework", progress: "Done",
      timetable: "Timetable", changes: "Changes", exams: "Tests and events", cancelled: "Cancelled", room: "Room", hour: "Hour",
      semester: "Period", yearAll: "Full year", date: "Date", type: "Type", grade: "Grade", weight: "Weight", remark: "Remark", status: "Status",
      startDate: "Start date", endDate: "End date", startHour: "Start hour", endHour: "End hour", eventType: "Event type", subject: "Subject", pickMessage: "Select a message",
      justified: "Justified", unjustified: "Not justified", requested: "Request sent", rejected: "Request rejected",
      periodGrades: "Period grades", matriculation: "Matriculation grades", weighted: "Weighted", finalGrade: "Final", assessment: "Assessment",
      magen: "Submission", bagrut: "Exam", locked: "Editing is locked", unlocked: "Editing is open",
      markAllRead: "Mark read", empty: "Nothing here yet", loading: "Loading…", saved: "File saved", download: "Download", from: "From", when: "When"
    },
    he: {
      dashboard: "ריכוז מידע", mail: "תיבת הודעות", assignments: "מטלות ושיעורי בית", lessons: "מערכת ושיעורים", hours: "שעות ושינויים", topics: "נושאי שיעור ושיעורי בית", attend: "אירועים ונוכחות", lessonEvents: "אירועי שיעור", outEvents: "אירועים מחוץ לשיעור", assess: "ציונים והערכה", current: "ציונים שוטפים", final: "ציון שנתי ובגרות", components: "מרכיבי הערכה", alerts: "התראות",
      inbox: "נכנס", sent: "נשלח", drafts: "טיוטות", deleted: "נמחקו", search: "חיפוש", unread: "לא נקראו", all: "הכל", compose: "כתיבה", reply: "תשובה", replyAll: "תשובה לכולם", forward: "העברה", send: "שליחה", draft: "שמירת טיוטה", remove: "מחיקה", recover: "שחזור", markRead: "סומן כנקרא", markUnread: "סומן כלא נקרא", justify: "בקשת הצדקה", requests: "בקשות", cancel: "ביטול", close: "סגירה", done: "בוצע", notDone: "לא בוצע", classicPage: "פתיחת הדף ב-WebTop הרגיל", denied: "בית הספר לא מאפשר פעולה זו.", remarkNeed: "יש להוסיף הערה או קובץ.", confirmDelete: "למחוק את ההודעה?",
      prevPage: "העמוד הקודם", nextPage: "העמוד הבא", prevWeek: "השבוע הקודם", nextWeek: "השבוע הבא", folders: "תיקיות", manageFolders: "ניהול תיקיות", newFolder: "תיקייה חדשה", rename: "שינוי שם", move: "העברה", mainFolder: "תיקייה ראשית", to: "אל", subject: "נושא", body: "תוכן", attach: "צירוף קובץ", recipientsNeed: "יש לבחור לפחות נמען אחד.", subjectNeed: "יש להזין נושא.", confirmSend: "לשלוח את ההודעה", confirmJustify: "לשלוח את בקשת ההצדקה", confirm: "אישור", back: "חזרה",
      teachers: "מורים", classmates: "תלמידי הכיתה", groups: "קבוצות", mailing: "רשימות תפוצה", classes: "כיתות", pickRecipient: "בחרו נמען מהרשימה", noResults: "אין תוצאות",
      byDue: "לפי מועד", bySubject: "לפי מקצוע", files: "קבצים", details: "פרטים", due: "מועד", teacher: "מורה", topic: "נושא השיעור", homework: "שיעורי בית", progress: "בוצע",
      timetable: "מערכת", changes: "שינויים", exams: "מבחנים ואירועים", cancelled: "בוטל", room: "חדר", hour: "שיעור",
      semester: "מחצית", yearAll: "כל השנה", date: "תאריך", type: "סוג", grade: "ציון", weight: "משקל", remark: "הערה", status: "סטטוס",
      startDate: "תאריך התחלה", endDate: "תאריך סיום", startHour: "שיעור התחלה", endHour: "שיעור סיום", eventType: "סוג אירוע", subject: "מקצוע", pickMessage: "בחרו הודעה",
      justified: "מוצדק", unjustified: "לא מוצדק", requested: "הבקשה נשלחה", rejected: "הבקשה נדחתה",
      periodGrades: "ציוני תקופה", matriculation: "ציוני בגרות", weighted: "משוקלל", finalGrade: "סופי", assessment: "הערכה",
      magen: "מגן", bagrut: "בגרות", locked: "העריכה נעולה", unlocked: "ניתן לערוך",
      markAllRead: "סימון כנקרא", empty: "אין עדיין נתונים", loading: "טוען…", saved: "הקובץ נשמר", download: "הורדה", from: "מאת", when: "מתי"
    }
  };

  function tx(key) { return (TEXT[state.lang] || TEXT.en)[key] || beta.t(key) || key; }
  function el(tag, cls, text) { return beta.el(tag, cls, text); }
  function student() { return (state.data && state.data.student) || {}; }
  function divisions() { return state.divisions || (state.data && state.data.divisions) || []; }

  function postBridge(message) {
    var raw = JSON.stringify(message);
    if (raw.length < 48000) { beta.post(message); return; }
    var size = 32000;
    var total = Math.ceil(raw.length / size);
    for (var i = 0; i < total; i++) {
      beta.post({ type: "apiBridgeChunk", reqId: message.reqId, index: i, total: total, part: raw.slice(i * size, (i + 1) * size) });
    }
  }

  function call(path, body, extra) {
    return new Promise(function (resolve) {
      var reqId = "b" + Date.now() + Math.random().toString(16).slice(2);
      pending[reqId] = resolve;
      var message = Object.assign({ type: "apiBridge", reqId: reqId, path: path, body: body == null ? {} : body }, extra || {});
      postBridge(message);
      setTimeout(function () {
        if (!pending[reqId]) return;
        delete pending[reqId];
        resolve({ status: 0, payload: null, timeout: true });
      }, 25000);
    });
  }

  function acceptResult(message) {
    var wait = pending[message.reqId];
    if (!wait) return;
    delete pending[message.reqId];
    wait(message);
  }

  window.__wtnBetaBridgeResult = function (message) {
    if (!message) return;
    if (message.type === "apiBridgeResultChunk") {
      var bag = chunks[message.reqId] || (chunks[message.reqId] = { total: message.total, parts: [] });
      bag.parts[message.index] = message.part;
      if (bag.parts.filter(Boolean).length === bag.total) {
        delete chunks[message.reqId];
        try { acceptResult(JSON.parse(bag.parts.join(""))); } catch (e) { acceptResult({ reqId: message.reqId, status: 0, payload: null }); }
      }
      return;
    }
    acceptResult(message);
  };

  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", function (event) {
      var data = event.data;
      if (typeof data === "string") { try { data = JSON.parse(data); } catch (e) { return; } }
      if (data && (data.type === "apiBridgeResult" || data.type === "apiBridgeResultChunk")) window.__wtnBetaBridgeResult(data);
      if (data && data.type === "fileSaved") window.alert(tx("saved") + (data.path ? ": " + data.path : ""));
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
    var box = el("div", "wt-card error-box");
    box.appendChild(el("div", "meta", beta.t("error")));
    box.appendChild(classicButton(path));
    return box;
  }

  function emptyBox() { return el("div", "wt-card empty", tx("empty")); }
  function loadingBox() { return el("div", "loading", tx("loading")); }

  function pupil(moduleID, periodID) {
    var s = student();
    return {
      studentID: s.id,
      studentName: ((s.lastName || "") + " " + (s.firstName || "")).trim(),
      classCode: s.classCode,
      classNum: s.classNum || s.classNumber,
      studyYear: s.studyYear,
      moduleID: moduleID,
      periodID: periodID || 0,
      viewType: 0,
      weekIndex: state.weekIndex || 0,
      allYearsData: false,
      maxGradeOnly: false
    };
  }

  function fmt(value) { return beta.fmt ? beta.fmt(value) : String(value || ""); }
  function day(value) { return String(value || "").slice(0, 10); }

  function escapeHtml(text) {
    return String(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function textToHtml(text) {
    return escapeHtml(text).replace(/\r\n|\r|\n/g, "<br>");
  }

  function htmlToText(html) {
    var box = document.createElement("div");
    box.innerHTML = sanitize(html || "");
    return box.textContent || "";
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
    var view = state.view === "home" ? "dashboard" : state.view;
    NAV.forEach(function (item) {
      if (item.group) {
        var group = el("button", "wt-nav-group");
        group.type = "button";
        group.appendChild(el("span", "", tx(item.label)));
        group.appendChild(el("span", "chev", openGroups[item.group] ? "▾" : "▸"));
        group.addEventListener("click", function () { openGroups[item.group] = !openGroups[item.group]; beta.render(); });
        box.appendChild(group);
        if (!openGroups[item.group]) return;
        item.items.forEach(function (sub) {
          if (!moduleOn(sub.module)) return;
          box.appendChild(navButton(sub.id, tx(sub.label), true, view));
        });
        return;
      }
      var btn = navButton(item.id, tx(item.label), false, view);
      if (item.id === "alerts" && state.unreadAlerts) btn.appendChild(el("span", "wt-nav-count", String(state.unreadAlerts)));
      box.appendChild(btn);
    });
  };

  function navButton(id, label, sub, view) {
    var btn = el("button", "wt-nav-item" + (sub ? " wt-nav-sub" : "") + (view === id ? " active" : ""));
    btn.type = "button";
    btn.appendChild(el("span", "", label));
    btn.addEventListener("click", function () {
      state.view = id;
      state.message = null;
      state.openMessage = null;
      cache = {};
      beta.render();
    });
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

  var PATHS = {
    dashboard: "/dashboard", mail: "/Messages", assignments: "/Assignments", hours: "/Timetable_Changes",
    topics: "/Student_Card/11", lessonEvents: "/Student_Card/4", outEvents: "/Student_Card/5",
    current: "/Student_Card/6", final: "/Student_Card/8", components: "/Student_Card/9", alerts: "/notification"
  };

  function mailPath() {
    var folder = state.folder || "inbox";
    if (folder === "sent") return "/server/api/messageBox/GetMessagesOutbox";
    if (folder === "drafts") return "/server/api/messageBox/GetMessagesDraft";
    if (folder === "deleted") return "/server/api/messageBox/GetMessagesDeleted";
    return "/server/api/messageBox/GetMessagesInbox";
  }

  function mailBody() {
    var folder = state.folder || "inbox";
    var page = state.page || 1;
    var query = state.query || "";
    if (folder === "drafts" || folder === "deleted") return { PageId: page, SearchQuery: query };
    if (folder === "sent") return { PageId: page, LabelId: state.labelId || 0, hasRead: state.unreadOnly ? false : null, SearchQuery: query };
    return { PageId: page, LabelId: state.labelId || 0, HasRead: state.unreadOnly ? false : null, SearchQuery: query };
  }

  function load(view) {
    if (cache[view] && view !== "mail") return Promise.resolve(cache[view]);
    var s = student();
    var period = state.periodID || 0;
    var task;
    if (view === "dashboard") task = loadDashboard();
    else if (view === "mail") task = call(mailPath(), mailBody()).then(function (result) {
      return call("/server/api/messageBox/GetMessageFolders", { Id: (state.folder === "sent" ? "outbox" : "inbox") }).then(function (folders) {
        return { rows: dataOf(result), folders: dataOf(folders) || [] };
      });
    });
    else if (view === "assignments") task = loadAssignments();
    else if (view === "hours") task = loadHours();
    else if (view === "topics") task = call("/server/api/PupilCard/GetPupilLessonsAndHomework", pupil(11, 0));
    else if (view === "lessonEvents") task = call("/server/api/PupilCard/GetPupilDiciplineEvents", pupil(4, period));
    else if (view === "outEvents") task = call("/server/api/PupilCard/GetOutClassDiciplines", pupil(5, period));
    else if (view === "current") task = call("/server/api/PupilCard/GetPupilGrades", pupil(6, period));
    else if (view === "final") task = loadFinal();
    else if (view === "components") task = call("/server/api/PupilCard/GetPupilEvaluationList", pupil(9, period));
    else if (view === "alerts") task = call("/server/api/Notification/GetNotificationList", { id: s.id });
    else task = Promise.resolve({ status: 200, payload: { status: true, data: state.data } });
    return Promise.resolve(task).then(function (result) {
      if (result && result.rows !== undefined) {
        cache[view] = result;
        return result;
      }
      if (result && result.dashboard) {
        cache[view] = result;
        return result;
      }
      var data = result && result.payload !== undefined ? dataOf(result) : result;
      if (data != null) cache[view] = data;
      return data;
    });
  }

  function loadDashboard() {
    var s = student();
    var data = state.data || {};
    if (!s.id) return Promise.resolve({ dashboard: true, data: data });
    return Promise.all([
      call("/server/api/dashboard/ShotefSchedualeDataForToday", { id: s.id, ClassCode: s.classCode, ClassNumber: s.classNum || s.classNumber }),
      call("/server/api/dashboard/GetHomeWork", { id: s.id, ClassCode: s.classCode, ClassNumber: s.classNum || s.classNumber }),
      call("/server/api/messageBox/GetMessagesInbox", { PageId: 1, LabelId: 0, HasRead: null, SearchQuery: "" }),
      call("/server/api/dashboard/GetGrades", { id: s.id, ClassCode: s.classCode }),
      call("/server/api/dashboard/GetPupilDiciplineEvents", { id: s.id, ClassCode: s.classCode }),
      call("/server/api/assignmentsHomework/GetHomeCard", { id: s.id, year: 0, previousLogin: null }),
      call("/server/api/dashboard/ChangesAndMessagesDataForToday", { institutionCode: s.institutionCode, selectedValue: s.classCode + "|" + (s.classNum || 0), typeView: 1, todayOnly: true, studentId: s.id, ClassCode: s.classCode })
    ]).then(function (rows) {
      return {
        dashboard: true,
        today: dataOf(rows[0]),
        homework: dataOf(rows[1]),
        mail: dataOf(rows[2]),
        grades: dataOf(rows[3]),
        events: dataOf(rows[4]),
        homeCard: dataOf(rows[5]),
        changes: dataOf(rows[6]),
        fallback: data
      };
    });
  }

  function loadAssignments() {
    var s = student();
    var ctx = { id: s.id, year: 0, previousLogin: null };
    var mode = state.assignMode || "due";
    if (mode === "subject") {
      return call("/server/api/assignmentsHomework/GetSubjects", { id: s.id, year: 0 }).then(function (subjects) {
        var list = dataOf(subjects) || [];
        var subjectId = state.subjectId || (list[0] && list[0].subjectId);
        state.subjectId = subjectId;
        if (!subjectId) return { mode: mode, subjects: list, items: [] };
        return call("/server/api/assignmentsHomework/GetBySubject", { id: s.id, year: 0, subjectId: subjectId, cursorLessonDate: null, cursorId: null, previousLogin: null }).then(function (page) {
          var data = dataOf(page) || {};
          return { mode: mode, subjects: list, items: data.items || [], nextCursor: data.nextCursor };
        });
      });
    }
    if (mode === "files") {
      return call("/server/api/assignmentsHomework/GetFiles", { id: s.id, year: 0, subjectId: null, search: state.fileQuery || null, cursorLessonDate: null, cursorFileId: null }).then(function (page) {
        return { mode: mode, files: (dataOf(page) || {}).items || [] };
      });
    }
    return call("/server/api/assignmentsHomework/GetAccess", { id: s.id, year: 0 }).then(function () {
      return call("/server/api/assignmentsHomework/GetByDue", ctx);
    }).then(function (result) {
      var data = dataOf(result) || {};
      data.mode = "due";
      return data;
    });
  }

  function loadHours() {
    var s = student();
    return Promise.all([
      call("/server/api/shotef/GetViewPermissions", s.institutionCode || 0),
      call("/server/api/shotef/ShotefSchedualeData", { institutionCode: s.institutionCode, selectedValue: s.classCode + "|" + (s.classNum || 0), typeView: 1 }),
      call("/server/api/shotef/ChangesAndMessagesData", { institutionCode: s.institutionCode, selectedValue: s.classCode + "|" + (s.classNum || 0), typeView: 1, todayOnly: false, startWeek: true }),
      call("/server/api/shotef/EventsTestsBoard", { institutionCode: s.institutionCode, selectedDate: new Date().toISOString().slice(0, 10) + "T00:00:00", selectedView: 3, loadFilters: true, studyYear: s.studyYear })
    ]).then(function (rows) {
      return { permissions: dataOf(rows[0]), scheduale: dataOf(rows[1]), changes: dataOf(rows[2]), board: dataOf(rows[3]) };
    });
  }

  function loadFinal() {
    return Promise.all([
      call("/server/api/PupilCard/GetPupilPeriodGrades", pupil(7, state.periodID || 0)),
      call("/server/api/PupilCard/GetPupilMatriculaionGrades", pupil(8, state.periodID || 0))
    ]).then(function (rows) {
      return { period: dataOf(rows[0]) || [], matriculation: dataOf(rows[1]) || {} };
    });
  }

  window.__wtnRenderSection = function (main) {
    main.classList.add("section");
    var view = state.view === "home" ? "dashboard" : state.view;
    var seq = ++navSeq;
    if (state.sectionPreview && state.sectionPreview[view]) {
      paint(main, view, state.sectionPreview[view]);
      return;
    }
    if (view === "dashboard" && !(student().id)) {
      paintDashboard(main, { dashboard: true, fallback: state.data || {}, data: state.data || {} });
      return;
    }
    main.appendChild(loadingBox());
    load(view).then(function (data) {
      if (seq !== navSeq || (state.view === "home" ? "dashboard" : state.view) !== view) return;
      main.textContent = "";
      if (data == null) main.appendChild(failBox(PATHS[view] || "/"));
      else paint(main, view, data);
    }).catch(function () {
      if (seq !== navSeq) return;
      main.textContent = "";
      main.appendChild(failBox(PATHS[view] || "/"));
    });
  };

  function pageHead(title, extra) {
    var head = el("div", "page-head");
    var left = el("div");
    left.appendChild(el("h1", "", title));
    if (extra) left.appendChild(el("div", "meta", extra));
    head.appendChild(left);
    return head;
  }

  function periodPicker(onChange) {
    var select = document.createElement("select");
    var all = document.createElement("option");
    all.value = "0";
    all.textContent = tx("yearAll");
    select.appendChild(all);
    divisions().forEach(function (row) {
      var option = document.createElement("option");
      option.value = String(row.division_id);
      option.textContent = row.division_name || String(row.division_id);
      select.appendChild(option);
    });
    select.value = String(state.periodID || 0);
    select.addEventListener("change", function () {
      state.periodID = Number(select.value) || 0;
      cache = {};
      onChange();
    });
    return select;
  }

  function paint(main, view, data) {
    if (view === "dashboard") paintDashboard(main, data);
    else if (view === "mail") paintMail(main, data);
    else if (view === "assignments") paintAssignments(main, data);
    else if (view === "hours") paintHours(main, data);
    else if (view === "topics") paintTopics(main, data);
    else if (view === "lessonEvents") paintEvents(main, data);
    else if (view === "outEvents") paintOutEvents(main, data);
    else if (view === "current") paintCurrentGrades(main, data);
    else if (view === "final") paintFinal(main, data);
    else if (view === "components") paintComponents(main, data);
    else if (view === "alerts") paintAlerts(main, data);
    else main.appendChild(emptyBox());
  }

  function todayRows(payload) {
    var days = payload && (payload.scheduale || payload);
    if (!Array.isArray(days)) return [];
    var rows = [];
    days.forEach(function (dayRow) {
      (dayRow.hoursData || []).forEach(function (hour) {
        (hour.scheduale || []).forEach(function (lesson) {
          rows.push({
            time: hour.hourName || lesson.hour_name || "",
            subject: lesson.subject || lesson.subject_name || "",
            teacher: ((lesson.teacherPrivateName || "") + " " + (lesson.teacherLastName || "")).trim() || lesson.teacher || "",
            room: lesson.room || "",
            changed: !!(lesson.changes && lesson.changes.length) || !!(hour.changes && hour.changes.length)
          });
        });
      });
    });
    return rows;
  }

  function paintDashboard(main, pack) {
    var data = pack.fallback || pack.data || state.data || {};
    main.appendChild(pageHead(tx("dashboard"), (student().school || data.student && data.student.school) || ""));
    var grid = el("div");
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "1fr 1fr";
    grid.style.gap = "14px";

    var lessons = todayRows(pack.today);
    if (!lessons.length) lessons = (data.todaySchedule && data.todaySchedule.length) ? data.todaySchedule : (data.schedule || []);
    var lessonBody = el("div");
    if (!lessons.length) lessonBody.appendChild(el("div", "meta", tx("empty")));
    lessons.forEach(function (row) {
      var item = el("div", "lesson" + (row.changed ? " changed" : ""));
      if (row.time) item.appendChild(el("span", "time-chip", String(row.time).split("-")[0]));
      item.appendChild(document.createTextNode(row.subject || ""));
      item.appendChild(el("div", "meta", [row.teacher, row.room].filter(Boolean).join(" · ")));
      lessonBody.appendChild(item);
    });
    grid.appendChild(card(tx("timetable"), "", lessonBody));

    var hwRows = (pack.homeCard && pack.homeCard.items && pack.homeCard.items.length) ? pack.homeCard.items : ((pack.homework && pack.homework.dataTable && pack.homework.dataTable.length) ? pack.homework.dataTable : (data.homework || []));
    var hwBody = el("div");
    if (pack.homeCard && pack.homeCard.progress) {
      var total = pack.homeCard.progress.total || 0;
      var done = pack.homeCard.progress.done || 0;
      hwBody.appendChild(el("div", "meta", tx("progress") + " " + done + " / " + total));
      var bar = el("div", "progress");
      var fill = el("span");
      fill.style.width = (total ? Math.round(done * 100 / total) : 0) + "%";
      bar.appendChild(fill);
      hwBody.appendChild(bar);
    }
    if (!hwRows.length) hwBody.appendChild(el("div", "meta", tx("empty")));
    hwRows.slice(0, 6).forEach(function (row) {
      var item = el("div", "hw");
      item.appendChild(el("div", "", row.subjectName || row.lesson || row.subject || ""));
      item.appendChild(el("div", "meta", row.text || row.homeworkData || ""));
      hwBody.appendChild(item);
    });
    grid.appendChild(card(tx("assignments"), "", hwBody));

    var mailRows = (pack.mail && pack.mail.length) ? pack.mail : (data.messages || []);
    var mailBody = el("div");
    if (!mailRows.length) mailBody.appendChild(el("div", "meta", tx("empty")));
    mailRows.slice(0, 5).forEach(function (row) {
      var item = el("button", "msg" + ((row.hasRead === 0 || row.unread) ? " unread" : ""));
      item.type = "button";
      item.appendChild(el("div", "", row.from || ((row.student_F_name || "") + " " + (row.student_L_name || "")).trim()));
      item.appendChild(el("div", "meta", (row.subject || "") + (row.sendingDate ? " · " + fmt(row.sendingDate) : "")));
      item.addEventListener("click", function () { state.view = "mail"; beta.render(); });
      mailBody.appendChild(item);
    });
    grid.appendChild(card(tx("mail"), "", mailBody));

    var gradeRows = (pack.grades && pack.grades.dataTable) || pack.grades || [];
    if (!Array.isArray(gradeRows) || !gradeRows.length) gradeRows = data.grades || [];
    var gradeBody = el("div");
    gradeRows.slice(0, 5).forEach(function (row) {
      var item = el("div", "grade");
      item.appendChild(el("div", "", (row.subject || "") + " · " + (row.grade != null ? row.grade : (row.gradeTranslation || ""))));
      item.appendChild(el("div", "meta", (row.title || "") + (row.date ? " · " + fmt(row.date) : "")));
      gradeBody.appendChild(item);
    });
    if (!gradeRows.length) gradeBody.appendChild(el("div", "meta", tx("empty")));
    grid.appendChild(card(tx("current"), "", gradeBody));

    var eventTable = pack.events && pack.events.dataTable ? pack.events.dataTable : pack.events;
    var eventRows = (eventTable && eventTable.diciplineEvents && eventTable.diciplineEvents.length) ? eventTable.diciplineEvents : (data.attendance || []);
    var eventBody = el("div");
    (eventRows || []).slice(0, 5).forEach(function (row) {
      var item = el("div", "hw");
      item.appendChild(el("div", "", (row.eventType || row.title || "") + (row.subjectName || row.subject ? " · " + (row.subjectName || row.subject) : "")));
      item.appendChild(el("div", "meta", fmt(row.eventDate || row.when)));
      eventBody.appendChild(item);
    });
    if (!(eventRows || []).length) eventBody.appendChild(el("div", "meta", tx("empty")));
    grid.appendChild(card(tx("lessonEvents"), "", eventBody));

    var changeRows = ((pack.changes && pack.changes.changes) || []).concat((pack.changes && pack.changes.exams) || []);
    if (!changeRows.length) changeRows = data.events || [];
    var changeBody = el("div");
    changeRows.slice(0, 5).forEach(function (row) {
      var item = el("div", "hw");
      item.appendChild(el("div", "", row.title || row.content || row.group || ""));
      item.appendChild(el("div", "meta", [fmt(row.date || row.when), row.note || row.rooms || row.room].filter(Boolean).join(" · ")));
      changeBody.appendChild(item);
    });
    if (!changeRows.length) changeBody.appendChild(el("div", "meta", tx("empty")));
    grid.appendChild(card(tx("changes"), "", changeBody));
    main.appendChild(grid);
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

  function senderName(row) {
    if (state.folder === "sent") return ((row.firstRecipientFirstName || "") + " " + (row.firstRecipientLastName || "")).trim() || row.recipientsList || "";
    if (state.folder === "drafts") return row.subject || tx("drafts");
    return ((row.student_F_name || "") + " " + (row.student_L_name || "")).trim();
  }

  function paintMail(main, pack) {
    var rows = Array.isArray(pack) ? pack : (pack.rows || []);
    var folders = (pack && pack.folders) || [];
    main.appendChild(pageHead(tx("mail")));
    var bar = el("div", "mail-toolbar");
    ["inbox", "sent", "drafts", "deleted"].forEach(function (folder) {
      var btn = el("button", (state.folder || "inbox") === folder ? "classic-btn" : "ghost", tx(folder));
      btn.type = "button";
      btn.addEventListener("click", function () { state.folder = folder; state.page = 1; state.labelId = 0; state.openMessage = null; cache.mail = null; beta.render(); });
      bar.appendChild(btn);
    });
    var search = document.createElement("input");
    search.placeholder = tx("search");
    search.value = state.query || "";
    search.addEventListener("change", function () { state.query = search.value; state.page = 1; cache.mail = null; beta.render(); });
    var unread = el("button", state.unreadOnly ? "classic-btn" : "ghost", state.unreadOnly ? tx("unread") : tx("all"));
    unread.type = "button";
    unread.addEventListener("click", function () { state.unreadOnly = !state.unreadOnly; cache.mail = null; beta.render(); });
    var folderSelect = document.createElement("select");
    var mainOpt = document.createElement("option");
    mainOpt.value = "0";
    mainOpt.textContent = tx("mainFolder");
    folderSelect.appendChild(mainOpt);
    folders.forEach(function (folder) {
      var option = document.createElement("option");
      option.value = String(folder.id);
      option.textContent = (folder.title || "") + (folder.itemsCount != null ? " (" + folder.itemsCount + ")" : "");
      folderSelect.appendChild(option);
    });
    folderSelect.value = String(state.labelId || 0);
    folderSelect.addEventListener("change", function () { state.labelId = Number(folderSelect.value) || 0; cache.mail = null; beta.render(); });
    var manage = el("button", "ghost", tx("manageFolders"));
    manage.type = "button";
    manage.addEventListener("click", function () { openFolders(folders); });
    var compose = el("button", "classic-btn", tx("compose"));
    compose.type = "button";
    compose.addEventListener("click", function () { openCompose(null); });
    var prev = el("button", "ghost", tx("prevPage"));
    var next = el("button", "ghost", tx("nextPage"));
    prev.type = "button"; next.type = "button";
    prev.disabled = (state.page || 1) <= 1;
    prev.addEventListener("click", function () { state.page = Math.max(1, (state.page || 1) - 1); cache.mail = null; beta.render(); });
    next.addEventListener("click", function () { state.page = (state.page || 1) + 1; cache.mail = null; beta.render(); });
    bar.appendChild(search); bar.appendChild(unread); bar.appendChild(folderSelect); bar.appendChild(manage); bar.appendChild(compose); bar.appendChild(prev); bar.appendChild(next);
    main.appendChild(bar);

    var layout = el("div", "mail-layout");
    var list = el("div", "mail-list");
    if (!rows.length) list.appendChild(el("div", "empty", tx("empty")));
    rows.forEach(function (row) {
      var item = el("button", "msg" + ((row.hasRead === 0 || row.hasRead === false) ? " unread" : "") + (state.openMessage && state.openMessage.messageId === row.messageId ? " active" : ""));
      item.type = "button";
      var top = el("div", "mail-row-top");
      top.appendChild(el("div", "", senderName(row)));
      top.appendChild(el("div", "meta", fmt(row.sendingDate || row.createdOn)));
      item.appendChild(top);
      item.appendChild(el("div", "", row.subject || ""));
      if (row.filesWereAttached) item.appendChild(el("div", "meta", tx("files")));
      item.addEventListener("click", function () {
        if ((state.folder || "inbox") === "drafts") openDraft(row);
        else openMessage(row);
      });
      list.appendChild(item);
    });
    var read = el("div", "mail-read");
    if (state.openMessage) paintOpenMessage(read, state.openMessage);
    else read.appendChild(el("div", "empty", tx("pickMessage")));
    layout.appendChild(list);
    layout.appendChild(read);
    main.appendChild(layout);
  }

  function openMessage(row) {
    var inbox = (state.folder || "inbox") !== "sent";
    var path = inbox ? "/server/api/messageBox/GetMessagesInboxData" : "/server/api/messageBox/GetMessagesOutboxData";
    if ((state.folder || "") === "deleted") path = row.fromInbox === 0 ? "/server/api/messageBox/GetMessagesOutboxData" : "/server/api/messageBox/GetMessagesInboxData";
    call(path, { MessageId: row.messageId, FilterId: state.labelId || 0, IsInbox: path.indexOf("Inbox") >= 0, hasRead: null }).then(function (result) {
      var data = dataOf(result) || {};
      state.openMessage = { row: row, data: data.messageData || data };
      beta.render();
    });
  }

  function paintOpenMessage(box, open) {
    var message = open.data || {};
    var row = open.row || {};
    box.appendChild(el("h2", "", message.subject || row.subject || ""));
    box.appendChild(el("div", "meta", [((message.privateName || "") + " " + (message.lastName || "")).trim() || senderName(row), fmt(message.sendingDate || row.sendingDate)].filter(Boolean).join(" · ")));
    if (message.recipientsName) box.appendChild(el("div", "meta", tx("to") + ": " + message.recipientsName));
    var body = el("div", "msg-html");
    body.innerHTML = sanitize(message.messageContent || "");
    box.appendChild(body);
    (message.filesList || []).forEach(function (file) {
      var link = el("button", "ghost", (file.fileName || tx("download")));
      link.type = "button";
      link.addEventListener("click", function () { download(file.fileKey, file.fileName); });
      box.appendChild(link);
    });
    var actions = el("div", "toolbar");
    if ((state.folder || "inbox") === "deleted") {
      var recover = el("button", "classic-btn", tx("recover"));
      recover.type = "button";
      recover.addEventListener("click", function () {
        write("/server/api/messageBox/MessageRecovery", { id: row.messageId, param1: row.fromInbox === 0 || row.fromInbox === "0" ? "0" : "1" });
      });
      actions.appendChild(recover);
    } else if ((state.folder || "inbox") !== "drafts") {
      [["reply", true, false], ["replyAll", true, true], ["forward", false, false]].forEach(function (action) {
        var btn = el("button", "ghost", tx(action[0]));
        btn.type = "button";
        btn.addEventListener("click", function () { startReply(row, action[1], action[2]); });
        actions.appendChild(btn);
      });
      var readBtn = el("button", "ghost", row.hasRead ? tx("markUnread") : tx("markRead"));
      readBtn.type = "button";
      readBtn.addEventListener("click", function () {
        write("/server/api/messageBox/MarkMessagesAsRead", { ChangeType: row.hasRead ? "unread" : "read", MessageList: [row.messageId] });
      });
      actions.appendChild(readBtn);
      var move = document.createElement("select");
      var placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = tx("move");
      move.appendChild(placeholder);
      ((cache.mail && cache.mail.folders) || []).forEach(function (folder) {
        var option = document.createElement("option");
        option.value = String(folder.id);
        option.textContent = folder.title || "";
        move.appendChild(option);
      });
      move.addEventListener("change", function () {
        if (!move.value) return;
        write("/server/api/messageBox/MoveToFolder", { ChangeType: (state.folder === "sent" ? "Outbox" : "Inbox"), MessageList: [row.messageId], folderId: Number(move.value) });
      });
      actions.appendChild(move);
      var del = el("button", "danger", tx("remove"));
      del.type = "button";
      del.addEventListener("click", function () {
        confirmBox(tx("confirmDelete"), senderName(row) + " · " + (row.subject || ""), function () {
          var kind = state.folder === "sent" ? "outbox" : state.folder === "drafts" ? "drafts" : "inbox";
          write("/server/api/messageBox/DeleteMessages", { ChangeType: kind, MessageList: [row.messageId] });
        });
      });
      actions.appendChild(del);
    }
    box.appendChild(actions);
  }

  function openDraft(row) {
    call("/server/api/messageBox/LoadDraftData", { Id: row.messageId }).then(function (result) {
      var draft = dataOf(result) || {};
      openCompose({
        draftId: draft.msgId || row.messageId,
        subject: draft.subject || "",
        content: draft.messageContent || "",
        recipients: (draft.recipientsList || []).map(function (item) {
          return { itemId: item.recipientId || item.itemId, firstName: item.firstName || "", lastName: item.lastName || "", type: item.userType || item.type, mailType: item.userType || item.type, title: item.title, userImageToken: item.userImageToken, avatarId: item.avatarId };
        }),
        files: draft.filesList || []
      });
    });
  }

  function startReply(row, reply, all) {
    call("/server/api/messageBox/ReplyAndForwardMessage", { MessageId: row.messageId, MessageType: state.folder === "sent" ? "Outbox" : "Inbox", IsReplay: reply, ToAll: all, FolderId: state.labelId || 0, fromInbox: state.folder === "sent" ? 0 : 1 }).then(function (result) {
      var data = dataOf(result) || {};
      if (reply && data.IsAllowdToReplay === false) {
        window.alert(tx("denied"));
        return;
      }
      var subject = row.subject || "";
      openCompose({
        reply: reply,
        forward: !reply,
        senderId: (data.messageData && data.messageData.senderId) || "",
        recipients: data.recipients || [],
        subject: (reply ? "Re: " : "Fwd: ") + subject.replace(/^(Re:|Fwd:)\s*/i, ""),
        content: data.messageData && data.messageData.messageContent ? "<br><br>" + data.messageData.messageContent : "",
        files: (data.messageData && data.messageData.filesList) || []
      });
    });
  }

  function openFolders(folders) {
    var ui = dialog(tx("manageFolders"));
    var list = el("div");
    (folders || []).forEach(function (folder) {
      var row = el("div", "file-item");
      row.appendChild(el("span", "", folder.title || ""));
      var rename = el("button", "ghost", tx("rename"));
      rename.type = "button";
      rename.addEventListener("click", function () {
        var name = window.prompt(tx("rename"), folder.title || "");
        if (!name) return;
        write("/server/api/messageBox/InserEditFolder", { folderId: folder.id, name: name, viewBox: state.folder === "sent" ? "outbox" : "inbox" });
        ui.close();
      });
      var del = el("button", "danger", tx("remove"));
      del.type = "button";
      del.addEventListener("click", function () {
        write("/server/api/messageBox/DeleteFolder", { folderId: folder.id, viewBox: state.folder === "sent" ? "outbox" : "inbox" });
        ui.close();
      });
      row.appendChild(rename);
      row.appendChild(del);
      list.appendChild(row);
    });
    ui.body.appendChild(list);
    var name = field(tx("newFolder"), "text");
    ui.body.appendChild(name.wrap);
    ui.actions.appendChild(button(tx("newFolder"), "classic-btn", function () {
      if (!name.input.value.trim()) return;
      write("/server/api/messageBox/InserEditFolder", { folderId: 0, name: name.input.value.trim(), viewBox: state.folder === "sent" ? "outbox" : "inbox" });
      ui.close();
    }));
  }

  function field(label, type) {
    var wrap = el("div", "field");
    wrap.appendChild(el("label", "", label));
    var input = document.createElement(type === "textarea" ? "textarea" : "input");
    if (type && type !== "textarea") input.type = type;
    wrap.appendChild(input);
    return { wrap: wrap, input: input };
  }

  function button(label, cls, onClick) {
    var btn = el("button", cls, label);
    btn.type = "button";
    btn.addEventListener("click", onClick);
    return btn;
  }

  function dialog(title) {
    closeDialogs();
    var backdrop = el("div", "dialog-backdrop");
    backdrop.id = "dialogBackdrop";
    var box = el("div", "dialog");
    box.id = title === tx("compose") || title.indexOf("Re:") === 0 ? "composeDialog" : "activeDialog";
    if (title === tx("justify") || title === tx("confirmJustify")) box.id = "justifyDialog";
    var head = el("div", "dialog-head");
    head.appendChild(el("h2", "", title));
    var close = el("button", "ghost", tx("close"));
    close.type = "button";
    close.addEventListener("click", function () { backdrop.remove(); });
    head.appendChild(close);
    var body = el("div", "dialog-body");
    var actions = el("div", "dialog-actions");
    actions.appendChild(button(tx("cancel"), "ghost", function () { backdrop.remove(); }));
    box.appendChild(head);
    box.appendChild(body);
    box.appendChild(actions);
    backdrop.appendChild(box);
    backdrop.addEventListener("click", function (event) { if (event.target === backdrop) backdrop.remove(); });
    document.body.appendChild(backdrop);
    return { backdrop: backdrop, box: box, body: body, actions: actions, close: function () { backdrop.remove(); } };
  }

  function closeDialogs() {
    document.querySelectorAll(".dialog-backdrop").forEach(function (node) { node.remove(); });
  }

  function confirmBox(title, detail, onYes) {
    var ui = dialog(title);
    ui.body.appendChild(el("div", "", detail || ""));
    ui.actions.appendChild(button(tx("confirm"), "classic-btn", function () { ui.close(); onYes(); }));
  }

  function recipientLabel(row) {
    return ((row.firstName || "") + " " + (row.lastName || "")).trim() || row.title || row.name || "";
  }

  function openCompose(seed) {
    seed = seed || {};
    var ui = dialog(tx("compose"));
    ui.box.id = "composeDialog";
    var picked = (seed.recipients || []).slice();
    var files = [];
    (seed.files || []).forEach(function (file) { files.push({ existing: true, fileName: file.fileName, fileKey: file.fileKey }); });
    var chips = el("div", "chip-row");
    var results = el("div", "result-list");
    var cats = el("div", "toolbar");
    var search = field(tx("to"), "text");
    search.input.placeholder = tx("pickRecipient");
    var subject = field(tx("subject"), "text");
    subject.input.value = seed.subject || "";
    var content = field(tx("body"), "textarea");
    content.input.value = seed.content && /</.test(seed.content) ? htmlToText(seed.content) : (seed.content || "");
    var fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.multiple = true;
    var fileList = el("div", "file-list");
    var catalog = { teachers: [], classes: [], mailingGroups: [], studyGroups: [], parentClasses: [] };

    function renderChips() {
      chips.textContent = "";
      picked.forEach(function (row, index) {
        var chip = el("span", "chip", recipientLabel(row));
        var remove = el("button", "", "×");
        remove.type = "button";
        remove.addEventListener("click", function () { picked.splice(index, 1); renderChips(); });
        chip.appendChild(remove);
        chips.appendChild(chip);
      });
    }

    function addRecipient(row) {
      if (!row) return;
      var id = row.itemId || row.recipientId;
      if (picked.some(function (item) { return (item.itemId || item.recipientId) === id; })) return;
      picked.push(row);
      renderChips();
      results.textContent = "";
      search.input.value = "";
    }

    function showResults(rows) {
      results.textContent = "";
      if (!rows.length) { results.appendChild(el("div", "meta", tx("noResults"))); return; }
      rows.forEach(function (row) {
        var btn = el("button", "ghost", recipientLabel(row) + (row.type || row.mailType ? " · " + (row.type || row.mailType) : ""));
        btn.type = "button";
        btn.addEventListener("click", function () { addRecipient(row); });
        results.appendChild(btn);
      });
    }

    var timer = null;
    search.input.addEventListener("input", function () {
      clearTimeout(timer);
      var query = search.input.value.trim();
      if (query.length < 2) { results.textContent = ""; return; }
      timer = setTimeout(function () {
        call("/server/api/messageBox/RecipientsAutoComplete", { SearchQuery: query, IsManual: false, UserType: null, searchParentName: false }).then(function (result) {
          showResults(dataOf(result) || []);
        });
      }, 200);
    });

    function showCategory(rows, mailType) {
      showResults((rows || []).map(function (row) {
        return {
          itemId: row.itemId || row.id,
          firstName: row.firstName || row.privateName || row.private_name || "",
          lastName: row.lastName || row.familyName || row.family_name || row.title || row.name || "",
          title: row.title || row.name,
          type: mailType,
          mailType: mailType,
          userImageToken: row.userImageToken || "",
          avatarId: row.avatarId || row.itemId
        };
      }));
    }

    [["teachers", "Teacher"], ["classes", "PupilClass"], ["studyGroups", "StudyGroup"], ["mailingGroups", "MailingGroup"], ["parentClasses", "ParentClass"]].forEach(function (pair) {
      var btn = el("button", "ghost", tx(pair[0] === "studyGroups" ? "groups" : pair[0] === "mailingGroups" ? "mailing" : pair[0] === "parentClasses" ? "classes" : pair[0] === "classes" ? "classmates" : "teachers"));
      btn.type = "button";
      btn.addEventListener("click", function () { showCategory(catalog[pair[0]] || [], pair[1]); });
      cats.appendChild(btn);
    });

    call("/server/api/messageBox/InitData", {}).then(function (result) {
      var data = dataOf(result) || {};
      var list = data.recipientsListData || data;
      catalog.teachers = list.teachers || [];
      catalog.classes = list.classes || [];
      catalog.mailingGroups = list.mailingGroups || [];
      catalog.studyGroups = list.userStudyGroups || list.pupilStudyGroups || [];
      catalog.parentClasses = list.parentClasses || [];
    });

    function renderFiles() {
      fileList.textContent = "";
      files.forEach(function (file, index) {
        var row = el("div", "file-item");
        row.appendChild(el("span", "", file.fileName || file.name || ""));
        var remove = el("button", "ghost", tx("remove"));
        remove.type = "button";
        remove.addEventListener("click", function () { files.splice(index, 1); renderFiles(); });
        row.appendChild(remove);
        fileList.appendChild(row);
      });
    }

    fileInput.addEventListener("change", function () {
      Array.prototype.forEach.call(fileInput.files || [], function (file) {
        if (files.length >= FILE_LIMIT) return;
        files.push(file);
      });
      fileInput.value = "";
      renderFiles();
    });

    ui.body.appendChild(search.wrap);
    ui.body.appendChild(cats);
    ui.body.appendChild(results);
    ui.body.appendChild(chips);
    ui.body.appendChild(subject.wrap);
    ui.body.appendChild(content.wrap);
    ui.body.appendChild(el("div", "meta", tx("attach") + " (1–" + FILE_LIMIT + ")"));
    ui.body.appendChild(fileInput);
    ui.body.appendChild(fileList);
    renderChips();
    renderFiles();

    ui.actions.appendChild(button(tx("draft"), "ghost", function () {
      submitMessage(true, subject.input.value, content.input.value, picked, files, seed, ui);
    }));
    ui.actions.appendChild(button(tx("send"), "classic-btn", function () {
      if (!picked.length) { window.alert(tx("recipientsNeed")); return; }
      if (!subject.input.value.trim()) { window.alert(tx("subjectNeed")); return; }
      confirmBox(tx("confirmSend"), tx("to") + ": " + picked.map(recipientLabel).join(", ") + " · " + subject.input.value, function () {
        submitMessage(false, subject.input.value, content.input.value, picked, files, seed, ui);
      });
    }));
  }

  function encodeRecipients(rows) {
    var json = JSON.stringify(rows.map(function (row) {
      return {
        mailType: row.mailType || row.type,
        lastName: row.lastName || "",
        firstName: row.firstName || "",
        type: row.type || row.mailType,
        itemId: row.itemId || row.recipientId,
        userImageToken: row.userImageToken || "",
        avatarId: row.avatarId || "",
        item: null
      };
    }));
    return btoa(unescape(encodeURIComponent(json)));
  }

  function readOne(file) {
    if (!file || file.existing) return Promise.resolve(file && file.existing ? { name: "", value: file.fileKey || file.fileName } : null);
    return new Promise(function (resolve) {
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || "");
        resolve({ fileName: file.name, mime: file.type, fileBase64: text.split(",")[1] || "" });
      };
      reader.readAsDataURL(file);
    });
  }

  function submitMessage(draft, subject, content, recipients, files, seed, ui) {
    if (busy) return;
    if (!draft && !recipients.length) { window.alert(tx("recipientsNeed")); return; }
    if (!draft && !String(subject || "").trim()) { window.alert(tx("subjectNeed")); return; }
    busy = true;
    var fields = [
      { name: "Subject", value: subject },
      { name: "content", value: textToHtml(content) },
      { name: "draftMessageId", value: seed.draftId || "" },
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
    Promise.all(files.slice(0, FILE_LIMIT).map(readOne)).then(function (ready) {
      ready.forEach(function (file, index) {
        if (!file) return;
        var slot = { name: "file" + (index + 1) };
        if (file.fileBase64) { slot.fileName = file.fileName; slot.mime = file.mime; slot.fileBase64 = file.fileBase64; }
        else slot.value = file.value || "";
        fields.push(slot);
      });
      return call(draft ? "/server/api/messageBox/SaveDraft" : "/server/api/messageBox/SendMessage", {}, { kind: "multipart", fields: fields });
    }).then(function (result) {
      busy = false;
      var payload = result && result.payload;
      if (payload && payload.status && payload.data) {
        if (draft && typeof payload.data === "string") seed.draftId = payload.data;
        ui.close();
        cache.mail = null;
        beta.render();
      } else window.alert(beta.t("error"));
    }).catch(function () { busy = false; });
  }

  function write(path, body) {
    if (busy) return;
    busy = true;
    call(path, body).then(function (result) {
      busy = false;
      var payload = result && result.payload;
      if (!payload || payload.status === false) window.alert(beta.t("error"));
      else { cache = {}; state.openMessage = null; beta.render(); }
    });
  }

  function download(token, name) {
    call("/server/api/stream/GetFile?token=" + encodeURIComponent(token || ""), {}, { method: "GET", kind: "download" }).then(function (result) {
      var payload = result && result.payload;
      if (!payload || !payload.fileBase64) { window.alert(beta.t("error")); return; }
      var save = { type: "saveFile", fileName: name || "file", mime: payload.mime || "application/octet-stream", fileBase64: payload.fileBase64 };
      var rawSave = JSON.stringify(save);
      if (rawSave.length < 48000) beta.post(save);
      else {
        var size = 32000;
        var total = Math.ceil(rawSave.length / size);
        var reqId = "f" + Date.now();
        for (var i = 0; i < total; i++) beta.post({ type: "saveFileChunk", reqId: reqId, index: i, total: total, part: rawSave.slice(i * size, (i + 1) * size) });
      }
      try {
        var link = document.createElement("a");
        link.href = "data:" + (payload.mime || "application/octet-stream") + ";base64," + payload.fileBase64;
        link.download = name || "file";
        link.click();
      } catch (e) {}
    });
  }

  function paintAssignments(main, data) {
    main.appendChild(pageHead(tx("assignments")));
    var tabs = el("div", "tabs");
    [["due", "byDue"], ["subject", "bySubject"], ["files", "files"]].forEach(function (pair) {
      var btn = el("button", (state.assignMode || "due") === pair[0] ? "classic-btn" : "ghost", tx(pair[1]));
      btn.type = "button";
      btn.addEventListener("click", function () { state.assignMode = pair[0]; cache.assignments = null; beta.render(); });
      tabs.appendChild(btn);
    });
    main.appendChild(tabs);
    if ((data.mode || "due") === "files") {
      var search = document.createElement("input");
      search.placeholder = tx("search");
      search.value = state.fileQuery || "";
      search.addEventListener("change", function () { state.fileQuery = search.value; cache.assignments = null; beta.render(); });
      main.appendChild(search);
      var fileCard = el("section", "wt-card");
      (data.files || []).forEach(function (file) {
        var row = el("div", "file-item");
        row.appendChild(el("span", "", (file.fileName || file.name || "") + " · " + (file.subjectName || "")));
        var btn = el("button", "ghost", tx("download"));
        btn.type = "button";
        btn.addEventListener("click", function () { download(file.fileKey || file.token, file.fileName || file.name); });
        row.appendChild(btn);
        fileCard.appendChild(row);
      });
      if (!(data.files || []).length) fileCard.appendChild(el("div", "meta", tx("empty")));
      main.appendChild(fileCard);
      return;
    }
    if (data.mode === "subject") {
      var chips = el("div", "chip-row");
      (data.subjects || []).forEach(function (subject) {
        var btn = el("button", state.subjectId === subject.subjectId ? "classic-btn" : "ghost", (subject.subjectName || "") + (subject.openCount != null ? " (" + subject.openCount + ")" : ""));
        btn.type = "button";
        btn.addEventListener("click", function () { state.subjectId = subject.subjectId; cache.assignments = null; beta.render(); });
        chips.appendChild(btn);
      });
      main.appendChild(chips);
    }
    if (data.progress) {
      var total = data.progress.total || 0;
      var done = data.progress.done || 0;
      main.appendChild(el("div", "meta", tx("progress") + " " + done + " / " + total));
      var bar = el("div", "progress");
      var fill = el("span");
      fill.style.width = (total ? Math.round(done * 100 / total) : 0) + "%";
      bar.appendChild(fill);
      main.appendChild(bar);
    }
    var groups = {};
    (data.items || []).forEach(function (row) {
      var key = day(row.due) || tx("due");
      (groups[key] = groups[key] || []).push(row);
    });
    if (!(data.items || []).length) main.appendChild(emptyBox());
    Object.keys(groups).sort().forEach(function (key) {
      var cardBox = el("section", "wt-card");
      cardBox.appendChild(el("div", "wt-card-title", key));
      groups[key].forEach(function (row) {
        var item = el("div", "hw");
        var title = el("button", "msg", (row.subjectName || "") + " · " + (row.text || ""));
        title.type = "button";
        title.addEventListener("click", function () { openAssignment(row); });
        item.appendChild(title);
        item.appendChild(el("div", "meta", [row.teacherName, row.lessonTopic, row.isDone ? tx("done") : tx("notDone")].filter(Boolean).join(" · ")));
        var btn = el("button", "ghost", row.isDone ? tx("notDone") : tx("done"));
        btn.type = "button";
        btn.disabled = !!row.readOnly;
        btn.addEventListener("click", function () {
          write("/server/api/assignmentsHomework/SetDone", { id: student().id, year: 0, historyId: row.id, isDone: !row.isDone });
        });
        item.appendChild(btn);
        cardBox.appendChild(item);
      });
      main.appendChild(cardBox);
    });
  }

  function openAssignment(row) {
    call("/server/api/assignmentsHomework/GetAssignment", { id: student().id, year: 0, historyId: row.id, previousLogin: null }).then(function (result) {
      var data = dataOf(result) || row;
      var ui = dialog(tx("details"));
      ui.body.appendChild(el("div", "", data.subjectName || ""));
      ui.body.appendChild(el("div", "meta", [data.teacherName, fmt(data.lessonDate), data.lessonHour ? tx("hour") + " " + data.lessonHour : ""].filter(Boolean).join(" · ")));
      ui.body.appendChild(el("div", "", data.text || ""));
      if (data.lessonTopic) ui.body.appendChild(el("div", "meta", tx("topic") + ": " + data.lessonTopic));
      ui.body.appendChild(el("div", "meta", tx("due") + ": " + fmt(data.due) + (data.dueHour ? " · " + data.dueHour : "")));
      (data.files || []).concat(data.lessonFiles || []).forEach(function (file) {
        var btn = el("button", "ghost", file.fileName || tx("download"));
        btn.type = "button";
        btn.addEventListener("click", function () { download(file.fileKey || file.token, file.fileName); });
        ui.body.appendChild(btn);
      });
    });
  }

  function paintHours(main, data) {
    main.appendChild(pageHead(tx("hours")));
    var tabs = el("div", "tabs");
    [["grid", "timetable"], ["changes", "changes"], ["board", "exams"]].forEach(function (pair) {
      var btn = el("button", (state.hoursTab || "grid") === pair[0] ? "classic-btn" : "ghost", tx(pair[1]));
      btn.type = "button";
      btn.addEventListener("click", function () { state.hoursTab = pair[0]; beta.render(); });
      tabs.appendChild(btn);
    });
    main.appendChild(tabs);
    var tab = state.hoursTab || "grid";
    if (tab === "changes") {
      var changes = (data.changes && data.changes.changes) || [];
      var exams = (data.changes && data.changes.exams) || [];
      var messages = (data.changes && data.changes.messages) || [];
      if (!changes.length && !exams.length && !messages.length) main.appendChild(emptyBox());
      changes.concat(exams).concat(messages).forEach(function (row) {
        var item = el("section", "wt-card");
        item.appendChild(el("div", "", row.title || row.content || row.message || ""));
        item.appendChild(el("div", "meta", [fmt(row.date), row.hourName || row.fromHourName, row.group || row.groups, row.note || row.rooms, row.fillUpType].filter(Boolean).join(" · ")));
        main.appendChild(item);
      });
      return;
    }
    if (tab === "board") {
      var board = data.board || {};
      var rows = (board.exams || []).concat(board.events || []);
      if (!rows.length) main.appendChild(emptyBox());
      rows.forEach(function (row) {
        var item = el("section", "wt-card");
        item.appendChild(el("div", "", row.title || row.eventName || ""));
        item.appendChild(el("div", "meta", [fmt(row.date), row.textualType || row.type, row.rooms || row.roomName].filter(Boolean).join(" · ")));
        main.appendChild(item);
      });
      return;
    }
    var days = Array.isArray(data.scheduale) ? data.scheduale : [];
    if (!days.length && state.data && state.data.schedule) {
      paintFallbackWeek(main);
      return;
    }
    if (!days.length) { main.appendChild(emptyBox()); return; }
    var hours = {};
    days.forEach(function (dayRow) {
      (dayRow.hoursData || []).forEach(function (hour) { hours[hour.hour] = hour.hourName || String(hour.hour); });
    });
    var grid = el("div", "week");
    grid.appendChild(el("div", "hour-label", ""));
    var labels = { ru: ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri"], he: ["א", "ב", "ג", "ד", "ה", "ו"] };
    (labels[state.lang] || labels.en).forEach(function (label, index) {
      var head = el("div", "hour-label", label + (days[index] && days[index].date ? " " + day(days[index].date) : ""));
      grid.appendChild(head);
    });
    Object.keys(hours).sort(function (a, b) { return Number(a) - Number(b); }).forEach(function (hour) {
      grid.appendChild(el("div", "hour-label", hours[hour]));
      for (var i = 0; i < 6; i++) {
        var cell = el("div", "cell");
        var dayRow = days[i] || {};
        var hourRow = (dayRow.hoursData || []).filter(function (item) { return String(item.hour) === String(hour); })[0];
        var lesson = hourRow && hourRow.scheduale && hourRow.scheduale[0];
        var changed = hourRow && ((hourRow.changes && hourRow.changes.length) || (lesson && lesson.changes && lesson.changes.length));
        if (changed) cell.classList.add("changed");
        if (lesson) {
          cell.appendChild(el("div", "", lesson.subject || lesson.subject_name || ""));
          cell.appendChild(el("div", "meta", [((lesson.teacherPrivateName || "") + " " + (lesson.teacherLastName || "")).trim() || lesson.teacher, lesson.room].filter(Boolean).join(" · ")));
          if (changed) cell.appendChild(el("div", "badge warn", tx("changes")));
        }
        grid.appendChild(cell);
      }
    });
    main.appendChild(grid);
  }

  function paintFallbackWeek(main) {
    var grid = el("div", "week");
    (state.data.schedule || []).forEach(function (row) {
      var cell = el("div", "cell" + (row.changed ? " changed" : ""));
      cell.appendChild(el("div", "", row.subject || ""));
      cell.appendChild(el("div", "meta", [row.time, row.teacher, row.room].filter(Boolean).join(" · ")));
      grid.appendChild(cell);
    });
    main.appendChild(grid);
  }

  function paintTopics(main, days) {
    var head = pageHead(tx("topics"));
    var nav = el("div", "toolbar");
    var prev = el("button", "ghost", tx("prevWeek"));
    var next = el("button", "ghost", tx("nextWeek"));
    prev.type = "button"; next.type = "button";
    prev.addEventListener("click", function () { state.weekIndex = (state.weekIndex || 0) - 1; cache.topics = null; beta.render(); });
    next.addEventListener("click", function () { state.weekIndex = (state.weekIndex || 0) + 1; cache.topics = null; beta.render(); });
    nav.appendChild(prev);
    nav.appendChild(el("span", "meta", String(state.weekIndex || 0)));
    nav.appendChild(next);
    head.appendChild(nav);
    main.appendChild(head);
    if (!Array.isArray(days) || !days.length) { main.appendChild(emptyBox()); return; }
    days.forEach(function (dayRow) {
      var cardBox = el("section", "wt-card");
      cardBox.appendChild(el("div", "wt-card-title", fmt(dayRow.date)));
      (dayRow.hoursData || []).forEach(function (hour) {
        (hour.scheduale || []).forEach(function (lesson) {
          var item = el("div", "hw");
          item.appendChild(el("div", "", (hour.hourName || "") + " · " + (lesson.subject_name || "")));
          item.appendChild(el("div", "meta", [lesson.teacher, lesson.descClass].filter(Boolean).join(" · ")));
          if (lesson.homeWork) item.appendChild(el("div", "", tx("homework") + ": " + lesson.homeWork));
          (lesson.files || []).concat(lesson.lessonFiles || []).forEach(function (file) {
            var btn = el("button", "ghost", file.fileName || tx("download"));
            btn.type = "button";
            btn.addEventListener("click", function () { download(file.fileKey || file.token, file.fileName); });
            item.appendChild(btn);
          });
          cardBox.appendChild(item);
        });
      });
      main.appendChild(cardBox);
    });
  }

  function eventStatus(row) {
    if (row.isJustified) return tx("justified");
    if (row.notJustified) return tx("unjustified");
    if (row.isRequestJustification && row.justificationStatus) return tx("requested");
    if (row.isRequestJustification && !row.justificationStatus) return tx("rejected");
    return "";
  }

  function paintEvents(main, data) {
    var head = pageHead(tx("lessonEvents"));
    head.appendChild(periodPicker(function () { beta.render(); }));
    main.appendChild(head);
    var can = data.canRequestJustification === true;
    var bar = el("div", "toolbar");
    if (can) {
      bar.appendChild(button(tx("justify"), "classic-btn", function () { openJustify(data, null); }));
      bar.appendChild(button(tx("requests"), "ghost", showRequests));
    } else bar.appendChild(el("div", "meta", tx("denied")));
    if (data.behaviorGrade != null) bar.appendChild(el("span", "badge", String(data.behaviorGrade)));
    main.appendChild(bar);
    var rows = data.diciplineEvents || [];
    if (!rows.length) main.appendChild(emptyBox());
    var table = document.createElement("table");
    table.className = "data";
    var header = table.insertRow();
    [tx("date"), tx("hour"), tx("type"), tx("subject"), tx("teacher"), tx("status"), ""].forEach(function (label) {
      var th = document.createElement("th");
      th.textContent = label;
      header.appendChild(th);
    });
    rows.forEach(function (row) {
      var tr = table.insertRow();
      [fmt(row.eventDate), row.hourName || row.hourNum || "", row.eventType || "", row.subjectName || "", row.teacherName || "", eventStatus(row)].forEach(function (value) {
        tr.insertCell().textContent = value == null ? "" : String(value);
      });
      var cell = tr.insertCell();
      if (data.viewRemarkForParentPupil && row.remark) cell.appendChild(el("div", "meta", row.remark));
      if (can && row.allowJustification && !row.isJustified && !row.notJustified && !row.isRequestJustification) {
        cell.appendChild(button(tx("justify"), "ghost", function () { openJustify(data, row); }));
      }
    });
    var wrap = el("section", "wt-card");
    wrap.appendChild(table);
    main.appendChild(wrap);
  }

  function hourOptions(hours, selected) {
    var select = document.createElement("select");
    (hours || []).forEach(function (hour) {
      var option = document.createElement("option");
      option.value = String(hour.hour);
      option.textContent = (hour.name || hour.hour) + (hour.fromTime ? " · " + hour.fromTime + "-" + hour.toTime : "");
      select.appendChild(option);
    });
    if (selected != null) select.value = String(selected);
    return select;
  }

  function openJustify(data, row) {
    var ui = dialog(tx("justify"));
    ui.box.id = "justifyDialog";
    var types = data.eventsTypes || [];
    var typeWrap = el("div", "field");
    typeWrap.appendChild(el("label", "", tx("eventType")));
    var typeSelect = document.createElement("select");
    types.forEach(function (item) {
      var option = document.createElement("option");
      option.value = String(item.id);
      option.textContent = item.name || "";
      typeSelect.appendChild(option);
    });
    if (row && row.eventCode != null) {
      typeSelect.value = String(row.eventCode);
      typeSelect.disabled = true;
    }
    typeWrap.appendChild(typeSelect);
    var start = field(tx("startDate"), "date");
    start.input.value = day((row && row.eventDate) || "");
    var end = field(tx("endDate"), "date");
    end.input.value = start.input.value;
    var startHourWrap = el("div", "field");
    startHourWrap.appendChild(el("label", "", tx("startHour")));
    var startHour = hourOptions(data.hours, row && row.hourNum);
    startHourWrap.appendChild(startHour);
    var endHourWrap = el("div", "field");
    endHourWrap.appendChild(el("label", "", tx("endHour")));
    var endHour = hourOptions(data.hours, row && row.hourNum);
    endHourWrap.appendChild(endHour);
    if (row) {
      end.wrap.hidden = true;
      endHourWrap.hidden = true;
      end.wrap.style.display = "none";
      endHourWrap.style.display = "none";
    }
    var remark = field(tx("remark"), "textarea");
    var fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.multiple = true;
    var files = [];
    var fileList = el("div", "file-list");
    function renderFiles() {
      fileList.textContent = "";
      files.forEach(function (file, index) {
        var item = el("div", "file-item");
        item.appendChild(el("span", "", file.name));
        item.appendChild(button(tx("remove"), "ghost", function () { files.splice(index, 1); renderFiles(); }));
        fileList.appendChild(item);
      });
    }
    fileInput.addEventListener("change", function () {
      Array.prototype.forEach.call(fileInput.files || [], function (file) {
        if (files.length >= JUSTIFY_FILES) return;
        files.push(file);
      });
      fileInput.value = "";
      renderFiles();
    });
    var grid = el("div", "form-grid");
    grid.appendChild(start.wrap);
    grid.appendChild(end.wrap);
    grid.appendChild(startHourWrap);
    grid.appendChild(endHourWrap);
    ui.body.appendChild(typeWrap);
    ui.body.appendChild(grid);
    ui.body.appendChild(remark.wrap);
    ui.body.appendChild(fileInput);
    ui.body.appendChild(fileList);
    ui.actions.appendChild(button(tx("justify"), "classic-btn", function () {
      var startHourValue = Number(startHour.value || 1);
      var endHourValue = row ? startHourValue : Number(endHour.value || startHourValue);
      var endDate = row ? start.input.value : end.input.value;
      if (!start.input.value || start.input.value > endDate) { window.alert(tx("remarkNeed")); return; }
      if (start.input.value === endDate && startHourValue > endHourValue) { window.alert(tx("remarkNeed")); return; }
      if (!remark.input.value.trim() && !files.length) { window.alert(tx("remarkNeed")); return; }
      var type = types.filter(function (item) { return String(item.id) === String(typeSelect.value); })[0] || {};
      confirmBox(tx("confirmJustify"), (type.name || "") + " · " + start.input.value + " · " + tx("hour") + " " + startHourValue, function () {
        if (busy) return;
        busy = true;
        var fields = [
          { name: "StudentID", value: student().id },
          { name: "StudyYear", value: String(student().studyYear || "") },
          { name: "StudyGroupID", value: row && row.studyGroupID != null ? String(row.studyGroupID) : "0" },
          { name: "IsPrivate", value: "false" },
          { name: "StartDate", value: start.input.value },
          { name: "EndDate", value: endDate },
          { name: "StartHour", value: String(startHourValue) },
          { name: "EndHour", value: String(endHourValue) },
          { name: "EventId", value: String(typeSelect.value || "") },
          { name: "EventName", value: type.name || "" },
          { name: "Remark", value: remark.input.value }
        ];
        Promise.all(files.slice(0, JUSTIFY_FILES).map(readOne)).then(function (ready) {
          ready.forEach(function (file, index) {
            if (!file) return;
            fields.push({ name: "file" + (index + 1), fileName: file.fileName, mime: file.mime, fileBase64: file.fileBase64 });
          });
          return call("/server/api/PupilCard/RequestJustification", {}, { kind: "multipart", fields: fields });
        }).then(function (result) {
          busy = false;
          var payload = result && result.payload;
          if (payload && payload.status) { ui.close(); cache = {}; beta.render(); }
          else window.alert(beta.t("error"));
        }).catch(function () { busy = false; });
      });
    }));
  }

  function showRequests() {
    call("/server/api/PupilCard/GetPupilJustificationRequestList", pupil(4, state.periodID || 0)).then(function (result) {
      var rows = dataOf(result) || [];
      var ui = dialog(tx("requests"));
      if (!rows.length) ui.body.appendChild(el("div", "meta", tx("empty")));
      rows.forEach(function (row) {
        var item = el("div", "hw");
        item.appendChild(el("div", "", (row.eventName || "") + " · " + (row.status == null ? "" : row.status)));
        item.appendChild(el("div", "meta", [fmt(row.startDate), row.startHour, row.remark].filter(Boolean).join(" · ")));
        (row.files || []).forEach(function (file) {
          item.appendChild(button(file.fileName || tx("download"), "ghost", function () { download(file.fileKey, file.fileName); }));
        });
        item.appendChild(button(tx("cancel"), "danger", function () {
          confirmBox(tx("cancel"), row.eventName || "", function () {
            write("/server/api/PupilCard/CancelJustificationRequest", { StudentID: student().id, JustificationReqID: row.id });
            ui.close();
          });
        }));
        ui.body.appendChild(item);
      });
    });
  }

  function paintOutEvents(main, data) {
    var head = pageHead(tx("outEvents"));
    head.appendChild(periodPicker(function () { beta.render(); }));
    main.appendChild(head);
    var rows = data.events || [];
    if (!rows.length) { main.appendChild(emptyBox()); return; }
    var table = document.createElement("table");
    table.className = "data";
    var header = table.insertRow();
    [tx("date"), tx("type"), tx("subject"), tx("teacher"), tx("remark")].forEach(function (label) {
      var th = document.createElement("th");
      th.textContent = label;
      header.appendChild(th);
    });
    rows.forEach(function (row) {
      var tr = table.insertRow();
      [fmt(row.eventDate), row.eventType || "", row.eventName || "", ((row.creatorFirstName || "") + " " + (row.creatorLastName || "")).trim(), row.remark || ""].forEach(function (value) {
        tr.insertCell().textContent = value;
      });
    });
    var wrap = el("section", "wt-card");
    wrap.appendChild(table);
    main.appendChild(wrap);
  }

  function paintCurrentGrades(main, rows) {
    var head = pageHead(tx("current"));
    head.appendChild(periodPicker(function () { beta.render(); }));
    main.appendChild(head);
    if (!Array.isArray(rows) || !rows.length) { main.appendChild(emptyBox()); return; }
    var table = document.createElement("table");
    table.className = "data";
    var header = table.insertRow();
    [tx("date"), tx("subject"), tx("type"), tx("grade"), tx("weight"), tx("teacher"), tx("remark")].forEach(function (label) {
      var th = document.createElement("th");
      th.textContent = label;
      header.appendChild(th);
    });
    rows.forEach(function (row) {
      var tr = table.insertRow();
      tr.style.cursor = "pointer";
      [fmt(row.date), (row.subject || "") + (row.level ? " (" + row.level + ")" : ""), row.title || row.type || "", row.grade != null ? row.grade : (row.gradeTranslation || row.assessment || ""), row.weight != null ? row.weight : "", ((row.teacherFirstName || "") + " " + (row.teacherLastName || "")).trim(), row.remark || ""].forEach(function (value) {
        tr.insertCell().textContent = value == null ? "" : String(value);
      });
      tr.addEventListener("click", function () {
        var ui = dialog(row.title || tx("details"));
        ui.body.appendChild(el("div", "", (row.subject || "") + " · " + (row.grade != null ? row.grade : "")));
        ui.body.appendChild(el("div", "meta", [row.type, fmt(row.date), row.weight != null ? tx("weight") + " " + row.weight : ""].filter(Boolean).join(" · ")));
        if (row.remark) ui.body.appendChild(el("div", "", row.remark));
        (row.components || []).forEach(function (part) {
          ui.body.appendChild(el("div", "meta", (part.name || part.title || "") + " · " + (part.grade != null ? part.grade : "")));
        });
      });
    });
    var wrap = el("section", "wt-card");
    wrap.appendChild(table);
    main.appendChild(wrap);
  }

  function paintFinal(main, data) {
    var head = pageHead(tx("final"));
    head.appendChild(periodPicker(function () { beta.render(); }));
    main.appendChild(head);
    var period = Array.isArray(data.period) ? data.period : [];
    var periodCard = el("section", "wt-card");
    periodCard.appendChild(el("div", "wt-card-title", tx("periodGrades")));
    var table = document.createElement("table");
    table.className = "data";
    var header = table.insertRow();
    [tx("subject"), tx("weighted"), tx("finalGrade"), tx("assessment")].forEach(function (label) {
      var th = document.createElement("th");
      th.textContent = label;
      header.appendChild(th);
    });
    period.forEach(function (row) {
      var tr = table.insertRow();
      [row.subject_name || "", row.weighted_grade != null ? row.weighted_grade : "", row.final_grade != null ? row.final_grade : "", row.assesment || ""].forEach(function (value) {
        tr.insertCell().textContent = String(value);
      });
    });
    periodCard.appendChild(table);
    if (!period.length) periodCard.appendChild(el("div", "meta", tx("empty")));
    main.appendChild(periodCard);

    var exams = (data.matriculation && data.matriculation.grades) || [];
    var examCard = el("section", "wt-card");
    examCard.appendChild(el("div", "wt-card-title", tx("matriculation")));
    var examTable = document.createElement("table");
    examTable.className = "data";
    var examHeader = examTable.insertRow();
    [tx("subject"), tx("magen"), tx("bagrut"), tx("finalGrade")].forEach(function (label) {
      var th = document.createElement("th");
      th.textContent = label;
      examHeader.appendChild(th);
    });
    exams.forEach(function (row) {
      var tr = examTable.insertRow();
      [row.examFullName || row.examTitle || row.subjectName || "", row.magenGrade != null ? row.magenGrade : "", row.bagrutGrade != null ? row.bagrutGrade : "", row.finalGrade != null ? row.finalGrade : (row.grade != null ? row.grade : "")].forEach(function (value) {
        tr.insertCell().textContent = String(value);
      });
    });
    examCard.appendChild(examTable);
    if (!exams.length) examCard.appendChild(el("div", "meta", tx("empty")));
    main.appendChild(examCard);
  }

  function paintComponents(main, data) {
    var head = pageHead(tx("components"), data.isLocked ? tx("locked") : tx("unlocked"));
    head.appendChild(periodPicker(function () { beta.render(); }));
    main.appendChild(head);
    var rows = data.evaluations || [];
    if (!rows.length) { main.appendChild(emptyBox()); return; }
    var bank = {};
    (data.assesmentBank || []).forEach(function (item) { bank[item.id] = item.maleAssesment || item.femaleAssesment || ""; });
    var table = document.createElement("table");
    table.className = "data";
    var header = table.insertRow();
    [tx("subject"), tx("grade"), tx("assessment"), tx("remark")].forEach(function (label) {
      var th = document.createElement("th");
      th.textContent = label;
      header.appendChild(th);
    });
    rows.forEach(function (row) {
      var tr = table.insertRow();
      [row.subject_name || "", row.numeric_grade != null ? row.numeric_grade : "", bank[row.assesment_id] || "", row.text || ""].forEach(function (value) {
        tr.insertCell().textContent = String(value);
      });
    });
    var wrap = el("section", "wt-card");
    wrap.appendChild(table);
    main.appendChild(wrap);
  }

  function paintAlerts(main, rows) {
    rows = Array.isArray(rows) ? rows.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); }) : [];
    state.unreadAlerts = rows.filter(function (row) { return !row.read_date; }).length;
    var head = pageHead(tx("alerts"), String(state.unreadAlerts));
    var filter = document.createElement("select");
    [["all", tx("all")], ["unread", tx("unread")], ["read", tx("markRead")]].forEach(function (pair) {
      var option = document.createElement("option");
      option.value = pair[0];
      option.textContent = pair[1];
      filter.appendChild(option);
    });
    filter.value = state.alertFilter || "all";
    filter.addEventListener("change", function () { state.alertFilter = filter.value; beta.render(); });
    head.appendChild(filter);
    main.appendChild(head);
    var shown = rows.filter(function (row) {
      if (state.alertFilter === "unread") return !row.read_date;
      if (state.alertFilter === "read") return !!row.read_date;
      return true;
    });
    if (!shown.length) { main.appendChild(emptyBox()); return; }
    var cardBox = el("section", "wt-card");
    shown.forEach(function (row) {
      var item = el("button", "msg" + (!row.read_date ? " unread" : ""));
      item.type = "button";
      item.appendChild(el("div", "", row.message || ""));
      item.appendChild(el("div", "meta", fmt(row.date)));
      item.addEventListener("click", function () {
        write("/server/api/Notification/UpdateNotificationReadStatus", { isRead: !row.read_date, notifiactionsList: [row.itemId] });
      });
      cardBox.appendChild(item);
    });
    main.appendChild(cardBox);
  }

  window.__wtnSectionCall = call;
  if (!state.folder) state.folder = "inbox";
  if (!state.page) state.page = 1;
  beta.render();
})();
