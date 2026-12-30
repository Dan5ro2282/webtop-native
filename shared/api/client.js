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

  function apiPost(path, body) {
    return fetch("https://webtopserver.smartschool.co.il" + path, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(body || {})
    }).then(function (res) {
      return res.json().then(function (json) { return { status: res.status, json: json }; });
    }).catch(function () { return { status: 0, json: null }; });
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
      var ok = token.json && token.json.data === true;
      if (!ok) {
        postHost({ type: "apiResult", reqId: reqId, ok: false, expired: true });
        return;
      }
      return apiPost("/server/api/dashboard/InitDashboard", {}).then(function (dash) {
        var students = parse.studentsFrom(dataOf(dash));
        var student = students[0] || window.__wtnApiLoginSnapshot();
        if (!student || !student.id) {
          postHost({ type: "apiResult", reqId: reqId, ok: false, error: "student" });
          return;
        }
        year = student.studyYear || year;
        var card = { weekIndex: weekIndex || 0, viewType: 0, studyYear: year, studentID: student.id, classCode: student.classCode, moduleID: 11 };
        return Promise.all([
          apiPost("/server/api/PupilCard/GetPupilLessonsAndHomework", card),
          apiPost("/server/api/dashboard/GetHomeWork", { id: student.id, ClassCode: student.classCode, ClassNumber: student.classNum || student.classNumber || 0 }),
          apiPost("/server/api/messageBox/GetMessagesInbox", { PageId: 1, LabelId: 0, HasRead: null, SearchQuery: "" }),
          apiPost("/server/api/PupilCard/GetPupilGrades", { weekIndex: 0, viewType: 0, studyYear: year, studentID: student.id, classCode: student.classCode, moduleID: 6 })
        ]).then(function (parts) {
          postHost({
            type: "apiResult",
            reqId: reqId,
            ok: true,
            data: {
              student: student,
              schedule: parse.lessonsFrom(dataOf(parts[0])),
              homework: parse.homeworkFrom(dataOf(parts[1])),
              messages: parse.messagesFrom(dataOf(parts[2])),
              grades: parse.gradesFrom(dataOf(parts[3]))
            }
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
