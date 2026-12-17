using System;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;

namespace KeyScoreOCRLicenseGenerator
{
    internal static class LicenseCrypto
    {
        public const string DefaultSecret = "KSOCR-PRO-2026-TRIAL-SIGNING-KEY-V1";

        public static string NormalizeMachineIdInput(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return "ANY";
            string cleaned = Regex.Replace(raw.Trim().ToUpperInvariant(), @"[^A-Z0-9_-]", "");
            return string.IsNullOrEmpty(cleaned) ? "ANY" : cleaned;
        }

        public static string Base64UrlEncode(byte[] bytes)
        {
            return Convert.ToBase64String(bytes)
                .TrimEnd('=')
                .Replace('+', '-')
                .Replace('/', '_');
        }

        public static string HmacHexUpper(string data, string secret)
        {
            string effectiveSecret = string.IsNullOrEmpty(secret) ? DefaultSecret : secret.Trim();
            using (var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(effectiveSecret)))
            {
                byte[] hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
                var sb = new StringBuilder(hash.Length * 2);
                for (int i = 0; i < hash.Length; i++)
                {
                    sb.Append(hash[i].ToString("X2"));
                }
                return sb.ToString();
            }
        }

        public static string GenerateKey(string machineId, int expiryDays, string planId, string secret, out long expiresAtMs)
        {
            string target = NormalizeMachineIdInput(machineId);
            long nowMs = (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds;
            expiresAtMs = expiryDays > 0 ? nowMs + ((long)expiryDays * 86400000L) : 0L;

            string safePlan = string.IsNullOrEmpty(planId) ? "lifetime" : planId;
            string json = "{\"m\":\"" + target + "\",\"e\":" + expiresAtMs.ToString() + ",\"p\":\"" + safePlan + "\"}";
            string rawBody = Base64UrlEncode(Encoding.UTF8.GetBytes(json));
            string sig = HmacHexUpper("LIC:" + rawBody, secret).Substring(0, 12);
            return "KSOCR-PRO-" + rawBody + "-" + sig;
        }
    }

    internal sealed class PlanItem
    {
        public string Id;
        public string Label;
        public int Days;

        public PlanItem(string id, string label, int days)
        {
            Id = id;
            Label = label;
            Days = days;
        }

        public override string ToString()
        {
            return Label;
        }
    }

    internal sealed class GeneratorForm : Form
    {
        private readonly TextBox txtMachineId;
        private readonly ComboBox cmbPlan;
        private readonly TextBox txtSecret;
        private readonly TextBox txtOutputKey;
        private readonly Label lblStatus;
        private readonly Label lblExpiry;

        private readonly PlanItem[] plans = new[]
        {
            new PlanItem("trial7", "7-Day Trial (7 Days)", 7),
            new PlanItem("monthly", "Monthly License (30 Days)", 30),
            new PlanItem("yearly", "Yearly License (365 Days)", 365),
            new PlanItem("lifetime", "Lifetime License (Permanent)", 0)
        };

        public GeneratorForm(string initialPlanId, string initialMachineId, string initialSecret)
        {
            Text = "KeyScore OCR Pro v3.0.0 - Standalone License Key Generator";
            ClientSize = new Size(560, 420);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(11, 15, 23);
            ForeColor = Color.FromArgb(241, 245, 249);
            Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);

            try
            {
                Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
            catch { }

            var lblTitle = new Label
            {
                Text = "KeyScore OCR Pro v3.0.0 - License Key Generator",
                Font = new Font("Segoe UI", 13f, FontStyle.Bold),
                ForeColor = Color.FromArgb(52, 211, 153),
                Location = new Point(24, 18),
                AutoSize = true
            };
            Controls.Add(lblTitle);

            var lblSub = new Label
            {
                Text = "Standalone offline license generator (7-Day Trial, Monthly, Yearly, Lifetime)",
                ForeColor = Color.FromArgb(148, 163, 184),
                Location = new Point(24, 46),
                AutoSize = true
            };
            Controls.Add(lblSub);

            var lblMachine = new Label
            {
                Text = "Device Machine ID (or ANY for universal):",
                ForeColor = Color.FromArgb(203, 213, 225),
                Location = new Point(24, 84),
                AutoSize = true
            };
            Controls.Add(lblMachine);

            txtMachineId = new TextBox
            {
                Text = string.IsNullOrEmpty(initialMachineId) ? "ANY" : initialMachineId,
                Location = new Point(24, 106),
                Size = new Size(388, 28),
                BackColor = Color.FromArgb(2, 6, 23),
                ForeColor = Color.FromArgb(248, 250, 252),
                BorderStyle = BorderStyle.FixedSingle,
                Font = new Font("Consolas", 10.5f, FontStyle.Regular)
            };
            Controls.Add(txtMachineId);

            var btnAny = new Button
            {
                Text = "Set ANY",
                Location = new Point(422, 105),
                Size = new Size(114, 28),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(30, 41, 59),
                ForeColor = Color.FromArgb(226, 232, 240),
                Cursor = Cursors.Hand
            };
            btnAny.FlatAppearance.BorderColor = Color.FromArgb(51, 65, 85);
            btnAny.Click += delegate { txtMachineId.Text = "ANY"; };
            Controls.Add(btnAny);

            var lblPlan = new Label
            {
                Text = "Select License Plan:",
                ForeColor = Color.FromArgb(203, 213, 225),
                Location = new Point(24, 146),
                AutoSize = true
            };
            Controls.Add(lblPlan);

            cmbPlan = new ComboBox
            {
                DropDownStyle = ComboBoxStyle.DropDownList,
                DrawMode = DrawMode.OwnerDrawFixed,
                ItemHeight = 22,
                Location = new Point(24, 168),
                Size = new Size(512, 28),
                BackColor = Color.FromArgb(15, 23, 42),
                ForeColor = Color.FromArgb(248, 250, 252),
                FlatStyle = FlatStyle.Flat
            };
            cmbPlan.DrawItem += delegate (object sender, DrawItemEventArgs e)
            {
                if (e.Index < 0 || e.Index >= cmbPlan.Items.Count) return;
                bool selected = (e.State & DrawItemState.Selected) == DrawItemState.Selected;
                Color bg = selected ? Color.FromArgb(16, 185, 129) : Color.FromArgb(15, 23, 42);
                Color fg = selected ? Color.FromArgb(2, 44, 34) : Color.FromArgb(248, 250, 252);
                using (var bgBrush = new SolidBrush(bg))
                {
                    e.Graphics.FillRectangle(bgBrush, e.Bounds);
                }
                TextRenderer.DrawText(
                    e.Graphics,
                    cmbPlan.Items[e.Index].ToString(),
                    e.Font ?? Font,
                    e.Bounds,
                    fg,
                    TextFormatFlags.Left | TextFormatFlags.VerticalCenter
                );
            };
            for (int i = 0; i < plans.Length; i++)
            {
                cmbPlan.Items.Add(plans[i]);
            }
            int selectedIndex = 3;
            for (int i = 0; i < plans.Length; i++)
            {
                if (string.Equals(plans[i].Id, initialPlanId, StringComparison.OrdinalIgnoreCase))
                {
                    selectedIndex = i;
                    break;
                }
            }
            cmbPlan.SelectedIndex = selectedIndex;
            cmbPlan.SelectedIndexChanged += delegate { GenerateAndDisplay(false); };
            Controls.Add(cmbPlan);

            var lblSecret = new Label
            {
                Text = "Signing Secret (must match KEYSCORE_LICENSE_SECRET):",
                ForeColor = Color.FromArgb(203, 213, 225),
                Location = new Point(24, 206),
                AutoSize = true
            };
            Controls.Add(lblSecret);

            txtSecret = new TextBox
            {
                Text = string.IsNullOrEmpty(initialSecret) ? LicenseCrypto.DefaultSecret : initialSecret,
                Location = new Point(24, 228),
                Size = new Size(512, 26),
                BackColor = Color.FromArgb(2, 6, 23),
                ForeColor = Color.FromArgb(148, 163, 184),
                BorderStyle = BorderStyle.FixedSingle,
                Font = new Font("Consolas", 9.5f, FontStyle.Regular)
            };
            Controls.Add(txtSecret);

            var btnGenerate = new Button
            {
                Text = "Generate License Key",
                Location = new Point(24, 266),
                Size = new Size(512, 36),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(16, 185, 129),
                ForeColor = Color.FromArgb(2, 44, 34),
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnGenerate.FlatAppearance.BorderSize = 0;
            btnGenerate.Click += delegate { GenerateAndDisplay(true); };
            Controls.Add(btnGenerate);

            var lblOutput = new Label
            {
                Text = "Activation License Key:",
                ForeColor = Color.FromArgb(203, 213, 225),
                Location = new Point(24, 312),
                AutoSize = true
            };
            Controls.Add(lblOutput);

            txtOutputKey = new TextBox
            {
                ReadOnly = true,
                Location = new Point(24, 334),
                Size = new Size(344, 28),
                BackColor = Color.FromArgb(2, 6, 23),
                ForeColor = Color.FromArgb(52, 211, 153),
                BorderStyle = BorderStyle.FixedSingle,
                Font = new Font("Consolas", 9.5f, FontStyle.Bold)
            };
            Controls.Add(txtOutputKey);

            var btnCopy = new Button
            {
                Text = "Copy",
                Location = new Point(376, 333),
                Size = new Size(76, 28),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(30, 41, 59),
                ForeColor = Color.FromArgb(226, 232, 240),
                Cursor = Cursors.Hand
            };
            btnCopy.FlatAppearance.BorderColor = Color.FromArgb(51, 65, 85);
            btnCopy.Click += delegate { CopyOutputToClipboard(); };
            Controls.Add(btnCopy);

            var btnSave = new Button
            {
                Text = "Save .txt",
                Location = new Point(458, 333),
                Size = new Size(78, 28),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(30, 41, 59),
                ForeColor = Color.FromArgb(226, 232, 240),
                Cursor = Cursors.Hand
            };
            btnSave.FlatAppearance.BorderColor = Color.FromArgb(51, 65, 85);
            btnSave.Click += delegate { SaveLicenseFile(); };
            Controls.Add(btnSave);

            lblExpiry = new Label
            {
                Text = "",
                ForeColor = Color.FromArgb(148, 163, 184),
                Location = new Point(24, 370),
                Size = new Size(512, 18)
            };
            Controls.Add(lblExpiry);

            lblStatus = new Label
            {
                Text = "Ready to generate License Key.",
                ForeColor = Color.FromArgb(52, 211, 153),
                Location = new Point(24, 390),
                Size = new Size(512, 18)
            };
            Controls.Add(lblStatus);

            GenerateAndDisplay(false);
        }

        private void GenerateAndDisplay(bool copyToClipboard)
        {
            PlanItem selected = cmbPlan.SelectedItem as PlanItem;
            if (selected == null) selected = plans[3];

            string normalizedMachine = LicenseCrypto.NormalizeMachineIdInput(txtMachineId.Text);
            txtMachineId.Text = normalizedMachine;

            long expMs;
            string key = LicenseCrypto.GenerateKey(normalizedMachine, selected.Days, selected.Id, txtSecret.Text, out expMs);
            txtOutputKey.Text = key;

            if (expMs > 0)
            {
                DateTime expLocal = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddMilliseconds(expMs).ToLocalTime();
                lblExpiry.Text = "Plan: " + selected.Label + " | Expires: " + expLocal.ToString("dd MMM yyyy HH:mm");
            }
            else
            {
                lblExpiry.Text = "Plan: " + selected.Label + " | Expires: Permanent (Lifetime)";
            }

            if (copyToClipboard)
            {
                try
                {
                    Clipboard.SetText(key);
                    lblStatus.Text = "License Key generated and copied to Clipboard.";
                }
                catch
                {
                    lblStatus.Text = "License Key generated successfully.";
                }
            }
            else
            {
                lblStatus.Text = "License Key preview ready. Click 'Generate License Key' or 'Copy'.";
            }
        }

        private void CopyOutputToClipboard()
        {
            if (string.IsNullOrEmpty(txtOutputKey.Text)) return;
            try
            {
                Clipboard.SetText(txtOutputKey.Text);
                lblStatus.Text = "License Key copied to Clipboard.";
            }
            catch (Exception ex)
            {
                lblStatus.Text = "Failed to copy: " + ex.Message;
            }
        }

        private void SaveLicenseFile()
        {
            if (string.IsNullOrEmpty(txtOutputKey.Text)) return;
            PlanItem selected = cmbPlan.SelectedItem as PlanItem;
            string planId = selected != null ? selected.Id : "lifetime";
            string mid = LicenseCrypto.NormalizeMachineIdInput(txtMachineId.Text);

            using (var sfd = new SaveFileDialog())
            {
                sfd.Filter = "Text Files (*.txt)|*.txt|All Files (*.*)|*.*";
                sfd.FileName = "License-" + planId + "-" + mid + ".txt";
                if (sfd.ShowDialog() == DialogResult.OK)
                {
                    string content =
                        "KeyScore OCR Pro - Activation License\r\n" +
                        "====================================\r\n" +
                        "Plan       : " + (selected != null ? selected.Label : planId) + "\r\n" +
                        "Machine ID : " + mid + "\r\n" +
                        "Info       : " + lblExpiry.Text + "\r\n" +
                        "LicenseKey : " + txtOutputKey.Text + "\r\n";
                    File.WriteAllText(sfd.FileName, content, Encoding.UTF8);
                    lblStatus.Text = "Saved to " + Path.GetFileName(sfd.FileName);
                }
            }
        }
    }

    internal static class Program
    {
        [DllImport("kernel32.dll")]
        private static extern bool AttachConsole(int dwProcessId);

        [STAThread]
        private static int Main(string[] args)
        {
            bool cliMode = false;
#if DEFAULT_PLAN_TRIAL7
            string plan = "trial7";
#elif DEFAULT_PLAN_MONTHLY
            string plan = "monthly";
#elif DEFAULT_PLAN_YEARLY
            string plan = "yearly";
#else
            string plan = "lifetime";
#endif
            string machine = "ANY";
            string secret = Environment.GetEnvironmentVariable("KEYSCORE_LICENSE_SECRET") ?? LicenseCrypto.DefaultSecret;

            for (int i = 0; i < args.Length; i++)
            {
                string a = (args[i] ?? "").Trim();
                string low = a.ToLowerInvariant();
                if (low == "--cli") cliMode = true;
                else if (low == "--trial" || low == "--trial7" || low == "trial7") plan = "trial7";
                else if (low == "--monthly" || low == "monthly" || low == "bulanan") plan = "monthly";
                else if (low == "--yearly" || low == "yearly" || low == "tahunan") plan = "yearly";
                else if (low == "--lifetime" || low == "lifetime") plan = "lifetime";
                else if (low.StartsWith("--plan=")) plan = low.Substring(7);
                else if (low.StartsWith("--machine=")) machine = a.Substring(10);
                else if (low.StartsWith("--secret=")) secret = a.Substring(9);
                else if (!low.StartsWith("--") && machine == "ANY") machine = a;
            }

            if (cliMode)
            {
                AttachConsole(-1);
                int days = plan == "trial7" ? 7 : plan == "monthly" ? 30 : plan == "yearly" ? 365 : 0;
                long expMs;
                string key = LicenseCrypto.GenerateKey(machine, days, plan, secret, out expMs);
                Console.WriteLine();
                Console.WriteLine("KeyScoreOCR Pro - Standalone License Key Generator");
                Console.WriteLine("  Plan       : " + plan + " (" + (days > 0 ? days + " days" : "Lifetime") + ")");
                Console.WriteLine("  Machine ID : " + LicenseCrypto.NormalizeMachineIdInput(machine));
                Console.WriteLine("  LicenseKey : " + key);
                Console.WriteLine();
                return 0;
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new GeneratorForm(plan, machine, secret));
            return 0;
        }
    }
}
