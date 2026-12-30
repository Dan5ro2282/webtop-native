using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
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

    internal sealed class WebTopApi
    {
        private const string ApiRoot = "https://webtopserver.smartschool.co.il";
        private readonly JavaScriptSerializer _json = new JavaScriptSerializer { MaxJsonLength = 8 * 1024 * 1024 };
        private readonly List<string> _report = new List<string>();

        public IReadOnlyList<string> Report => _report;

        public async Task<string> CookieHeaderAsync(CoreWebView2 core)
        {
            var parts = new List<string>();
            foreach (var url in new[] { ApiRoot, "https://webtop.smartschool.co.il" })
            {
                var cookies = await core.CookieManager.GetCookiesAsync(url);
                foreach (var cookie in cookies)
                {
                    if (string.Equals(cookie.Name, "webToken", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrEmpty(cookie.Value))
                    {
                        parts.Add("webToken=" + cookie.Value);
                    }
                }
            }

            return parts.Count == 0 ? "" : parts[0];
        }

        public async Task<Dictionary<string, object?>?> PostAsync(string cookie, string path, object body)
        {
            using (var client = new HttpClient())
            {
                client.Timeout = TimeSpan.FromSeconds(25);
                using (var request = new HttpRequestMessage(HttpMethod.Post, ApiRoot + path))
                {
                    request.Headers.TryAddWithoutValidation("Origin", "https://webtop.smartschool.co.il");
                    request.Headers.TryAddWithoutValidation("Referer", "https://webtop.smartschool.co.il/");
                    if (!string.IsNullOrEmpty(cookie))
                    {
                        request.Headers.TryAddWithoutValidation("Cookie", cookie);
                    }

                    request.Content = new StringContent(_json.Serialize(body), Encoding.UTF8, "application/json");
                    using (var response = await client.SendAsync(request).ConfigureAwait(false))
                    {
                        var text = await response.Content.ReadAsStringAsync().ConfigureAwait(false);
                        Dictionary<string, object?>? parsed = null;
                        try { parsed = Normalize(_json.DeserializeObject(text)); }
                        catch { parsed = null; }
                        var keys = parsed == null ? "" : string.Join(",", KeyPaths(parsed, "", 0));
                        _report.Add(path + " " + (int)response.StatusCode + " " + keys);
                        if (!response.IsSuccessStatusCode || parsed == null)
                        {
                            return null;
                        }

                        if (parsed.ContainsKey("status") && parsed["status"] is bool && !(bool)parsed["status"]!)
                        {
                            return parsed;
                        }

                        return parsed;
                    }
                }
            }
        }

        public string Serialize(object value)
        {
            return _json.Serialize(value);
        }

        public Dictionary<string, object?>? Deserialize(string json)
        {
            try { return Normalize(_json.DeserializeObject(json)); }
            catch { return null; }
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
            return envelope != null && envelope.ContainsKey("status") && envelope["status"] is bool && !(bool)envelope["status"]!;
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
            else if (value is ArrayList list)
            {
                paths.Add(prefix + "[]#" + list.Count);
                if (list.Count > 0) paths.AddRange(KeyPaths(list[0], prefix + "[]", depth + 1));
            }
            else if (value is object[] array)
            {
                paths.Add(prefix + "[]#" + array.Length);
                if (array.Length > 0) paths.AddRange(KeyPaths(array[0], prefix + "[]", depth + 1));
            }

            return paths;
        }
    }
}
