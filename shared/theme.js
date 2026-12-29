(function () {
  if (window.__webtopNativeThemeInstalled) {
    return;
  }
  window.__webtopNativeThemeInstalled = true;

  function ensureWallpaper() {
    var node = document.getElementById("wt-wallpaper");
    if (!node) {
      node = document.createElement("div");
      node.id = "wt-wallpaper";
      var parent = document.body || document.documentElement;
      parent.insertBefore(node, parent.firstChild);
    }
    return node;
  }

  function ensureStyle(cssText) {
    var style = document.getElementById("wt-theme-style");
    if (!style) {
      style = document.createElement("style");
      style.id = "wt-theme-style";
      (document.head || document.documentElement).appendChild(style);
    }
    if (cssText) {
      style.textContent = cssText;
    }
  }

  function clearTheme() {
    document.documentElement.classList.remove("wt-theme");
    document.documentElement.classList.remove("wt-blur");
    var wall = document.getElementById("wt-wallpaper");
    if (wall && wall.parentNode) {
      wall.parentNode.removeChild(wall);
    }
    var style = document.getElementById("wt-theme-style");
    if (style && style.parentNode) {
      style.parentNode.removeChild(style);
    }
  }

  window.__webtopNativeApplyTheme = function (settings) {
    try {
      settings = settings || {};
      if (!settings.themeEnabled) {
        clearTheme();
        return;
      }
      ensureStyle(settings.cssText || "");
      document.documentElement.classList.add("wt-theme");
      if (settings.blurEnabled) {
        document.documentElement.classList.add("wt-blur");
      } else {
        document.documentElement.classList.remove("wt-blur");
      }
      var blur = Number(settings.blur);
      if (!isFinite(blur)) blur = 8;
      document.documentElement.style.setProperty("--wt-blur", blur + "px");
      var wall = ensureWallpaper();
      if (settings.wallpaperDataUrl) {
        wall.style.backgroundImage = "url('" + settings.wallpaperDataUrl + "')";
      }
    } catch (e) {}
  };

  window.__webtopNativeKillTheme = clearTheme;
})();
