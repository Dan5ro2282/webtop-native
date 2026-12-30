using System;

namespace WebTopNative
{
    internal static class AppHosts
    {
        public const string HomeUrl = "https://webtop.smartschool.co.il";

        public static bool IsInAppUri(string? uriString)
        {
            if (string.IsNullOrWhiteSpace(uriString))
            {
                return true;
            }

            if (!Uri.TryCreate(uriString, UriKind.Absolute, out var uri))
            {
                return true;
            }

            if (uri.Scheme == "about" || uri.Scheme == "data" || uri.Scheme == "blob")
            {
                return true;
            }

            if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
            {
                return false;
            }

            var host = uri.Host.TrimEnd('.').ToLowerInvariant();
            if (string.Equals(Environment.GetEnvironmentVariable("WEBTOP_NATIVE_TEST"), "1", StringComparison.Ordinal)
                && (host == "127.0.0.1" || host == "localhost"))
            {
                return true;
            }

            return HostMatches(host, "smartschool.co.il")
                || HostMatches(host, "edu.gov.il")
                || HostMatches(host, "education.gov.il")
                || IsCaptchaHost(host, uri.AbsolutePath);
        }

        private static bool HostMatches(string host, string domain)
        {
            return host == domain || host.EndsWith("." + domain, StringComparison.Ordinal);
        }

        private static bool IsCaptchaHost(string host, string path)
        {
            var captchaPath = path.IndexOf("recaptcha", StringComparison.OrdinalIgnoreCase) >= 0;
            if (!captchaPath)
            {
                return false;
            }

            return HostMatches(host, "google.com")
                || HostMatches(host, "gstatic.com")
                || HostMatches(host, "recaptcha.net")
                || HostMatches(host, "googleapis.com");
        }
    }
}
