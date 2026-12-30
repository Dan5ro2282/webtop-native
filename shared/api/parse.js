(function (root) {
  function text(value) {
    var raw = value == null ? "" : String(value);
    raw = raw.replace(/\\"/g, "\"").replace(/\\n/g, "\n").replace(/\\\\/g, "\\");
    raw = raw.replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
    return raw;
  }
  function pick(obj, names) {
    if (!obj || typeof obj !== "object") return "";
    for (var i = 0; i < names.length; i++) {
      if (obj[names[i]] != null && obj[names[i]] !== "") return obj[names[i]];
    }
    return "";
  }
  function listOf(data) {
    if (Array.isArray(data)) return data.filter(function (row) { return row && typeof row === "object"; });
    if (!data || typeof data !== "object") return [];
    var keys = ["childrens", "children", "diciplineEvents", "dataTable", "events", "exams", "grades", "items", "list", "rows"];
    for (var i = 0; i < keys.length; i++) {
      var value = data[keys[i]];
      if (Array.isArray(value)) return value.filter(function (row) { return row && typeof row === "object"; });
      if (value && typeof value === "object") {
        var nested = listOf(value);
        if (nested.length) return nested;
      }
    }
    return [];
  }

  var HEB_GRADES = { 1: "א", 2: "ב", 3: "ג", 4: "ד", 5: "ה", 6: "ו", 7: "ז", 8: "ח", 9: "ט", 10: "י", 11: "יא", 12: "יב", 13: "יג", 14: "יד" };
  function classLabelOf(classCode, classNum) {
    var code = Number(classCode || 0);
    var num = Number(classNum || 0);
    if (!code) return "";
    var grade = HEB_GRADES[code] || String(code);
    return num ? grade + "' " + num : grade;
  }
  // Did the server answer this request with data (status !== false)?
  function okResult(result) {
    if (!result || !result.json || typeof result.json !== "object") return false;
    if (result.status && (result.status < 200 || result.status >= 300)) return false;
    if (result.json.status === false) return false;
    return result.json.data !== undefined && result.json.data !== null;
  }
  function homeworkFromLessons(days) {
    var out = [];
    if (days && !Array.isArray(days) && typeof days === "object") days = days.scheduale || days.schedule;
    if (!Array.isArray(days)) return out;
    days.forEach(function (day) {
      if (!day || typeof day !== "object") return;
      (Array.isArray(day.hoursData) ? day.hoursData : []).forEach(function (hour) {
        var entries = (hour && (hour.scheduale || hour.schedule)) || [];
        if (!Array.isArray(entries)) return;
        entries.forEach(function (entry) {
          if (!entry || typeof entry !== "object") return;
          var hw = text(entry.homeWork || entry.homework || "").trim();
          if (!hw) return;
          var subject = text(pick(entry, ["subject_name", "subjectName", "subject"]));
          var due = text(entry.homeworkDue || day.date).slice(0, 10);
          var key = subject + "|" + hw;
          if (out.some(function (seen) { return seen.subject + "|" + seen.text === key; })) return;
          out.push({ subject: subject, text: hw, due: due, teacher: text(entry.teacher || "") });
        });
      });
    });
    return out;
  }
  // shotef/ChangesAndMessagesData: exams, events and messages for the class.
  function changesEventsFrom(data) {
    if (!data || typeof data !== "object") return [];
    var out = [];
    function add(rows, kind) {
      if (!Array.isArray(rows)) return;
      rows.forEach(function (row) {
        if (!row || typeof row !== "object") return;
        var title = text(pick(row, ["title", "subject", "name", "content"]));
        if (!title) return;
        out.push({
          title: title,
          when: text(pick(row, ["date", "from_date", "examDate", "eventDate", "startDate"])).slice(0, 10),
          kind: text(row.textualType || row.type || kind),
          room: text(row.rooms || row.roomName || "")
        });
      });
    }
    add(data.exams, "exam");
    add(data.events, "event");
    return out;
  }
  function boardAvailable(board) {
    if (!board || typeof board !== "object") return false;
    return ["exams", "events", "vactications", "vacations", "hours"].some(function (key) { return board[key] != null; });
  }
  function schoolYear(date) {
    var now = date || new Date();
    return now.getMonth() + 1 >= 8 ? now.getFullYear() + 1 : now.getFullYear();
  }
  function studentsFrom(dashboard) {
    return listOf(dashboard).map(function (row) {
      var first = text(pick(row, ["firstName", "FirstName"]));
      var last = text(pick(row, ["lastName", "LastName"]));
      return {
        id: text(pick(row, ["id", "Id", "studentId"])),
        firstName: first,
        lastName: last,
        name: text(pick(row, ["studentName", "fullName", "name"])) || (first + " " + last).trim(),
        classCode: Number(pick(row, ["classCode", "ClassCode"]) || 0),
        classNum: Number(pick(row, ["classNum", "classNumber", "ClassNumber"]) || 0),
        classLabel: text(pick(row, ["className", "ClassName"])) || classLabelOf(pick(row, ["classCode", "ClassCode"]), pick(row, ["classNum", "classNumber", "ClassNumber"])),
        studyYear: Number(pick(row, ["studyYear", "StudyYear"]) || 0),
        school: text(pick(row, ["schoolName", "SchoolName"])),
        institutionCode: Number(pick(row, ["institutionCode", "InstitutionCode"]) || 0)
      };
    }).filter(function (row) { return row.id; });
  }
  function lessonsFrom(days) {
    var out = [];
    if (days && !Array.isArray(days) && typeof days === "object") {
      days = Array.isArray(days.scheduale) ? days.scheduale : (Array.isArray(days.schedule) ? days.schedule : days);
    }
    if (!Array.isArray(days)) return out;
    days.forEach(function (day) {
      if (!day || typeof day !== "object") return;
      var hours = Array.isArray(day.hoursData) ? day.hoursData : [];
      hours.forEach(function (hour) {
        var entries = hour && (hour.scheduale || hour.schedule) || [];
        if (!Array.isArray(entries)) return;
        entries.forEach(function (entry) {
          if (!entry || typeof entry !== "object") return;
          var subject = text(pick(entry, ["subject_name", "subjectName", "subject"]));
          if (!subject) return;
          var changes = [].concat(hour.changes || [], entry.changes || []);
          var changed = changes.some(function (change) { return change && (change.isClassCancel || change.definition); }) || !!entry.isChanged;
          out.push({
            date: text(day.date).slice(0, 10),
            dayIndex: Number(day.dayIndex || entry.day || 0),
            hour: Number(hour.hour || entry.hour || entry.hour_no || 0),
            time: text(hour.hourName || entry.hourName || ""),
            subject: subject,
            teacher: (text(entry.teacherLastName) + " " + text(entry.teacherPrivateName)).trim() || text(entry.teacher),
            room: text(pick(entry, ["room", "roomName"])),
            homework: text(entry.homeWork || entry.homework || ""),
            topic: text(entry.descClass || ""),
            changed: changed
          });
        });
      });
    });
    return out;
  }
  function homeworkFrom(data) {
    return listOf(data).map(function (row) {
      return {
        subject: text(pick(row, ["lesson", "lessonSubject", "subject_name", "subjectName", "subject"])),
        text: text(pick(row, ["homeworkData", "homeWork", "homework"])),
        due: text(pick(row, ["date", "lessonDate"])).slice(0, 10),
        teacher: text(row.teacher || "")
      };
    }).filter(function (row) { return row.subject && row.text; });
  }
  function messagesFrom(data) {
    var rows = Array.isArray(data) ? data : listOf(data);
    return rows.map(function (row) {
      var sender = (text(row.student_L_name) + " " + text(row.student_F_name)).trim() || text(pick(row, ["fromTitle", "userTitle"]));
      return {
        id: text(pick(row, ["messageId", "MessageId"])),
        subject: text(pick(row, ["subject", "Subject"])),
        from: sender,
        sent: text(pick(row, ["sendingDate", "SendingDate"])),
        unread: row.hasRead === 0 || row.hasRead === false
      };
    }).filter(function (row) { return row.id; });
  }
  function gradesFrom(data) {
    return listOf(data).map(function (row) {
      return {
        subject: text(pick(row, ["subject", "subjectName"])),
        grade: text(pick(row, ["grade", "gradeTranslation", "assessment"])),
        title: text(row.title || ""),
        date: text(row.date || "").slice(0, 10),
        teacher: (text(row.teacherLastName) + " " + text(row.teacherFirstName)).trim()
      };
    }).filter(function (row) { return row.subject && row.grade; });
  }
  function eventsFrom(board) {
    if (!board || typeof board !== "object") return [];
    var rows = [].concat(board.exams || [], board.events || [], board.vactications || board.vacations || []);
    return rows.filter(function (row) { return row && typeof row === "object"; }).map(function (row) {
      return {
        title: text(pick(row, ["title", "subject", "name"])),
        when: text(pick(row, ["date", "examDate", "eventDate", "startDate"])).slice(0, 10),
        kind: text(row.type || ""),
        room: text(row.roomName || "")
      };
    }).filter(function (row) { return row.title; });
  }
  function disciplineFrom(data) {
    return listOf(data).map(function (row) {
      return {
        title: text(pick(row, ["eventType", "eventName", "event", "subjectName"])),
        when: text(pick(row, ["eventDate", "date"])).slice(0, 10),
        subject: text(pick(row, ["subjectName", "subject"])),
        remark: text(row.remark || "")
      };
    }).filter(function (row) { return row.title || row.when; });
  }
  function keyPaths(value, prefix, out, depth) {
    out = out || [];
    if (depth > 4 || out.length > 80 || value == null) return out;
    if (Array.isArray(value)) {
      out.push((prefix || "data") + "[]#" + value.length);
      if (value.length) keyPaths(value[0], (prefix || "data") + "[]", out, depth + 1);
      return out;
    }
    if (typeof value !== "object") return out;
    Object.keys(value).slice(0, 30).forEach(function (key) {
      var path = prefix ? prefix + "." + key : key;
      out.push(path);
      keyPaths(value[key], path, out, depth + 1);
    });
    return out;
  }
  var api = {
    schoolYear: schoolYear,
    studentsFrom: studentsFrom,
    lessonsFrom: lessonsFrom,
    homeworkFrom: homeworkFrom,
    messagesFrom: messagesFrom,
    gradesFrom: gradesFrom,
    eventsFrom: eventsFrom,
    disciplineFrom: disciplineFrom,
    homeworkFromLessons: homeworkFromLessons,
    changesEventsFrom: changesEventsFrom,
    boardAvailable: boardAvailable,
    okResult: okResult,
    classLabelOf: classLabelOf,
    keyPaths: keyPaths
  };
  root.WtnParse = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : global);
