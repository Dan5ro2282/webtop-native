using System;
using System.IO;
using System.Text;

namespace WebTopNative
{
    internal static class DebugLog
    {
        private const long MaxBytes = 256 * 1024;
        private static readonly object Gate = new object();
        private static string _path = "";

        public static void Init(string folder)
        {
            Directory.CreateDirectory(folder);
            _path = Path.Combine(folder, "log.txt");
            Write("start");
        }

        public static string PathName => _path;

        public static void Write(string message)
        {
            if (string.IsNullOrEmpty(_path))
            {
                return;
            }

            try
            {
                lock (Gate)
                {
                    RotateIfNeeded();
                    var line = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + Sanitize(message) + Environment.NewLine;
                    File.AppendAllText(_path, line, Encoding.UTF8);
                }
            }
            catch
            {
                // Logging must never break the app.
            }
        }

        public static string ReadAll()
        {
            try
            {
                lock (Gate)
                {
                    if (string.IsNullOrEmpty(_path) || !File.Exists(_path))
                    {
                        return "";
                    }

                    return File.ReadAllText(_path, Encoding.UTF8);
                }
            }
            catch
            {
                return "";
            }
        }

        private static void RotateIfNeeded()
        {
            if (!File.Exists(_path))
            {
                return;
            }

            var info = new FileInfo(_path);
            if (info.Length < MaxBytes)
            {
                return;
            }

            var backup = _path + ".1";
            if (File.Exists(backup))
            {
                File.Delete(backup);
            }

            File.Move(_path, backup);
        }

        private static string Sanitize(string message)
        {
            if (string.IsNullOrEmpty(message))
            {
                return "";
            }

            var clean = message.Replace('\r', ' ').Replace('\n', ' ');
            var limit = clean.StartsWith("applied ", StringComparison.Ordinal) ? 1200 : 300;
            if (clean.Length > limit)
            {
                clean = clean.Substring(0, limit);
            }

            return clean;
        }
    }
}
