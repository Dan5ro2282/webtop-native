using System;
using System.IO;
using System.Windows.Forms;

namespace WebTopNative
{
    internal static class TestMode
    {
        public static bool Enabled => string.Equals(Environment.GetEnvironmentVariable("WEBTOP_NATIVE_TEST"), "1", StringComparison.Ordinal);

        public static void NoteBeta(string json)
        {
            if (!Enabled) return;
            var result = Environment.GetEnvironmentVariable("WEBTOP_NATIVE_RESULT");
            if (string.IsNullOrWhiteSpace(result)) return;
            try
            {
                File.WriteAllText(result, json ?? "");
            }
            catch
            {
            }
        }

        public static async System.Threading.Tasks.Task CaptureBetaAsync(Microsoft.Web.WebView2.WinForms.WebView2? beta)
        {
            if (!Enabled || beta?.CoreWebView2 == null) return;
            var shot = Environment.GetEnvironmentVariable("WEBTOP_NATIVE_SHOT");
            if (string.IsNullOrWhiteSpace(shot)) return;
            try
            {
                await System.Threading.Tasks.Task.Delay(800);
                using (var stream = new MemoryStream())
                {
                    await beta.CoreWebView2.CapturePreviewAsync(Microsoft.Web.WebView2.Core.CoreWebView2CapturePreviewImageFormat.Png, stream);
                    File.WriteAllBytes(shot, stream.ToArray());
                }
            }
            catch
            {
            }
        }

        public static void Capture(Form form)
        {
            if (!Enabled) return;
            var shot = Environment.GetEnvironmentVariable("WEBTOP_NATIVE_SHOT");
            if (string.IsNullOrWhiteSpace(shot)) return;
            try
            {
                using (var bitmap = new System.Drawing.Bitmap(Math.Max(form.Width, 1), Math.Max(form.Height, 1)))
                {
                    form.DrawToBitmap(bitmap, new System.Drawing.Rectangle(0, 0, bitmap.Width, bitmap.Height));
                    bitmap.Save(shot, System.Drawing.Imaging.ImageFormat.Png);
                }
            }
            catch
            {
            }
        }
    }
}
