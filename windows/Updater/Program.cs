using System;
using System.Diagnostics;
using System.IO;
using System.Threading;

namespace WebTopNative.Updater
{
    internal static class Program
    {
        private static int Main(string[] args)
        {
            try
            {
                var pid = ReadArg(args, "--pid");
                var source = ReadArg(args, "--source");
                var target = ReadArg(args, "--target");
                var exeName = ReadArg(args, "--exe") ?? "WebTopNative.exe";
                if (string.IsNullOrWhiteSpace(source) || string.IsNullOrWhiteSpace(target))
                {
                    return 1;
                }

                WaitForExit(pid);
                CopyDirectory(source!, target!);
                var exe = Path.Combine(target!, exeName);
                if (File.Exists(exe))
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = exe,
                        WorkingDirectory = target,
                        UseShellExecute = true
                    });
                }

                return 0;
            }
            catch
            {
                return 2;
            }
        }

        private static void WaitForExit(string? pidText)
        {
            int pid;
            if (!int.TryParse(pidText, out pid))
            {
                Thread.Sleep(1500);
                return;
            }

            try
            {
                var process = Process.GetProcessById(pid);
                process.WaitForExit(30000);
            }
            catch
            {
                Thread.Sleep(1000);
            }
        }

        private static void CopyDirectory(string source, string target)
        {
            Directory.CreateDirectory(target);
            foreach (var file in Directory.GetFiles(source, "*", SearchOption.AllDirectories))
            {
                var relative = file.Substring(source.Length).TrimStart(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
                var dest = Path.Combine(target, relative);
                var destDir = Path.GetDirectoryName(dest);
                if (!string.IsNullOrEmpty(destDir))
                {
                    Directory.CreateDirectory(destDir);
                }

                for (var attempt = 0; attempt < 10; attempt++)
                {
                    try
                    {
                        File.Copy(file, dest, true);
                        break;
                    }
                    catch (IOException)
                    {
                        Thread.Sleep(400);
                    }
                }
            }
        }

        private static string? ReadArg(string[] args, string name)
        {
            for (var i = 0; i < args.Length - 1; i++)
            {
                if (string.Equals(args[i], name, StringComparison.OrdinalIgnoreCase))
                {
                    return args[i + 1];
                }
            }

            return null;
        }
    }
}
