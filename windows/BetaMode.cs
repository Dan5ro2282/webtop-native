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
            if (_betaView == null || _environment == null) return;
            try
            {
                await _betaView.EnsureCoreWebView2Async(_environment);
                var shared = ThemeHost.FindSharedRoot();
                _betaView.CoreWebView2.SetVirtualHostNameToFolderMapping("webtop-native.local", shared, CoreWebView2HostResourceAccessKind.Allow);
                _betaView.CoreWebView2.WebMessageReceived += OnBetaMessage;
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
                if (type == "betaReady" || type == "refresh") _ = RefreshBetaAsync(type == "refresh");
                else if (type == "classic") SetBetaMode(false);
                else if (type == "lang")
                {
                    _settings.UiLanguage = MessageProtocol.ReadString(json, "lang");
                    _settings.Save(_settingsFile);
                    _ = PushBetaStateAsync("ready");
                }
                else if (type == "week") _ = RefreshBetaAsync(true, MessageProtocol.ReadInt(json, "delta", 0));
                else if (type == "readMessage") _ = ReadBetaMessageAsync(MessageProtocol.ReadString(json, "id"));
                else if (type == "recordApi")
                {
                    _settings.RecordApiMap = MessageProtocol.ReadBool(json, "enabled", false);
                    _settings.Save(_settingsFile);
                    _ = ApplyRecordFlagAsync();
                }
                else if (type == "saveApiMap") _ = SaveApiMapAsync();
                else if (type == "settings") HandlePanelMessage(MessageProtocol.Parse(json)!);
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
            if (on) _ = RefreshBetaAsync(false);
        }

        private void ApplyBetaVisibility()
        {
            if (_betaView == null) return;
            _betaView.Visible = _settings.BetaGui;
            _webView.Visible = !_settings.BetaGui;
            if (_settings.BetaGui) _betaView.BringToFront();
        }

        private int _weekIndex;

        private async System.Threading.Tasks.Task RefreshBetaAsync(bool force, int weekDelta = 0)
        {
            if (_webView.CoreWebView2 == null) return;
            if (weekDelta != 0) _weekIndex += weekDelta;
            if (!force && weekDelta == 0 && (DateTime.UtcNow - _betaFetched).TotalMinutes < 5 && !string.IsNullOrEmpty(_betaJson))
            {
                await PushBetaStateAsync("ready");
                return;
            }

            try
            {
                await ApplyRecordFlagAsync();
                var cookie = await _api.CookieHeaderAsync(_webView.CoreWebView2);
                if (string.IsNullOrEmpty(cookie))
                {
                    DebugLog.Write("api no session");
                    await PushBetaStateAsync(LoadCachedBeta() ? "ready" : "login");
                    return;
                }

                var payload = await LoadNormalizedAsync(cookie);
                foreach (var line in _api.Report) DebugLog.Write("api " + line);
                if (payload == null)
                {
                    await PushBetaStateAsync(LoadCachedBeta() ? "ready" : "error");
                    return;
                }

                if (payload.ContainsKey("expired") && payload["expired"] is bool && (bool)payload["expired"]!)
                {
                    DebugLog.Write("api session expired");
                    ClearBetaCache();
                    await PushBetaStateAsync("login");
                    return;
                }

                _betaJson = _api.Serialize(payload);
                _betaFetched = DateTime.UtcNow;
                SaveBetaCache(_betaJson);
                NotifyNewMail(payload);
                await PushBetaStateAsync("ready");
            }
            catch (Exception ex)
            {
                DebugLog.Write("api load failed " + ex.GetType().Name);
                await PushBetaStateAsync(LoadCachedBeta() ? "ready" : "error");
            }
        }

        private async System.Threading.Tasks.Task<Dictionary<string, object?>?> LoadNormalizedAsync(string cookie)
        {
            var check = await _api.PostAsync(cookie, "/server/api/dashboard/CheckToken", new { });
            if (check == null || WebTopApi.StatusFalse(check) || (WebTopApi.DataOf(check) is bool && !(bool)WebTopApi.DataOf(check)!))
            {
                return new Dictionary<string, object?> { ["expired"] = true };
            }

            var dashboardEnv = await _api.PostAsync(cookie, "/server/api/dashboard/InitDashboard", new { });
            var dashboard = WebTopApi.DataOf(dashboardEnv);
            var students = Students(dashboard);
            if (students.Count == 0)
            {
                var settingsEnv = await _api.PostAsync(cookie, "/server/api/PupilCard/GetSettingsList", new { });
                students = Students(WebTopApi.DataOf(settingsEnv));
            }
            if (students.Count == 0)
            {
                var snap = await ReadLoginSnapshotAsync();
                if (snap != null) students.Add(snap);
            }
            if (students.Count == 0) return null;

            var student = students[0];
            var year = ToInt(student, "studyYear");
            if (year < 2000) year = SchoolYear(DateTime.Now);
            var institution = ToInt(student, "institutionCode");
            var studentId = Field(student, "id");
            var classCode = ToInt(student, "classCode");
            var classNum = ToInt(student, "classNum");

            var weekBody = new Dictionary<string, object?>
            {
                ["weekIndex"] = _weekIndex,
                ["viewType"] = 0,
                ["studyYear"] = year,
                ["studentID"] = studentId,
                ["classCode"] = classCode,
                ["moduleID"] = 11
            };
            var week = await Section(cookie, "/server/api/PupilCard/GetPupilLessonsAndHomework", weekBody);
            var standing = await Section(cookie, "/server/api/PupilCard/GetPupilScheduale", new Dictionary<string, object?>
            {
                ["weekIndex"] = _weekIndex,
                ["viewType"] = 0,
                ["studyYear"] = year,
                ["studentID"] = studentId,
                ["classCode"] = classCode,
                ["moduleID"] = 10
            });
            var homework = await Section(cookie, "/server/api/dashboard/GetHomeWork", new Dictionary<string, object?>
            {
                ["id"] = studentId,
                ["ClassCode"] = classCode,
                ["ClassNumber"] = classNum
            });
            var inbox = await Section(cookie, "/server/api/messageBox/GetMessagesInbox", new Dictionary<string, object?>
            {
                ["PageId"] = 1,
                ["LabelId"] = 0,
                ["HasRead"] = null,
                ["SearchQuery"] = ""
            });
            var grades = await Section(cookie, "/server/api/PupilCard/GetPupilGrades", new Dictionary<string, object?>
            {
                ["weekIndex"] = 0,
                ["viewType"] = 0,
                ["studyYear"] = year,
                ["studentID"] = studentId,
                ["classCode"] = classCode,
                ["moduleID"] = 6
            });
            var discipline = await Section(cookie, "/server/api/PupilCard/GetPupilDiciplineEvents", new Dictionary<string, object?>
            {
                ["weekIndex"] = 0,
                ["viewType"] = 0,
                ["studyYear"] = year,
                ["studentID"] = studentId,
                ["classCode"] = classCode,
                ["moduleID"] = 4
            });
            ApiSection events;
            if (institution > 0)
            {
                events = await Section(cookie, "/server/api/shotef/EventsTestsBoard", new Dictionary<string, object?>
                {
                    ["institutionCode"] = institution,
                    ["selectedDate"] = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss", CultureInfo.InvariantCulture),
                    ["selectedView"] = 3,
                    ["loadFilters"] = true,
                    ["studyYear"] = year
                });
            }
            else
            {
                events = new ApiSection { Ok = false, Error = "no institution" };
            }

            var lessons = Lessons(week.Data);
            if (lessons.Count == 0) lessons = Lessons(standing.Data);
            var homeworkRows = Homework(homework.Data);
            if (homeworkRows.Count == 0) homeworkRows = HomeworkFromLessons(lessons);

            return new Dictionary<string, object?>
            {
                ["expired"] = false,
                ["weekIndex"] = _weekIndex,
                ["updated"] = DateTime.Now.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
                ["student"] = student,
                ["schedule"] = lessons,
                ["scheduleOk"] = week.Ok || standing.Ok,
                ["homework"] = homeworkRows,
                ["homeworkOk"] = homework.Ok || week.Ok,
                ["messages"] = Messages(inbox.Data),
                ["messagesOk"] = inbox.Ok,
                ["grades"] = Grades(grades.Data),
                ["gradesOk"] = grades.Ok,
                ["events"] = BoardEvents(events.Data),
                ["eventsOk"] = events.Ok,
                ["attendance"] = Discipline(discipline.Data),
                ["attendanceOk"] = discipline.Ok
            };
        }

        private async System.Threading.Tasks.Task<ApiSection> Section(string cookie, string path, object body)
        {
            var env = await _api.PostAsync(cookie, path, body);
            if (env == null) return new ApiSection { Ok = false, Error = "request" };
            if (WebTopApi.StatusFalse(env)) return new ApiSection { Ok = false, Error = "status" };
            return new ApiSection { Ok = true, Data = WebTopApi.DataOf(env) };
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
                var env = await _api.PostAsync(cookie, "/server/api/messageBox/GetMessagesInboxData", new Dictionary<string, object?>
                {
                    ["MessageId"] = id,
                    ["FilterId"] = 0,
                    ["IsInBox"] = true
                });
                var data = WebTopApi.DataOf(env) as Dictionary<string, object>;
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
