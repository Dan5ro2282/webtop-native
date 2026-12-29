using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace WebTopNative
{
    internal sealed class MainForm : Form
    {
        private readonly WebView2 _webView;
        private readonly Panel _errorPanel;
        private readonly MenuStrip _menu;
        private readonly ToolStrip _toolbar;
        private readonly Timer _pollTimer;
        private readonly string _dataFolder;
        private readonly string _stateFile;
        private readonly string _settingsFile;
        private readonly AppSettings _settings;
        private CoreWebView2Environment? _environment;
        private NotifyService? _notify;
        private SettingsForm? _settingsForm;
        private bool _showingError;
        private bool _quitting;
        private bool _checkingUpdate;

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
            BackColor = SystemColors.Control;
            Font = new Font("Segoe UI", 9f);
            KeyPreview = true;

            try
            {
                Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
            catch
            {
                // Keep the default icon if extraction fails.
            }

            _menu = BuildMenu();
            _toolbar = BuildToolbar();
            MainMenuStrip = _menu;

            _webView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Color.White
            };

            _errorPanel = BuildErrorPanel();
            _pollTimer = new Timer { Interval = 180000 };
            _pollTimer.Tick += async (_, __) => await PollCountsAsync();

            Controls.Add(_webView);
            Controls.Add(_errorPanel);
            Controls.Add(_toolbar);
            Controls.Add(_menu);

            RestoreWindowState();
            HandleCreated += (_, __) => NativeChrome.Apply(this);
            Load += async (_, __) => await StartAsync();
            FormClosing += OnFormClosing;
            Resize += (_, __) =>
            {
                if (WindowState == FormWindowState.Minimized && _settings.KeepRunningInTray)
                {
                    Hide();
                }
            };
        }

        private MenuStrip BuildMenu()
        {
            var menu = new MenuStrip();
            var file = new ToolStripMenuItem("&File");
            file.DropDownItems.Add("&Settings", null, (_, __) => OpenSettings());
            file.DropDownItems.Add(new ToolStripSeparator());
            file.DropDownItems.Add("E&xit", null, (_, __) => QuitApp());

            var view = new ToolStripMenuItem("&View");
            view.DropDownItems.Add("&Reload", null, (_, __) => ReloadPage());
            view.DropDownItems.Add("Zoom &in", null, (_, __) => ChangeZoom(10));
            view.DropDownItems.Add("Zoom &out", null, (_, __) => ChangeZoom(-10));
            view.DropDownItems.Add("&Reset zoom", null, (_, __) => SetZoom(100));

            var help = new ToolStripMenuItem("&Help");
            help.DropDownItems.Add("&Check for updates", null, async (_, __) => await CheckForUpdatesAsync(true));
            help.DropDownItems.Add("&About", null, (_, __) => OpenSettings());

            menu.Items.Add(file);
            menu.Items.Add(view);
            menu.Items.Add(help);
            return menu;
        }

        private ToolStrip BuildToolbar()
        {
            var bar = new ToolStrip { GripStyle = ToolStripGripStyle.Hidden, RenderMode = ToolStripRenderMode.System };
            bar.Items.Add(new ToolStripButton("Back", null, (_, __) =>
            {
                if (_webView.CoreWebView2?.CanGoBack == true) _webView.CoreWebView2.GoBack();
            }));
            bar.Items.Add(new ToolStripButton("Forward", null, (_, __) =>
            {
                if (_webView.CoreWebView2?.CanGoForward == true) _webView.CoreWebView2.GoForward();
            }));
            bar.Items.Add(new ToolStripButton("Reload", null, (_, __) => ReloadPage()));
            bar.Items.Add(new ToolStripSeparator());
            bar.Items.Add(new ToolStripButton("Settings", null, (_, __) => OpenSettings()));
            return bar;
        }

        private Panel BuildErrorPanel()
        {
            var panel = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = SystemColors.Window,
                Visible = false
            };
            var title = new Label
            {
                AutoSize = false,
                TextAlign = ContentAlignment.MiddleCenter,
                Font = new Font("Segoe UI", 16f, FontStyle.Bold),
                Text = "No internet connection",
                Dock = DockStyle.Top,
                Height = 40
            };
            var body = new Label
            {
                AutoSize = false,
                TextAlign = ContentAlignment.TopCenter,
                Text = "WebTop Native could not reach the school site.\nCheck your connection, then try again.",
                Dock = DockStyle.Top,
                Height = 48
            };
            var retry = new Button
            {
                Text = "Retry",
                Width = 100,
                Height = 28
            };
            retry.Click += (_, __) => RetryLoad();
            var host = new Panel { Dock = DockStyle.Top, Height = 44 };
            host.Resize += (_, __) =>
            {
                retry.Left = Math.Max(0, (host.Width - retry.Width) / 2);
                retry.Top = 6;
            };
            host.Controls.Add(retry);

            var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4 };
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 40f));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 60f));
            layout.Controls.Add(new Panel { Dock = DockStyle.Fill }, 0, 0);
            layout.Controls.Add(title, 0, 1);
            layout.Controls.Add(body, 0, 2);
            layout.Controls.Add(host, 0, 3);
            panel.Controls.Add(layout);
            return panel;
        }

        private async System.Threading.Tasks.Task StartAsync()
        {
            _notify = new NotifyService(_settings, Icon);
            _notify.OpenRequested += (_, __) => RestoreFromTray();
            _notify.CheckNowRequested += async (_, __) => await PollCountsAsync(true);
            _notify.SettingsRequested += (_, __) =>
            {
                RestoreFromTray();
                OpenSettings();
            };
            _notify.QuitRequested += (_, __) => QuitApp();
            _notify.NotificationActivated += (_, __) =>
            {
                RestoreFromTray();
                _webView.CoreWebView2?.Navigate(AppHosts.HomeUrl);
            };

            await InitializeBrowserAsync();
            _pollTimer.Start();
            if (_settings.CheckUpdatesAutomatically)
            {
                await CheckForUpdatesAsync(false);
            }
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
                if (_webView.CoreWebView2?.CanGoBack == true) _webView.CoreWebView2.GoBack();
                return true;
            }

            if (keyData == (Keys.Alt | Keys.Right))
            {
                if (_webView.CoreWebView2?.CanGoForward == true) _webView.CoreWebView2.GoForward();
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
                _environment = await CoreWebView2Environment.CreateAsync(userDataFolder: _dataFolder);
                await _webView.EnsureCoreWebView2Async(_environment);
            }
            catch (WebView2RuntimeNotFoundException)
            {
                ShowRuntimeMissing();
                return;
            }
            catch (Exception ex)
            {
                MessageBox.Show(this, "WebTop Native could not start the browser view.\n\n" + ex.Message,
                    "WebTop Native", MessageBoxButtons.OK, MessageBoxIcon.Error);
                QuitApp();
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
            core.DownloadStarting += (_, e) => { e.Handled = false; };
            core.WebMessageReceived += OnWebMessageReceived;
            core.DOMContentLoaded += async (_, __) =>
            {
                await ApplyThemeAsync();
                await PollCountsAsync();
            };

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
            _ = OpenPopupAsync(e.Uri);
        }

        private async void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            var deferral = e.GetDeferral();
            try
            {
                if (_environment == null)
                {
                    e.Handled = true;
                    return;
                }

                var popup = new PopupForm(_environment, _settings, _dataFolder);
                popup.Show(this);
                await popup.InitializeAsync();
                e.NewWindow = popup.Core;
            }
            catch
            {
                e.Handled = true;
            }
            finally
            {
                deferral.Complete();
            }
        }

        private async System.Threading.Tasks.Task OpenPopupAsync(string uri)
        {
            if (_environment == null)
            {
                return;
            }

            try
            {
                var popup = new PopupForm(_environment, _settings, _dataFolder);
                popup.Show(this);
                await popup.InitializeAsync();
                popup.Core?.Navigate(uri);
            }
            catch
            {
                // If the popup cannot start, leave the main page alone.
            }
        }

        private async void OnNavigationCompleted(object? sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            if (e.IsSuccess)
            {
                HideError();
                await ApplyThemeAsync();
                await PollCountsAsync();
                return;
            }

            if (IsNetworkError(e.WebErrorStatus))
            {
                ShowError();
            }
        }

        private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            try
            {
                HandleCountsJson(e.TryGetWebMessageAsString());
            }
            catch
            {
                // Ignore malformed page messages.
            }
        }

        private async System.Threading.Tasks.Task PollCountsAsync(bool forceNotify = false)
        {
            if (_webView.CoreWebView2 == null)
            {
                return;
            }

            try
            {
                var raw = await _webView.CoreWebView2.ExecuteScriptAsync(
                    "window.__webtopNativeReadCounts ? JSON.stringify(window.__webtopNativeReadCounts()) : ''");
                if (string.IsNullOrWhiteSpace(raw) || raw == "null" || raw == "\"\"")
                {
                    return;
                }

                var json = Regex.Unescape(raw.Trim('"'));
                HandleCountsJson(json, forceNotify);
            }
            catch
            {
                // Polling should never crash the window.
            }
        }

        private void HandleCountsJson(string json, bool forceNotify = false)
        {
            if (string.IsNullOrWhiteSpace(json))
            {
                return;
            }

            var mail = ReadCount(json, "mail");
            var bell = ReadCount(json, "bell");
            var mailIncreased = _settings.LastMailCount >= 0 && mail > _settings.LastMailCount;
            var bellIncreased = _settings.LastBellCount >= 0 && bell > _settings.LastBellCount;

            if (_settings.LastMailCount < 0) _settings.LastMailCount = mail;
            if (_settings.LastBellCount < 0) _settings.LastBellCount = bell;

            if (_settings.NotificationsEnabled && (mailIncreased || bellIncreased || forceNotify))
            {
                if (forceNotify && !mailIncreased && !bellIncreased)
                {
                    _notify?.Show("WebTop Native", "Checked for new messages. Mail: " + mail + ", alerts: " + bell + ".");
                }
                else if (mailIncreased || bellIncreased)
                {
                    var parts = "";
                    if (mailIncreased) parts += (mail - Math.Max(_settings.LastMailCount, 0)) + " new mail";
                    if (bellIncreased)
                    {
                        if (parts.Length > 0) parts += ", ";
                        parts += (bell - Math.Max(_settings.LastBellCount, 0)) + " new alerts";
                    }
                    _notify?.Show("WebTop Native", parts);
                }
            }

            _settings.LastMailCount = mail;
            _settings.LastBellCount = bell;
            _settings.Save(_settingsFile);
        }

        private static int ReadCount(string json, string key)
        {
            var match = Regex.Match(json, "\"" + key + "\"\\s*:\\s*(\\d+)");
            return match.Success ? int.Parse(match.Groups[1].Value) : 0;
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
            if (_webView.CoreWebView2 == null) return;
            if (!string.IsNullOrEmpty(_webView.CoreWebView2.Source) && _webView.CoreWebView2.Source != "about:blank")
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
                "Microsoft Edge WebView2 Runtime is required to run WebTop Native.\n\nDownload it here:\n" + url + "\n\nOpen the download page now?",
                "WebTop Native",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Information);
            if (result == DialogResult.Yes)
            {
                try
                {
                    Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true });
                }
                catch { }
            }

            QuitApp();
        }

        private void OpenSettings()
        {
            if (_settingsForm != null && !_settingsForm.IsDisposed)
            {
                _settingsForm.Focus();
                return;
            }

            _settingsForm = new SettingsForm(
                _settings,
                () =>
                {
                    _settings.Save(_settingsFile);
                    _ = ApplyThemeAsync();
                },
                () => _notify?.PlaySound(),
                () => _notify?.Show("WebTop Native", "This is a test notification."),
                async () => await CheckForUpdatesAsync(true));
            _settingsForm.FormClosed += (_, __) => _settingsForm = null;
            _settingsForm.Show(this);
        }

        private async System.Threading.Tasks.Task ApplyThemeAsync()
        {
            if (_webView.CoreWebView2 == null) return;
            try
            {
                await _webView.CoreWebView2.ExecuteScriptAsync(ThemeHost.BuildApplyScript(_settings, _dataFolder));
            }
            catch { }
        }

        private async System.Threading.Tasks.Task CheckForUpdatesAsync(bool userInitiated)
        {
            if (_checkingUpdate) return;
            _checkingUpdate = true;
            try
            {
                var info = await UpdateService.CheckAsync();
                if (info == null)
                {
                    if (userInitiated)
                    {
                        MessageBox.Show(this, "You already have the latest version.", "WebTop Native",
                            MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                    return;
                }

                using (var dialog = new UpdateForm(info))
                {
                    if (dialog.ShowDialog(this) == DialogResult.OK && dialog.InstallRequested)
                    {
                        await UpdateService.DownloadAndApplyAsync(info, this);
                    }
                }
            }
            catch (Exception ex)
            {
                if (userInitiated)
                {
                    MessageBox.Show(this, "Could not check for updates.\n\n" + ex.Message, "WebTop Native",
                        MessageBoxButtons.OK, MessageBoxIcon.Warning);
                }
            }
            finally
            {
                _checkingUpdate = false;
            }
        }

        private void ChangeZoom(int delta) => SetZoom(_settings.ZoomPercent + delta);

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
            try { _webView.ZoomFactor = _settings.ZoomPercent / 100.0; }
            catch { }
        }

        private void RestoreFromTray()
        {
            Show();
            WindowState = FormWindowState.Normal;
            Activate();
        }

        private void QuitApp()
        {
            _quitting = true;
            _pollTimer.Stop();
            _notify?.Dispose();
            _notify = null;
            Close();
        }

        private void OnFormClosing(object? sender, FormClosingEventArgs e)
        {
            SaveWindowState();
            _settings.Save(_settingsFile);
            if (!_quitting && _settings.KeepRunningInTray && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Hide();
            }
            else
            {
                _notify?.Dispose();
            }
        }

        private void RestoreWindowState()
        {
            try
            {
                if (!File.Exists(_stateFile)) return;
                var parts = File.ReadAllText(_stateFile).Split(',');
                if (parts.Length < 5) return;
                var bounds = new Rectangle(
                    int.Parse(parts[0]),
                    int.Parse(parts[1]),
                    Math.Max(MinimumSize.Width, int.Parse(parts[2])),
                    Math.Max(MinimumSize.Height, int.Parse(parts[3])));
                if (!IsOnAnyScreen(bounds)) return;
                StartPosition = FormStartPosition.Manual;
                Bounds = bounds;
                if (parts[4].Trim() == "1") WindowState = FormWindowState.Maximized;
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
                File.WriteAllText(_stateFile, $"{bounds.X},{bounds.Y},{bounds.Width},{bounds.Height},{maximized}");
            }
            catch { }
        }

        private static bool IsOnAnyScreen(Rectangle bounds)
        {
            foreach (var screen in Screen.AllScreens)
            {
                if (screen.WorkingArea.IntersectsWith(bounds)) return true;
            }
            return false;
        }
    }
}
