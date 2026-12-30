(function () {
  if (window.top !== window) return;
  if (window.__wtnApiInstalled) return;
  window.__wtnApiInstalled = true;

  var API = "https://webtopserver.smartschool.co.il";
  var recordOn = false;
  var apiMap = [];

  function keysOf(value) {
    if (!value || typeof value !== "object") return [];
    if (Array.isArray(value)) {
      return value.length && value[0] && typeof value[0] === "object" ? Object.keys(value[0]).slice(0, 24) : ["[]"];
    }
    return Object.keys(value).slice(0, 40);
  }

  function remember(method, path, reqKeys, status, resKeys) {
    if (!recordOn) return;
    apiMap.push({
      method: method,
      path: path,
      requestKeys: reqKeys,
      status: status,
      responseKeys: resKeys
    });
    if (apiMap.length > 200) apiMap.shift();
  }

  function readToken() {
    try {
      var parts = String(document.cookie || "").split(";");
      for (var i = 0; i < parts.length; i++) {
        var bit = parts[i].trim();
        if (bit.indexOf("webToken=") === 0) return bit.slice(9);
      }
    } catch (e) {}
    try {
      var stored = localStorage.getItem("webToken") || localStorage.getItem("token") || "";
      if (stored) return stored;
    } catch (e2) {}
    return "";
  }

  function post(path, body) {
    var payload = body || {};
    var headers = { "Content-Type": "application/json; charset=utf-8" };
    var token = readToken();
    if (token) headers.Cookie = "webToken=" + token;
    return fetch(API + path, {
      method: "POST",
      credentials: "include",
      headers: headers,
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.text().then(function (text) {
        var json = null;
        try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
        remember("POST", path, keysOf(payload), res.status, keysOf(json));
        return { status: res.status, json: json, keys: keysOf(json) };
      });
    }).catch(function (err) {
      remember("POST", path, keysOf(payload), 0, []);
      return { status: 0, json: null, keys: [], error: String(err && err.message ? err.message : err) };
    });
  }

  function dataOf(result) {
    if (!result || !result.json) return null;
    if (result.json.data !== undefined) return result.json.data;
    return result.json;
  }

  function text(value) {
    return value == null ? "" : String(value);
  }

  function pick(obj, names) {
    if (!obj) return "";
    for (var i = 0; i < names.length; i++) {
      if (obj[names[i]] != null && obj[names[i]] !== "") return obj[names[i]];
    }
    return "";
  }

  function studentFrom(settings, dashboard) {
    var child = null;
    var children = settings && (settings.children || settings.Children);
    if (Array.isArray(children) && children.length) child = children[0];
    var dash = dashboard && (dashboard.student || dashboard.pupil || dashboard);
    return {
      id: text(pick(child || {}, ["id", "studentId", "StudentId"]) || pick(dash || {}, ["id", "studentId", "studentID"])),
      firstName: text(pick(child || {}, ["firstName", "FirstName"]) || pick(dash || {}, ["firstName"])),
      lastName: text(pick(child || {}, ["lastName", "LastName"]) || pick(dash || {}, ["lastName"])),
      classCode: Number(pick(child || {}, ["classCode", "ClassCode"]) || 0),
      classNum: Number(pick(child || {}, ["classNum", "classNumber", "ClassNumber"]) || 0),
      classLabel: text(pick(child || {}, ["className", "classLabel"])),
      school: text(pick(settings || {}, ["schoolName", "SchoolName"]) || pick(dash || {}, ["schoolName"])),
      year: Number(pick(settings || {}, ["currentStudyYear", "studyYear"]) || new Date().getFullYear())
    };
  }

  function lessonsFrom(raw) {
    var out = [];
    var data = raw && raw.data !== undefined ? raw.data : raw;
    var days = Array.isArray(data) ? data : (data && (data.days || data.week || data.events)) || [];
    if (data && data.events && Array.isArray(data.events.events)) days = data.events.events;
    function add(item, day) {
      if (!item || typeof item !== "object") return;
      out.push({
        day: text(day || pick(item, ["day", "dayName", "date"])),
        time: text(pick(item, ["fromTime", "startTime", "hour", "time"])),
        subject: text(pick(item, ["subject", "subjectName", "lessonName", "name"])),
        room: text(pick(item, ["room", "roomName", "classRoom"])),
        teacher: text(pick(item, ["teacher", "teacherName"])),
        change: text(pick(item, ["change", "remark", "note", "substitution"]))
      });
    }
    if (Array.isArray(days)) {
      days.forEach(function (day) {
        if (day && Array.isArray(day.lessons)) day.lessons.forEach(function (lesson) { add(lesson, pick(day, ["day", "dayName", "date"])); });
        else if (day && Array.isArray(day.hours)) day.hours.forEach(function (lesson) { add(lesson, pick(day, ["day", "date"])); });
        else add(day, "");
      });
    }
    return out.filter(function (row) { return row.subject || row.time; });
  }

  function homeworkFrom(raw) {
    var data = raw && raw.data !== undefined ? raw.data : raw;
    var rows = Array.isArray(data) ? data : (data && (data.homeWork || data.homework || data.lessons)) || [];
    if (!Array.isArray(rows)) return [];
    return rows.map(function (item) {
      return {
        subject: text(pick(item, ["subject", "subjectName", "professionName"])),
        text: text(pick(item, ["homework", "homeWork", "text", "remark", "lessonSubject"])),
        due: text(pick(item, ["dueDate", "date", "lessonDate"]))
      };
    }).filter(function (row) { return row.subject || row.text; });
  }

  function messagesFrom(raw) {
    var data = raw && raw.data !== undefined ? raw.data : raw;
    var rows = Array.isArray(data) ? data : [];
    return rows.map(function (item) {
      var from = text(pick(item, ["sender", "from"]) || ((item.student_F_name || "") + " " + (item.student_L_name || "")).trim());
      return {
        id: text(pick(item, ["messageId", "id", "msgId"])),
        subject: text(pick(item, ["subject", "title"])),
        from: from,
        sent: text(pick(item, ["sendingDate", "sendDate", "date"])),
        unread: item.hasRead === false || item.hasRead === 0 || item.HasRead === false
      };
    });
  }

  function gradesFrom(raw) {
    var data = raw && raw.data !== undefined ? raw.data : raw;
    var rows = Array.isArray(data) ? data : (data && (data.grades || data.Grades)) || [];
    if (!Array.isArray(rows)) return [];
    return rows.map(function (item) {
      return {
        subject: text(pick(item, ["subject", "subjectName", "professionName"])),
        grade: text(pick(item, ["grade", "finalGrade", "score", "mark"])),
        date: text(pick(item, ["date", "gradeDate"]))
      };
    }).filter(function (row) { return row.subject || row.grade; });
  }

  function eventsFrom(raw) {
    var data = raw && raw.data !== undefined ? raw.data : raw;
    var rows = Array.isArray(data) ? data : (data && (data.events || data.disciplineEvents || data.list)) || [];
    if (!Array.isArray(rows)) return [];
    return rows.map(function (item) {
      return {
        title: text(pick(item, ["title", "eventName", "subject", "remark", "description"])),
        when: text(pick(item, ["date", "eventDate", "startDate"])),
        kind: text(pick(item, ["type", "eventType", "category"]))
      };
    }).filter(function (row) { return row.title; });
  }

  window.__wtnApiSetRecord = function (on) {
    recordOn = !!on;
    if (!recordOn) apiMap = [];
  };

  window.__wtnApiMap = function () {
    return apiMap.slice();
  };

  window.__wtnApiLoad = function () {
    var report = [];
    function note(name, result) {
      report.push({ name: name, status: result.status, keys: result.keys || [] });
    }
    return post("/server/api/dashboard/CheckToken", {}).then(function (tokenCheck) {
      note("CheckToken", tokenCheck);
      var ok = tokenCheck.json && (tokenCheck.json.data === true || tokenCheck.json === true);
      if (tokenCheck.status === 401 || tokenCheck.status === 403 || ok === false) {
        return { ok: false, expired: true, report: report };
      }
      return Promise.all([
        post("/server/api/PupilCard/GetSettingsList", {}),
        post("/server/api/dashboard/InitDashboard", {}),
        post("/server/api/messageBox/GetMessagesInbox", { PageId: 1, LabelId: 0, HasRead: null, SearchQuery: "" }),
        post("/server/api/Menu/GetPreviewUnreadNotifications", {}),
        post("/server/api/Menu/GetMenuCounters", {})
      ]).then(function (first) {
        first.forEach(function (result, index) {
          note(["GetSettingsList", "InitDashboard", "GetMessagesInbox", "GetPreviewUnreadNotifications", "GetMenuCounters"][index], result);
        });
        var student = studentFrom(dataOf(first[0]) || {}, dataOf(first[1]) || {});
        var year = student.year || new Date().getFullYear();
        return Promise.all([
          post("/server/api/PupilCard/GetPupilScheduale", {
            weekIndex: 0, viewType: 0, studyYear: year, studentID: student.id, classCode: student.classCode, moduleID: 10
          }),
          post("/server/api/dashboard/WeeklySchedualeForToday", {
            InstitutionCode: 0, SelectedDate: new Date().toISOString(), View: "weekly", spaceId: 0, language: "he"
          }),
          post("/server/api/dashboard/GetHomeWork", { id: student.id, ClassCode: student.classCode, ClassNumber: student.classNum }),
          post("/server/api/PupilCard/GetPupilGrades", { studentID: student.id, studyYear: year, classCode: student.classCode }),
          post("/server/api/dashboard/GetGrades", { id: student.id, ClassCode: student.classCode }),
          post("/server/api/PupilCard/GetPupilDiciplineEvents", {
            weekIndex: 0, viewType: 0, studyYear: year, studentID: student.id, classCode: student.classCode, moduleID: 4
          })
        ]).then(function (rest) {
          ["GetPupilScheduale", "WeeklySchedualeForToday", "GetHomeWork", "GetPupilGrades", "GetGrades", "GetPupilDiciplineEvents"].forEach(function (name, index) {
            note(name, rest[index]);
          });
          var schedule = lessonsFrom(rest[0].json);
          if (!schedule.length) schedule = lessonsFrom(rest[1].json);
          var grades = gradesFrom(rest[3].json);
          if (!grades.length) grades = gradesFrom(rest[4].json);
          return {
            ok: true,
            expired: false,
            student: student,
            schedule: schedule,
            homework: homeworkFrom(rest[2].json),
            messages: messagesFrom(first[2].json),
            grades: grades,
            events: eventsFrom(rest[5].json),
            attendance: eventsFrom(rest[5].json),
            notifications: dataOf(first[3]) || [],
            report: report
          };
        });
      });
    });
  };

  window.__wtnApiReadMessage = function (messageId) {
    return post("/server/api/messageBox/GetMessagesInboxData", {
      MessageId: messageId,
      FilterId: 0,
      IsInbox: true,
      hasRead: null
    }).then(function (result) {
      var data = dataOf(result) || {};
      var message = data.messageData || data;
      return {
        status: result.status,
        keys: result.keys,
        subject: text(pick(message, ["subject", "title"])),
        from: text(pick(message, ["privateName", "sender"]) + " " + pick(message, ["lastName"])),
        body: text(pick(message, ["messageContent", "body", "content"])).replace(/<[^>]+>/g, " ")
      };
    });
  };
})();
