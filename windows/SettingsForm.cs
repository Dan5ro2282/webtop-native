using System;
using System.Drawing;
using System.Windows.Forms;

namespace WebTopNative
{
    internal sealed class SettingsForm : Form
    {
        private readonly AppSettings _settings;
        private readonly Action _onChanged;
        private readonly Action _onPreviewSound;
        private readonly Action _onTestNotification;
        private readonly Action _onCheckUpdates;
        private bool _ready;

        private readonly CheckBox _themeBox;
        private readonly ComboBox _wallpaperBox;
        private readonly TrackBar _blurBar;
        private readonly TrackBar _opacityBar;
        private readonly CheckBox _notifyBox;
        private readonly CheckBox _trayBox;
        private readonly ComboBox _soundBox;
        private readonly CheckBox _autoUpdateBox;

        public SettingsForm(
            AppSettings settings,
            Action onChanged,
            Action onPreviewSound,
            Action onTestNotification,
            Action onCheckUpdates)
        {
            _settings = settings;
            _onChanged = onChanged;
            _onPreviewSound = onPreviewSound;
            _onTestNotification = onTestNotification;
            _onCheckUpdates = onCheckUpdates;

            Text = "Settings";
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterParent;
            MaximizeBox = false;
            MinimizeBox = false;
            ClientSize = new Size(520, 400);
            Font = new Font("Segoe UI", 9f);
            BackColor = SystemColors.Control;
            ShowInTaskbar = false;

            var tabs = new TabControl
            {
                Left = 12,
                Top = 12,
                Width = 496,
                Height = 340
            };

            var appearance = new TabPage("Appearance");
            var notifications = new TabPage("Notifications");
            var updates = new TabPage("Updates");
            var about = new TabPage("About");

            _themeBox = new CheckBox
            {
                Text = "Use the glass theme on WebTop pages",
                Left = 16,
                Top = 18,
                Width = 320,
                Checked = settings.ThemeEnabled
            };
            _themeBox.CheckedChanged += (_, __) => Push();

            appearance.Controls.Add(_themeBox);
            appearance.Controls.Add(new Label { Text = "Wallpaper", Left = 16, Top = 56, Width = 90 });
            _wallpaperBox = new ComboBox
            {
                Left = 120,
                Top = 52,
                Width = 200,
                DropDownStyle = ComboBoxStyle.DropDownList
            };
            _wallpaperBox.Items.AddRange(new object[] { "Lagoon", "Dusk", "Sand", "Night", "Custom image" });
            _wallpaperBox.SelectedIndex = IndexFor(settings.Wallpaper);
            _wallpaperBox.SelectedIndexChanged += (_, __) => Push();
            var chooseImage = new Button { Text = "Choose image...", Left = 332, Top = 50, Width = 120, Height = 26 };
            chooseImage.Click += (_, __) => ChooseImage();
            appearance.Controls.Add(_wallpaperBox);
            appearance.Controls.Add(chooseImage);

            appearance.Controls.Add(new Label { Text = "Blur", Left = 16, Top = 104, Width = 90 });
            _blurBar = new TrackBar
            {
                Left = 110,
                Top = 96,
                Width = 280,
                Minimum = 0,
                Maximum = 40,
                TickFrequency = 5,
                Value = settings.Blur
            };
            _blurBar.ValueChanged += (_, __) => Push();
            appearance.Controls.Add(_blurBar);

            appearance.Controls.Add(new Label { Text = "Glass", Left = 16, Top = 160, Width = 90 });
            _opacityBar = new TrackBar
            {
                Left = 110,
                Top = 152,
                Width = 280,
                Minimum = 20,
                Maximum = 90,
                TickFrequency = 5,
                Value = settings.Opacity
            };
            _opacityBar.ValueChanged += (_, __) => Push();
            appearance.Controls.Add(_opacityBar);
            appearance.Controls.Add(new Label
            {
                Text = "The theme only changes the WebTop page. This window stays a normal Windows dialog.",
                Left = 16,
                Top = 210,
                Width = 440,
                Height = 36
            });

            _notifyBox = new CheckBox
            {
                Text = "Show a notification when new messages or alerts arrive",
                Left = 16,
                Top = 18,
                Width = 420,
                Checked = settings.NotificationsEnabled
            };
            _notifyBox.CheckedChanged += (_, __) => Push();
            _trayBox = new CheckBox
            {
                Text = "Keep running in the tray when the window is closed",
                Left = 16,
                Top = 48,
                Width = 420,
                Checked = settings.KeepRunningInTray
            };
            _trayBox.CheckedChanged += (_, __) => Push();
            notifications.Controls.Add(_notifyBox);
            notifications.Controls.Add(_trayBox);
            notifications.Controls.Add(new Label { Text = "Sound", Left = 16, Top = 92, Width = 90 });
            _soundBox = new ComboBox
            {
                Left = 120,
                Top = 88,
                Width = 200,
                DropDownStyle = ComboBoxStyle.DropDownList
            };
            _soundBox.Items.AddRange(new object[]
            {
                "Windows Notify",
                "Windows Ding",
                "Chimes",
                "Exclamation",
                "Asterisk",
                "Custom .wav file",
                "Silent"
            });
            _soundBox.SelectedIndex = SoundIndex(settings.Sound);
            _soundBox.SelectedIndexChanged += (_, __) => Push();
            var chooseSound = new Button { Text = "Choose .wav file...", Left = 332, Top = 86, Width = 120, Height = 26 };
            chooseSound.Click += (_, __) => ChooseSound();
            var preview = new Button { Text = "Preview", Left = 120, Top = 126, Width = 90, Height = 26 };
            preview.Click += (_, __) => _onPreviewSound();
            var test = new Button { Text = "Send test notification", Left = 220, Top = 126, Width = 160, Height = 26 };
            test.Click += (_, __) => _onTestNotification();
            notifications.Controls.Add(_soundBox);
            notifications.Controls.Add(chooseSound);
            notifications.Controls.Add(preview);
            notifications.Controls.Add(test);
            notifications.Controls.Add(new Label
            {
                Text = "The app checks unread mail and the bell badge while it is open or sitting in the tray.",
                Left = 16,
                Top = 172,
                Width = 440,
                Height = 36
            });

            _autoUpdateBox = new CheckBox
            {
                Text = "Check for updates when the app starts",
                Left = 16,
                Top = 18,
                Width = 360,
                Checked = settings.CheckUpdatesAutomatically
            };
            _autoUpdateBox.CheckedChanged += (_, __) => Push();
            var checkNow = new Button { Text = "Check for updates", Left = 16, Top = 56, Width = 150, Height = 28 };
            checkNow.Click += (_, __) => _onCheckUpdates();
            updates.Controls.Add(_autoUpdateBox);
            updates.Controls.Add(checkNow);
            updates.Controls.Add(new Label
            {
                Text = "Current version: " + UpdateService.CurrentVersion,
                Left = 16,
                Top = 100,
                Width = 300
            });
            updates.Controls.Add(new Label
            {
                Text = "Updates are downloaded from the GitHub release page. Your login and settings stay in the app data folder.",
                Left = 16,
                Top = 128,
                Width = 440,
                Height = 40
            });

            about.Controls.Add(new Label
            {
                Text = "WebTop Native " + UpdateService.CurrentVersion,
                Left = 16,
                Top = 18,
                Width = 300,
                Font = new Font("Segoe UI", 11f, FontStyle.Bold)
            });
            about.Controls.Add(new Label
            {
                Text = "A small desktop window for WebTop SmartSchool.\r\nMade by Daniel for students in Israel.\r\n\r\nThis is an unofficial project. It is not affiliated with SmartSchool or the Ministry of Education.",
                Left = 16,
                Top = 52,
                Width = 440,
                Height = 90
            });
            var github = new LinkLabel
            {
                Text = "github.com/Dan5ro2282/webtop-native",
                Left = 16,
                Top = 150,
                Width = 300
            };
            github.LinkClicked += (_, __) =>
            {
                try
                {
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo
                    {
                        FileName = "https://github.com/Dan5ro2282/webtop-native",
                        UseShellExecute = true
                    });
                }
                catch
                {
                    // Ignore browser launch failures.
                }
            };
            about.Controls.Add(github);

            tabs.TabPages.Add(appearance);
            tabs.TabPages.Add(notifications);
            tabs.TabPages.Add(updates);
            tabs.TabPages.Add(about);

            var close = new Button
            {
                Text = "Close",
                Left = 418,
                Top = 362,
                Width = 90,
                DialogResult = DialogResult.OK
            };

            Controls.Add(tabs);
            Controls.Add(close);
            AcceptButton = close;
            _ready = true;
        }

        private void ChooseImage()
        {
            var path = ThemeHost.PickImage(this);
            if (path == null)
            {
                return;
            }

            _settings.CustomWallpaper = path;
            _settings.Wallpaper = "custom";
            _wallpaperBox.SelectedIndex = 4;
            Push();
        }

        private void ChooseSound()
        {
            using (var dialog = new OpenFileDialog())
            {
                dialog.Title = "Choose a sound";
                dialog.Filter = "Wave files|*.wav|All files|*.*";
                if (dialog.ShowDialog(this) != DialogResult.OK)
                {
                    return;
                }

                _settings.CustomSound = dialog.FileName;
                _settings.Sound = "custom";
                _soundBox.SelectedIndex = 5;
                Push();
            }
        }

        private void Push()
        {
            if (!_ready)
            {
                return;
            }

            _settings.ThemeEnabled = _themeBox.Checked;
            _settings.Blur = _blurBar.Value;
            _settings.Opacity = _opacityBar.Value;
            _settings.Wallpaper = KeyFor(_wallpaperBox.SelectedIndex);
            _settings.NotificationsEnabled = _notifyBox.Checked;
            _settings.KeepRunningInTray = _trayBox.Checked;
            _settings.Sound = SoundKey(_soundBox.SelectedIndex);
            _settings.CheckUpdatesAutomatically = _autoUpdateBox.Checked;
            _onChanged();
        }

        private static int IndexFor(string wallpaper)
        {
            switch ((wallpaper ?? "").ToLowerInvariant())
            {
                case "dusk": return 1;
                case "sand": return 2;
                case "night": return 3;
                case "custom": return 4;
                default: return 0;
            }
        }

        private static string KeyFor(int index)
        {
            switch (index)
            {
                case 1: return "dusk";
                case 2: return "sand";
                case 3: return "night";
                case 4: return "custom";
                default: return "lagoon";
            }
        }

        private static int SoundIndex(string sound)
        {
            switch ((sound ?? "").ToLowerInvariant())
            {
                case "ding": return 1;
                case "chimes": return 2;
                case "exclaim": return 3;
                case "asterisk": return 4;
                case "custom": return 5;
                case "silent": return 6;
                default: return 0;
            }
        }

        private static string SoundKey(int index)
        {
            switch (index)
            {
                case 1: return "ding";
                case 2: return "chimes";
                case 3: return "exclaim";
                case 4: return "asterisk";
                case 5: return "custom";
                case 6: return "silent";
                default: return "notify";
            }
        }
    }
}
