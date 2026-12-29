using System;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace WebTopNative
{
    internal static class NativeChrome
    {
        private const int DwmwaUseImmersiveDarkMode = 20;
        private const int DwmwaSystemBackdropType = 38;
        private const int DwmsbtMainWindow = 2;

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        public static void Apply(Form form)
        {
            try
            {
                if (!form.IsHandleCreated)
                {
                    return;
                }

                var dark = 1;
                DwmSetWindowAttribute(form.Handle, DwmwaUseImmersiveDarkMode, ref dark, sizeof(int));

                var mica = DwmsbtMainWindow;
                DwmSetWindowAttribute(form.Handle, DwmwaSystemBackdropType, ref mica, sizeof(int));
            }
            catch
            {
                // Windows 10 ignores these attributes.
            }
        }
    }
}
