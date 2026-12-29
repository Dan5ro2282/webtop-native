(function () {
  if (window.__webtopNativeFpsInstalled) {
    return;
  }
  window.__webtopNativeFpsInstalled = true;
  window.__webtopNativeFpsOn = false;

  var rafId = 0;
  var last = 0;
  var windowStart = 0;
  var deltas = [];

  function refreshCap(sorted) {
    if (!sorted.length) {
      return 60;
    }
    var mid = sorted[Math.floor(sorted.length / 2)];
    if (mid > 0 && mid < 10) {
      return 120;
    }
    if (mid >= 10 && mid < 14) {
      return 90;
    }
    return 60;
  }

  function report() {
    if (!deltas.length) {
      return;
    }
    var sorted = deltas.slice().sort(function (a, b) { return a - b; });
    var elapsed = 0;
    for (var i = 0; i < deltas.length; i++) {
      elapsed += deltas[i];
    }
    var raw = elapsed > 0 ? Math.round((deltas.length * 1000) / elapsed) : 0;
    var cap = refreshCap(sorted);
    var fps = Math.min(raw, cap);
    var worst = sorted[sorted.length - 1];
    var lowIndex = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99));
    var low = sorted[lowIndex];
    deltas = [];
    try {
      var payload = JSON.stringify({
        type: "fps",
        fps: fps,
        worstMs: Math.round(worst * 10) / 10,
        low1Ms: Math.round(low * 10) / 10
      });
      if (window.chrome && window.chrome.webview && window.chrome.webview.postMessage) {
        try { window.chrome.webview.postMessage(JSON.parse(payload)); }
        catch (e3) { window.chrome.webview.postMessage(payload); }
      } else if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.webtop) {
        window.webkit.messageHandlers.webtop.postMessage(payload);
      }
    } catch (e) {}
  }

  function tick(now) {
    rafId = 0;
    if (!window.__webtopNativeFpsOn) {
      return;
    }
    if (last) {
      var delta = now - last;
      if (delta > 0 && delta < 1000) {
        deltas.push(delta);
      }
    }
    last = now;
    if (!windowStart) {
      windowStart = now;
    }
    if (now - windowStart >= 500) {
      report();
      windowStart = now;
    }
    rafId = requestAnimationFrame(tick);
  }

  window.__webtopNativeSetFps = function (on) {
    window.__webtopNativeFpsOn = !!on;
    last = 0;
    windowStart = 0;
    deltas = [];
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (window.__webtopNativeFpsOn) {
      rafId = requestAnimationFrame(tick);
    }
  };
})();
