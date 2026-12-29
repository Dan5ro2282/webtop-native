using System;
using System.Drawing;
using System.Windows.Forms;

namespace WebTopNative
{
    internal sealed class SettingsForm : Form
    {
        private readonly AppSettings _settings;
        private readonly Action _onChanged;
        private readonly CheckBox _themeBox;
        private readonly ComboBox _wallpaperBox;
        private readonly TrackBar _blurBar;
        private readonly TrackBar _opacityBar;
        private readonly Label _blurValue;
        private readonly Label _opacityValue;
        private bool _ready;

        public SettingsForm(AppSettings settings, Action onChanged)
        {
            _settings = settings;
            _onChanged = onChanged;

            Text = "WebTop Native settings";
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterParent;
            MaximizeBox = false;
            MinimizeBox = false;
            ClientSize = new Size(420, 280);
            Font = new Font("Segoe UI", 9.5f);
            BackColor = Color.FromArgb(240, 253, 255);

            _themeBox = new CheckBox
            {
                Text = "Use the glass theme",
                Left = 20,
                Top = 18,
                Width = 240,
                Checked = settings.ThemeEnabled
            };
            _themeBox.CheckedChanged += (_, __) => Push();

            var wallpaperLabel = new Label { Text = "Wallpaper", Left = 20, Top = 56, Width = 100 };
            _wallpaperBox = new ComboBox
            {
                Left = 130,
                Top = 52,
                Width = 170,
                DropDownStyle = ComboBoxStyle.DropDownList
            };
            _wallpaperBox.Items.AddRange(new object[] { "Lagoon", "Dusk", "Sand", "Night", "Custom image" });
            _wallpaperBox.SelectedIndex = IndexFor(settings.Wallpaper);
            _wallpaperBox.SelectedIndexChanged += (_, __) => Push();

            var choose = new Button
            {
                Text = "Choose image...",
                Left = 310,
                Top = 50,
                Width = 90,
                Height = 28
            };
            choose.Click += (_, __) => ChooseImage();

            var blurLabel = new Label { Text = "Blur", Left = 20, Top = 104, Width = 80 };
            _blurBar = new TrackBar
            {
                Left = 100,
                Top = 96,
                Width = 240,
                Minimum = 0,
                Maximum = 40,
                TickFrequency = 4,
                Value = settings.Blur
            };
            _blurValue = new Label { Left = 350, Top = 104, Width = 50, Text = settings.Blur.ToString() };
            _blurBar.ValueChanged += (_, __) =>
            {
                _blurValue.Text = _blurBar.Value.ToString();
                Push();
            };

            var opacityLabel = new Label { Text = "Glass", Left = 20, Top = 164, Width = 80 };
            _opacityBar = new TrackBar
            {
                Left = 100,
                Top = 156,
                Width = 240,
                Minimum = 20,
                Maximum = 90,
                TickFrequency = 5,
                Value = settings.Opacity
            };
            _opacityValue = new Label { Left = 350, Top = 164, Width = 50, Text = settings.Opacity + "%" };
            _opacityBar.ValueChanged += (_, __) =>
            {
                _opacityValue.Text = _opacityBar.Value + "%";
                Push();
            };

            var hint = new Label
            {
                Text = "Ctrl+, opens this window. Ctrl+= / Ctrl+- / Ctrl+0 zoom.",
                Left = 20,
                Top = 214,
                Width = 380,
                ForeColor = Color.FromArgb(21, 94, 117)
            };

            var close = new Button
            {
                Text = "Close",
                Left = 310,
                Top = 240,
                Width = 90,
                DialogResult = DialogResult.OK
            };

            Controls.Add(_themeBox);
            Controls.Add(wallpaperLabel);
            Controls.Add(_wallpaperBox);
            Controls.Add(choose);
            Controls.Add(blurLabel);
            Controls.Add(_blurBar);
            Controls.Add(_blurValue);
            Controls.Add(opacityLabel);
            Controls.Add(_opacityBar);
            Controls.Add(_opacityValue);
            Controls.Add(hint);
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
    }
}
