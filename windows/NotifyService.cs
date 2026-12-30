using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Media;
using System.Windows.Forms;

namespace WebTopNative
{
    internal sealed class NotifyService : IDisposable
    {
        private readonly NotifyIcon _tray;
        private readonly AppSettings _settings;

        public event EventHandler? OpenRequested;
        public event EventHandler? CheckNowRequested;
        public event EventHandler? SettingsRequested;
        public event EventHandler? QuitRequested;
        public event EventHandler? BetaRequested;
        public event EventHandler? NotificationActivated;

        public NotifyService(AppSettings settings, Icon? icon)
        {
            _settings = settings;
            _tray = new NotifyIcon
            {
                Text = "WebTop Native",
                Icon = icon ?? SystemIcons.Application,
                Visible = true
            };

            var menu = new ContextMenuStrip();
            menu.Items.Add("Open", null, (_, __) => OpenRequested?.Invoke(this, EventArgs.Empty));
            menu.Items.Add("Check now", null, (_, __) => CheckNowRequested?.Invoke(this, EventArgs.Empty));
            menu.Items.Add("Settings", null, (_, __) => SettingsRequested?.Invoke(this, EventArgs.Empty));
            menu.Items.Add("New GUI beta test", null, (_, __) => BetaRequested?.Invoke(this, EventArgs.Empty));
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Quit", null, (_, __) => QuitRequested?.Invoke(this, EventArgs.Empty));
            _tray.ContextMenuStrip = menu;
            _tray.DoubleClick += (_, __) => OpenRequested?.Invoke(this, EventArgs.Empty);
            _tray.BalloonTipClicked += (_, __) => NotificationActivated?.Invoke(this, EventArgs.Empty);
        }

        public void Show(string title, string body)
        {
            PlaySound();
            if (TryShowToast(title, body))
            {
                return;
            }

            _tray.BalloonTipTitle = title;
            _tray.BalloonTipText = body;
            _tray.BalloonTipIcon = ToolTipIcon.Info;
            _tray.ShowBalloonTip(8000);
        }

        public void PlaySound()
        {
            try
            {
                var path = ResolveSoundPath();
                if (path == null)
                {
                    return;
                }

                using (var player = new SoundPlayer(path))
                {
                    player.Play();
                }
            }
            catch
            {
                // Sound is optional.
            }
        }

        public string? ResolveSoundPath()
        {
            var sound = (_settings.Sound ?? "notify").ToLowerInvariant();
            if (sound == "silent")
            {
                return null;
            }

            if (sound == "custom" && File.Exists(_settings.CustomSound))
            {
                return _settings.CustomSound;
            }

            var media = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "Media");
            string file;
            switch (sound)
            {
                case "ding": file = "Windows Ding.wav"; break;
                case "chimes": file = "chimes.wav"; break;
                case "notify": file = "Windows Notify.wav"; break;
                case "exclaim": file = "Windows Exclamation.wav"; break;
                case "asterisk": file = "Windows Notify System Generic.wav"; break;
                default: file = "Windows Notify.wav"; break;
            }

            var path = Path.Combine(media, file);
            if (File.Exists(path))
            {
                return path;
            }

            var fallback = Path.Combine(media, "Windows Notify.wav");
            return File.Exists(fallback) ? fallback : null;
        }

        private static bool TryShowToast(string title, string body)
        {
            try
            {
                var xml =
                    "<toast><visual><binding template='ToastGeneric'>" +
                    "<text>" + Escape(title) + "</text>" +
                    "<text>" + Escape(body) + "</text>" +
                    "</binding></visual></toast>";
                var script =
                    "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null;" +
                    "$xml = New-Object Windows.Data.Xml.Dom.XmlDocument;" +
                    "$xml.LoadXml('" + xml.Replace("'", "''") + "');" +
                    "$toast = New-Object Windows.UI.Notifications.ToastNotification $xml;" +
                    "[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('" + AppIdentity.AppUserModelId + "').Show($toast);";

                var start = new ProcessStartInfo
                {
                    FileName = "powershell.exe",
                    Arguments = "-NoProfile -ExecutionPolicy Bypass -Command \"" + script.Replace("\"", "\\\"") + "\"",
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                using (var process = Process.Start(start))
                {
                    if (process == null)
                    {
                        return false;
                    }

                    process.WaitForExit(6000);
                    return process.ExitCode == 0;
                }
            }
            catch
            {
                return false;
            }
        }

        private static string Escape(string value)
        {
            return (value ?? "")
                .Replace("&", "&amp;")
                .Replace("<", "&lt;")
                .Replace(">", "&gt;")
                .Replace("\"", "&quot;");
        }

        public void Dispose()
        {
            _tray.Visible = false;
            _tray.Dispose();
        }
    }
}
