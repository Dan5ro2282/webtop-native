using System;
using System.Windows.Forms;

namespace WebTopNative
{
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            AppIdentity.Apply();
            Application.Run(new MainForm());
        }
    }
}
