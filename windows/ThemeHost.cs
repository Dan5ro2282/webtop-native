using System;
using System.IO;
using System.Text;
using System.Windows.Forms;

namespace WebTopNative
{
    internal static class ThemeHost
    {
        public static string FindSharedRoot()
        {
            var baseDir = AppDomain.CurrentDomain.BaseDirectory;
            var candidates = new[]
            {
                Path.Combine(baseDir, "shared"),
                Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "shared")),
                Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "shared"))
            };

            foreach (var candidate in candidates)
            {
                if (File.Exists(Path.Combine(candidate, "layout.js")))
                {
                    return candidate;
                }
            }

            return Path.Combine(baseDir, "shared");
        }

        public static string ReadShared(string name)
        {
            var path = Path.Combine(FindSharedRoot(), name);
            return File.Exists(path) ? File.ReadAllText(path, Encoding.UTF8) : "";
        }

        public static string WallpaperPath(AppSettings settings, string dataFolder)
        {
            if (string.Equals(settings.Wallpaper, "custom", StringComparison.OrdinalIgnoreCase) &&
                !string.IsNullOrWhiteSpace(settings.CustomWallpaper) &&
                File.Exists(settings.CustomWallpaper))
            {
                return settings.CustomWallpaper;
            }

            var builtIn = Path.Combine(FindSharedRoot(), "wallpapers", settings.Wallpaper + ".jpg");
            if (File.Exists(builtIn))
            {
                return builtIn;
            }

            var fallback = Path.Combine(FindSharedRoot(), "wallpapers", "lagoon.jpg");
            return File.Exists(fallback) ? fallback : "";
        }

        public static string ToDataUrl(string path)
        {
            if (string.IsNullOrWhiteSpace(path) || !File.Exists(path))
            {
                return "";
            }

            var bytes = File.ReadAllBytes(path);
            var ext = Path.GetExtension(path).ToLowerInvariant();
            var mime = "image/jpeg";
            if (ext == ".png") mime = "image/png";
            else if (ext == ".gif") mime = "image/gif";
            else if (ext == ".webp") mime = "image/webp";
            else if (ext == ".bmp") mime = "image/bmp";
            return "data:" + mime + ";base64," + Convert.ToBase64String(bytes);
        }

        public static string BuildApplyScript(AppSettings settings, string dataFolder)
        {
            var css = ReadShared("theme.css");
            var dataUrl = settings.ThemeEnabled ? ToDataUrl(WallpaperPath(settings, dataFolder)) : "";
            var json = "{"
                + "\"themeEnabled\":" + (settings.ThemeEnabled ? "true" : "false") + ","
                + "\"blur\":" + settings.Blur + ","
                + "\"opacity\":" + (settings.Opacity / 100.0).ToString(System.Globalization.CultureInfo.InvariantCulture) + ","
                + "\"cssText\":" + ToJsString(css) + ","
                + "\"wallpaperDataUrl\":" + ToJsString(dataUrl)
                + "}";
            return "window.__webtopNativeApplyTheme && window.__webtopNativeApplyTheme(" + json + ");";
        }

        public static string BuildBootstrapScript()
        {
            return ReadShared("layout.js") + "\n" + ReadShared("theme.js") + "\n" + ReadShared("notify.js");
        }

        public static string? PickImage(IWin32Window owner)
        {
            using (var dialog = new OpenFileDialog())
            {
                dialog.Title = "Choose a wallpaper";
                dialog.Filter = "Images|*.png;*.jpg;*.jpeg;*.bmp;*.gif;*.webp|All files|*.*";
                dialog.CheckFileExists = true;
                return dialog.ShowDialog(owner) == DialogResult.OK ? dialog.FileName : null;
            }
        }

        private static string ToJsString(string value)
        {
            var sb = new StringBuilder();
            sb.Append('"');
            foreach (var ch in value ?? "")
            {
                switch (ch)
                {
                    case '\\': sb.Append("\\\\"); break;
                    case '"': sb.Append("\\\""); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\t': sb.Append("\\t"); break;
                    default:
                        if (ch < 32)
                        {
                            sb.Append("\\u");
                            sb.Append(((int)ch).ToString("x4"));
                        }
                        else
                        {
                            sb.Append(ch);
                        }
                        break;
                }
            }
            sb.Append('"');
            return sb.ToString();
        }
    }
}
