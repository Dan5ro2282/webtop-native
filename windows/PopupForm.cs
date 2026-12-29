using System;
using System.Drawing;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace WebTopNative
{
    internal sealed class PopupForm : Form
    {
        private readonly CoreWebView2Environment _environment;
        private readonly AppSettings _settings;
        private readonly string _dataFolder;
        private readonly WebView2 _webView;

        public CoreWebView2? Core => _webView.CoreWebView2;

        public PopupForm(CoreWebView2Environment environment, AppSettings settings, string dataFolder)
        {
            _environment = environment;
            _settings = settings;
            _dataFolder = dataFolder;

            Text = "WebTop Native";
            StartPosition = FormStartPosition.CenterParent;
            Size = new Size(1100, 760);
            MinimumSize = new Size(720, 480);
            ShowInTaskbar = true;
            KeyPreview = true;

            try
            {
                Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
            catch
            {
                // Keep the default icon if extraction fails.
            }

            _webView = new WebView2 { Dock = DockStyle.Fill };
            Controls.Add(_webView);
            HandleCreated += (_, __) => NativeChrome.Apply(this);
        }

        public async Task InitializeAsync()
        {
            await _webView.EnsureCoreWebView2Async(_environment);
            var core = _webView.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = true;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsStatusBarEnabled = true;
            core.DocumentTitleChanged += (_, __) =>
            {
                var title = core.DocumentTitle;
                Text = string.IsNullOrWhiteSpace(title) ? "WebTop Native" : title;
            };
            core.NewWindowRequested += OnNewWindowRequested;
            core.DownloadStarting += (_, e) => { e.Handled = false; };

            var bootstrap = ThemeHost.BuildBootstrapScript();
            if (!string.IsNullOrWhiteSpace(bootstrap))
            {
                await core.AddScriptToExecuteOnDocumentCreatedAsync(bootstrap);
            }

            core.DOMContentLoaded += async (_, __) =>
            {
                try
                {
                    await core.ExecuteScriptAsync(ThemeHost.BuildApplyScript(_settings, _dataFolder));
                }
                catch
                {
                    // Theme is optional in popup windows.
                }
            };
        }

        private async void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            var deferral = e.GetDeferral();
            try
            {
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

        protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
        {
            if (keyData == Keys.F5 || keyData == (Keys.Control | Keys.R))
            {
                _webView.CoreWebView2?.Reload();
                return true;
            }

            if (keyData == (Keys.Alt | Keys.Left) && _webView.CoreWebView2?.CanGoBack == true)
            {
                _webView.CoreWebView2.GoBack();
                return true;
            }

            if (keyData == (Keys.Alt | Keys.Right) && _webView.CoreWebView2?.CanGoForward == true)
            {
                _webView.CoreWebView2.GoForward();
                return true;
            }

            return base.ProcessCmdKey(ref msg, keyData);
        }
    }
}
