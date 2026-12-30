using System;
using System.Collections;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;

namespace WebTopNative
{
    internal sealed class ApiSection
    {
        public bool Ok;
        public string Error = "";
        public object? Data;
    }

    internal sealed class ApiCall
    {
        public int Status;
        public bool Blocked;
        public Dictionary<string, object?>? Envelope;
    }

    internal sealed class WebTopApi : IDisposable
    {
        public static string ApiRoot
        {
            get
            {
                var configured = Environment.GetEnvironmentVariable("WEBTOP_NATIVE_API");
                if (!string.Equals(Environment.GetEnvironmentVariable("WEBTOP_NATIVE_TEST"), "1", StringComparison.Ordinal))
                {
                    return "https://webtopserver.smartschool.co.il";
                }

                if (Uri.TryCreate(configured, UriKind.Absolute, out var uri) && (uri.Host == "127.0.0.1" || uri.Host == "localhost"))
                {
                    return configured!.TrimEnd('/');
                }

                return "https://webtopserver.smartschool.co.il";
            }
        }
        private readonly JavaScriptSerializer _json = new JavaScriptSerializer { MaxJsonLength = 8 * 1024 * 1024 };
        private readonly List<string> _report = new List<string>();
        private readonly HttpClient _client;
        private readonly object _gate = new object();

        public string UserAgent = "";
        public Func<string, string, Task<ApiCall>>? PagePost;

        public WebTopApi()
        {
            var handler = new HttpClientHandler
            {
                UseCookies = false,
                AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate
            };
            _client = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(25) };
        }

        public IReadOnlyList<string> Report
        {
            get { lock (_gate) return _report.ToArray(); }
        }

        public void ClearReport()
        {
            lock (_gate) _report.Clear();
        }

        public async Task<string> CookieHeaderAsync(CoreWebView2 core)
        {
            var parts = new List<string>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var cookies = await core.CookieManager.GetCookiesAsync(ApiRoot);
            foreach (var cookie in cookies)
            {
                if (string.IsNullOrEmpty(cookie.Name) || !seen.Add(cookie.Name)) continue;
                parts.Add(cookie.Name + "=" + cookie.Value);
            }

            return string.Join("; ", parts);
        }

        public Task<ApiCall> PostRawAsync(string cookie, string path, string payload)
        {
            return PostPayloadAsync(cookie, path, payload);
        }

        public async Task<ApiCall> PostAsync(string cookie, string path, object body)
        {
            var payload = _json.Serialize(body);
            return await PostPayloadAsync(cookie, path, payload).ConfigureAwait(false);
        }

        private async Task<ApiCall> PostPayloadAsync(string cookie, string path, string payload)
        {
            var call = await HostPostAsync(cookie, path, payload).ConfigureAwait(false);
            if (call.Blocked && PagePost != null)
            {
                Note(path + " blocked, retrying in page");
                call = await PagePost(path, payload).ConfigureAwait(false);
            }

            return call;
        }

        private async Task<ApiCall> HostPostAsync(string cookie, string path, string payload)
        {
            using (var request = new HttpRequestMessage(HttpMethod.Post, ApiRoot + path))
            {
                var agent = UserAgent;
                if (string.IsNullOrWhiteSpace(agent) || !agent.StartsWith("Mozilla/", StringComparison.Ordinal) || agent.Length < 40)
                {
                    agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0";
                }

                request.Headers.TryAddWithoutValidation("User-Agent", agent);
                request.Headers.TryAddWithoutValidation("Accept", "application/json");
                request.Headers.TryAddWithoutValidation("Origin", "https://webtop.smartschool.co.il");
                request.Headers.TryAddWithoutValidation("Referer", "https://webtop.smartschool.co.il/");
                if (!string.IsNullOrEmpty(cookie))
                {
                    request.Headers.TryAddWithoutValidation("Cookie", cookie);
                }

                var bytes = new UTF8Encoding(false).GetBytes(payload ?? "");
                var content = new ByteArrayContent(bytes);
                content.Headers.TryAddWithoutValidation("Content-Type", "application/json; charset=utf-8");
                request.Content = content;
                using (var response = await _client.SendAsync(request).ConfigureAwait(false))
                {
                    var text = await response.Content.ReadAsStringAsync().ConfigureAwait(false);
                    var media = response.Content.Headers.ContentType?.MediaType ?? "";
                    var blocked = (int)response.StatusCode == 403 && (media.IndexOf("html", StringComparison.OrdinalIgnoreCase) >= 0 || text.TrimStart().StartsWith("<", StringComparison.Ordinal));
                    Dictionary<string, object?>? parsed = null;
                    if (!blocked)
                    {
                        try { parsed = Normalize(_json.DeserializeObject(text)); }
                        catch { parsed = null; }
                    }

                    var keys = parsed == null ? "" : string.Join(",", KeyPaths(parsed, "", 0));
                    Note(path + " " + (int)response.StatusCode + " " + keys);
                    return new ApiCall { Status = (int)response.StatusCode, Blocked = blocked, Envelope = parsed };
                }
            }
        }

        public ApiCall FromPage(int status, string json)
        {
            Dictionary<string, object?>? parsed = null;
            try { parsed = string.IsNullOrWhiteSpace(json) ? null : Normalize(_json.DeserializeObject(json)); }
            catch { parsed = null; }
            var blocked = status == 403 && parsed == null;
            return new ApiCall { Status = status, Blocked = blocked, Envelope = parsed };
        }

        public static string BodyFromApiRequest(string json)
        {
            if (string.IsNullOrEmpty(json)) return "{}";
            var marker = json.IndexOf("\"body\":", StringComparison.Ordinal);
            if (marker < 0) return "{}";
            var i = marker + 7;
            while (i < json.Length && char.IsWhiteSpace(json[i])) i++;
            if (i >= json.Length) return "{}";
            var start = i;
            var depth = 0;
            var inString = false;
            for (; i < json.Length; i++)
            {
                var c = json[i];
                if (inString)
                {
                    if (c == '\\') i++;
                    else if (c == '"') inString = false;
                    continue;
                }

                if (c == '"') inString = true;
                else if (c == '{' || c == '[') depth++;
                else if (c == '}' || c == ']')
                {
                    depth--;
                    if (depth == 0) return json.Substring(start, i - start + 1);
                }
            }

            return "{}";
        }

        public string Serialize(object value) => _json.Serialize(value);

        public Dictionary<string, object?>? Deserialize(string json)
        {
            try { return Normalize(_json.DeserializeObject(json)); }
            catch { return null; }
        }

        private void Note(string line)
        {
            lock (_gate) _report.Add(line);
        }

        private static Dictionary<string, object?>? Normalize(object? value)
        {
            return value as Dictionary<string, object?> ?? Copy(value as Dictionary<string, object>);
        }

        private static Dictionary<string, object?>? Copy(Dictionary<string, object>? source)
        {
            if (source == null) return null;
            var copy = new Dictionary<string, object?>();
            foreach (var pair in source) copy[pair.Key] = pair.Value;
            return copy;
        }

        public static object? DataOf(Dictionary<string, object?>? envelope)
        {
            if (envelope == null) return null;
            return envelope.ContainsKey("data") ? envelope["data"] : envelope;
        }

        public static bool StatusFalse(Dictionary<string, object?>? envelope)
        {
            return envelope != null && envelope.ContainsKey("status") && envelope["status"] is bool flag && !flag;
        }

        public void Dispose()
        {
            _client.Dispose();
        }

        private static List<string> KeyPaths(object? value, string prefix, int depth)
        {
            var paths = new List<string>();
            if (value == null || depth > 3 || paths.Count > 40) return paths;
            if (value is Dictionary<string, object?> dict)
            {
                foreach (var pair in dict)
                {
                    var path = string.IsNullOrEmpty(prefix) ? pair.Key : prefix + "." + pair.Key;
                    paths.Add(path);
                    paths.AddRange(KeyPaths(pair.Value, path, depth + 1));
                    if (paths.Count > 40) break;
                }
            }
            else if (value is Dictionary<string, object> plain)
            {
                paths.AddRange(KeyPaths(Copy(plain), prefix, depth));
            }
            else if (value is ArrayList list)
            {
                paths.Add(prefix + "[]#" + list.Count);
                if (list.Count > 0) paths.AddRange(KeyPaths(list[0], prefix + "[]", depth + 1));
            }

            return paths;
        }
    }
}
