using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace WebTopNative
{
    internal sealed class MainForm : Form
    {
        private readonly WebView2 _webView;
        private readonly Panel _errorPanel;
        private readonly Label _errorTitle;
        private readonly Label _errorBody;
        private readonly Button _retryButton;
        private readonly MenuStrip _menu;
        private readonly string _dataFolder;
        private readonly string _stateFile;
        private readonly string _settingsFile;
        private readonly AppSettings _settings;
        private bool _showingError;
        private SettingsForm? _settingsForm;

        public MainForm()
        {
            _dataFolder = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "WebTopNative");
            _stateFile = Path.Combine(_dataFolder, "window-state.txt");
            _settingsFile = Path.Combine(_dataFolder, "settings.txt");
            _settings = AppSettings.Load(_settingsFile);

            Text = "WebTop Native";
            StartPosition = FormStartPosition.CenterScreen;
            MinimumSize = new Size(1100, 720);
            Size = new Size(1440, 900);
            BackColor = Color.FromArgb(10, 61, 77);
            KeyPreview = true;

            try
            {
                Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
            catch
            {
                // Keep the default icon if extraction fails.
            }

            _menu = new MenuStrip();
            var settingsItem = new ToolStripMenuItem("Settings");
            settingsItem.DropDownItems.Add("Theme and wallpaper...", null, (_, __) => OpenSettings());
            settingsItem.DropDownItems.Add("Zoom in", null, (_, __) => ChangeZoom(10));
            settingsItem.DropDownItems.Add("Zoom out", null, (_, __) => ChangeZoom(-10));
            settingsItem.DropDownItems.Add("Reset zoom", null, (_, __) => SetZoom(100));
            _menu.Items.Add(settingsItem);
            MainMenuStrip = _menu;

            _webView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Color.FromArgb(10, 61, 77)
            };

            _errorPanel = BuildErrorPanel(out _errorTitle, out _errorBody, out _retryButton);

            Controls.Add(_webView);
            Controls.Add(_errorPanel);
            Controls.Add(_menu);

            RestoreWindowState();
            HandleCreated += (_, __) => NativeChrome.Apply(this);
            Load += async (_, __) => await InitializeBrowserAsync();
            FormClosing += (_, __) =>
            {
                SaveWindowState();
                _settings.Save(_settingsFile);
            };
        }

        private Panel BuildErrorPanel(out Label title, out Label body, out Button retry)
        {
            var panel = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = Color.FromArgb(240, 253, 255),
                Visible = false
            };

            title = new Label
            {
                AutoSize = false,
                TextAlign = ContentAlignment.MiddleCenter,
                Font = new Font("Segoe UI", 18f, FontStyle.Bold),
                ForeColor = Color.FromArgb(12, 74, 90),
                Text = "No internet connection",
                Dock = DockStyle.Top,
                Height = 48
            };

            body = new Label
            {
                AutoSize = false,
                TextAlign = ContentAlignment.TopCenter,
                Font = new Font("Segoe UI", 11f),
                ForeColor = Color.FromArgb(21, 94, 117),
                Text = "WebTop Native could not reach the school site.\nCheck your connection, then try again.",
                Dock = DockStyle.Top,
                Height = 64
            };

            retry = new Button
            {
                Text = "Retry",
                Width = 120,
                Height = 36,
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(14, 116, 144),
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            retry.FlatAppearance.BorderSize = 0;
            retry.Click += (_, __) => RetryLoad();

            var errorLayout = new TableLayoutPanel
            {
                Dock = DockStyle.Fill,
                ColumnCount = 1,
                RowCount = 4
            };
            errorLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 40f));
            errorLayout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            errorLayout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            errorLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 60f));
            errorLayout.Controls.Add(new Panel { Dock = DockStyle.Fill }, 0, 0);
            errorLayout.Controls.Add(title, 0, 1);
            errorLayout.Controls.Add(body, 0, 2);

            var retryButton = retry;
            var buttonHost = new Panel { Dock = DockStyle.Top, Height = 56 };
            buttonHost.Resize += (_, __) =>
            {
                retryButton.Left = Math.Max(0, (buttonHost.Width - retryButton.Width) / 2);
                retryButton.Top = 8;
            };
            buttonHost.Controls.Add(retry);
            errorLayout.Controls.Add(buttonHost, 0, 3);
            panel.Controls.Add(errorLayout);
            return panel;
        }

        protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
        {
            if (keyData == Keys.F5 || keyData == (Keys.Control | Keys.R))
            {
                ReloadPage();
                return true;
            }

            if (keyData == (Keys.Alt | Keys.Left))
            {
                if (_webView.CoreWebView2?.CanGoBack == true)
                {
                    _webView.CoreWebView2.GoBack();
                }
                return true;
            }

            if (keyData == (Keys.Alt | Keys.Right))
            {
                if (_webView.CoreWebView2?.CanGoForward == true)
                {
                    _webView.CoreWebView2.GoForward();
                }
                return true;
            }

            if (keyData == (Keys.Control | Keys.Oemplus) ||
                keyData == (Keys.Control | Keys.Shift | Keys.Oemplus) ||
                keyData == (Keys.Control | Keys.Add))
            {
                ChangeZoom(10);
                return true;
            }

            if (keyData == (Keys.Control | Keys.OemMinus) || keyData == (Keys.Control | Keys.Subtract))
            {
                ChangeZoom(-10);
                return true;
            }

            if (keyData == (Keys.Control | Keys.D0) || keyData == (Keys.Control | Keys.NumPad0))
            {
                SetZoom(100);
                return true;
            }

            if (keyData == (Keys.Control | Keys.Oemcomma))
            {
                OpenSettings();
                return true;
            }

            return base.ProcessCmdKey(ref msg, keyData);
        }

        private async System.Threading.Tasks.Task InitializeBrowserAsync()
        {
            try
            {
                Directory.CreateDirectory(_dataFolder);
                var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: _dataFolder);
                await _webView.EnsureCoreWebView2Async(environment);
            }
            catch (WebView2RuntimeNotFoundException)
            {
                ShowRuntimeMissing();
                return;
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    this,
                    "WebTop Native could not start the browser view.\n\n" + ex.Message,
                    "WebTop Native",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                Close();
                return;
            }

            var core = _webView.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = true;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = true;
            core.Settings.IsZoomControlEnabled = true;

            var bootstrap = ThemeHost.BuildBootstrapScript();
            if (!string.IsNullOrWhiteSpace(bootstrap))
            {
                await core.AddScriptToExecuteOnDocumentCreatedAsync(bootstrap);
            }

            core.DocumentTitleChanged += (_, __) =>
            {
                var title = core.DocumentTitle;
                Text = string.IsNullOrWhiteSpace(title) ? "WebTop Native" : title;
            };

            core.NavigationStarting += OnNavigationStarting;
            core.NewWindowRequested += OnNewWindowRequested;
            core.NavigationCompleted += OnNavigationCompleted;
            core.DOMContentLoaded += async (_, __) => await ApplyThemeAsync();

            ApplyZoom();
            NavigateHome();
        }

        private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs e)
        {
            if (AppHosts.IsInAppUri(e.Uri))
            {
                return;
            }

            e.Cancel = true;
            OpenExternal(e.Uri);
        }

        private void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            e.Handled = true;
            if (AppHosts.IsInAppUri(e.Uri))
            {
                _webView.CoreWebView2.Navigate(e.Uri);
                return;
            }

            OpenExternal(e.Uri);
        }

        private async void OnNavigationCompleted(object? sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            if (e.IsSuccess)
            {
                HideError();
                await ApplyThemeAsync();
                return;
            }

            if (IsNetworkError(e.WebErrorStatus))
            {
                ShowError();
            }
        }

        private static bool IsNetworkError(CoreWebView2WebErrorStatus status)
        {
            switch (status)
            {
                case CoreWebView2WebErrorStatus.HostNameNotResolved:
                case CoreWebView2WebErrorStatus.Disconnected:
                case CoreWebView2WebErrorStatus.CannotConnect:
                case CoreWebView2WebErrorStatus.Timeout:
                case CoreWebView2WebErrorStatus.ConnectionAborted:
                case CoreWebView2WebErrorStatus.ConnectionReset:
                case CoreWebView2WebErrorStatus.ServerUnreachable:
                case CoreWebView2WebErrorStatus.UnexpectedError:
                    return true;
                default:
                    return false;
            }
        }

        private void NavigateHome()
        {
            HideError();
            _webView.CoreWebView2?.Navigate(AppHosts.HomeUrl);
        }

        private void ReloadPage()
        {
            if (_showingError)
            {
                RetryLoad();
                return;
            }

            _webView.CoreWebView2?.Reload();
        }

        private void RetryLoad()
        {
            HideError();
            if (_webView.CoreWebView2 == null)
            {
                return;
            }

            if (!string.IsNullOrEmpty(_webView.CoreWebView2.Source) &&
                _webView.CoreWebView2.Source != "about:blank")
            {
                _webView.CoreWebView2.Reload();
            }
            else
            {
                NavigateHome();
            }
        }

        private void ShowError()
        {
            _showingError = true;
            _errorPanel.Visible = true;
            _errorPanel.BringToFront();
            Text = "WebTop Native";
        }

        private void HideError()
        {
            _showingError = false;
            _errorPanel.Visible = false;
            _webView.BringToFront();
        }

        private void ShowRuntimeMissing()
        {
            const string url = "https://developer.microsoft.com/microsoft-edge/webview2/";
            var result = MessageBox.Show(
                this,
                "Microsoft Edge WebView2 Runtime is required to run WebTop Native.\n\n" +
                "Download it here:\n" + url + "\n\nOpen the download page now?",
                "WebTop Native",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Information);

            if (result == DialogResult.Yes)
            {
                OpenExternal(url);
            }

            Close();
        }

        private static void OpenExternal(string uri)
        {
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = uri,
                    UseShellExecute = true
                });
            }
            catch
            {
                // Ignore failures opening the default browser.
            }
        }

        private void OpenSettings()
        {
            if (_settingsForm != null && !_settingsForm.IsDisposed)
            {
                _settingsForm.Focus();
                return;
            }

            _settingsForm = new SettingsForm(_settings, () =>
            {
                _settings.Save(_settingsFile);
                _ = ApplyThemeAsync();
            });
            _settingsForm.FormClosed += (_, __) => _settingsForm = null;
            _settingsForm.Show(this);
        }

        private async System.Threading.Tasks.Task ApplyThemeAsync()
        {
            if (_webView.CoreWebView2 == null)
            {
                return;
            }

            try
            {
                await _webView.CoreWebView2.ExecuteScriptAsync(ThemeHost.BuildApplyScript(_settings, _dataFolder));
            }
            catch
            {
                // Theme injection should never crash the window.
            }
        }

        private void ChangeZoom(int delta)
        {
            SetZoom(_settings.ZoomPercent + delta);
        }

        private void SetZoom(int percent)
        {
            if (percent < 50) percent = 50;
            if (percent > 200) percent = 200;
            _settings.ZoomPercent = percent;
            _settings.Save(_settingsFile);
            ApplyZoom();
        }

        private void ApplyZoom()
        {
            try
            {
                _webView.ZoomFactor = _settings.ZoomPercent / 100.0;
            }
            catch
            {
                // Zoom is optional if the control is not ready.
            }
        }

        private void RestoreWindowState()
        {
            try
            {
                if (!File.Exists(_stateFile))
                {
                    return;
                }

                var parts = File.ReadAllText(_stateFile).Split(',');
                if (parts.Length < 5)
                {
                    return;
                }

                var x = int.Parse(parts[0]);
                var y = int.Parse(parts[1]);
                var width = Math.Max(MinimumSize.Width, int.Parse(parts[2]));
                var height = Math.Max(MinimumSize.Height, int.Parse(parts[3]));
                var maximized = parts[4].Trim() == "1";

                var bounds = new Rectangle(x, y, width, height);
                if (!IsOnAnyScreen(bounds))
                {
                    return;
                }

                StartPosition = FormStartPosition.Manual;
                Bounds = bounds;
                if (maximized)
                {
                    WindowState = FormWindowState.Maximized;
                }
            }
            catch
            {
                StartPosition = FormStartPosition.CenterScreen;
                Size = new Size(1440, 900);
            }
        }

        private void SaveWindowState()
        {
            try
            {
                Directory.CreateDirectory(_dataFolder);
                var bounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
                var maximized = WindowState == FormWindowState.Maximized ? "1" : "0";
                File.WriteAllText(
                    _stateFile,
                    $"{bounds.X},{bounds.Y},{bounds.Width},{bounds.Height},{maximized}");
            }
            catch
            {
                // Window placement is optional.
            }
        }

        private static bool IsOnAnyScreen(Rectangle bounds)
        {
            foreach (var screen in Screen.AllScreens)
            {
                if (screen.WorkingArea.IntersectsWith(bounds))
                {
                    return true;
                }
            }

            return false;
        }
    }
}
