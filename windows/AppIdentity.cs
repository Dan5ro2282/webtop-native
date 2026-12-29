using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace WebTopNative
{
    internal static class AppIdentity
    {
        public const string AppUserModelId = "Dan5ro2282.WebTopNative";

        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        private static extern int SetCurrentProcessExplicitAppUserModelID(string appID);

        public static void Apply()
        {
            try
            {
                SetCurrentProcessExplicitAppUserModelID(AppUserModelId);
            }
            catch
            {
                // Older Windows builds can ignore the app id.
            }

            try
            {
                EnsureStartMenuShortcut();
            }
            catch
            {
                // The shortcut is only needed for toast notifications.
            }
        }

        private static void EnsureStartMenuShortcut()
        {
            var programs = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.StartMenu),
                "Programs");
            Directory.CreateDirectory(programs);
            var shortcutPath = Path.Combine(programs, "WebTop Native.lnk");
            var exe = Application.ExecutablePath;
            if (File.Exists(shortcutPath))
            {
                return;
            }

            var script =
                "$s = (New-Object -ComObject WScript.Shell).CreateShortcut('" + shortcutPath.Replace("'", "''") + "');" +
                "$s.TargetPath = '" + exe.Replace("'", "''") + "';" +
                "$s.WorkingDirectory = '" + Path.GetDirectoryName(exe)!.Replace("'", "''") + "';" +
                "$s.IconLocation = '" + exe.Replace("'", "''") + "';" +
                "$s.Save()";

            var start = new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = "-NoProfile -ExecutionPolicy Bypass -Command \"" + script.Replace("\"", "\\\"") + "\"",
                UseShellExecute = false,
                CreateNoWindow = true
            };
            using (var process = Process.Start(start))
            {
                process?.WaitForExit(8000);
            }
        }
    }
}
