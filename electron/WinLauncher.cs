using System;
using System.Diagnostics;
using System.IO;
using System.Net.Sockets;
using System.Threading;
using System.Windows.Forms;

namespace KeyScoreOCRLauncher
{
    internal static class Program
    {
        private static Process serverProcess;
#if TRIAL_EDITION
        private const string BrandTitle = "KeyScore OCR Trial v3.0.0";
#else
        private const string BrandTitle = "KeyScore OCR Pro v3.0.0";
#endif

        [STAThread]
        private static int Main()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string serverScript = Path.Combine(baseDir, "server.mjs");
            if (!File.Exists(serverScript))
            {
                MessageBox.Show("server.mjs not found in:\n" + baseDir, BrandTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }

            string nodeExe = Path.Combine(baseDir, "runtime", "node.exe");
            if (!File.Exists(nodeExe))
            {
                nodeExe = "node.exe";
            }

            int port = ReadPort(Path.Combine(baseDir, ".env"), 3000);
            string url = "http://localhost:" + port;

            try
            {
                var psi = new ProcessStartInfo
                {
                    FileName = nodeExe,
                    Arguments = "\"" + serverScript + "\"",
                    WorkingDirectory = baseDir,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                };
                psi.EnvironmentVariables["NODE_ENV"] = "production";
                psi.EnvironmentVariables["PORT"] = port.ToString();

                serverProcess = Process.Start(psi);
                WaitForPort("127.0.0.1", port, 12000);

                Process appProc = LaunchDesktopBrowser(url, baseDir);
                if (appProc != null)
                {
                    appProc.WaitForExit();
                }
                else if (serverProcess != null)
                {
                    serverProcess.WaitForExit();
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Failed to start " + BrandTitle + ":\n" + ex.Message, BrandTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
            finally
            {
                try
                {
                    if (serverProcess != null && !serverProcess.HasExited)
                    {
                        serverProcess.Kill();
                    }
                }
                catch { }
            }

            return 0;
        }

        private static int ReadPort(string envPath, int fallback)
        {
            try
            {
                if (!File.Exists(envPath)) return fallback;
                foreach (string rawLine in File.ReadAllLines(envPath))
                {
                    string line = rawLine.Trim();
                    if (line.StartsWith("PORT=", StringComparison.OrdinalIgnoreCase))
                    {
                        string val = line.Substring(5).Trim().Trim('"');
                        int parsed;
                        if (int.TryParse(val, out parsed) && parsed > 0 && parsed < 65536) return parsed;
                    }
                }
            }
            catch { }
            return fallback;
        }

        private static void WaitForPort(string host, int port, int timeoutMs)
        {
            int elapsed = 0;
            while (elapsed < timeoutMs)
            {
                try
                {
                    using (var client = new TcpClient())
                    {
                        IAsyncResult ar = client.BeginConnect(host, port, null, null);
                        if (ar.AsyncWaitHandle.WaitOne(200))
                        {
                            client.EndConnect(ar);
                            return;
                        }
                    }
                }
                catch { }
                Thread.Sleep(150);
                elapsed += 150;
            }
        }

        private static Process LaunchDesktopBrowser(string url, string baseDir)
        {
            string profileDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "KeyScoreOCR-Pro", "Profile");
            string[] candidates = new[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Google", "Chrome", "Application", "chrome.exe")
            };

            foreach (string exe in candidates)
            {
                if (File.Exists(exe))
                {
                    var psi = new ProcessStartInfo
                    {
                        FileName = exe,
                        Arguments = "--app=\"" + url + "\" --user-data-dir=\"" + profileDir + "\" --new-window --use-fake-ui-for-media-stream --disable-features=MediaFoundationVideoCapture,MediaFoundationD3D11VideoCapture",
                        WorkingDirectory = baseDir,
                        UseShellExecute = false
                    };
                    return Process.Start(psi);
                }
            }

            Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true });
            return null;
        }
    }
}
