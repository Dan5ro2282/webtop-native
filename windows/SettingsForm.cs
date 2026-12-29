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
        private readonly Action _onSaveStructure;
        private bool _ready;

        private readonly CheckBox _themeBox;
        private readonly CheckBox _blurBox;
        private readonly ComboBox _wallpaperBox;
        private readonly TrackBar _blurBar;
        private readonly TrackBar _opacityBar;
        private readonly Label _blurValue;
        private readonly Label _opacityValue;
        private readonly CheckBox _notifyBox;
        private readonly CheckBox _trayBox;
        private readonly CheckBox _fpsBox;
        private readonly CheckBox _pingBox;
        private readonly ComboBox _soundBox;
        private readonly CheckBox _autoUpdateBox;

        public SettingsForm(
            AppSettings settings,
            Action onChanged,
            Action onPreviewSound,
            Action onTestNotification,
            Action onCheckUpdates,
            Action onSaveStructure)
        {
            _settings = settings;
            _onChanged = onChanged;
            _onPreviewSound = onPreviewSound;
            _onTestNotification = onTestNotification;
            _onCheckUpdates = onCheckUpdates;
            _onSaveStructure = onSaveStructure;

            Text = "WebTop Native settings";
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterParent;
            MaximizeBox = false;
            MinimizeBox = false;
            ClientSize = new Size(460, 560);
            Font = new Font("Segoe UI", 9.5f);
            BackColor = Color.FromArgb(240, 253, 255);

            var designLabel = new Label { Text = "Design", Left = 20, Top = 18, Width = 80 };
            var designBox = new ComboBox
            {
                Left = 120,
                Top = 14,
                Width = 140,
                DropDownStyle = ComboBoxStyle.DropDownList
            };
            designBox.Items.AddRange(new object[] { "Normal", "Glass" });
            designBox.SelectedIndex = settings.ThemeEnabled ? 1 : 0;
            designBox.SelectedIndexChanged += (_, __) =>
            {
                _themeBox.Checked = designBox.SelectedIndex == 1;
            };
            Controls.Add(designLabel);
            Controls.Add(designBox);

            _themeBox = new CheckBox
            {
                Text = "Use the glass theme",
                Left = 20,
                Top = 16,
                Width = 240,
                Checked = settings.ThemeEnabled,
                Visible = false
            };
            _themeBox.CheckedChanged += (_, __) => Push();

            _blurBox = new CheckBox
            {
                Text = "Blur (slower)",
                Left = 270,
                Top = 16,
                Width = 150,
                Checked = settings.BlurEnabled
            };
            _blurBox.CheckedChanged += (_, __) => Push();

            var wallpaperLabel = new Label { Text = "Wallpaper", Left = 20, Top = 52, Width = 100 };
            _wallpaperBox = new ComboBox
            {
                Left = 120,
                Top = 48,
                Width = 180,
                DropDownStyle = ComboBoxStyle.DropDownList
            };
            _wallpaperBox.Items.AddRange(new object[] { "Lagoon", "Dusk", "Sand", "Night", "Custom image" });
            _wallpaperBox.SelectedIndex = IndexFor(settings.Wallpaper);
            _wallpaperBox.SelectedIndexChanged += (_, __) =>
            {
                if (_wallpaperBox.SelectedIndex == 4 && string.IsNullOrWhiteSpace(_settings.CustomWallpaper))
                {
                    ChooseImage();
                    return;
                }
                Push();
            };
            var choose = new Button { Text = "Choose image...", Left = 310, Top = 46, Width = 120, Height = 28 };
            choose.Click += (_, __) => ChooseImage();

            var blurLabel = new Label { Text = "Blur", Left = 20, Top = 96, Width = 80 };
            _blurBar = new TrackBar
            {
                Left = 100,
                Top = 88,
                Width = 250,
                Minimum = 0,
                Maximum = 24,
                TickFrequency = 4,
                Value = Math.Max(0, Math.Min(24, settings.Blur))
            };
            _blurValue = new Label { Left = 360, Top = 96, Width = 50, Text = settings.Blur.ToString() };
            _blurBar.ValueChanged += (_, __) =>
            {
                _blurValue.Text = _blurBar.Value.ToString();
                Push();
            };

            var opacityLabel = new Label { Text = "Glass", Left = 20, Top = 148, Width = 80 };
            _opacityBar = new TrackBar
            {
                Left = 100,
                Top = 140,
                Width = 250,
                Minimum = 30,
                Maximum = 90,
                TickFrequency = 5,
                Value = Math.Max(30, Math.Min(90, settings.Opacity))
            };
            _opacityValue = new Label { Left = 360, Top = 148, Width = 50, Text = settings.Opacity + "%" };
            _opacityBar.ValueChanged += (_, __) =>
            {
                _opacityValue.Text = _opacityBar.Value + "%";
                Push();
            };

            _notifyBox = new CheckBox
            {
                Text = "Notify me about new mail and alerts",
                Left = 20,
                Top = 196,
                Width = 320,
                Checked = settings.NotificationsEnabled
            };
            _notifyBox.CheckedChanged += (_, __) => Push();

            _trayBox = new CheckBox
            {
                Text = "Keep running in tray",
                Left = 20,
                Top = 224,
                Width = 240,
                Checked = settings.KeepRunningInTray
            };
            _trayBox.CheckedChanged += (_, __) => Push();

            var soundLabel = new Label { Text = "Sound", Left = 20, Top = 260, Width = 80 };
            _soundBox = new ComboBox
            {
                Left = 120,
                Top = 256,
                Width = 180,
                DropDownStyle = ComboBoxStyle.DropDownList
            };
            _soundBox.Items.AddRange(new object[]
            {
                "Windows Notify", "Windows Ding", "Chimes", "Exclamation", "Asterisk", "Custom .wav file", "Silent"
            });
            _soundBox.SelectedIndex = SoundIndex(settings.Sound);
            _soundBox.SelectedIndexChanged += (_, __) => Push();
            var chooseSound = new Button { Text = "Choose .wav...", Left = 310, Top = 254, Width = 120, Height = 28 };
            chooseSound.Click += (_, __) => ChooseSound();
            var preview = new Button { Text = "Preview", Left = 120, Top = 292, Width = 90, Height = 28 };
            preview.Click += (_, __) => _onPreviewSound();
            var test = new Button { Text = "Send test notification", Left = 220, Top = 292, Width = 170, Height = 28 };
            test.Click += (_, __) => _onTestNotification();

            _fpsBox = new CheckBox
            {
                Text = "Show FPS",
                Left = 20,
                Top = 336,
                Width = 140,
                Checked = settings.ShowFps
            };
            _fpsBox.CheckedChanged += (_, __) => Push();
            _pingBox = new CheckBox
            {
                Text = "Show ping",
                Left = 180,
                Top = 336,
                Width = 140,
                Checked = settings.ShowPing
            };
            _pingBox.CheckedChanged += (_, __) => Push();

            _autoUpdateBox = new CheckBox
            {
                Text = "Check for updates automatically",
                Left = 20,
                Top = 372,
                Width = 280,
                Checked = settings.CheckUpdatesAutomatically
            };
            _autoUpdateBox.CheckedChanged += (_, __) => Push();
            var checkNow = new Button { Text = "Check for updates", Left = 310, Top = 368, Width = 120, Height = 28 };
            checkNow.Click += (_, __) => _onCheckUpdates();

            var hint = new Label
            {
                Text = "Ctrl+, opens this window. Ctrl+= / Ctrl+- set zoom. Ctrl+0 returns to automatic zoom.",
                Left = 20,
                Top = 412,
                Width = 420,
                Height = 36,
                ForeColor = Color.FromArgb(21, 94, 117)
            };
            var version = new Label
            {
                Text = "Version " + UpdateService.CurrentVersion + ". Unofficial project, not affiliated with SmartSchool.",
                Left = 20,
                Top = 450,
                Width = 420,
                Height = 32,
                ForeColor = Color.FromArgb(21, 94, 117)
            };
            var saveStructure = new Button
            {
                Text = "Save page structure...",
                Left = 20,
                Top = 486,
                Width = 170,
                Height = 28
            };
            saveStructure.Click += (_, __) => _onSaveStructure();
            Controls.Add(saveStructure);

            var close = new Button
            {
                Text = "Close",
                Left = 340,
                Top = 516,
                Width = 90,
                DialogResult = DialogResult.OK
            };

            Controls.Add(_themeBox);
            Controls.Add(_blurBox);
            Controls.Add(wallpaperLabel);
            Controls.Add(_wallpaperBox);
            Controls.Add(choose);
            Controls.Add(blurLabel);
            Controls.Add(_blurBar);
            Controls.Add(_blurValue);
            Controls.Add(opacityLabel);
            Controls.Add(_opacityBar);
            Controls.Add(_opacityValue);
            Controls.Add(_notifyBox);
            Controls.Add(_trayBox);
            Controls.Add(soundLabel);
            Controls.Add(_soundBox);
            Controls.Add(chooseSound);
            Controls.Add(preview);
            Controls.Add(test);
            Controls.Add(_fpsBox);
            Controls.Add(_pingBox);
            Controls.Add(_autoUpdateBox);
            Controls.Add(checkNow);
            Controls.Add(hint);
            Controls.Add(version);
            Controls.Add(close);
            AcceptButton = close;
            _ready = true;
        }

        private void ChooseImage()
        {
            var path = ThemeHost.PickImage(this);
            if (path == null) return;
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
                if (dialog.ShowDialog(this) != DialogResult.OK) return;
                _settings.CustomSound = dialog.FileName;
                _settings.Sound = "custom";
                _soundBox.SelectedIndex = 5;
                Push();
            }
        }

        private void Push()
        {
            if (!_ready) return;
            _settings.ThemeEnabled = _themeBox.Checked;
            _settings.BlurEnabled = _blurBox.Checked;
            _settings.Blur = _blurBar.Value;
            _settings.Opacity = _opacityBar.Value;
            _settings.Wallpaper = KeyFor(_wallpaperBox.SelectedIndex);
            _settings.NotificationsEnabled = _notifyBox.Checked;
            _settings.KeepRunningInTray = _trayBox.Checked;
            _settings.Sound = SoundKey(_soundBox.SelectedIndex);
            _settings.ShowFps = _fpsBox.Checked;
            _settings.ShowPing = _pingBox.Checked;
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
