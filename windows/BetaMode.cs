using System;
using System.Drawing;
using System.IO;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace WebTopNative
{
    internal sealed partial class MainForm
    {
        private WebView2? _betaView;
        private string _betaJson = "";
        private DateTime _betaFetched = DateTime.MinValue;

        private void InitBetaView()
        {
            _betaView = new WebView2
            {
                Dock = DockStyle.Fill,
                Visible = false,
                DefaultBackgroundColor = Color.FromArgb(244, 247, 248)
            };
            Controls.Add(_betaView);
            _betaView.BringToFront();
            KeyDown += (_, e) =>
            {
                if (e.Control && e.Shift && e.KeyCode == Keys.B)
                {
                    SetBetaMode(!_settings.BetaGui);
                    e.Handled = true;
                }
            };
        }

        private async System.Threading.Tasks.Task StartBetaViewAsync()
        {
            if (_betaView == null || _environment == null)
            {
                return;
            }

            try
            {
                await _betaView.EnsureCoreWebView2Async(_environment);
                var folder = Path.Combine(ThemeHost.FindSharedRoot(), "beta");
                _betaView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    "webtop-native.local",
                    folder,
                    CoreWebView2HostResourceAccessKind.Allow);
                _betaView.CoreWebView2.WebMessageReceived += OnBetaMessage;
                _betaView.CoreWebView2.Navigate("https://webtop-native.local/index.html");
                ApplyBetaVisibility();
            }
            catch (Exception ex)
            {
                DebugLog.Write("beta start failed " + ex.GetType().Name);
            }
        }

        private void OnBetaMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            try
            {
                string? asString = null;
                try { asString = e.TryGetWebMessageAsString(); }
                catch (ArgumentException) { asString = null; }
                var json = MessageProtocol.Unwrap(asString, e.WebMessageAsJson);
                var type = MessageProtocol.ReadString(json, "type");
                DebugLog.Write("beta " + type);
                if (type == "betaReady")
                {
                    _ = RefreshBetaAsync(false);
                    return;
                }
                if (type == "classic")
                {
                    SetBetaMode(false);
                    return;
                }
                if (type == "lang")
                {
                    _settings.UiLanguage = MessageProtocol.ReadString(json, "lang");
                    _settings.Save(_settingsFile);
                    _ = PushBetaStateAsync("ready");
                    return;
                }
                if (type == "readMessage")
                {
                    _ = ReadBetaMessageAsync(MessageProtocol.ReadString(json, "id"));
                }
            }
            catch (Exception ex)
            {
                DebugLog.Write("beta message failed " + ex.GetType().Name);
            }
        }

        private void SetBetaMode(bool on)
        {
            _settings.BetaGui = on;
            _settings.Save(_settingsFile);
            ApplyBetaVisibility();
            if (on)
            {
                _ = RefreshBetaAsync(false);
            }
        }

        private void ApplyBetaVisibility()
        {
            if (_betaView == null)
            {
                return;
            }

            _betaView.Visible = _settings.BetaGui;
            _webView.Visible = !_settings.BetaGui;
            if (_settings.BetaGui)
            {
                _betaView.BringToFront();
            }
        }

        private async System.Threading.Tasks.Task RefreshBetaAsync(bool force)
        {
            if (_webView.CoreWebView2 == null)
            {
                return;
            }

            if (!force && (DateTime.UtcNow - _betaFetched).TotalMinutes < 5 && !string.IsNullOrEmpty(_betaJson))
            {
                await PushBetaStateAsync("ready");
                return;
            }

            try
            {
                if (_settings.RecordApiMap)
                {
                    await _webView.CoreWebView2.ExecuteScriptAsync("window.__wtnApiSetRecord && window.__wtnApiSetRecord(true);");
                }

                var raw = await _webView.CoreWebView2.ExecuteScriptAsync(
                    "window.__wtnApiLoad ? window.__wtnApiLoad() : null");
                if (string.IsNullOrWhiteSpace(raw) || raw == "null")
                {
                    await PushBetaStateAsync(LoadCachedBeta() ? "ready" : "error");
                    return;
                }

                var json = Regex.Unescape(raw.Trim('"'));
                LogApiReport(json);
                if (json.IndexOf("\"expired\":true", StringComparison.Ordinal) >= 0)
                {
                    DebugLog.Write("api session expired");
                    SetBetaMode(false);
                    return;
                }

                _betaJson = json;
                _betaFetched = DateTime.UtcNow;
                SaveBetaCache(json);
                await NotifyFromApiAsync(json);
                await PushBetaStateAsync("ready");
                await SaveApiMapAsync();
            }
            catch (Exception ex)
            {
                DebugLog.Write("api load failed " + ex.GetType().Name);
                await PushBetaStateAsync(LoadCachedBeta() ? "ready" : "error");
            }
        }

        private void LogApiReport(string json)
        {
            foreach (Match match in Regex.Matches(json, "\"name\"\\s*:\\s*\"([^\"]+)\"\\s*,\\s*\"status\"\\s*:\\s*(\\d+)\\s*,\\s*\"keys\"\\s*:\\s*\\[([^\\]]*)\\]"))
            {
                DebugLog.Write("api " + match.Groups[1].Value + " " + match.Groups[2].Value + " keys " + match.Groups[3].Value.Replace("\"", ""));
            }
        }

        private async System.Threading.Tasks.Task NotifyFromApiAsync(string json)
        {
            if (!_settings.NotificationsEnabled || _notify == null)
            {
                return;
            }

            var subject = Regex.Match(json, "\"subject\"\\s*:\\s*\"([^\"]+)\"");
            var from = Regex.Match(json, "\"from\"\\s*:\\s*\"([^\"]+)\"");
            if (!subject.Success)
            {
                return;
            }

            var marker = subject.Groups[1].Value;
            if (marker == _settings.LastMailCount.ToString())
            {
                return;
            }

            _notify.Show(from.Success ? from.Groups[1].Value : "WebTop", subject.Groups[1].Value);
            await System.Threading.Tasks.Task.CompletedTask;
        }

        private async System.Threading.Tasks.Task ReadBetaMessageAsync(string id)
        {
            if (_webView.CoreWebView2 == null || string.IsNullOrEmpty(id))
            {
                return;
            }

            try
            {
                var raw = await _webView.CoreWebView2.ExecuteScriptAsync(
                    "window.__wtnApiReadMessage ? window.__wtnApiReadMessage(" + ThemeHost.Quote(id) + ") : null");
                DebugLog.Write("api readMessage " + (raw == null ? "0" : "ok"));
            }
            catch (Exception ex)
            {
                DebugLog.Write("api readMessage failed " + ex.GetType().Name);
            }
        }

        private async System.Threading.Tasks.Task PushBetaStateAsync(string status)
        {
            if (_betaView?.CoreWebView2 == null)
            {
                return;
            }

            var lang = string.IsNullOrWhiteSpace(_settings.UiLanguage) ? "ru" : _settings.UiLanguage;
            var payload = "{\"type\":\"betaState\",\"status\":\"" + status + "\",\"lang\":\"" + lang + "\",\"glass\":" +
                          (_settings.ThemeEnabled ? "true" : "false") + ",\"data\":" +
                          (string.IsNullOrEmpty(_betaJson) ? "null" : _betaJson) + "}";
            try
            {
                _betaView.CoreWebView2.PostWebMessageAsJson(payload);
            }
            catch (Exception ex)
            {
                DebugLog.Write("beta state failed " + ex.GetType().Name);
            }
        }

        private void SaveBetaCache(string json)
        {
            try
            {
                File.WriteAllText(Path.Combine(_dataFolder, "beta-cache.json"), json);
            }
            catch { }
        }

        private bool LoadCachedBeta()
        {
            try
            {
                var path = Path.Combine(_dataFolder, "beta-cache.json");
                if (!File.Exists(path))
                {
                    return false;
                }

                _betaJson = File.ReadAllText(path);
                return !string.IsNullOrWhiteSpace(_betaJson);
            }
            catch
            {
                return false;
            }
        }

        private async System.Threading.Tasks.Task SaveApiMapAsync()
        {
            if (!_settings.RecordApiMap || _webView.CoreWebView2 == null)
            {
                return;
            }

            try
            {
                var raw = await _webView.CoreWebView2.ExecuteScriptAsync("window.__wtnApiMap ? window.__wtnApiMap() : []");
                File.WriteAllText(Path.Combine(_dataFolder, "api-map.json"), raw ?? "[]");
                DebugLog.Write("api map saved");
            }
            catch (Exception ex)
            {
                DebugLog.Write("api map failed " + ex.GetType().Name);
            }
        }
    }
}
