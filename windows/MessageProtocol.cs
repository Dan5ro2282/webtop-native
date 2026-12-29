using System;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace WebTopNative
{
    internal sealed class PageMessage
    {
        public string Type = "";
        public string Raw = "";
        public bool ThemeEnabled;
        public bool BlurEnabled;
        public bool ShowFps;
        public bool ShowPing;
        public bool NotificationsEnabled = true;
        public bool KeepRunningInTray = true;
        public bool CheckUpdatesAutomatically = true;
        public int Opacity = 55;
        public string Wallpaper = "";
        public string Sound = "";
        public int ZoomDelta;
        public int Fps;
        public string WorstMs = "";
        public string Low1Ms = "";
        public int Seq;
        public int Glass;
    }

    internal static class MessageProtocol
    {
        public static string Unwrap(string? asString, string? asJson)
        {
            if (!string.IsNullOrEmpty(asString))
            {
                return asString!;
            }

            if (string.IsNullOrEmpty(asJson))
            {
                return "";
            }

            var json = asJson!.Trim();
            if (json.Length >= 2 && json[0] == '"' && json[json.Length - 1] == '"')
            {
                return Unquote(json);
            }

            return json;
        }

        public static PageMessage? Parse(string? raw)
        {
            if (string.IsNullOrWhiteSpace(raw))
            {
                return null;
            }

            var json = raw!.Trim();
            if (json.Length >= 2 && json[0] == '"' && json[json.Length - 1] == '"')
            {
                json = Unquote(json);
            }

            var type = ReadString(json, "type");
            if (string.IsNullOrEmpty(type))
            {
                if (json.IndexOf("\"fps\"", StringComparison.Ordinal) >= 0)
                {
                    type = "fps";
                }
                else
                {
                    return null;
                }
            }

            var message = new PageMessage { Type = type, Raw = json };
            if (type == "settings")
            {
                message.ThemeEnabled = ReadBool(json, "themeEnabled", false);
                message.BlurEnabled = ReadBool(json, "blurEnabled", false);
                message.ShowFps = ReadBool(json, "showFps", false);
                message.ShowPing = ReadBool(json, "showPing", false);
                message.NotificationsEnabled = ReadBool(json, "notificationsEnabled", true);
                message.KeepRunningInTray = ReadBool(json, "keepRunningInTray", true);
                message.CheckUpdatesAutomatically = ReadBool(json, "checkUpdatesAutomatically", true);
                message.Opacity = ReadInt(json, "opacity", 55);
                message.Wallpaper = ReadString(json, "wallpaper");
                message.Sound = ReadString(json, "sound");
            }
            else if (type == "zoom")
            {
                message.ZoomDelta = ReadInt(json, "delta", 0);
            }
            else if (type == "fps")
            {
                message.Fps = ReadInt(json, "fps", 0);
                message.WorstMs = ReadNumber(json, "worstMs");
                message.Low1Ms = ReadNumber(json, "low1Ms");
            }
            else if (type == "applied")
            {
                message.Seq = ReadInt(json, "seq", 0);
                message.Glass = ReadInt(json, "glass", 0);
            }

            return message;
        }

        public static bool ReadBool(string json, string key, bool fallback)
        {
            var match = Regex.Match(json, "\"" + Regex.Escape(key) + "\"\\s*:\\s*(true|false)");
            if (!match.Success)
            {
                return fallback;
            }

            return match.Groups[1].Value == "true";
        }

        public static int ReadInt(string json, string key, int fallback)
        {
            var match = Regex.Match(json, "\"" + Regex.Escape(key) + "\"\\s*:\\s*(-?\\d+)");
            if (!match.Success)
            {
                return fallback;
            }

            return int.Parse(match.Groups[1].Value, CultureInfo.InvariantCulture);
        }

        public static string ReadString(string json, string key)
        {
            var match = Regex.Match(json, "\"" + Regex.Escape(key) + "\"\\s*:\\s*\"([^\"]*)\"");
            return match.Success ? match.Groups[1].Value : "";
        }

        private static string ReadNumber(string json, string key)
        {
            var match = Regex.Match(json, "\"" + Regex.Escape(key) + "\"\\s*:\\s*(-?[0-9.]+)");
            return match.Success ? match.Groups[1].Value : "";
        }

        private static string Unquote(string json)
        {
            var inner = json.Substring(1, json.Length - 2);
            var builder = new StringBuilder(inner.Length);
            for (var i = 0; i < inner.Length; i++)
            {
                if (inner[i] == '\\' && i + 1 < inner.Length)
                {
                    var next = inner[i + 1];
                    if (next == '"' || next == '\\' || next == '/')
                    {
                        builder.Append(next);
                        i++;
                        continue;
                    }
                }

                builder.Append(inner[i]);
            }

            return builder.ToString();
        }
    }
}
