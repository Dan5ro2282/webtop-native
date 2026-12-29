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
                if (File.Exists(Path.Combine(candidate, "glass.js")))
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

        public static string PrepareWallpaper(AppSettings settings, string dataFolder)
        {
            var source = WallpaperPath(settings, dataFolder);
            if (string.IsNullOrWhiteSpace(source) || !File.Exists(source))
            {
                return "";
            }

            try
            {
                Directory.CreateDirectory(dataFolder);
                var cached = Path.Combine(dataFolder, "wallpaper-cache.jpg");
                using (var image = System.Drawing.Image.FromFile(source))
                {
                    var width = image.Width;
                    var height = image.Height;
                    var scale = Math.Min(1.0, 1920.0 / Math.Max(width, height));
                    var targetW = Math.Max(1, (int)Math.Round(width * scale));
                    var targetH = Math.Max(1, (int)Math.Round(height * scale));
                    using (var bitmap = new System.Drawing.Bitmap(targetW, targetH))
                    using (var graphics = System.Drawing.Graphics.FromImage(bitmap))
                    {
                        graphics.DrawImage(image, 0, 0, targetW, targetH);
                        bitmap.Save(cached, System.Drawing.Imaging.ImageFormat.Jpeg);
                    }
                }

                return cached;
            }
            catch
            {
                return source;
            }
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

        public static string Quote(string value)
        {
            return ToJsString(value);
        }

        public static string BuildApplyScript(AppSettings settings, string dataFolder)
        {
            var dataUrl = settings.ThemeEnabled ? ToDataUrl(PrepareWallpaper(settings, dataFolder)) : "";
            var json = "{"
                + "\"themeEnabled\":" + (settings.ThemeEnabled ? "true" : "false") + ","
                + "\"blurEnabled\":" + (settings.BlurEnabled ? "true" : "false") + ","
                + "\"blur\":" + settings.Blur + ","
                + "\"opacity\":" + (settings.Opacity / 100.0).ToString(System.Globalization.CultureInfo.InvariantCulture) + ","
                + "\"wallpaperDataUrl\":" + ToJsString(dataUrl)
                + "}";
            return "window.__webtopNativeApplyTheme && window.__webtopNativeApplyTheme(" + json + ");";
        }

        public static string BuildBootstrapScript()
        {
            return ScriptBundle.Join(ReadShared);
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
