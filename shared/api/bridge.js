(function () {
  if (window.top !== window || window.__wtnBridgeInstalled) return;
  window.__wtnBridgeInstalled = true;

  function apiRoot() {
    return window.__wtnApiRoot || "https://webtopserver.smartschool.co.il";
  }

  function allowed(path) {
    return typeof path === "string" && path.indexOf("/server/") === 0 && path.indexOf("..") < 0;
  }

  function postHost(message) {
    try {
      if (window.chrome && window.chrome.webview) window.chrome.webview.postMessage(message);
      else if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.webtop) {
        window.webkit.messageHandlers.webtop.postMessage(JSON.stringify(message));
      }
    } catch (e) {}
  }

  function topKeys(value) {
    if (!value || typeof value !== "object") return [];
    return Object.keys(value).slice(0, 12);
  }

  function reply(reqId, status, payload) {
    var message = { type: "apiBridgeResult", reqId: reqId, status: status, payload: payload };
    var raw = "";
    try { raw = JSON.stringify(message); } catch (e) { raw = ""; }
    if (raw.length < 48000) {
      postHost(message);
      return;
    }
    var size = 32000;
    var total = Math.ceil(raw.length / size);
    for (var i = 0; i < total; i++) {
      postHost({ type: "apiBridgeResultChunk", reqId: reqId, index: i, total: total, part: raw.slice(i * size, (i + 1) * size) });
    }
  }

  function bytesFromBase64(value) {
    var raw = atob(value || "");
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  var incoming = {};
  window.__wtnBridgeChunk = function (reqId, index, total, part) {
    var bag = incoming[reqId] || (incoming[reqId] = { total: total, parts: [] });
    bag.parts[index] = part;
    if (bag.parts.filter(function (item) { return item != null; }).length !== bag.total) return;
    delete incoming[reqId];
    try { window.__wtnBridge(JSON.parse(bag.parts.join(""))); } catch (e) { reply(reqId, 0, null); }
  };

  window.__wtnBridge = function (req) {
    req = req || {};
    if (!allowed(req.path)) {
      reply(req.reqId, 0, { error: "blocked" });
      return;
    }
    var url = apiRoot() + req.path;
    var init = { method: req.method || "POST", credentials: "include", headers: { Accept: "application/json" } };
    if (req.kind === "multipart") {
      var form = new FormData();
      (req.fields || []).forEach(function (field) {
        if (field.fileBase64) {
          var blob = new Blob([bytesFromBase64(field.fileBase64)], { type: field.mime || "application/octet-stream" });
          form.append(field.name, blob, field.fileName || "file");
        } else {
          form.append(field.name, field.value == null ? "" : String(field.value));
        }
      });
      init.body = form;
    } else if ((req.method || "POST") !== "GET") {
      init.headers["Content-Type"] = "application/json; charset=utf-8";
      init.body = JSON.stringify(req.body == null ? {} : req.body);
    }
    var settled = false;
    var finish = function (status, payload) {
      if (settled) return;
      settled = true;
      reply(req.reqId, status, payload);
    };
    var timer = setTimeout(function () {
      finish(0, { error: "timeout" });
    }, 20000);
    if (typeof AbortController === "function") {
      var abort = new AbortController();
      init.signal = abort.signal;
      setTimeout(function () { abort.abort(); }, 20000);
    }
    fetch(url, init).then(function (res) {
      clearTimeout(timer);
      if (req.kind === "download") {
        return res.blob().then(function (blob) {
          var reader = new FileReader();
          reader.onload = function () {
            var text = String(reader.result || "");
            var comma = text.indexOf(",");
            finish(res.status, { fileBase64: comma >= 0 ? text.slice(comma + 1) : "", mime: blob.type || "application/octet-stream" });
          };
          reader.readAsDataURL(blob);
        });
      }
      return res.text().then(function (text) {
        var json = null;
        try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
        postHost({ type: "apiBridgeLog", path: req.path.split("?")[0], status: res.status, keys: topKeys(json) });
        finish(res.status, json);
      });
    }).catch(function () {
      clearTimeout(timer);
      finish(0, null);
    });
  };
})();
