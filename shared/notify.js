(function () {
  if (window.__webtopNativeNotifyInstalled) {
    return;
  }
  window.__webtopNativeNotifyInstalled = true;

  function toInt(value) {
    var match = String(value || "").match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
  }

  function visibleText(el) {
    return (el && (el.innerText || el.textContent) || "").replace(/\s+/g, " ").trim();
  }

  function readCounts() {
    var mail = 0;
    var bell = 0;
    var nodes = document.querySelectorAll(
      "[class*='badge'], [class*='Badge'], .mat-badge-content, [aria-label], [title]"
    );
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var label = (
        (el.getAttribute("aria-label") || "") +
        " " +
        (el.getAttribute("title") || "") +
        " " +
        (el.className || "") +
        " " +
        visibleText(el)
      ).toLowerCase();
      var count = toInt(el.getAttribute("aria-label") || el.getAttribute("data-count") || visibleText(el));
      if (!count) {
        continue;
      }
      if (/mail|message|inbox|דואר|הודע|почт|сообщ/.test(label)) {
        mail = Math.max(mail, count);
      } else if (/notif|bell|alert|התרא|уведом|колокол/.test(label)) {
        bell = Math.max(bell, count);
      }
    }

    if (!mail || !bell) {
      var badges = document.querySelectorAll("[class*='badge'], .mat-badge-content");
      var numbers = [];
      for (var b = 0; b < badges.length; b++) {
        var n = toInt(visibleText(badges[b]));
        if (n > 0) {
          numbers.push(n);
        }
      }
      if (!bell && numbers.length) {
        bell = numbers[0];
      }
      if (!mail && numbers.length > 1) {
        mail = numbers[1];
      }
    }

    return { mail: mail, bell: bell };
  }

  function post() {
    try {
      var counts = readCounts();
      var payload = JSON.stringify({ type: "counts", mail: counts.mail, bell: counts.bell });
      if (window.chrome && window.chrome.webview && window.chrome.webview.postMessage) {
        window.chrome.webview.postMessage(payload);
      }
      window.__webtopNativeLastCounts = counts;
    } catch (e) {}
  }

  window.__webtopNativeReadCounts = readCounts;
  window.__webtopNativePostCounts = post;

  function start() {
    post();
    try {
      var obs = new MutationObserver(function () { post(); });
      obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
    setInterval(post, 20000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
