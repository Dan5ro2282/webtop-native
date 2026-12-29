(function () {
  if (window.__webtopNativeNotifyInstalled) {
    return;
  }
  window.__webtopNativeNotifyInstalled = true;

  function toInt(value) {
    var match = String(value || "").match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
  }

  function readCounts() {
    var mail = 0;
    var bell = 0;
    var nodes = document.querySelectorAll("[class*='badge'], .mat-badge-content, [aria-label]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var label = ((el.getAttribute("aria-label") || "") + " " + (el.className || "") + " " + (el.textContent || "")).toLowerCase();
      var count = toInt(el.getAttribute("aria-label") || el.textContent);
      if (!count) {
        continue;
      }
      if (/mail|message|inbox|דואר|הודע|почт|сообщ/.test(label)) {
        mail = Math.max(mail, count);
      } else if (/notif|bell|alert|התרא|уведом|колокол/.test(label)) {
        bell = Math.max(bell, count);
      } else if (!bell) {
        bell = count;
      }
    }
    return { mail: mail, bell: bell };
  }

  window.__webtopNativeReadCounts = readCounts;
})();
