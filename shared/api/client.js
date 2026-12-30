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

    function ok(result) { return parse.okResult(result); }
    function mergeEvents(lists) {
      var events = [];
      lists.forEach(function (list) {
        (list || []).forEach(function (row) {
          var key = (row.title || "") + "|" + (row.when || "");
          if (!events.some(function (seen) { return (seen.title || "") + "|" + (seen.when || "") === key; })) events.push(row);
        });
      });
      events.sort(function (a, b) { return String(a.when || "").localeCompare(String(b.when || "")); });
      return events;
    }
    function localDay(date) {
      var d = date || new Date();
      return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    }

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
        // Parent accounts list their children in InitDashboard (data.childrens).
        // A student account gets childrens: null there; its own record is in
        // PupilCard/GetSettingsList (data.children, isParent: false).
        var students = parse.studentsFrom(dataOf(dash));
        var settingsP = students.length ? Promise.resolve(null) : apiPost("/server/api/PupilCard/GetSettingsList", {});
        var inboxP = apiPost("/server/api/messageBox/GetMessagesInbox", { PageId: 1, LabelId: 0, HasRead: null, SearchQuery: "" });
        var linkedP = apiPost("/server/api/user/GetMultipleUsersForUser", {});
        return Promise.all([settingsP, inboxP, linkedP]).then(function (base) {
          var settings = base[0] ? dataOf(base[0]) : null;
          if (!students.length && settings) students = parse.studentsFrom(settings);
          var student = students[0] || window.__wtnApiLoginSnapshot() || {};
          if (settings && settings.currentStudyYear) year = Number(settings.currentStudyYear) || year;
          year = student.studyYear || year;
          var messages = parse.messagesFrom(dataOf(base[1]));
          var messagesOk = ok(base[1]);
          var institution = Number(student.institutionCode || 0) || findInstitution(dataOf(dash), 0) || findInstitution(dataOf(base[2]), 0);

          var basicP = student.id && !institution
            ? apiPost("/server/api/user/GetBasicData", { id: student.id, param1: String(year) })
            : Promise.resolve(null);
          var schoolP = student.school ? Promise.resolve(null) : apiPost("/server/api/user/GetInstitutionName", {});

          return Promise.all([basicP, schoolP]).then(function (extra) {
            var basic = extra[0] ? dataOf(extra[0]) : null;
            if (basic && typeof basic === "object") {
              institution = institution || Number(basic.institutionCode || 0);
              if (!student.classCode && basic.class_code) student.classCode = Number(basic.class_code);
              if (!student.classNum && basic.class_num) student.classNum = Number(basic.class_num);
            }
            var schoolName = extra[1] ? dataOf(extra[1]) : null;
            if (!student.school && typeof schoolName === "string") student.school = schoolName;
            student.institutionCode = institution || 0;
            if (!student.studyYear) student.studyYear = year;
            if (!student.classLabel && student.classCode) student.classLabel = parse.classLabelOf(student.classCode, student.classNum || student.classNumber);
            if (!student.name) student.name = ((student.firstName || "") + " " + (student.lastName || "")).trim();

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
            function changes() {
              if (!institution || !student.classCode) return Promise.resolve({ json: null });
              // startWeek: true is what the site's own schedule page sends.
              return apiPost("/server/api/shotef/ChangesAndMessagesData", {
                institutionCode: institution,
                selectedValue: student.classCode + "|" + (student.classNum || student.classNumber || 0),
                typeView: 1,
                todayOnly: false,
                startWeek: true
              });
            }
            function eventsFrom(boards, change) {
              var lists = [];
              var boardOk = false;
              boards.forEach(function (b) {
                var data = dataOf(b);
                if (ok(b) && parse.boardAvailable(data)) {
                  boardOk = true;
                  lists.push(parse.eventsFrom(data));
                }
              });
              var changesOk = ok(change) && !(dataOf(change) && dataOf(change).allowToViewThis === false);
              if (changesOk) lists.push(parse.changesEventsFrom(dataOf(change)));
              return { events: mergeEvents(lists), eventsOk: boardOk || changesOk };
            }

            if (!student.id) {
              return Promise.all([board(0), board(1), changes()]).then(function (parts) {
                var ev = eventsFrom([parts[0], parts[1]], parts[2]);
                postHost({
                  type: "apiResult", reqId: reqId, ok: true,
                  data: {
                    student: student, schedule: [], todaySchedule: [], homework: [],
                    messages: messages, messagesOk: messagesOk, grades: [], attendance: [],
                    events: ev.events, eventsOk: ev.eventsOk,
                    scheduleOk: false, homeworkOk: false, gradesOk: false, attendanceOk: false
                  }
                });
              });
            }

            var classNum = student.classNum || student.classNumber || 0;
            var pupil = { id: student.id, ClassCode: student.classCode, ClassNumber: classNum };
            return Promise.all([
              apiPost("/server/api/PupilCard/GetPupilLessonsAndHomework", card(student, year, weekIndex, 11)),
              apiPost("/server/api/dashboard/GetHomeWork", pupil),
              apiPost("/server/api/PupilCard/GetPupilGrades", card(student, year, 0, 6)),
              apiPost("/server/api/dashboard/GetPupilDiciplineEvents", { id: student.id, ClassCode: student.classCode }),
              board(0),
              board(1),
              changes(),
              weekIndex ? apiPost("/server/api/PupilCard/GetPupilLessonsAndHomework", card(student, year, 0, 11)) : Promise.resolve(null)
            ]).then(function (parts) {
              var weekRes = parts[0];
              var currentWeekRes = weekIndex ? parts[7] : parts[0];
              var hwRes = parts[1];
              var gradesRes = parts[2];
              var discRes = parts[3];

              var schedule = parse.lessonsFrom(dataOf(weekRes));
              var scheduleOk = ok(weekRes) && Array.isArray(dataOf(weekRes));
              var currentWeek = parse.lessonsFrom(dataOf(currentWeekRes));
              var iso = localDay();
              var dayIndex = new Date().getDay() + 1;
              var today = currentWeek.filter(function (row) { return (row.date && row.date.slice(0, 10) === iso) || (!row.date && Number(row.dayIndex) === dayIndex); });

              var homework = parse.homeworkFrom(dataOf(hwRes));
              parse.homeworkFromLessons(dataOf(currentWeekRes)).concat(weekIndex ? parse.homeworkFromLessons(dataOf(weekRes)) : []).forEach(function (row) {
                if (!homework.some(function (seen) { return seen.subject === row.subject && seen.text === row.text; })) homework.push(row);
              });
              homework.sort(function (a, b) { return String(a.due || "").localeCompare(String(b.due || "")); });
              var homeworkOk = ok(hwRes) || (ok(currentWeekRes) && Array.isArray(dataOf(currentWeekRes)));

              var grades = parse.gradesFrom(dataOf(gradesRes));
              var gradesOk = ok(gradesRes);

              var attendance = parse.disciplineFrom(dataOf(discRes));
              var attendanceOk = ok(discRes) && !(dataOf(discRes) && dataOf(discRes).allowToViewThis === false);

              var ev = eventsFrom([parts[4], parts[5]], parts[6]);

              var retries = [];
              if (!scheduleOk) {
                retries.push(apiPost("/server/api/PupilCard/GetPupilScheduale", card(student, year, weekIndex, 10)).then(function (res) {
                  if (ok(res) && Array.isArray(dataOf(res))) { schedule = parse.lessonsFrom(dataOf(res)); scheduleOk = true; }
                }));
              }
              if (!today.length && !(ok(currentWeekRes) && Array.isArray(dataOf(currentWeekRes)))) {
                retries.push(apiPost("/server/api/dashboard/ShotefSchedualeDataForToday", pupil).then(function (res) {
                  if (!ok(res)) return;
                  today = parse.lessonsFrom(dataOf(res)).filter(function (row) { return (row.date && row.date.slice(0, 10) === iso) || (!row.date && Number(row.dayIndex) === dayIndex); });
                  if (!scheduleOk && !weekIndex) { schedule = parse.lessonsFrom(dataOf(res)); scheduleOk = true; }
                }));
              }
              if (!gradesOk) {
                retries.push(apiPost("/server/api/dashboard/GetGrades", { id: student.id, ClassCode: student.classCode }).then(function (res) {
                  if (ok(res)) { grades = parse.gradesFrom(dataOf(res)); gradesOk = !(dataOf(res) && dataOf(res).allowToViewThis === false); }
                }));
              }
              if (!attendanceOk) {
                retries.push(apiPost("/server/api/PupilCard/GetPupilDiciplineEvents", card(student, year, 0, 4)).then(function (res) {
                  if (ok(res)) { attendance = parse.disciplineFrom(dataOf(res)); attendanceOk = true; }
                }));
              }

              return Promise.all(retries).then(function () {
                postHost({
                  type: "apiResult",
                  reqId: reqId,
                  ok: true,
                  data: {
                    student: student,
                    updated: new Date().toISOString(),
                    weekIndex: weekIndex || 0,
                    schedule: schedule,
                    todaySchedule: today,
                    scheduleOk: scheduleOk,
                    homework: homework,
                    homeworkOk: homeworkOk,
                    messages: messages,
                    messagesOk: messagesOk,
                    grades: grades,
                    gradesOk: gradesOk,
                    events: ev.events,
                    eventsOk: ev.eventsOk,
                    attendance: attendance,
                    attendanceOk: attendanceOk
                  }
                });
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
      var body = String(message.messageContent || "").replace(/\\"/g, "\"").replace(/&quot;/g, "\"").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ");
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
