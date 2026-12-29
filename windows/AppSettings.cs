using System;
using System.Globalization;
using System.IO;
using System.Text;

namespace WebTopNative
{
    internal sealed class AppSettings
    {
        public bool ThemeEnabled = true;
        public string Wallpaper = "lagoon";
        public string CustomWallpaper = "";
        public int Blur = 12;
        public int Opacity = 74;
        public int ZoomPercent = 100;
        public bool NotificationsEnabled = true;
        public bool KeepRunningInTray = true;
        public bool CheckUpdatesAutomatically = true;
        public string Sound = "notify";
        public string CustomSound = "";
        public int LastMailCount = -1;
        public int LastBellCount = -1;

        public static AppSettings Load(string path)
        {
            var settings = new AppSettings();
            try
            {
                if (!File.Exists(path))
                {
                    return settings;
                }

                foreach (var raw in File.ReadAllLines(path))
                {
                    var line = raw.Trim();
                    var split = line.IndexOf('=');
                    if (split <= 0)
                    {
                        continue;
                    }

                    var key = line.Substring(0, split).Trim();
                    var value = line.Substring(split + 1).Trim();
                    switch (key)
                    {
                        case "theme":
                            settings.ThemeEnabled = value != "0";
                            break;
                        case "wallpaper":
                            settings.Wallpaper = string.IsNullOrWhiteSpace(value) ? "lagoon" : value;
                            break;
                        case "custom":
                            settings.CustomWallpaper = value;
                            break;
                        case "blur":
                            settings.Blur = Clamp(ParseInt(value, 12), 0, 40);
                            break;
                        case "opacity":
                            settings.Opacity = Clamp(ParseInt(value, 74), 20, 90);
                            break;
                        case "zoom":
                            settings.ZoomPercent = Clamp(ParseInt(value, 100), 50, 200);
                            break;
                        case "notifications":
                            settings.NotificationsEnabled = value != "0";
                            break;
                        case "tray":
                            settings.KeepRunningInTray = value != "0";
                            break;
                        case "autoupdate":
                            settings.CheckUpdatesAutomatically = value != "0";
                            break;
                        case "sound":
                            settings.Sound = string.IsNullOrWhiteSpace(value) ? "notify" : value;
                            break;
                        case "customSound":
                            settings.CustomSound = value;
                            break;
                        case "lastMail":
                            settings.LastMailCount = ParseInt(value, -1);
                            break;
                        case "lastBell":
                            settings.LastBellCount = ParseInt(value, -1);
                            break;
                    }
                }
            }
            catch
            {
                // Keep defaults if the file is unreadable.
            }

            return settings;
        }

        public void Save(string path)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(path) ?? ".");
                var text = new StringBuilder();
                text.AppendLine("theme=" + (ThemeEnabled ? "1" : "0"));
                text.AppendLine("wallpaper=" + Wallpaper);
                text.AppendLine("custom=" + CustomWallpaper);
                text.AppendLine("blur=" + Blur.ToString(CultureInfo.InvariantCulture));
                text.AppendLine("opacity=" + Opacity.ToString(CultureInfo.InvariantCulture));
                text.AppendLine("zoom=" + ZoomPercent.ToString(CultureInfo.InvariantCulture));
                text.AppendLine("notifications=" + (NotificationsEnabled ? "1" : "0"));
                text.AppendLine("tray=" + (KeepRunningInTray ? "1" : "0"));
                text.AppendLine("autoupdate=" + (CheckUpdatesAutomatically ? "1" : "0"));
                text.AppendLine("sound=" + Sound);
                text.AppendLine("customSound=" + CustomSound);
                text.AppendLine("lastMail=" + LastMailCount.ToString(CultureInfo.InvariantCulture));
                text.AppendLine("lastBell=" + LastBellCount.ToString(CultureInfo.InvariantCulture));
                File.WriteAllText(path, text.ToString());
            }
            catch
            {
                // Settings are optional.
            }
        }

        private static int ParseInt(string value, int fallback)
        {
            return int.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsed)
                ? parsed
                : fallback;
        }

        private static int Clamp(int value, int min, int max)
        {
            if (value < min) return min;
            if (value > max) return max;
            return value;
        }
    }
}
