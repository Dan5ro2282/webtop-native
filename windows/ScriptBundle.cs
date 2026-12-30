using System;
using System.Text;

namespace WebTopNative
{
    internal static class ScriptBundle
    {
        public static readonly string[] Files = { "glass.js", "notify.js", "fps.js", "api/parse.js", "api/client.js", "api/bridge.js", "panel.js" };

        public static string Join(Func<string, string> read)
        {
            var text = new StringBuilder();
            for (var i = 0; i < Files.Length; i++)
            {
                if (i > 0) text.Append('\n');
                text.Append(read(Files[i]));
            }

            return text.ToString();
        }
    }
}
