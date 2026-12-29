using System;
using System.Drawing;
using System.Windows.Forms;

namespace WebTopNative
{
    internal sealed class UpdateForm : Form
    {
        public bool InstallRequested { get; private set; }

        public UpdateForm(UpdateInfo info)
        {
            Text = "Update available";
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterParent;
            MaximizeBox = false;
            MinimizeBox = false;
            ClientSize = new Size(460, 320);
            Font = new Font("Segoe UI", 9f);
            BackColor = SystemColors.Window;

            var title = new Label
            {
                Text = "WebTop Native " + info.Version + " is available",
                Left = 16,
                Top = 16,
                Width = 428,
                Height = 24,
                Font = new Font("Segoe UI", 11f, FontStyle.Bold)
            };

            var current = new Label
            {
                Text = "You have version " + UpdateService.CurrentVersion + ".",
                Left = 16,
                Top = 44,
                Width = 428,
                Height = 20
            };

            var notes = new TextBox
            {
                Left = 16,
                Top = 74,
                Width = 428,
                Height = 180,
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Vertical,
                Text = string.IsNullOrWhiteSpace(info.Notes) ? "No release notes were published." : info.Notes
            };

            var later = new Button
            {
                Text = "Later",
                Left = 248,
                Top = 270,
                Width = 90,
                DialogResult = DialogResult.Cancel
            };

            var install = new Button
            {
                Text = "Download and install",
                Left = 344,
                Top = 270,
                Width = 100
            };
            install.Click += (_, __) =>
            {
                InstallRequested = true;
                DialogResult = DialogResult.OK;
                Close();
            };

            Controls.Add(title);
            Controls.Add(current);
            Controls.Add(notes);
            Controls.Add(later);
            Controls.Add(install);
            CancelButton = later;
            AcceptButton = install;
        }
    }
}
