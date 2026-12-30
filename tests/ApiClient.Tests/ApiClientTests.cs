using System;
using System.IO;
using System.Net;
using System.Text;
using System.Threading.Tasks;
using WebTopNative;
using Xunit;

namespace ApiClient.Tests
{
    public class ApiClientTests
    {
        [Fact]
        public async Task SendsMozillaUserAgentAndAccept()
        {
            var listener = new HttpListener();
            listener.Prefixes.Add("http://127.0.0.1:18765/");
            listener.Start();
            Environment.SetEnvironmentVariable("WEBTOP_NATIVE_TEST", "1");
            Environment.SetEnvironmentVariable("WEBTOP_NATIVE_API", "http://127.0.0.1:18765");
            string? agent = null;
            string? accept = null;
            var server = Task.Run(() =>
            {
                var context = listener.GetContext();
                agent = context.Request.UserAgent;
                accept = context.Request.Headers["Accept"];
                var bytes = Encoding.UTF8.GetBytes("{\"status\":true,\"data\":true}");
                context.Response.ContentType = "application/json";
                context.Response.OutputStream.Write(bytes, 0, bytes.Length);
                context.Response.Close();
            });

            using (var api = new WebTopApi())
            {
                api.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0";
                var call = await api.PostAsync("", "/server/api/dashboard/CheckToken", new { });
                Assert.Equal(200, call.Status);
                Assert.NotNull(call.Envelope);
            }

            await server;
            listener.Stop();
            Assert.NotNull(agent);
            Assert.StartsWith("Mozilla/", agent);
            Assert.True(agent!.Length >= 40);
            Assert.Contains("application/json", accept ?? "");
        }

        [Fact]
        public void NullCheckTokenIsNotTreatedAsExpiredByStatusAlone()
        {
            Assert.False(WebTopApi.StatusFalse(null));
        }
    }
}
