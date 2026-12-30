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
    internal sealed partial class MainForm : Form
    {
        private readonly WebView2 _webView;
        private readonly Panel _errorPanel;
        private readonly MenuStrip _menu;
        private readonly Timer _pollTimer;
        private readonly Timer _pingTimer;
        private readonly Label _overlay;
        private readonly string _dataFolder;
        private readonly string _stateFile;
        private readonly string _settingsFile;
        private readonly AppSettings _settings;
        private CoreWebView2Environment? _environment;
        private string? _bootstrapScriptId;
        private int _stateSeq;
        private string _copyStatus = "";
        private string _wallpaperCacheKey = "";
        private string _wallpaperCacheUrl = "";
        private NotifyService? _notify;
        private SettingsForm? _settingsForm;
        private bool _showingError;
        private bool _quitting;
        private bool _checkingUpdate;
        private int _lastFps;
        private string _fpsDetail = "FPS 0";
        private string _lastPing = "—";

        public MainForm()
        {
            _dataFolder = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "WebTopNative");
            _stateFile = Path.Combine(_dataFolder, "window-state.txt");
            _settingsFile = Path.Combine(_dataFolder, "settings.txt");
            _settings = AppSettings.Load(_settingsFile);
            DebugLog.Init(_dataFolder);

            Text = "WebTop Native";
            StartPosition = FormStartPosition.CenterScreen;
            MinimumSize = new Size(800, 500);
            Size = ClampToScreen(new Size(1440, 900));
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

            _menu = new MenuStrip { Visible = false };

            _webView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Color.FromArgb(10, 61, 77)
            };

            _errorPanel = BuildErrorPanel();
            _overlay = new Label { Visible = false };
            _pollTimer = new Timer { Interval = 300000 };
            _pollTimer.Tick += async (_, __) =>
            {
                if (_settings.BetaGui) await RefreshBetaAsync(false);
                else await PollInboxAsync();
                await PollCountsAsync();
            };
            _pingTimer = new Timer { Interval = 5000 };
            _pingTimer.Tick += async (_, __) => await MeasurePingAsync();

            Controls.Add(_webView);
            Controls.Add(_errorPanel);
            InitBetaView();

            RestoreWindowState();
            LayoutViews();
            HandleCreated += (_, __) => NativeChrome.Apply(this);
            Shown += (_, __) => LayoutViews();
            Load += async (_, __) => await StartAsync();
            FormClosing += OnFormClosing;
            Resize += (_, __) =>
            {
                if (WindowState == FormWindowState.Minimized && _settings.KeepRunningInTray)
                {
                    Hide();
                    return;
                }

                LayoutViews();
                ApplyZoom();
            };
        }

        // All three views are Dock=Fill, but a WebView2 that was hidden or
        // created before the form was shown can keep a stale size and leave
        // empty space around the page. Pin every view to the client area.
        internal void LayoutViews()
        {
            var bounds = ClientRectangle;
            if (bounds.Width <= 0 || bounds.Height <= 0) return;
            _webView.Bounds = bounds;
            _errorPanel.Bounds = bounds;
            if (_betaView != null) _betaView.Bounds = bounds;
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
            _notify.BetaRequested += (_, __) => SetBetaMode(!_settings.BetaGui);
            _notify.SettingsRequested += (_, __) =>
            {
                RestoreFromTray();
                if (_webView.CoreWebView2 != null)
                {
                    _ = _webView.CoreWebView2.ExecuteScriptAsync("window.__webtopNativeOpenPanel && window.__webtopNativeOpenPanel();");
                }
                else
                {
                    OpenSettings();
                }
            };
            _notify.QuitRequested += (_, __) => QuitApp();
            _notify.NotificationActivated += (_, __) =>
            {
                RestoreFromTray();
                _webView.CoreWebView2?.Navigate(AppHosts.HomeUrl);
            };

            await InitializeBrowserAsync();
            _pollTimer.Start();
            UpdatePingTimer();
            UpdateOverlay();
            if (_settings.CheckUpdatesAutomatically)
            {
                await CheckForUpdatesAsync(false);
            }
        }

        protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
        {
            if (keyData == (Keys.Control | Keys.Shift | Keys.B))
            {
                SetBetaMode(!_settings.BetaGui);
                return true;
            }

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
                ResetZoom();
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
                var options = new CoreWebView2EnvironmentOptions
                {
                    AdditionalBrowserArguments = "--enable-gpu-rasterization --enable-zero-copy"
                };
                _environment = await CoreWebView2Environment.CreateAsync(null, _dataFolder, options);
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
            if (_bootstrapScriptId == null && !string.IsNullOrWhiteSpace(bootstrap))
            {
                _bootstrapScriptId = await core.AddScriptToExecuteOnDocumentCreatedAsync(bootstrap);
                DebugLog.Write("inject once");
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
            _ = RestoreBetaAsync();
            core.DOMContentLoaded += async (_, __) =>
            {
                await ApplyThemeAsync();
                await SyncFpsProbeAsync();
                await PushHostStateAsync();
                await PollCountsAsync();
                if (TestMode.Enabled) SetBetaMode(true);
            };

            ApplyZoom();
            NavigateHome();
        }

        private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs e)
        {
            NotePageLoading();
            if (AppHosts.IsInAppUri(e.Uri))
            {
                return;
            }

            e.Cancel = true;
            if (e.IsUserInitiated)
            {
                _ = OpenPopupAsync(e.Uri);
            }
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
                NotePageLoaded(true);
                return;
            }

            NotePageLoaded(false);

            if (IsNetworkError(e.WebErrorStatus))
            {
                ShowError();
            }
        }

        private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            try
            {
                string? asString = null;
                try { asString = e.TryGetWebMessageAsString(); }
                catch (ArgumentException) { asString = null; }

                var json = MessageProtocol.Unwrap(asString, e.WebMessageAsJson);
                if (MessageProtocol.ReadString(json, "type") == "apiProxy")
                {
                    CompleteProxy(json);
                    return;
                }
                if (MessageProtocol.ReadString(json, "type") == "apiRequest")
                {
                    _ = HandleApiRequestAsync(json);
                    return;
                }
                if (MessageProtocol.ReadString(json, "type") == "apiResult")
                {
                    CompleteApiResult(json);
                    return;
                }
                if (MessageProtocol.ReadString(json, "type") == "apiBridgeResult")
                {
                    DeliverBridgeResult(json);
                    return;
                }
                if (MessageProtocol.ReadString(json, "type") == "apiBridgeResultChunk")
                {
                    DeliverBridgeResultChunk(json);
                    return;
                }
                if (MessageProtocol.ReadString(json, "type") == "apiBridgeLog")
                {
                    DebugLog.Write("api " + MessageProtocol.ReadString(json, "path") + " " + MessageProtocol.ReadInt(json, "status", 0));
                    return;
                }
                if (MessageProtocol.ReadString(json, "type") == "toggleBeta")
                {
                    SetBetaMode(!_settings.BetaGui);
                    return;
                }

                var message = MessageProtocol.Parse(json);
                if (message == null)
                {
                    HandleCountsJson(json);
                    return;
                }

                if (message.Type != "fps") DebugLog.Write("received " + message.Type);
                if (message.Type == "fps")
                {
                    _lastFps = message.Fps;
                    _fpsDetail = "FPS " + _lastFps;
                    if (!string.IsNullOrEmpty(message.WorstMs)) _fpsDetail += "  worst " + message.WorstMs + " ms";
                    if (!string.IsNullOrEmpty(message.Low1Ms)) _fpsDetail += "  1% " + message.Low1Ms + " ms";
                    PushBadge();
                    return;
                }

                if (message.Type == "applied")
                {
                    DebugLog.Write("applied " + message.Raw);
                    return;
                }

                HandlePanelMessage(message);
            }
            catch (Exception ex)
            {
                DebugLog.Write("msg error " + ex.GetType().Name);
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

            if (_apiMailSynced && mailIncreased && !bellIncreased && !forceNotify)
            {
                _settings.LastMailCount = mail;
                _settings.LastBellCount = bell;
                _settings.Save(_settingsFile);
                return;
            }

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
            var home = Environment.GetEnvironmentVariable("WEBTOP_NATIVE_HOME");
            var useTestHome = TestMode.Enabled
                && Uri.TryCreate(home, UriKind.Absolute, out var homeUri)
                && (homeUri.Host == "127.0.0.1" || homeUri.Host == "localhost");
            _webView.CoreWebView2?.Navigate(useTestHome ? home : AppHosts.HomeUrl);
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
            LayoutViews();
            Text = "WebTop Native";
        }

        private void HideError()
        {
            _showingError = false;
            _errorPanel.Visible = false;
            ApplyBetaVisibility();
            LayoutViews();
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

        private void SetGlass(bool enabled)
        {
            _settings.ThemeEnabled = enabled;
            _settings.Save(_settingsFile);
            _ = ApplyThemeAsync();
        }

        private async System.Threading.Tasks.Task SavePageStructureAsync()
        {
            if (_webView.CoreWebView2 == null)
            {
                return;
            }

            var confirm = MessageBox.Show(
                this,
                "This saves the page structure only: tags, ids, class names, roles, colors, and sizes.\n\nIt does not include message text, names, grades, input values, or links with query strings.",
                "Save page structure",
                MessageBoxButtons.OKCancel,
                MessageBoxIcon.Information);
            if (confirm != DialogResult.OK)
            {
                return;
            }

            try
            {
                var raw = await _webView.CoreWebView2.ExecuteScriptAsync(
                    "window.__webtopNativeDumpStructure ? JSON.stringify(window.__webtopNativeDumpStructure()) : '[]'");
                var json = System.Text.RegularExpressions.Regex.Unescape(raw.Trim('"'));
                using (var dialog = new SaveFileDialog())
                {
                    dialog.Title = "Save page structure";
                    dialog.Filter = "JSON file|*.json";
                    dialog.FileName = "webtop-page-structure.json";
                    if (dialog.ShowDialog(this) == DialogResult.OK)
                    {
                        File.WriteAllText(dialog.FileName, json);
                    }
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show(this, "Could not save the page structure.\n\n" + ex.Message, "WebTop Native",
                    MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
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
                    _ = SyncFpsProbeAsync();
                    UpdatePingTimer();
                    UpdateOverlay();
                },
                () => _notify?.PlaySound(),
                () => _notify?.Show("WebTop Native", "This is a test notification."),
                async () => await CheckForUpdatesAsync(true),
                async () => await SavePageStructureAsync());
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

        private void ChangeZoom(int delta)
        {
            var current = _settings.ManualZoom ? _settings.ZoomPercent : (int)Math.Round(CurrentAutoZoom() * 100);
            SetZoom(current + delta);
        }

        private void SetZoom(int percent)
        {
            if (percent < 50) percent = 50;
            if (percent > 200) percent = 200;
            _settings.ManualZoom = true;
            _settings.ZoomPercent = percent;
            _settings.Save(_settingsFile);
            ApplyZoom();
        }

        private void ResetZoom()
        {
            _settings.ManualZoom = false;
            _settings.ZoomPercent = 100;
            _settings.Save(_settingsFile);
            ApplyZoom();
        }

        private double CurrentAutoZoom()
        {
            var dpi = DeviceDpi > 0 ? DeviceDpi / 96.0 : 1.0;
            var cssWidth = _webView.ClientSize.Width / dpi;
            if (cssWidth <= 0)
            {
                cssWidth = ClientSize.Width / dpi;
            }

            var zoom = cssWidth / 1280.0;
            if (zoom > 1.0) zoom = 1.0;
            if (zoom < 0.5) zoom = 0.5;
            return zoom;
        }

        private void ApplyZoom()
        {
            try
            {
                var zoom = _settings.ManualZoom
                    ? _settings.ZoomPercent / 100.0
                    : CurrentAutoZoom();
                _webView.ZoomFactor = zoom;
                if (_betaView != null) _betaView.ZoomFactor = zoom;
            }
            catch { }
        }

        private void UpdatePingTimer()
        {
            if (_settings.ShowPing)
            {
                if (!_pingTimer.Enabled)
                {
                    _pingTimer.Start();
                    _ = MeasurePingAsync();
                }
            }
            else
            {
                _pingTimer.Stop();
                _lastPing = "—";
            }
        }

        private async System.Threading.Tasks.Task MeasurePingAsync()
        {
            if (!_settings.ShowPing)
            {
                return;
            }

            try
            {
                using (var client = new System.Net.Http.HttpClient())
                {
                    client.Timeout = TimeSpan.FromSeconds(4);
                    var started = DateTime.UtcNow;
                    using (var request = new System.Net.Http.HttpRequestMessage(System.Net.Http.HttpMethod.Head, "https://webtop.smartschool.co.il"))
                    using (var response = await client.SendAsync(request))
                    {
                        _lastPing = ((int)(DateTime.UtcNow - started).TotalMilliseconds).ToString() + " ms";
                    }
                }
            }
            catch
            {
                _lastPing = "—";
            }

            UpdateOverlay();
        }

        private async System.Threading.Tasks.Task SyncFpsProbeAsync()
        {
            if (_webView.CoreWebView2 == null)
            {
                return;
            }

            try
            {
                var flag = _settings.ShowFps ? "true" : "false";
                await _webView.CoreWebView2.ExecuteScriptAsync(
                    "window.__webtopNativeSetFps && window.__webtopNativeSetFps(" + flag + ");");
            }
            catch { }
        }

        private void UpdateOverlay()
        {
            _ = PushHostStateAsync();
        }

        private void PushBadge()
        {
            if (_webView.CoreWebView2 == null)
            {
                return;
            }

            var fpsText = _settings.ShowFps ? _fpsDetail : "";
            var pingText = _settings.ShowPing ? "Ping " + _lastPing : "";
            var json = "{\"type\":\"badge\",\"fpsText\":\"" + fpsText + "\",\"pingText\":\"" + pingText + "\"}";
            try
            {
                _webView.CoreWebView2.PostWebMessageAsJson(json);
            }
            catch (Exception ex)
            {
                DebugLog.Write("badge failed " + ex.GetType().Name);
            }
        }

        private async System.Threading.Tasks.Task PushHostStateAsync()
        {
            if (_webView.CoreWebView2 == null)
            {
                return;
            }

            var fpsText = _settings.ShowFps ? _fpsDetail : "";
            var pingText = _settings.ShowPing ? "Ping " + _lastPing : "";
            _stateSeq += 1;
            var wallpaper = "";
            try
            {
                wallpaper = CurrentWallpaperDataUrl();
            }
            catch (Exception ex)
            {
                DebugLog.Write("wallpaper failed " + ex.GetType().Name);
            }

            var json = "{"
                + "\"type\":\"state\","
                + "\"seq\":" + _stateSeq + ","
                + "\"themeEnabled\":" + (_settings.ThemeEnabled ? "true" : "false") + ","
                + "\"wallpaperDataUrl\":" + ThemeHost.Quote(wallpaper) + ","
                + "\"copyStatus\":\"" + _copyStatus + "\","
                + "\"wallpaper\":\"" + _settings.Wallpaper + "\","
                + "\"opacity\":" + _settings.Opacity + ","
                + "\"blurEnabled\":" + (_settings.BlurEnabled ? "true" : "false") + ","
                + "\"showFps\":" + (_settings.ShowFps ? "true" : "false") + ","
                + "\"showPing\":" + (_settings.ShowPing ? "true" : "false") + ","
                + "\"notificationsEnabled\":" + (_settings.NotificationsEnabled ? "true" : "false") + ","
                + "\"keepRunningInTray\":" + (_settings.KeepRunningInTray ? "true" : "false") + ","
                + "\"checkUpdatesAutomatically\":" + (_settings.CheckUpdatesAutomatically ? "true" : "false") + ","
                + "\"sound\":\"" + _settings.Sound + "\","
                + "\"version\":\"" + UpdateService.CurrentVersion + "\","
                + "\"fpsText\":\"" + fpsText + "\","
                + "\"pingText\":\"" + pingText + "\","
                + "\"betaGui\":" + (_settings.BetaGui ? "true" : "false") + ","
                + "\"recordApi\":" + (_settings.RecordApiMap ? "true" : "false")
                + "}";
            try
            {
                _webView.CoreWebView2.PostWebMessageAsJson(json);
                DebugLog.Write("posted state seq=" + _stateSeq + " glass=" + (_settings.ThemeEnabled ? "1" : "0"));
            }
            catch (Exception ex)
            {
                DebugLog.Write("posted state failed " + ex.GetType().Name);
                try
                {
                    await _webView.CoreWebView2.ExecuteScriptAsync(
                        "window.__webtopNativePanelApply && window.__webtopNativePanelApply(" + json + ");");
                    DebugLog.Write("posted state fallback seq=" + _stateSeq);
                }
                catch (Exception fallback)
                {
                    DebugLog.Write("posted state fallback failed " + fallback.GetType().Name);
                }
            }
        }

        private string CurrentWallpaperDataUrl()
        {
            if (!_settings.ThemeEnabled)
            {
                return "";
            }

            var path = ThemeHost.WallpaperPath(_settings, _dataFolder);
            var key = path + "|" + _settings.Wallpaper + "|" + _settings.CustomWallpaper;
            if (key == _wallpaperCacheKey && !string.IsNullOrEmpty(_wallpaperCacheUrl))
            {
                return _wallpaperCacheUrl;
            }

            _wallpaperCacheUrl = ThemeHost.ToDataUrl(ThemeHost.PrepareWallpaper(_settings, _dataFolder));
            _wallpaperCacheKey = key;
            return _wallpaperCacheUrl;
        }

        private void CopyDebugLog()
        {
            void Run()
            {
                try
                {
                    var text = DebugLog.ReadAll();
                    Clipboard.SetText(string.IsNullOrEmpty(text) ? " " : text);
                    _copyStatus = "Copied";
                    DebugLog.Write("copyLog ok");
                }
                catch (Exception ex)
                {
                    _copyStatus = "Copy failed";
                    DebugLog.Write("copyLog failed " + ex.GetType().Name);
                }

                _ = PushHostStateAsync();
            }

            if (InvokeRequired)
            {
                BeginInvoke((Action)Run);
                return;
            }

            Run();
        }

        private void HandlePanelMessage(PageMessage message)
        {
            if (message.Type == "betaGui")
            {
                SetBetaMode(MessageProtocol.ReadBool(message.Raw, "enabled", false), force: true);
                _ = PushHostStateAsync();
                return;
            }

            if (message.Type == "recordApi")
            {
                _settings.RecordApiMap = MessageProtocol.ReadBool(message.Raw, "enabled", false);
                _settings.Save(_settingsFile);
                _ = RefreshBetaAsync(true);
                return;
            }

            if (message.Type == "panelReady")
            {
                _ = ApplyThemeAsync();
                _ = SyncFpsProbeAsync();
                _ = PushHostStateAsync();
                return;
            }

            if (message.Type == "settings")
            {
                var raw = message.Raw ?? "";
                if (raw.IndexOf("\"themeEnabled\"", StringComparison.Ordinal) >= 0) _settings.ThemeEnabled = message.ThemeEnabled;
                if (raw.IndexOf("\"blurEnabled\"", StringComparison.Ordinal) >= 0) _settings.BlurEnabled = message.BlurEnabled;
                if (raw.IndexOf("\"showFps\"", StringComparison.Ordinal) >= 0) _settings.ShowFps = message.ShowFps;
                if (raw.IndexOf("\"showPing\"", StringComparison.Ordinal) >= 0) _settings.ShowPing = message.ShowPing;
                if (raw.IndexOf("\"notificationsEnabled\"", StringComparison.Ordinal) >= 0) _settings.NotificationsEnabled = message.NotificationsEnabled;
                if (raw.IndexOf("\"keepRunningInTray\"", StringComparison.Ordinal) >= 0) _settings.KeepRunningInTray = message.KeepRunningInTray;
                if (raw.IndexOf("\"checkUpdatesAutomatically\"", StringComparison.Ordinal) >= 0) _settings.CheckUpdatesAutomatically = message.CheckUpdatesAutomatically;
                if (raw.IndexOf("\"opacity\"", StringComparison.Ordinal) >= 0) _settings.Opacity = message.Opacity;
                if (!string.IsNullOrEmpty(message.Wallpaper)) _settings.Wallpaper = message.Wallpaper;
                if (!string.IsNullOrEmpty(message.Sound)) _settings.Sound = message.Sound;
                _settings.Save(_settingsFile);
                DebugLog.Write("saved glass=" + (_settings.ThemeEnabled ? "1" : "0") + " fps=" + (_settings.ShowFps ? "1" : "0") + " ping=" + (_settings.ShowPing ? "1" : "0"));
                _ = SyncFpsProbeAsync();
                UpdatePingTimer();
                _ = PushHostStateAsync();
                _ = PushBetaStateAsync(_settings.BetaGui ? "ready" : "ready");
                return;
            }

            if (message.Type == "chooseImage")
            {
                var path = ThemeHost.PickImage(this);
                if (path != null)
                {
                    _settings.CustomWallpaper = path;
                    _settings.Wallpaper = "custom";
                    _settings.ThemeEnabled = true;
                    _settings.Save(_settingsFile);
                    _ = ApplyThemeAsync();
                    _ = PushHostStateAsync();
                }
                DebugLog.Write(path == null ? "chooseImage cancelled" : "chooseImage picked");
                return;
            }

            if (message.Type == "chooseSound")
            {
                using (var dialog = new OpenFileDialog())
                {
                    dialog.Filter = "Wave files|*.wav";
                    if (dialog.ShowDialog(this) == DialogResult.OK)
                    {
                        _settings.CustomSound = dialog.FileName;
                        _settings.Sound = "custom";
                        _settings.Save(_settingsFile);
                        _ = PushHostStateAsync();
                        DebugLog.Write("chooseSound picked");
                    }
                    else
                    {
                        DebugLog.Write("chooseSound cancelled");
                    }
                }
                return;
            }

            if (message.Type == "previewSound")
            {
                _notify?.PlaySound();
                DebugLog.Write("previewSound");
                return;
            }

            if (message.Type == "testNotify")
            {
                DebugLog.Write("testNotify");
                var notify = _notify;
                _ = System.Threading.Tasks.Task.Run(() => notify?.Show("WebTop Native", "This is a test notification."));
                return;
            }

            if (message.Type == "checkUpdates")
            {
                DebugLog.Write("checkUpdates");
                _ = CheckForUpdatesAsync(true);
                return;
            }

            if (message.Type == "saveStructure")
            {
                DebugLog.Write("saveStructure");
                _ = SavePageStructureAsync();
                return;
            }

            if (message.Type == "copyLog")
            {
                CopyDebugLog();
                return;
            }

            if (message.Type == "zoomAuto")
            {
                ResetZoom();
                _ = PushHostStateAsync();
                return;
            }

            if (message.Type == "zoom")
            {
                ChangeZoom(message.ZoomDelta);
                _ = PushHostStateAsync();
            }
        }

        private static Size ClampToScreen(Size size)
        {
            var area = Screen.PrimaryScreen?.WorkingArea ?? new Rectangle(0, 0, 1440, 900);
            return new Size(Math.Min(size.Width, area.Width), Math.Min(size.Height, area.Height));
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
