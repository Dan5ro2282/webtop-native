(function () {
  if (window.__webtopNativeFpsInstalled) {
    return;
  }
  window.__webtopNativeFpsInstalled = true;
  window.__webtopNativeFpsOn = false;

  var frames = 0;
  var last = 0;

  function tick(now) {
    if (!window.__webtopNativeFpsOn) {
      return;
    }
    if (!last) {
      last = now;
    }
    frames += 1;
    if (now - last >= 1000) {
      var fps = Math.round((frames * 1000) / (now - last));
      frames = 0;
      last = now;
      try {
        if (window.chrome && window.chrome.webview && window.chrome.webview.postMessage) {
          window.chrome.webview.postMessage(JSON.stringify({ type: "fps", fps: fps }));
        }
      } catch (e) {}
    }
    requestAnimationFrame(tick);
  }

  window.__webtopNativeSetFps = function (on) {
    window.__webtopNativeFpsOn = !!on;
    frames = 0;
    last = 0;
    if (window.__webtopNativeFpsOn) {
      requestAnimationFrame(tick);
    }
  };
})();
