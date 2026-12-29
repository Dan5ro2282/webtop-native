using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net.Http;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace WebTopNative
{
    internal sealed class UpdateInfo
    {
        public string Version = "";
        public string Notes = "";
        public string DownloadUrl = "";
    }

    internal static class UpdateService
    {
        private const string LatestUrl = "https://api.github.com/repos/Dan5ro2282/webtop-native/releases/latest";

        public static string CurrentVersion
        {
            get
            {
                var version = Assembly.GetExecutingAssembly().GetName().Version;
                return version == null ? "1.5.3" : version.Major + "." + version.Minor + "." + version.Build;
            }
        }

        public static async Task<UpdateInfo?> CheckAsync()
        {
            using (var client = new HttpClient())
            {
                client.DefaultRequestHeaders.UserAgent.ParseAdd("WebTopNative/" + CurrentVersion);
                client.Timeout = TimeSpan.FromSeconds(20);
                var json = await client.GetStringAsync(LatestUrl).ConfigureAwait(true);
                var tag = Match(json, "\"tag_name\"\\s*:\\s*\"([^\"]+)\"");
                var notes = Match(json, "\"body\"\\s*:\\s*\"((?:\\\\.|[^\"\\\\])*)\"");
                var url = Match(json, "\"browser_download_url\"\\s*:\\s*\"([^\"]*WebTopNative-Windows-x64\\.zip)\"");
                if (string.IsNullOrWhiteSpace(tag) || string.IsNullOrWhiteSpace(url))
                {
                    return null;
                }

                var remote = tag.TrimStart('v', 'V');
                if (!IsNewer(remote, CurrentVersion))
                {
                    return null;
                }

                return new UpdateInfo
                {
                    Version = remote,
                    Notes = Unescape(notes),
                    DownloadUrl = url
                };
            }
        }

        public static async Task DownloadAndApplyAsync(UpdateInfo info, IWin32Window owner)
        {
            var tempRoot = Path.Combine(Path.GetTempPath(), "WebTopNativeUpdate");
            Directory.CreateDirectory(tempRoot);
            var zipPath = Path.Combine(tempRoot, "WebTopNative-Windows-x64.zip");
            var extractDir = Path.Combine(tempRoot, "extract");
            if (Directory.Exists(extractDir))
            {
                Directory.Delete(extractDir, true);
            }

            using (var client = new HttpClient())
            {
                client.DefaultRequestHeaders.UserAgent.ParseAdd("WebTopNative/" + CurrentVersion);
                var bytes = await client.GetByteArrayAsync(info.DownloadUrl).ConfigureAwait(true);
                File.WriteAllBytes(zipPath, bytes);
            }

            ZipFile.ExtractToDirectory(zipPath, extractDir);
            var payload = FindPayload(extractDir);
            var updater = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "WebTopNative.Updater.exe");
            if (!File.Exists(updater))
            {
                MessageBox.Show(owner, "The updater is missing from this install.", "WebTop Native",
                    MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }

            var target = AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
            var args = "--pid " + Process.GetCurrentProcess().Id +
                       " --source \"" + payload + "\"" +
                       " --target \"" + target + "\"" +
                       " --exe WebTopNative.exe";
            Process.Start(new ProcessStartInfo
            {
                FileName = updater,
                Arguments = args,
                UseShellExecute = false
            });
            Application.Exit();
        }

        private static string FindPayload(string extractDir)
        {
            if (File.Exists(Path.Combine(extractDir, "WebTopNative.exe")))
            {
                return extractDir;
            }

            foreach (var dir in Directory.GetDirectories(extractDir))
            {
                if (File.Exists(Path.Combine(dir, "WebTopNative.exe")))
                {
                    return dir;
                }
            }

            return extractDir;
        }

        private static bool IsNewer(string remote, string local)
        {
            Version remoteVersion;
            Version localVersion;
            if (!Version.TryParse(remote, out remoteVersion) || !Version.TryParse(local, out localVersion))
            {
                return !string.Equals(remote, local, StringComparison.OrdinalIgnoreCase);
            }

            return remoteVersion > localVersion;
        }

        private static string Match(string json, string pattern)
        {
            var match = Regex.Match(json, pattern);
            return match.Success ? match.Groups[1].Value : "";
        }

        private static string Unescape(string value)
        {
            return (value ?? "")
                .Replace("\\r\\n", "\n")
                .Replace("\\n", "\n")
                .Replace("\\\"", "\"")
                .Replace("\\\\", "\\");
        }
    }
}
