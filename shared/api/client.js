(function () {
  if (window.top !== window) return;
  if (window.__wtnApiInstalled) return;
  window.__wtnApiInstalled = true;

  var recordOn = false;
  var apiMap = [];

  function stripPath(url) {
    try {
      var path = String(url || "").split("?")[0];
      path = path.replace(/^https?:\/\/[^/]+/i, "");
      return path.replace(/\/[A-Za-z0-9_%-]{12,}/g, "/:id").replace(/\/\d+/g, "/:n");
    } catch (e) {
      return "";
    }
  }

  function remember(method, url, status, requestBody, responseText) {
    if (!recordOn) return;
    var req = null;
    var res = null;
    try { req = requestBody ? JSON.parse(requestBody) : null; } catch (e) {}
    try { res = responseText ? JSON.parse(responseText) : null; } catch (e2) {}
    var paths = window.WtnParse ? window.WtnParse.keyPaths(res, "", [], 0) : [];
    apiMap.push({
      method: method || "GET",
      path: stripPath(url),
      status: status || 0,
      requestKeys: req && typeof req === "object" ? Object.keys(req).slice(0, 20) : [],
      responseKeys: paths
    });
    if (apiMap.length > 300) apiMap.shift();
  }

  var nativeFetch = window.fetch;
  if (typeof nativeFetch === "function") {
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      var method = (init && init.method) || (input && input.method) || "GET";
      var body = init && typeof init.body === "string" ? init.body : "";
      return nativeFetch.apply(this, arguments).then(function (res) {
        if (recordOn && /smartschool\.co\.il/i.test(url)) {
          res.clone().text().then(function (text) { remember(method, url, res.status, body, text); }).catch(function () {});
        }
        return res;
      });
    };
  }

  var xhrOpen = XMLHttpRequest.prototype.open;
  var xhrSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__wtnMethod = method;
    this.__wtnUrl = url;
    return xhrOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    var xhr = this;
    if (recordOn) {
      xhr.addEventListener("load", function () {
        if (/smartschool\.co\.il/i.test(String(xhr.__wtnUrl || ""))) {
          remember(xhr.__wtnMethod, xhr.__wtnUrl, xhr.status, typeof body === "string" ? body : "", xhr.responseText || "");
        }
      });
    }
    return xhrSend.apply(this, arguments);
  };

  function postHost(message) {
    try {
      if (window.chrome && window.chrome.webview) window.chrome.webview.postMessage(message);
      else if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.webtop) {
        window.webkit.messageHandlers.webtop.postMessage(JSON.stringify(message));
      }
    } catch (e) {}
  }

  window.__wtnApiSetRecord = function (on) {
    recordOn = !!on;
    if (!on) apiMap = [];
  };
  window.__wtnApiMap = function () { return apiMap.slice(); };

  function apiRoot() {
    return window.__wtnApiRoot || "https://webtopserver.smartschool.co.il";
  }

  var hostWait = {};
  window.__wtnApiReply = function (reqId, status, text) {
    var wait = hostWait[reqId];
    if (!wait) return;
    delete hostWait[reqId];
    var json = null;
    try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
    wait({ status: status || 0, json: json });
  };

  function hostPost(path, body) {
    return new Promise(function (resolve) {
      var reqId = "h" + Date.now() + Math.random().toString(16).slice(2);
      hostWait[reqId] = resolve;
      postHost({ type: "apiRequest", reqId: reqId, path: path, body: body || {} });
      setTimeout(function () {
        if (!hostWait[reqId]) return;
        delete hostWait[reqId];
        resolve({ status: 0, json: null });
      }, 25000);
    });
  }

  window.__wtnApiPost = function (reqId, path, body) {
    return fetch(apiRoot() + path, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json; charset=utf-8", "Accept": "application/json" },
      body: JSON.stringify(body || {})
    }).then(function (res) {
      return res.text().then(function (text) {
        postHost({ type: "apiProxy", reqId: reqId, status: res.status, body: text });
      });
    }).catch(function () {
      postHost({ type: "apiProxy", reqId: reqId, status: 0, body: "" });
    });
  };

  function apiPost(path, body) {
    if (window.__wtnHostTransport) return hostPost(path, body);
    return fetch(apiRoot() + path, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json; charset=utf-8", "Accept": "application/json" },
      body: JSON.stringify(body || {})
    }).then(function (res) {
      return res.json().then(function (json) { return { status: res.status, json: json }; });
    }).catch(function () { return { status: 0, json: null }; });
  }

  function card(student, year, weekIndex, moduleID) {
    return { weekIndex: weekIndex || 0, viewType: 0, studyYear: year, studentID: student.id, classCode: student.classCode, moduleID: moduleID };
  }

  function findInstitution(node, depth) {
    if (!node || depth > 4) return 0;
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) {
        var found = findInstitution(node[i], depth + 1);
        if (found) return found;
      }
      return 0;
    }
    if (typeof node !== "object") return 0;
    var direct = Number(node.institutionCode || node.InstitutionCode || 0);
    if (direct) return direct;
    var keys = Object.keys(node);
    for (var k = 0; k < keys.length; k++) {
      var nested = findInstitution(node[keys[k]], depth + 1);
      if (nested) return nested;
    }
    return 0;
  }

  function dataOf(result) {
    if (!result || !result.json) return null;
    if (result.json.status === false) return null;
    return result.json.data !== undefined ? result.json.data : result.json;
  }

  window.__wtnApiLoad = function (reqId, weekIndex) {
    var parse = window.WtnParse;
    var year = parse.schoolYear(new Date());
    return apiPost("/server/api/dashboard/CheckToken", {}).then(function (token) {
      if (token.status === 401 || (token.json && token.json.data === false)) {
        postHost({ type: "apiResult", reqId: reqId, ok: false, expired: true });
        return;
      }
      if (!token.json || token.json.data !== true) {
        postHost({ type: "apiResult", reqId: reqId, ok: false, error: "token" });
        return;
      }
      return apiPost("/server/api/dashboard/InitDashboard", {}).then(function (dash) {
        var students = parse.studentsFrom(dataOf(dash));
        var student = students[0] || window.__wtnApiLoginSnapshot() || {};
        year = student.studyYear || year;
        var inboxP = apiPost("/server/api/messageBox/GetMessagesInbox", { PageId: 1, LabelId: 0, HasRead: null, SearchQuery: "" });
        var linkedP = apiPost("/server/api/user/GetMultipleUsersForUser", {});
        return Promise.all([inboxP, linkedP]).then(function (base) {
          var institution = Number(student.institutionCode || 0) || findInstitution(dataOf(dash), 0) || findInstitution(dataOf(base[1]), 0);
          var messages = parse.messagesFrom(dataOf(base[0]));
          function board(monthOffset) {
            if (!institution) return Promise.resolve({ json: null });
            var when = new Date();
            when.setMonth(when.getMonth() + monthOffset, 1);
            return apiPost("/server/api/shotef/EventsTestsBoard", {
              institutionCode: institution,
              selectedDate: when.toISOString().slice(0, 19),
              selectedView: 3,
              loadFilters: true,
              studyYear: year
            });
          }
          if (!student.id) {
            return Promise.all([board(0), board(1)]).then(function (boards) {
              postHost({
                type: "apiResult", reqId: reqId, ok: true,
                data: {
                  student: student, schedule: [], todaySchedule: [], homework: [],
                  messages: messages, messagesOk: true, grades: [], attendance: [],
                  events: parse.eventsFrom(dataOf(boards[0])).concat(parse.eventsFrom(dataOf(boards[1]))),
                  eventsOk: !!institution, scheduleOk: false
                }
              });
            });
          }
          var classNum = student.classNum || student.classNumber || 0;
          return Promise.all([
            apiPost("/server/api/PupilCard/GetPupilLessonsAndHomework", card(student, year, weekIndex, 11)),
            apiPost("/server/api/PupilCard/GetPupilLessonsAndHomework", card(student, year, 0, 11)),
            apiPost("/server/api/dashboard/GetHomeWork", { id: student.id, ClassCode: student.classCode, ClassNumber: classNum }),
            apiPost("/server/api/PupilCard/GetPupilGrades", card(student, year, 0, 6)),
            apiPost("/server/api/PupilCard/GetPupilDiciplineEvents", card(student, year, 0, 4)),
            board(0),
            board(1)
          ]).then(function (parts) {
            var schedule = parse.lessonsFrom(dataOf(parts[0]));
            var today = parse.lessonsFrom(dataOf(parts[1]));
            var homework = parse.homeworkFrom(dataOf(parts[2]));
            var grades = parse.gradesFrom(dataOf(parts[3]));
            var attendance = parse.disciplineFrom(dataOf(parts[4]));
            var events = [];
            parse.eventsFrom(dataOf(parts[5])).concat(parse.eventsFrom(dataOf(parts[6]))).forEach(function (row) {
              var key = (row.title || "") + "|" + (row.when || "");
              if (!events.some(function (seen) { return (seen.title || "") + "|" + (seen.when || "") === key; })) events.push(row);
            });
            var retries = [];
            if (!schedule.length) retries.push(apiPost("/server/api/PupilCard/GetPupilScheduale", card(student, year, weekIndex, 10)).then(function (res) { schedule = parse.lessonsFrom(dataOf(res)); }));
            if (!today.length) retries.push(apiPost("/server/api/dashboard/ShotefSchedualeDataForToday", { id: student.id, ClassCode: student.classCode, ClassNumber: classNum }).then(function (res) { today = parse.lessonsFrom(dataOf(res)); }));
            if (!grades.length) retries.push(apiPost("/server/api/PupilCard/GetPupilGrades", card(student, year, 0, 10)).then(function (res) {
              grades = parse.gradesFrom(dataOf(res));
              if (grades.length) return null;
              return apiPost("/server/api/dashboard/GetGrades", { id: student.id, ClassCode: student.classCode }).then(function (dashGrades) { grades = parse.gradesFrom(dataOf(dashGrades)); });
            }));
            if (!attendance.length) retries.push(apiPost("/server/api/PupilCard/GetPupilDiciplineEvents", card(student, year, 0, 10)).then(function (res) {
              attendance = parse.disciplineFrom(dataOf(res));
              if (attendance.length) return null;
              return apiPost("/server/api/dashboard/GetPupilDiciplineEvents", { id: student.id, ClassCode: student.classCode }).then(function (dashAtt) { attendance = parse.disciplineFrom(dataOf(dashAtt)); });
            }));
            return Promise.all(retries).then(function () {
              if (!today.length && institution) {
                return apiPost("/server/api/dashboard/WeeklySchedualeForToday", {
                  InstitutionCode: institution, SelectedDate: new Date().toISOString().slice(0, 19), View: "daily",
                  spaceId: 0, language: "he", item: "", ClassNum: classNum, ClassCode: student.classCode, ChildId: student.id, year: year
                }).then(function (res) { today = parse.lessonsFrom(dataOf(res)); });
              }
            }).then(function () {
              var iso = new Date().toISOString().slice(0, 10);
              var dayIndex = new Date().getDay() + 1;
              today = today.filter(function (row) { return (row.date && row.date.slice(0, 10) === iso) || (!row.date && Number(row.dayIndex) === dayIndex); });
              postHost({
                type: "apiResult", reqId: reqId, ok: true,
                data: {
                  student: student,
                  updated: new Date().toISOString(),
                  weekIndex: weekIndex || 0,
                  schedule: schedule,
                  todaySchedule: today,
                  scheduleOk: schedule.length > 0 || today.length > 0,
                  homework: homework,
                  homeworkOk: true,
                  messages: messages,
                  messagesOk: true,
                  grades: grades,
                  gradesOk: grades.length > 0,
                  events: events,
                  eventsOk: !!institution,
                  attendance: attendance,
                  attendanceOk: true
                }
              });
            });
          });
        });
      });
    }).catch(function () {
      postHost({ type: "apiResult", reqId: reqId, ok: false, error: "load" });
    });
  };

  window.__wtnApiReadMessage = function (messageId) {
    return apiPost("/server/api/messageBox/GetMessagesInboxData", {
      MessageId: messageId,
      FilterId: 0,
      IsInBox: true
    }).then(function (result) {
      var data = dataOf(result) || {};
      var message = data.messageData || data;
      var body = String(message.messageContent || "").replace(/<[^>]+>/g, " ");
      postHost({ type: "messageBody", id: messageId, subject: message.subject || "", body: body });
    });
  };

  window.__wtnApiLoginSnapshot = function () {
    var found = null;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        var raw = localStorage.getItem(key);
        if (!raw || raw.charAt(0) !== "{") continue;
        var parsed = JSON.parse(raw);
        var data = parsed && (parsed.data || parsed);
        if (data && data.id && (data.classCode != null || data.firstName)) {
          found = {
            id: String(data.id),
            firstName: data.firstName || "",
            lastName: data.lastName || "",
            classCode: data.classCode || 0,
            classNumber: data.classNumber || data.classNum || 0,
            studyYear: data.studyYear || 0,
            schoolName: data.schoolName || "",
            institutionCode: data.institutionCode || data.firstInstitutionCode || 0
          };
          break;
        }
      }
    } catch (e) {}
    postHost({ type: "loginSnapshot", student: found });
    return found;
  };
})();
