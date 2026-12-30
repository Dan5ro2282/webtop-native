using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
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
        private bool _apiMailSynced;
        private readonly WebTopApi _api = new WebTopApi();
        private readonly Dictionary<string, System.Threading.Tasks.TaskCompletionSource<ApiCall>> _proxy = new Dictionary<string, System.Threading.Tasks.TaskCompletionSource<ApiCall>>();
        private bool _betaLoading;
        private bool _weekReload;
        private Dictionary<string, object?>? _todaySchedule;
        private readonly Dictionary<string, ChunkBag> _bridgeChunks = new Dictionary<string, ChunkBag>();
        private readonly Dictionary<string, ChunkBag> _resultChunks = new Dictionary<string, ChunkBag>();
        private readonly Dictionary<string, ChunkBag> _saveChunks = new Dictionary<string, ChunkBag>();

        private sealed class ChunkBag
        {
            public int Total;
            public string[] Parts = Array.Empty<string>();
        }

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
            _api.PagePost = PagePostAsync;
        }

        private async System.Threading.Tasks.Task RestoreBetaAsync()
        {
            await StartBetaViewAsync();
            if (_settings.BetaGui)
            {
                ApplyBetaVisibility();
                _betaPending = true;
                await PushBetaStateAsync("loading");
                await RefreshBetaAsync(true);
            }
        }

        private async System.Threading.Tasks.Task StartBetaViewAsync()
        {
            if (_betaView == null || _environment == null) return;
            try
            {
                await _betaView.EnsureCoreWebView2Async(_environment);
                var shared = ThemeHost.FindSharedRoot();
                _betaView.CoreWebView2.SetVirtualHostNameToFolderMapping("webtop-native.local", shared, CoreWebView2HostResourceAccessKind.Allow);
                if (_webView.CoreWebView2 != null) _api.UserAgent = _webView.CoreWebView2.Settings.UserAgent;
                _betaView.CoreWebView2.WebMessageReceived += OnBetaMessage;
                _betaView.CoreWebView2.DownloadStarting += (_, e) => { e.Handled = false; };
                _betaView.CoreWebView2.Navigate("https://webtop-native.local/beta/index.html");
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
                if (type == "toggleBeta") SetBetaMode(!_settings.BetaGui);
                else if (type == "betaReady")
                {
                    if (!string.IsNullOrEmpty(_betaStatus)) _ = PushBetaStateAsync(_betaStatus);
                    else _ = RefreshBetaAsync(false);
                }
                else if (type == "refresh") _ = RefreshBetaAsync(true);
                else if (type == "classic") SetBetaMode(false, force: true);
                else if (type == "lang")
                {
                    _settings.UiLanguage = MessageProtocol.ReadString(json, "lang");
                    _settings.Save(_settingsFile);
                    _ = PushBetaStateAsync("ready");
                }
                else if (type == "week") _ = LoadWeekAsync(MessageProtocol.ReadInt(json, "delta", 0));
                else if (type == "readMessage") _ = ReadBetaMessageAsync(MessageProtocol.ReadString(json, "id"));
                else if (type == "recordApi")
                {
                    _settings.RecordApiMap = MessageProtocol.ReadBool(json, "enabled", false);
                    _settings.Save(_settingsFile);
                    _ = ApplyRecordFlagAsync();
                }
                else if (type == "saveApiMap") _ = SaveApiMapAsync();
                else if (type == "apiBridge") _ = ForwardBridgeAsync(json);
                else if (type == "apiBridgeChunk") _ = ForwardBridgeChunkAsync(json);
                else if (type == "saveFile") SaveDownloadedFile(json);
                else if (type == "saveFileChunk") CollectSaveChunk(json);
                else if (type == "openClassic") OpenClassicPage(MessageProtocol.ReadString(json, "path"));
                else if (type == "settings" || type == "chooseImage" || type == "chooseSound" || type == "previewSound" || type == "testNotify" || type == "checkUpdates" || type == "copyLog")
                {
                    var parsed = MessageProtocol.Parse(json);
                    if (parsed != null) HandlePanelMessage(parsed);
                    _ = PushBetaStateAsync("ready");
                }
            }
            catch (Exception ex)
            {
                DebugLog.Write("beta message failed " + ex.GetType().Name);
            }
        }

        private DateTime _betaToggleAt = DateTime.MinValue;

        private void SetBetaMode(bool on, bool force = false)
        {
            // The debounce only stops a double toggle (page key handler plus
            // ProcessCmdKey). An explicit on/off from the settings checkbox
            // or the classic button must always apply.
            if (!force && (DateTime.UtcNow - _betaToggleAt).TotalMilliseconds < 400) return;
            _betaToggleAt = DateTime.UtcNow;
            _settings.BetaGui = on;
            _settings.Save(_settingsFile);
            if (on && _betaView?.CoreWebView2 == null) _ = StartBetaViewAsync();
            ApplyBetaVisibility();
            _ = PushHostStateAsync();
            if (on) _ = RefreshBetaAsync(false);
            else _ = PushBetaStateAsync("ready");
        }

        private void ApplyBetaVisibility()
        {
            if (_betaView == null) return;
            _betaView.Visible = _settings.BetaGui;
            _webView.Visible = !_settings.BetaGui;
            if (_settings.BetaGui) _betaView.BringToFront();
            else _webView.BringToFront();
            LayoutViews();
        }

        private int _weekIndex;
        private bool _pageLoaded;
        private bool _betaPending;
        private int _betaRetries;
        private string _betaStatus = "";
        private System.Windows.Forms.Timer? _loginWatch;

        internal void NotePageLoading()
        {
            _pageLoaded = false;
        }

        internal void NotePageLoaded(bool success)
        {
            _pageLoaded = success && IsWebTopPage();
            if (_pageLoaded && _settings.BetaGui && !_betaLoading && (_betaPending || _betaWaitLogin))
            {
                _betaPending = false;
                _betaWaitLogin = false;
                _ = RefreshBetaAsync(true);
            }
        }

        private bool _betaWaitLogin;
        private bool _betaRetryPending;

        private bool IsWebTopPage()
        {
            var source = _webView.CoreWebView2?.Source ?? "";
            if (!Uri.TryCreate(source, UriKind.Absolute, out var current)) return false;
            var home = Environment.GetEnvironmentVariable("WEBTOP_NATIVE_HOME");
            var expected = TestMode.Enabled && Uri.TryCreate(home, UriKind.Absolute, out var homeUri) ? homeUri : new Uri(AppHosts.HomeUrl);
            return string.Equals(current.Host, expected.Host, StringComparison.OrdinalIgnoreCase);
        }

        private async System.Threading.Tasks.Task RefreshBetaAsync(bool force, int weekDelta = 0)
        {
            if (_webView.CoreWebView2 == null) return;
            if (_betaLoading || _betaRetryPending) return;
            if (!force && (DateTime.UtcNow - _betaFetched).TotalMinutes < 5 && !string.IsNullOrEmpty(_betaJson))
            {
                await PushBetaStateAsync("ready");
                return;
            }

            if (!_pageLoaded || !IsWebTopPage())
            {
                _betaPending = true;
                _betaStatus = "loading";
                await PushBetaStateAsync("loading");
                return;
            }

            _betaLoading = true;
            _betaPending = false;
            try
            {
                _betaStatus = "loading";
                await PushBetaStateAsync("loading");
                _api.ClearReport();
                _api.UserAgent = _webView.CoreWebView2.Settings.UserAgent;
                await ApplyRecordFlagAsync();
                await ConfigureTransportAsync();
                var testMode = TestMode.Enabled;
                if (!testMode)
                {
                    var cookie = await _api.CookieHeaderAsync(_webView.CoreWebView2);
                    if (string.IsNullOrEmpty(cookie))
                    {
                        DebugLog.Write("api no session");
                        await FailBetaAsync();
                        return;
                    }
                }

                var ready = await _webView.CoreWebView2.ExecuteScriptAsync("typeof window.__wtnApiLoad === 'function' && !!window.WtnParse");
                if (ready != "true")
                {
                    await FailBetaAsync();
                    return;
                }

                var payload = await LoadSharedAsync(_weekIndex);
                foreach (var line in _api.Report) DebugLog.Write("api " + line);
                if (payload == null)
                {
                    await FailBetaAsync();
                    return;
                }

                if (payload.ContainsKey("expired") && payload["expired"] is bool && (bool)payload["expired"]!)
                {
                    DebugLog.Write("api session expired");
                    ClearBetaCache();
                    _betaStatus = "login";
                    _betaWaitLogin = true;
                    await PushBetaStateAsync("login");
                    StartLoginWatch();
                    return;
                }

                if (Incomplete(payload))
                {
                    await FailBetaAsync();
                    return;
                }

                _betaRetries = 0;
                _betaJson = _api.Serialize(payload);
                _betaFetched = DateTime.UtcNow;
                _betaStatus = "ready";
                SaveBetaCache(_betaJson);
                NotifyNewMail(payload);
                await PushBetaStateAsync("ready");
                TestMode.NoteBeta(_betaJson);
                TestMode.Capture(this);
                if (TestMode.Enabled) BeginInvoke(new Action(Close));
            }
            catch (Exception ex)
            {
                DebugLog.Write("api load failed " + ex.GetType().Name);
                await FailBetaAsync();
            }
            finally
            {
                _betaLoading = false;
                if (_weekReload)
                {
                    _weekReload = false;
                    _ = LoadWeekAsync(0);
                }
            }
        }

        private static bool Incomplete(Dictionary<string, object?> payload)
        {
            var id = "";
            if (payload.ContainsKey("student") && payload["student"] is Dictionary<string, object> student && student.ContainsKey("id"))
            {
                id = Convert.ToString(student["id"]) ?? "";
            }
            else if (payload.ContainsKey("student") && payload["student"] is Dictionary<string, object?> typed && typed.ContainsKey("id"))
            {
                id = Convert.ToString(typed["id"]) ?? "";
            }
            if (string.IsNullOrEmpty(id)) return true;
            foreach (var key in new[] { "scheduleOk", "homeworkOk", "gradesOk", "attendanceOk" })
            {
                if (payload.ContainsKey(key) && payload[key] is bool && (bool)payload[key]!) return false;
            }
            return true;
        }

        private async System.Threading.Tasks.Task FailBetaAsync()
        {
            if (_betaRetries < 3 && _settings.BetaGui)
            {
                _betaRetries++;
                _betaStatus = "loading";
                await PushBetaStateAsync("loading");
                var delay = 2000 * _betaRetries;
                _betaRetryPending = true;
                _ = RetryBetaAsync(delay);
                return;
            }

            if (LoadCachedBeta())
            {
                _betaStatus = "ready";
                await PushBetaStateAsync("ready");
            }
            else
            {
                _betaStatus = "error";
                await PushBetaStateAsync("error");
            }
        }

        private async System.Threading.Tasks.Task RetryBetaAsync(int delay)
        {
            await System.Threading.Tasks.Task.Delay(delay);
            _betaRetryPending = false;
            if (_settings.BetaGui) await RefreshBetaAsync(true);
        }

        private void StartLoginWatch()
        {
            if (_loginWatch != null) return;
            _loginWatch = new System.Windows.Forms.Timer { Interval = 1000 };
            _loginWatch.Tick += async (_, __) =>
            {
                if (!_betaWaitLogin || !_settings.BetaGui || _webView.CoreWebView2 == null) return;
                try
                {
                    var raw = await _webView.CoreWebView2.ExecuteScriptAsync("(function(){try{var path=location.pathname.toLowerCase(); if(path==='/account'||path.indexOf('/account/')===0) return 'wait'; var user=localStorage.getItem('user')||''; return user?'changed':'wait';}catch(e){return 'wait';}})()");
                    if (raw != null && raw.IndexOf("changed", StringComparison.Ordinal) >= 0)
                    {
                        _betaWaitLogin = false;
                        _loginWatch?.Stop();
                        await RefreshBetaAsync(true);
                    }
                }
                catch
                {
                }
            };
            _loginWatch.Start();
        }

        private System.Threading.Tasks.TaskCompletionSource<Dictionary<string, object?>>? _apiWait;

        private async System.Threading.Tasks.Task ConfigureTransportAsync()
        {
            if (_webView.CoreWebView2 == null) return;
            var test = string.Equals(Environment.GetEnvironmentVariable("WEBTOP_NATIVE_TEST"), "1", StringComparison.Ordinal);
            var root = test ? WebTopApi.ApiRoot : "";
            var script = "window.__wtnHostTransport=" + (test ? "false" : "true") + ";"
                + (string.IsNullOrEmpty(root) ? "" : "window.__wtnApiRoot=" + ThemeHost.Quote(root) + ";");
            await _webView.CoreWebView2.ExecuteScriptAsync(script);
        }

        private async System.Threading.Tasks.Task<Dictionary<string, object?>?> LoadSharedAsync(int weekIndex)
        {
            if (_webView.CoreWebView2 == null) return null;
            var reqId = Guid.NewGuid().ToString("N");
            _apiWait = new System.Threading.Tasks.TaskCompletionSource<Dictionary<string, object?>>();
            await _webView.CoreWebView2.ExecuteScriptAsync("window.__wtnApiLoad && window.__wtnApiLoad(" + ThemeHost.Quote(reqId) + "," + weekIndex + ");");
            var finished = await System.Threading.Tasks.Task.WhenAny(_apiWait.Task, System.Threading.Tasks.Task.Delay(25000));
            if (finished != _apiWait.Task) return null;
            return _apiWait.Task.Result;
        }

        internal void CompleteApiResult(string json)
        {
            if (_apiWait == null) return;
            var parsed = _api.Deserialize(json);
            if (parsed == null) return;
            if (parsed.ContainsKey("expired") && parsed["expired"] is bool && (bool)parsed["expired"]!)
            {
                _apiWait.TrySetResult(new Dictionary<string, object?> { ["expired"] = true });
                return;
            }
            if (parsed.ContainsKey("ok") && parsed["ok"] is bool && !(bool)parsed["ok"]!)
            {
                _apiWait.TrySetResult(null!);
                return;
            }
            var data = parsed.ContainsKey("data") ? parsed["data"] as Dictionary<string, object> : null;
            _apiWait.TrySetResult(data == null ? null : AsNullable(data));
        }

        private async System.Threading.Tasks.Task ForwardBridgeAsync(string json)
        {
            if (_webView.CoreWebView2 == null) return;
            var reqId = MessageProtocol.ReadString(json, "reqId");
            var path = MessageProtocol.ReadString(json, "path");
            if (string.IsNullOrEmpty(path) || !path.StartsWith("/server/", StringComparison.Ordinal) || path.IndexOf("..", StringComparison.Ordinal) >= 0)
            {
                return;
            }

            if (json.Length > 48000)
            {
                await ForwardBridgeChunkedAsync(reqId, json);
                return;
            }

            var script = "window.__wtnBridge && window.__wtnBridge(" + json + ");";
            try { await _webView.CoreWebView2.ExecuteScriptAsync(script); }
            catch (Exception ex) { DebugLog.Write("bridge failed " + ex.GetType().Name + " " + reqId.Length); }
        }

        private async System.Threading.Tasks.Task ForwardBridgeChunkAsync(string json)
        {
            var assembled = CollectChunk(_bridgeChunks, json);
            if (assembled == null) return;
            await ForwardBridgeAsync(assembled);
        }

        private async System.Threading.Tasks.Task ForwardBridgeChunkedAsync(string reqId, string json)
        {
            if (_webView.CoreWebView2 == null) return;
            const int size = 32000;
            var total = (json.Length + size - 1) / size;
            for (var i = 0; i < total; i++)
            {
                var part = json.Substring(i * size, Math.Min(size, json.Length - i * size));
                var script = "window.__wtnBridgeChunk && window.__wtnBridgeChunk(" + ThemeHost.Quote(reqId) + "," + i + "," + total + "," + ThemeHost.Quote(part) + ");";
                try { await _webView.CoreWebView2.ExecuteScriptAsync(script); }
                catch (Exception ex) { DebugLog.Write("bridge chunk failed " + ex.GetType().Name); return; }
            }
        }

        private string? CollectChunk(Dictionary<string, ChunkBag> bags, string json)
        {
            var parsed = _api.Deserialize(json);
            if (parsed == null) return null;
            var reqId = parsed.ContainsKey("reqId") ? Convert.ToString(parsed["reqId"]) ?? "" : "";
            var index = parsed.ContainsKey("index") ? Convert.ToInt32(parsed["index"]) : -1;
            var total = parsed.ContainsKey("total") ? Convert.ToInt32(parsed["total"]) : 0;
            var part = parsed.ContainsKey("part") ? Convert.ToString(parsed["part"]) ?? "" : "";
            if (string.IsNullOrEmpty(reqId) || index < 0 || total <= 0 || index >= total) return null;
            ChunkBag bag;
            if (!bags.TryGetValue(reqId, out bag!) || bag.Total != total)
            {
                bag = new ChunkBag { Total = total, Parts = new string[total] };
                bags[reqId] = bag;
            }
            bag.Parts[index] = part;
            for (var i = 0; i < bag.Parts.Length; i++) if (bag.Parts[i] == null) return null;
            bags.Remove(reqId);
            return string.Concat(bag.Parts);
        }

        private void CollectSaveChunk(string json)
        {
            var assembled = CollectChunk(_saveChunks, json);
            if (assembled != null) SaveDownloadedFile(assembled);
        }

        private void SaveDownloadedFile(string json)
        {
            try
            {
                var parsed = _api.Deserialize(json);
                if (parsed == null) return;
                var name = parsed.ContainsKey("fileName") ? Convert.ToString(parsed["fileName"]) ?? "file" : "file";
                var base64 = parsed.ContainsKey("fileBase64") ? Convert.ToString(parsed["fileBase64"]) ?? "" : "";
                if (string.IsNullOrEmpty(base64)) return;
                foreach (var bad in Path.GetInvalidFileNameChars()) name = name.Replace(bad, '_');
                if (string.IsNullOrWhiteSpace(name)) name = "file";
                var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
                Directory.CreateDirectory(folder);
                var path = Path.Combine(folder, name);
                File.WriteAllBytes(path, Convert.FromBase64String(base64));
                var payload = "{\"type\":\"fileSaved\",\"path\":" + ThemeHost.Quote(path) + "}";
                _betaView?.CoreWebView2?.PostWebMessageAsJson(payload);
                DebugLog.Write("saved attachment");
            }
            catch (Exception ex)
            {
                DebugLog.Write("save attachment failed " + ex.GetType().Name);
            }
        }

        internal void DeliverBridgeResult(string json)
        {
            if (_betaView?.CoreWebView2 == null) return;
            try
            {
                if (json.Length <= 48000)
                {
                    _betaView.CoreWebView2.PostWebMessageAsJson(json);
                    return;
                }
                var reqId = MessageProtocol.ReadString(json, "reqId");
                const int size = 32000;
                var total = (json.Length + size - 1) / size;
                for (var i = 0; i < total; i++)
                {
                    var part = json.Substring(i * size, Math.Min(size, json.Length - i * size));
                    var chunk = "{\"type\":\"apiBridgeResultChunk\",\"reqId\":" + ThemeHost.Quote(reqId) + ",\"index\":" + i + ",\"total\":" + total + ",\"part\":" + ThemeHost.Quote(part) + "}";
                    _betaView.CoreWebView2.PostWebMessageAsJson(chunk);
                }
            }
            catch (Exception ex) { DebugLog.Write("bridge result failed " + ex.GetType().Name); }
        }

        internal void DeliverBridgeResultChunk(string json)
        {
            var assembled = CollectChunk(_resultChunks, json);
            if (assembled != null) DeliverBridgeResult(assembled);
        }

        private void OpenClassicPage(string path)
        {
            if (string.IsNullOrEmpty(path) || path[0] != '/' || path.IndexOf("..", StringComparison.Ordinal) >= 0) path = "/";
            SetBetaMode(false, force: true);
            _webView.CoreWebView2?.Navigate("https://webtop.smartschool.co.il" + path);
        }

        internal async System.Threading.Tasks.Task HandleApiRequestAsync(string json)
        {
            if (_webView.CoreWebView2 == null) return;
            var reqId = MessageProtocol.ReadString(json, "reqId");
            var path = MessageProtocol.ReadString(json, "path");
            var body = WebTopApi.BodyFromApiRequest(json);
            try
            {
                var cookie = await _api.CookieHeaderAsync(_webView.CoreWebView2);
                _api.UserAgent = _webView.CoreWebView2.Settings.UserAgent;
                var call = await _api.PostRawAsync(cookie, path, body);
                var text = call.Envelope == null ? "" : _api.Serialize(call.Envelope);
                var script = "window.__wtnApiReply && window.__wtnApiReply(" + ThemeHost.Quote(reqId) + "," + call.Status + "," + ThemeHost.Quote(text) + ");";
                await _webView.CoreWebView2.ExecuteScriptAsync(script);
            }
            catch (Exception ex)
            {
                DebugLog.Write("api request failed " + ex.GetType().Name);
            }
        }

        private async System.Threading.Tasks.Task LoadWeekAsync(int delta)
        {
            if (_betaLoading)
            {
                _weekIndex += delta;
                _weekReload = true;
                return;
            }

            _weekIndex += delta;
            if (string.IsNullOrEmpty(_betaJson) || _webView.CoreWebView2 == null)
            {
                await RefreshBetaAsync(true);
                return;
            }

            _betaLoading = true;
            try
            {
                var cookie = await _api.CookieHeaderAsync(_webView.CoreWebView2);
                var current = _api.Deserialize(_betaJson);
                if (current == null || string.IsNullOrEmpty(cookie)) return;
                var student = current.ContainsKey("student") ? current["student"] as Dictionary<string, object> : null;
                if (student == null) return;
                var row = AsNullable(student);
                var year = ToInt(row, "studyYear");
                if (year < 2000) year = SchoolYear(DateTime.Now);
                var lessons = await LoadWeekLessonsAsync(cookie, Field(row, "id"), ToInt(row, "classCode"), year, _weekIndex);
                current["schedule"] = lessons.Item1;
                current["scheduleOk"] = lessons.Item2;
                current["weekIndex"] = _weekIndex;
                current["weekStart"] = WeekStart(_weekIndex).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
                current["weekEnd"] = WeekStart(_weekIndex).AddDays(5).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
                if (_todaySchedule != null) current["todaySchedule"] = _todaySchedule["rows"];
                _betaJson = _api.Serialize(current);
                SaveBetaCache(_betaJson);
                await PushBetaStateAsync("ready");
            }
            catch (Exception ex)
            {
                DebugLog.Write("week load failed " + ex.GetType().Name);
            }
            finally
            {
                _betaLoading = false;
            }
        }

        internal async System.Threading.Tasks.Task PollInboxAsync()
        {
            if (_webView.CoreWebView2 == null || _betaLoading) return;
            try
            {
                var cookie = await _api.CookieHeaderAsync(_webView.CoreWebView2);
                if (string.IsNullOrEmpty(cookie)) return;
                var inbox = await Section(cookie, "/server/api/messageBox/GetMessagesInbox", new Dictionary<string, object?>
                {
                    ["PageId"] = 1,
                    ["LabelId"] = 0,
                    ["HasRead"] = null,
                    ["SearchQuery"] = ""
                });
                if (!inbox.Ok) return;
                NotifyNewMail(new Dictionary<string, object?> { ["messages"] = Messages(inbox.Data) });
            }
            catch (Exception ex)
            {
                DebugLog.Write("inbox poll failed " + ex.GetType().Name);
            }
        }

        private async System.Threading.Tasks.Task<ApiCall> PagePostAsync(string path, string payload)
        {
            if (_webView.CoreWebView2 == null) return new ApiCall { Status = 0 };
            var reqId = Guid.NewGuid().ToString("N");
            var pending = new System.Threading.Tasks.TaskCompletionSource<ApiCall>();
            lock (_proxy) _proxy[reqId] = pending;
            var script = "window.__wtnApiPost && window.__wtnApiPost(" + ThemeHost.Quote(reqId) + "," + ThemeHost.Quote(path) + "," + payload + ");";
            await _webView.CoreWebView2.ExecuteScriptAsync(script);
            var finished = await System.Threading.Tasks.Task.WhenAny(pending.Task, System.Threading.Tasks.Task.Delay(20000));
            lock (_proxy) _proxy.Remove(reqId);
            if (finished != pending.Task) return new ApiCall { Status = 0 };
            return pending.Task.Result;
        }

        internal void CompleteProxy(string json)
        {
            var reqId = MessageProtocol.ReadString(json, "reqId");
            System.Threading.Tasks.TaskCompletionSource<ApiCall>? pending;
            lock (_proxy)
            {
                if (!_proxy.TryGetValue(reqId, out pending)) return;
            }

            var parsed = _api.Deserialize(json);
            var status = parsed != null && parsed.ContainsKey("status") ? Convert.ToInt32(parsed["status"]) : 0;
            var body = "";
            if (parsed != null && parsed.ContainsKey("body") && parsed["body"] != null) body = Convert.ToString(parsed["body"]) ?? "";
            pending.TrySetResult(_api.FromPage(status, body));
        }

        private async System.Threading.Tasks.Task<Dictionary<string, object?>?> LoadNormalizedAsync(string cookie)
        {
            var check = await _api.PostAsync(cookie, "/server/api/dashboard/CheckToken", new { });
            var checkData = WebTopApi.DataOf(check.Envelope);
            if (check.Status == 401 || (checkData is bool && !(bool)checkData))
            {
                return new Dictionary<string, object?> { ["expired"] = true };
            }
            if (check.Envelope == null || check.Status >= 400)
            {
                return null;
            }

            var dashboardCall = _api.PostAsync(cookie, "/server/api/dashboard/InitDashboard", new { });
            var linkedCall = _api.PostAsync(cookie, "/server/api/user/GetMultipleUsersForUser", new { });
            var inboxCall = Section(cookie, "/server/api/messageBox/GetMessagesInbox", new Dictionary<string, object?>
            {
                ["PageId"] = 1,
                ["LabelId"] = 0,
                ["HasRead"] = null,
                ["SearchQuery"] = ""
            });
            await System.Threading.Tasks.Task.WhenAll(dashboardCall, linkedCall, inboxCall);

            var dashboard = WebTopApi.DataOf(dashboardCall.Result.Envelope);
            var students = Students(dashboard);
            var snap = await ReadLoginSnapshotAsync();
            if (students.Count == 0)
            {
                var settingsCall = await _api.PostAsync(cookie, "/server/api/PupilCard/GetSettingsList", new { });
                students = Students(WebTopApi.DataOf(settingsCall.Envelope));
            }
            if (students.Count == 0 && snap != null && !string.IsNullOrEmpty(Field(snap, "id"))) students.Add(snap);

            var institution = InstitutionOf(snap, dashboard, linkedCall.Result.Envelope);
            var year = SchoolYear(DateTime.Now);
            Dictionary<string, object?> student = students.Count > 0 ? students[0] : new Dictionary<string, object?>();
            if (ToInt(student, "studyYear") >= 2000) year = ToInt(student, "studyYear");
            if (institution == 0) institution = ToInt(student, "institutionCode");
            student["classLabel"] = ClassLabel(student);
            if (institution > 0) student["institutionCode"] = institution;

            var inbox = inboxCall.Result;
            var studentId = Field(student, "id");
            var classCode = ToInt(student, "classCode");
            var classNum = ToInt(student, "classNum");

            ApiSection homework = new ApiSection { Ok = false, Error = "no student" };
            ApiSection grades = new ApiSection { Ok = false, Error = "no student" };
            ApiSection discipline = new ApiSection { Ok = false, Error = "no student" };
            var lessons = new List<Dictionary<string, object?>>();
            var today = new List<Dictionary<string, object?>>();
            var scheduleOk = false;
            if (!string.IsNullOrEmpty(studentId))
            {
                var weekTask = LoadWeekLessonsAsync(cookie, studentId, classCode, year, _weekIndex);
                var todayTask = LoadWeekLessonsAsync(cookie, studentId, classCode, year, 0);
                var homeworkTask = Section(cookie, "/server/api/dashboard/GetHomeWork", new Dictionary<string, object?>
                {
                    ["id"] = studentId,
                    ["ClassCode"] = classCode,
                    ["ClassNumber"] = classNum
                });
                var gradesTask = LoadGradesAsync(cookie, studentId, classCode, year);
                var disciplineTask = LoadDisciplineAsync(cookie, studentId, classCode, year);
                await System.Threading.Tasks.Task.WhenAll(weekTask, todayTask, homeworkTask, gradesTask, disciplineTask);
                lessons = weekTask.Result.Item1;
                scheduleOk = weekTask.Result.Item2;
                today = FilterToday(todayTask.Result.Item1);
                if (today.Count == 0) today = await TodayFallbackAsync(cookie, studentId, classCode, classNum, institution, year);
                homework = homeworkTask.Result;
                grades = gradesTask.Result;
                discipline = disciplineTask.Result;
            }

            var events = await LoadEventsAsync(cookie, institution, year);
            var homeworkRows = Homework(homework.Data);
            if (homeworkRows.Count == 0) homeworkRows = HomeworkFromLessons(today.Count > 0 ? today : lessons);
            _todaySchedule = new Dictionary<string, object?> { ["rows"] = today };

            return new Dictionary<string, object?>
            {
                ["expired"] = false,
                ["weekIndex"] = _weekIndex,
                ["weekStart"] = WeekStart(_weekIndex).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                ["weekEnd"] = WeekStart(_weekIndex).AddDays(5).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                ["updated"] = DateTime.Now.ToString("o", CultureInfo.InvariantCulture),
                ["student"] = student,
                ["todaySchedule"] = today,
                ["schedule"] = lessons,
                ["scheduleOk"] = scheduleOk || today.Count > 0,
                ["homework"] = homeworkRows,
                ["homeworkOk"] = homework.Ok || homeworkRows.Count > 0,
                ["messages"] = Messages(inbox.Data),
                ["messagesOk"] = inbox.Ok,
                ["grades"] = Grades(grades.Data),
                ["gradesOk"] = grades.Ok,
                ["events"] = events.Item1,
                ["eventsOk"] = events.Item2,
                ["attendance"] = Discipline(discipline.Data),
                ["attendanceOk"] = discipline.Ok
            };
        }

        private async System.Threading.Tasks.Task<Tuple<List<Dictionary<string, object?>>, bool>> LoadWeekLessonsAsync(string cookie, string studentId, int classCode, int year, int weekIndex)
        {
            var body = CardBody(studentId, classCode, year, weekIndex, 11);
            var week = await Section(cookie, "/server/api/PupilCard/GetPupilLessonsAndHomework", body);
            var lessons = Lessons(week.Data);
            if (lessons.Count == 0)
            {
                body["moduleID"] = 10;
                week = await Section(cookie, "/server/api/PupilCard/GetPupilLessonsAndHomework", body);
                lessons = Lessons(week.Data);
            }
            if (lessons.Count == 0)
            {
                var standing = await Section(cookie, "/server/api/PupilCard/GetPupilScheduale", CardBody(studentId, classCode, year, weekIndex, 10));
                lessons = Lessons(standing.Data);
                return Tuple.Create(lessons, standing.Ok || week.Ok);
            }
            return Tuple.Create(lessons, week.Ok);
        }

        private async System.Threading.Tasks.Task<ApiSection> LoadGradesAsync(string cookie, string studentId, int classCode, int year)
        {
            var grades = await Section(cookie, "/server/api/PupilCard/GetPupilGrades", CardBody(studentId, classCode, year, 0, 6));
            if (!grades.Ok || Grades(grades.Data).Count == 0)
            {
                var retry = await Section(cookie, "/server/api/PupilCard/GetPupilGrades", CardBody(studentId, classCode, year, 0, 10));
                if (Grades(retry.Data).Count > 0) return retry;
                var dash = await Section(cookie, "/server/api/dashboard/GetGrades", new Dictionary<string, object?> { ["id"] = studentId, ["ClassCode"] = classCode });
                if (dash.Ok) return dash;
            }
            return grades;
        }

        private async System.Threading.Tasks.Task<ApiSection> LoadDisciplineAsync(string cookie, string studentId, int classCode, int year)
        {
            var card = await Section(cookie, "/server/api/PupilCard/GetPupilDiciplineEvents", CardBody(studentId, classCode, year, 0, 4));
            if (!card.Ok || Discipline(card.Data).Count == 0)
            {
                var retry = await Section(cookie, "/server/api/PupilCard/GetPupilDiciplineEvents", CardBody(studentId, classCode, year, 0, 10));
                if (Discipline(retry.Data).Count > 0) return retry;
                var dash = await Section(cookie, "/server/api/dashboard/GetPupilDiciplineEvents", new Dictionary<string, object?> { ["id"] = studentId, ["ClassCode"] = classCode });
                if (dash.Ok) return dash;
            }
            return card;
        }

        private async System.Threading.Tasks.Task<List<Dictionary<string, object?>>> TodayFallbackAsync(string cookie, string studentId, int classCode, int classNum, int institution, int year)
        {
            var shotef = await Section(cookie, "/server/api/dashboard/ShotefSchedualeDataForToday", new Dictionary<string, object?>
            {
                ["id"] = studentId,
                ["ClassCode"] = classCode,
                ["ClassNumber"] = classNum
            });
            var lessons = Lessons(shotef.Data);
            if (lessons.Count == 0) lessons = LooseLessons(shotef.Data);
            if (lessons.Count > 0 || institution <= 0) return FilterToday(lessons);
            var weekly = await Section(cookie, "/server/api/dashboard/WeeklySchedualeForToday", new Dictionary<string, object?>
            {
                ["InstitutionCode"] = institution,
                ["SelectedDate"] = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss", CultureInfo.InvariantCulture),
                ["View"] = "daily",
                ["spaceId"] = 0,
                ["language"] = "he",
                ["item"] = "",
                ["ClassNum"] = classNum,
                ["ClassCode"] = classCode,
                ["ChildId"] = studentId,
                ["year"] = year
            });
            lessons = Lessons(weekly.Data);
            if (lessons.Count == 0) lessons = LooseLessons(weekly.Data);
            return FilterToday(lessons);
        }

        private async System.Threading.Tasks.Task<Tuple<List<Dictionary<string, object?>>, bool>> LoadEventsAsync(string cookie, int institution, int year)
        {
            if (institution <= 0) return Tuple.Create(new List<Dictionary<string, object?>>(), false);
            var rows = new List<Dictionary<string, object?>>();
            var ok = false;
            var month = new DateTime(DateTime.Now.Year, DateTime.Now.Month, 1, 12, 0, 0);
            for (var i = 0; i < 2; i++)
            {
                var section = await Section(cookie, "/server/api/shotef/EventsTestsBoard", new Dictionary<string, object?>
                {
                    ["institutionCode"] = institution,
                    ["selectedDate"] = month.AddMonths(i).ToString("yyyy-MM-ddTHH:mm:ss", CultureInfo.InvariantCulture),
                    ["selectedView"] = 3,
                    ["loadFilters"] = true,
                    ["studyYear"] = year
                });
                if (section.Ok) ok = true;
                rows.AddRange(BoardEvents(section.Data));
            }
            return Tuple.Create(rows, ok);
        }

        private static Dictionary<string, object?> CardBody(string studentId, int classCode, int year, int weekIndex, int module)
        {
            return new Dictionary<string, object?>
            {
                ["weekIndex"] = weekIndex,
                ["viewType"] = 0,
                ["studyYear"] = year,
                ["studentID"] = studentId,
                ["classCode"] = classCode,
                ["moduleID"] = module
            };
        }

        private static DateTime WeekStart(int weekIndex)
        {
            var today = DateTime.Today;
            var sunday = today.AddDays(-(int)today.DayOfWeek);
            return sunday.AddDays(weekIndex * 7);
        }

        private static List<Dictionary<string, object?>> FilterToday(List<Dictionary<string, object?>> lessons)
        {
            var iso = DateTime.Today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            var index = (int)DateTime.Today.DayOfWeek + 1;
            return lessons.Where(row =>
            {
                var date = Field(row, "date");
                if (!string.IsNullOrEmpty(date)) return date.StartsWith(iso, StringComparison.Ordinal);
                return ToInt(row, "dayIndex") == index;
            }).ToList();
        }

        private static int InstitutionOf(Dictionary<string, object?>? snap, object? dashboard, Dictionary<string, object?>? linked)
        {
            var fromSnap = snap == null ? 0 : ToInt(snap, "institutionCode");
            if (fromSnap > 0) return fromSnap;
            var fromDash = FindInt(dashboard, "institutionCode");
            if (fromDash > 0) return fromDash;
            return FindInt(WebTopApi.DataOf(linked), "institutionCode");
        }

        private static int FindInt(object? node, string key)
        {
            if (node is Dictionary<string, object> dict)
            {
                if (dict.ContainsKey(key))
                {
                    int value;
                    if (int.TryParse(Convert.ToString(dict[key], CultureInfo.InvariantCulture), NumberStyles.Integer, CultureInfo.InvariantCulture, out value)) return value;
                }
                foreach (var pair in dict)
                {
                    var found = FindInt(pair.Value, key);
                    if (found > 0) return found;
                }
            }
            else if (node is Dictionary<string, object?> typed)
            {
                return FindInt(typed.ToDictionary(pair => pair.Key, pair => pair.Value ?? ""), key);
            }
            else if (node is ArrayList list)
            {
                foreach (var item in list)
                {
                    var found = FindInt(item, key);
                    if (found > 0) return found;
                }
            }
            return 0;
        }

        private static string ClassLabel(Dictionary<string, object?> student)
        {
            var existing = Field(student, "classLabel");
            if (!string.IsNullOrEmpty(existing)) return existing;
            var code = ToInt(student, "classCode");
            var num = ToInt(student, "classNum");
            var letters = new[] { "", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט", "י", "י\"א", "י\"ב" };
            if (code < 1 || code > 12 || num <= 0) return "";
            var letter = letters[code];
            return letter.Length == 1 ? letter + "׳" + num : letter + " " + num;
        }

        private static List<Dictionary<string, object?>> LooseLessons(object? data)
        {
            var list = new List<Dictionary<string, object?>>();
            WalkLessons(data, list, "", 0);
            return list;
        }

        private static void WalkLessons(object? node, List<Dictionary<string, object?>> list, string date, int dayIndex)
        {
            if (node is ArrayList array)
            {
                foreach (var item in array) WalkLessons(item, list, date, dayIndex);
                return;
            }
            var dict = node as Dictionary<string, object>;
            if (dict == null) return;
            var row = AsNullable(dict);
            var ownDate = Field(row, "date");
            if (string.IsNullOrEmpty(ownDate)) ownDate = date;
            var ownDay = ToInt(row, "dayIndex");
            if (ownDay == 0) ownDay = dayIndex;
            var subject = First(row, "subject_name", "subjectName", "subject", "lesson");
            if (!string.IsNullOrEmpty(subject) && !row.ContainsKey("hoursData"))
            {
                list.Add(new Dictionary<string, object?>
                {
                    ["date"] = ownDate,
                    ["dayIndex"] = ownDay,
                    ["hour"] = ToInt(row, "hour"),
                    ["time"] = First(row, "hourName", "fromTime"),
                    ["subject"] = subject,
                    ["teacher"] = (Field(row, "teacherLastName") + " " + Field(row, "teacherPrivateName")).Trim(),
                    ["room"] = First(row, "room", "roomName"),
                    ["changed"] = row.ContainsKey("changes")
                });
            }
            foreach (var pair in dict) WalkLessons(pair.Value, list, ownDate, ownDay);
        }

        private async System.Threading.Tasks.Task<ApiSection> Section(string cookie, string path, object body)
        {
            var call = await _api.PostAsync(cookie, path, body);
            if (call.Envelope == null || call.Status >= 400) return new ApiSection { Ok = false, Error = "request" };
            if (WebTopApi.StatusFalse(call.Envelope)) return new ApiSection { Ok = false, Error = "status" };
            return new ApiSection { Ok = true, Data = WebTopApi.DataOf(call.Envelope) };
        }

        private async System.Threading.Tasks.Task<Dictionary<string, object?>?> ReadLoginSnapshotAsync()
        {
            if (_webView.CoreWebView2 == null) return null;
            try
            {
                var raw = await _webView.CoreWebView2.ExecuteScriptAsync("window.__wtnApiLoginSnapshot ? window.__wtnApiLoginSnapshot() : null");
                if (string.IsNullOrWhiteSpace(raw) || raw == "null") return null;
                return _api.Deserialize(raw);
            }
            catch
            {
                return null;
            }
        }

        private void NotifyNewMail(Dictionary<string, object?> payload)
        {
            if (!_settings.NotificationsEnabled || _notify == null) return;
            if (!(payload.TryGetValue("messages", out var raw) && raw is List<Dictionary<string, object?>> messages)) return;
            var seen = LoadSeen();
            var first = seen.Count == 0 && !_apiMailSynced;
            foreach (var message in messages)
            {
                var id = Field(message, "id");
                var unread = message.ContainsKey("unread") && message["unread"] is bool && (bool)message["unread"]!;
                if (string.IsNullOrEmpty(id) || seen.Contains(id)) continue;
                seen.Add(id);
                if (!first && unread)
                {
                    _notify.Show(Field(message, "from"), Field(message, "subject"));
                }
            }
            _apiMailSynced = true;
            SaveSeen(seen);
        }

        private async System.Threading.Tasks.Task ReadBetaMessageAsync(string id)
        {
            if (_webView.CoreWebView2 == null || string.IsNullOrEmpty(id) || _betaView?.CoreWebView2 == null) return;
            try
            {
                var cookie = await _api.CookieHeaderAsync(_webView.CoreWebView2);
                var call = await _api.PostAsync(cookie, "/server/api/messageBox/GetMessagesInboxData", new Dictionary<string, object?>
                {
                    ["MessageId"] = id,
                    ["FilterId"] = 0,
                    ["IsInBox"] = true
                });
                var data = WebTopApi.DataOf(call.Envelope) as Dictionary<string, object>;
                var message = data != null && data.ContainsKey("messageData") ? data["messageData"] as Dictionary<string, object> : data;
                var body = message == null ? "" : StripHtml(Field(AsNullable(message), "messageContent"));
                var payload = _api.Serialize(new Dictionary<string, object?>
                {
                    ["type"] = "messageBody",
                    ["id"] = id,
                    ["subject"] = message == null ? "" : Field(AsNullable(message), "subject"),
                    ["body"] = body
                });
                _betaView.CoreWebView2.PostWebMessageAsJson(payload);
                DebugLog.Write("api readMessage done");
            }
            catch (Exception ex)
            {
                DebugLog.Write("api readMessage failed " + ex.GetType().Name);
            }
        }

        private async System.Threading.Tasks.Task PushBetaStateAsync(string status)
        {
            if (_betaView?.CoreWebView2 == null) return;
            var lang = string.IsNullOrWhiteSpace(_settings.UiLanguage) ? "ru" : _settings.UiLanguage;
            var wallpaper = "";
            try { wallpaper = _settings.ThemeEnabled ? CurrentWallpaperDataUrl() : ""; } catch { wallpaper = ""; }
            var data = string.IsNullOrEmpty(_betaJson) ? "null" : _betaJson;
            var payload = "{\"type\":\"betaState\",\"status\":\"" + status + "\",\"lang\":\"" + lang + "\",\"glass\":" +
                          (_settings.ThemeEnabled ? "true" : "false") + ",\"opacity\":" + _settings.Opacity +
                          ",\"blur\":" + (_settings.BlurEnabled ? "true" : "false") +
                          ",\"notifications\":" + (_settings.NotificationsEnabled ? "true" : "false") +
                          ",\"tray\":" + (_settings.KeepRunningInTray ? "true" : "false") +
                          ",\"autoUpdate\":" + (_settings.CheckUpdatesAutomatically ? "true" : "false") +
                          ",\"sound\":" + ThemeHost.Quote(_settings.Sound) +
                          ",\"wallpaperName\":" + ThemeHost.Quote(_settings.Wallpaper) +
                          ",\"recordApi\":" + (_settings.RecordApiMap ? "true" : "false") +
                          ",\"wallpaper\":" + ThemeHost.Quote(wallpaper) + ",\"data\":" + data + "}";
            try { _betaView.CoreWebView2.PostWebMessageAsJson(payload); }
            catch (Exception ex) { DebugLog.Write("beta state failed " + ex.GetType().Name); }
        }

        private async System.Threading.Tasks.Task ApplyRecordFlagAsync()
        {
            if (_webView.CoreWebView2 == null) return;
            var flag = _settings.RecordApiMap ? "true" : "false";
            try { await _webView.CoreWebView2.ExecuteScriptAsync("window.__wtnApiSetRecord && window.__wtnApiSetRecord(" + flag + ");"); }
            catch { }
        }

        private async System.Threading.Tasks.Task SaveApiMapAsync()
        {
            if (_webView.CoreWebView2 == null) return;
            try
            {
                var raw = await _webView.CoreWebView2.ExecuteScriptAsync("window.__wtnApiMap ? JSON.stringify(window.__wtnApiMap()) : '[]'");
                var json = raw ?? "[]";
                if (json.Length >= 2 && json[0] == '"') json = _api.Deserialize("{\"v\":" + json + "}") == null ? "[]" : json;
                File.WriteAllText(Path.Combine(_dataFolder, "api-map.json"), json);
                DebugLog.Write("api map saved");
            }
            catch (Exception ex)
            {
                DebugLog.Write("api map failed " + ex.GetType().Name);
            }
        }

        private void SaveBetaCache(string json)
        {
            try { File.WriteAllText(Path.Combine(_dataFolder, "beta-cache.json"), json); } catch { }
        }

        private bool LoadCachedBeta()
        {
            try
            {
                var path = Path.Combine(_dataFolder, "beta-cache.json");
                if (!File.Exists(path)) return false;
                _betaJson = File.ReadAllText(path);
                return !string.IsNullOrWhiteSpace(_betaJson);
            }
            catch { return false; }
        }

        private void ClearBetaCache()
        {
            _betaJson = "";
            try { File.Delete(Path.Combine(_dataFolder, "beta-cache.json")); } catch { }
        }

        private HashSet<string> LoadSeen()
        {
            var seen = new HashSet<string>(StringComparer.Ordinal);
            try
            {
                var path = Path.Combine(_dataFolder, "seen-mail.txt");
                if (File.Exists(path)) foreach (var line in File.ReadAllLines(path)) if (!string.IsNullOrWhiteSpace(line)) seen.Add(line.Trim());
            }
            catch { }
            return seen;
        }

        private void SaveSeen(HashSet<string> seen)
        {
            try { File.WriteAllLines(Path.Combine(_dataFolder, "seen-mail.txt"), seen); } catch { }
        }

        private static Dictionary<string, object?> AsNullable(Dictionary<string, object> row)
        {
            var copy = new Dictionary<string, object?>();
            foreach (var pair in row) copy[pair.Key] = pair.Value;
            return copy;
        }

        private static int SchoolYear(DateTime now) => now.Month >= 8 ? now.Year + 1 : now.Year;

        private static string Field(Dictionary<string, object?> row, string key)
        {
            return row.ContainsKey(key) && row[key] != null ? Convert.ToString(row[key], CultureInfo.InvariantCulture) ?? "" : "";
        }

        private static int ToInt(Dictionary<string, object?> row, string key)
        {
            int value;
            return int.TryParse(Field(row, key), NumberStyles.Integer, CultureInfo.InvariantCulture, out value) ? value : 0;
        }

        private static string StripHtml(string html)
        {
            return System.Text.RegularExpressions.Regex.Replace(html ?? "", "<[^>]+>", " ").Trim();
        }

        private static List<Dictionary<string, object?>> Students(object? data)
        {
            var rows = Rows(data);
            var list = new List<Dictionary<string, object?>>();
            foreach (var row in rows)
            {
                var id = Field(row, "id");
                if (string.IsNullOrEmpty(id)) continue;
                list.Add(new Dictionary<string, object?>
                {
                    ["id"] = id,
                    ["firstName"] = Field(row, "firstName"),
                    ["lastName"] = Field(row, "lastName"),
                    ["classCode"] = ToInt(row, "classCode"),
                    ["classNum"] = ToInt(row, "classNum") != 0 ? ToInt(row, "classNum") : ToInt(row, "classNumber"),
                    ["classLabel"] = Field(row, "className"),
                    ["studyYear"] = ToInt(row, "studyYear"),
                    ["school"] = Field(row, "schoolName"),
                    ["institutionCode"] = ToInt(row, "institutionCode")
                });
            }
            return list;
        }

        private static List<Dictionary<string, object?>> Lessons(object? data)
        {
            var list = new List<Dictionary<string, object?>>();
            foreach (var day in Rows(data))
            {
                foreach (var hour in Rows(day.ContainsKey("hoursData") ? day["hoursData"] : null))
                {
                    var entries = hour.ContainsKey("scheduale") ? hour["scheduale"] : (hour.ContainsKey("schedule") ? hour["schedule"] : null);
                    foreach (var entry in Rows(entries))
                    {
                        var subject = First(entry, "subject_name", "subjectName", "subject");
                        if (string.IsNullOrEmpty(subject)) continue;
                        list.Add(new Dictionary<string, object?>
                        {
                            ["date"] = Field(day, "date"),
                            ["dayIndex"] = ToInt(day, "dayIndex"),
                            ["hour"] = ToInt(hour, "hour"),
                            ["time"] = Field(hour, "hourName"),
                            ["subject"] = subject,
                            ["teacher"] = (Field(entry, "teacherLastName") + " " + Field(entry, "teacherPrivateName")).Trim(),
                            ["room"] = First(entry, "room", "roomName"),
                            ["homework"] = First(entry, "homeWork", "homework"),
                            ["changed"] = entry.ContainsKey("changes") || hour.ContainsKey("changes")
                        });
                    }
                }
            }
            return list;
        }

        private static List<Dictionary<string, object?>> Homework(object? data)
        {
            var list = new List<Dictionary<string, object?>>();
            foreach (var row in Rows(data))
            {
                var subject = First(row, "lesson", "lessonSubject", "subject_name", "subject");
                var text = First(row, "homeworkData", "homeWork", "homework");
                if (string.IsNullOrEmpty(subject) || string.IsNullOrEmpty(text)) continue;
                list.Add(new Dictionary<string, object?> { ["subject"] = subject, ["text"] = text, ["due"] = Field(row, "date"), ["teacher"] = Field(row, "teacher") });
            }
            return list;
        }

        private static List<Dictionary<string, object?>> HomeworkFromLessons(List<Dictionary<string, object?>> lessons)
        {
            return lessons.Where(row => !string.IsNullOrWhiteSpace(Field(row, "homework")))
                .Select(row => new Dictionary<string, object?> { ["subject"] = Field(row, "subject"), ["text"] = Field(row, "homework"), ["due"] = Field(row, "date"), ["teacher"] = Field(row, "teacher") })
                .ToList();
        }

        private static List<Dictionary<string, object?>> Messages(object? data)
        {
            var list = new List<Dictionary<string, object?>>();
            foreach (var row in Rows(data))
            {
                var id = First(row, "messageId", "MessageId");
                if (string.IsNullOrEmpty(id)) continue;
                var unread = row.ContainsKey("hasRead") && Convert.ToString(row["hasRead"]) == "0";
                list.Add(new Dictionary<string, object?>
                {
                    ["id"] = id,
                    ["subject"] = Field(row, "subject"),
                    ["from"] = (Field(row, "student_L_name") + " " + Field(row, "student_F_name")).Trim(),
                    ["sent"] = Field(row, "sendingDate"),
                    ["unread"] = unread
                });
            }
            return list;
        }

        private static List<Dictionary<string, object?>> Grades(object? data)
        {
            var list = new List<Dictionary<string, object?>>();
            foreach (var row in Rows(data))
            {
                var subject = First(row, "subject", "subjectName");
                var grade = First(row, "grade", "gradeTranslation");
                if (string.IsNullOrEmpty(subject) || string.IsNullOrEmpty(grade)) continue;
                list.Add(new Dictionary<string, object?> { ["subject"] = subject, ["grade"] = grade, ["title"] = Field(row, "title"), ["date"] = Field(row, "date") });
            }
            return list;
        }

        private static List<Dictionary<string, object?>> BoardEvents(object? data)
        {
            var list = new List<Dictionary<string, object?>>();
            var dict = data as Dictionary<string, object>;
            if (dict == null) return list;
            foreach (var key in new[] { "exams", "events", "vactications", "vacations" })
            {
                if (!dict.ContainsKey(key)) continue;
                foreach (var row in Rows(dict[key]))
                {
                    var title = First(row, "title", "subject", "name");
                    if (string.IsNullOrEmpty(title)) continue;
                    list.Add(new Dictionary<string, object?> { ["title"] = title, ["when"] = First(row, "date", "startDate"), ["kind"] = Field(row, "type"), ["room"] = Field(row, "roomName") });
                }
            }
            return list;
        }

        private static List<Dictionary<string, object?>> Discipline(object? data)
        {
            var list = new List<Dictionary<string, object?>>();
            foreach (var row in Rows(data))
            {
                list.Add(new Dictionary<string, object?>
                {
                    ["title"] = First(row, "eventType", "eventName", "subjectName"),
                    ["when"] = First(row, "eventDate", "date"),
                    ["subject"] = First(row, "subjectName", "subject"),
                    ["remark"] = Field(row, "remark")
                });
            }
            return list;
        }

        private static List<Dictionary<string, object?>> Rows(object? data)
        {
            var list = new List<Dictionary<string, object?>>();
            if (data is ArrayList array)
            {
                foreach (var item in array) AddRow(list, item);
            }
            else if (data is object[] plain)
            {
                foreach (var item in plain) AddRow(list, item);
            }
            else if (data is Dictionary<string, object> dict)
            {
                foreach (var key in new[] { "childrens", "children", "diciplineEvents", "dataTable", "hoursData" })
                {
                    if (dict.ContainsKey(key)) return Rows(dict[key]);
                }
            }
            return list;
        }

        private static void AddRow(List<Dictionary<string, object?>> list, object? item)
        {
            if (item is Dictionary<string, object> dict)
            {
                var copy = new Dictionary<string, object?>();
                foreach (var pair in dict) copy[pair.Key] = pair.Value;
                list.Add(copy);
            }
        }

        private static string First(Dictionary<string, object?> row, params string[] keys)
        {
            foreach (var key in keys)
            {
                var value = Field(row, key);
                if (!string.IsNullOrEmpty(value)) return value;
            }
            return "";
        }
    }
}
