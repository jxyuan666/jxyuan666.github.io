using System;
using System.Drawing;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace YuanJinxuanPublisher;

public sealed class MainForm : Form
{
    private const string RepositoryName = "jxyuan666/jxyuan666.github.io";
    private const string TokenUrl = "https://github.com/settings/personal-access-tokens/new";

    private readonly TextBox _tokenBox = new() { UseSystemPasswordChar = true, Width = 430 };
    private readonly Label _connectionStatus = new() { AutoSize = true, Text = "尚未连接 GitHub" };
    private readonly TextBox _sourceBox = new() { Dock = DockStyle.Fill, ReadOnly = true };
    private readonly TextBox _titleBox = new() { Dock = DockStyle.Fill };
    private readonly ComboBox _categoryBox = new() { Dock = DockStyle.Fill, DropDownStyle = ComboBoxStyle.DropDownList };
    private readonly DateTimePicker _datePicker = new() { Dock = DockStyle.Fill, Format = DateTimePickerFormat.Custom, CustomFormat = "yyyy-MM-dd" };
    private readonly TextBox _tagsBox = new() { Dock = DockStyle.Fill, PlaceholderText = "例如：DFT, Surface, Optimization" };
    private readonly TextBox _previewBox = new()
    {
        Dock = DockStyle.Fill,
        Multiline = true,
        ReadOnly = true,
        ScrollBars = ScrollBars.Both,
        WordWrap = false,
        Font = new Font("Consolas", 9F),
        BackColor = Color.FromArgb(248, 248, 246)
    };
    private readonly Label _statusLabel = new() { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = true };

    private GithubPublisher? _publisher;
    private AdaptedNote? _adapted;
    private bool _connected;

    private string TokenFilePath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "YuanJinxuanPublisher",
        "github-token.dat");

    public MainForm()
    {
        Text = "Yuan Jinxuan · Knowledge Publisher";
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(850, 760);
        Size = new Size(1000, 900);
        Font = new Font("Segoe UI", 9F);
        BuildLayout();
        LoadSavedToken();
        FormClosing += (_, _) => _publisher?.Dispose();
    }

    private void BuildLayout()
    {
        var root = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 6,
            Padding = new Padding(16),
            BackColor = Color.FromArgb(250, 250, 248)
        };
        root.RowStyles.Add(new RowStyle(SizeType.Absolute, 66));
        root.RowStyles.Add(new RowStyle(SizeType.Absolute, 145));
        root.RowStyles.Add(new RowStyle(SizeType.Absolute, 205));
        root.RowStyles.Add(new RowStyle(SizeType.Absolute, 48));
        root.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        root.RowStyles.Add(new RowStyle(SizeType.Absolute, 30));
        Controls.Add(root);

        var header = new Panel { Dock = DockStyle.Fill };
        var heading = new Label
        {
            Text = "Yuan Jinxuan",
            Font = new Font("Segoe UI", 19F, FontStyle.Bold),
            AutoSize = true,
            Location = new Point(2, 0)
        };
        var subtitle = new Label
        {
            Text = "KNOWLEDGE PUBLISHER  /  Typora Markdown → GitHub Pages",
            Font = new Font("Consolas", 9F),
            ForeColor = Color.DimGray,
            AutoSize = true,
            Location = new Point(4, 38)
        };
        header.Controls.Add(heading);
        header.Controls.Add(subtitle);
        root.Controls.Add(header, 0, 0);

        root.Controls.Add(BuildConnectionGroup(), 0, 1);
        root.Controls.Add(BuildArticleGroup(), 0, 2);

        var actions = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            FlowDirection = FlowDirection.LeftToRight,
            WrapContents = false,
            Padding = new Padding(0, 5, 0, 0)
        };
        var adaptButton = new Button { Text = "适配主题 / 生成预览", Width = 175, Height = 34 };
        var publishButton = new Button { Text = "上传并发布", Width = 130, Height = 34, BackColor = Color.FromArgb(32, 32, 30), ForeColor = Color.White, FlatStyle = FlatStyle.Flat };
        var manageButton = new Button { Text = "内容管理", Width = 110, Height = 34 };
        manageButton.Click += async (_, _) => await OpenContentManagerAsync();
        adaptButton.Click += (_, _) => AdaptCurrentNote();
        publishButton.Click += async (_, _) => await PublishCurrentNoteAsync(publishButton, adaptButton);
        actions.Controls.Add(adaptButton);
        actions.Controls.Add(publishButton);
        actions.Controls.Add(manageButton);
        root.Controls.Add(actions, 0, 3);

        var previewGroup = new GroupBox { Text = "主题适配预览（生成的 Markdown）", Dock = DockStyle.Fill, Padding = new Padding(10) };
        previewGroup.Controls.Add(_previewBox);
        root.Controls.Add(previewGroup, 0, 4);

        _statusLabel.Text = "准备就绪。首次使用请先连接 GitHub。";
        root.Controls.Add(_statusLabel, 0, 5);
    }

    private Control BuildConnectionGroup()
    {
        var group = new GroupBox { Text = "GitHub 连接", Dock = DockStyle.Fill, Padding = new Padding(10) };
        var grid = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3 };
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 26));
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));
        grid.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        grid.Controls.Add(new Label
        {
            Text = $"目标仓库：{RepositoryName}     ·     发布分支：main",
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleLeft
        }, 0, 0);

        var tokenRow = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false, AutoScroll = true };
        tokenRow.Controls.Add(new Label { Text = "Fine-grained Token", Width = 132, Height = 28, TextAlign = ContentAlignment.MiddleLeft });
        tokenRow.Controls.Add(_tokenBox);

        var connectButton = new Button { Text = "连接 GitHub", Width = 100, Height = 28 };
        connectButton.Click += async (_, _) => await ConnectAsync(connectButton);
        tokenRow.Controls.Add(connectButton);

        var clearButton = new Button { Text = "清除凭据", Width = 82, Height = 28 };
        clearButton.Click += (_, _) => ClearSavedToken();
        tokenRow.Controls.Add(clearButton);
        grid.Controls.Add(tokenRow, 0, 1);

        var statusRow = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        statusRow.Controls.Add(_connectionStatus);
        var tokenLink = new LinkLabel { Text = "创建 GitHub Token", AutoSize = true, Margin = new Padding(18, 0, 0, 0) };
        tokenLink.LinkClicked += (_, _) => Process.Start(new System.Diagnostics.ProcessStartInfo(TokenUrl) { UseShellExecute = true });
        statusRow.Controls.Add(tokenLink);
        grid.Controls.Add(statusRow, 0, 2);

        group.Controls.Add(grid);
        return group;
    }

    private Control BuildArticleGroup()
    {
        var group = new GroupBox { Text = "笔记内容", Dock = DockStyle.Fill, Padding = new Padding(10) };
        var grid = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 4,
            RowCount = 4,
            Padding = new Padding(4)
        };
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 78));
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 55));
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 72));
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 45));
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));
        grid.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));

        grid.Controls.Add(FieldLabel("Markdown"), 0, 0);
        grid.Controls.Add(_sourceBox, 1, 0);
        grid.SetColumnSpan(_sourceBox, 2);
        var browseButton = new Button { Text = "选择 .md", Dock = DockStyle.Fill };
        browseButton.Click += (_, _) => BrowseMarkdown();
        grid.Controls.Add(browseButton, 3, 0);

        grid.Controls.Add(FieldLabel("文章标题"), 0, 1);
        grid.Controls.Add(_titleBox, 1, 1);
        grid.SetColumnSpan(_titleBox, 3);

        grid.Controls.Add(FieldLabel("知识分类"), 0, 2);
        _categoryBox.Enabled = false;
        var categoryRow = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = new Padding(0) };
        categoryRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        categoryRow.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 78));
        categoryRow.Controls.Add(_categoryBox, 0, 0);
        var refreshCategories = new Button { Text = "刷新分类", Dock = DockStyle.Fill };
        refreshCategories.Click += async (_, _) => await RefreshCategoriesAsync();
        categoryRow.Controls.Add(refreshCategories, 1, 0);
        grid.Controls.Add(categoryRow, 1, 2);
        grid.Controls.Add(FieldLabel("发布日期"), 2, 2);
        _datePicker.Value = DateTime.Today;
        grid.Controls.Add(_datePicker, 3, 2);

        grid.Controls.Add(FieldLabel("文章标签"), 0, 3);
        grid.Controls.Add(_tagsBox, 1, 3);
        grid.SetColumnSpan(_tagsBox, 3);

        group.Controls.Add(grid);
        return group;
    }

    private static Label FieldLabel(string text) => new()
    {
        Text = text,
        Dock = DockStyle.Fill,
        TextAlign = ContentAlignment.MiddleLeft
    };

    private void BrowseMarkdown()
    {
        using var dialog = new OpenFileDialog
        {
            Title = "选择 Typora 笔记",
            Filter = "Markdown 文件 (*.md)|*.md|所有文件 (*.*)|*.*",
            CheckFileExists = true
        };

        if (dialog.ShowDialog(this) != DialogResult.OK)
            return;

        _sourceBox.Text = dialog.FileName;
        _titleBox.Text = MarkdownAdapter.SuggestTitle(dialog.FileName);
        _datePicker.Value = DateTime.Today;
        GuessCategory(dialog.FileName);
        _adapted = null;
        _previewBox.Clear();
        SetStatus("已选择笔记。检查标题和分类后，点击“适配主题 / 生成预览”。");
    }

    private void GuessCategory(string filePath)
    {
        var directories = filePath.Replace('\\', '/').Split('/');
        foreach (var category in _categoryBox.Items.Cast<string>())
        {
            if (directories.Take(directories.Length - 1).Any(part => part.Equals(category, StringComparison.OrdinalIgnoreCase) ||
                part.Equals(SiteMetadata.Folder(category), StringComparison.OrdinalIgnoreCase)))
            {
                _categoryBox.SelectedItem = category;
                return;
            }
        }
    }

    private void ApplyCategories(string[] names)
    {
        var previous = _categoryBox.SelectedItem?.ToString();
        _categoryBox.Items.Clear();
        _categoryBox.Items.AddRange(names);
        var selected = names.FirstOrDefault(n => n.Equals(previous, StringComparison.OrdinalIgnoreCase));
        if (selected != null) _categoryBox.SelectedItem = selected;
        else if (names.Length > 0 && previous == null) _categoryBox.SelectedIndex = 0;
        _categoryBox.Enabled = names.Length > 0;
        _adapted = null;
        _previewBox.Clear();
    }

    private async Task RefreshCategoriesAsync()
    {
        if (!_connected || _publisher is null)
        {
            SetStatus("请先连接 GitHub，再刷新分类。");
            return;
        }
        Enabled = false;
        try
        {
            ApplyCategories(await _publisher.LoadCategoryNamesAsync());
            SetStatus("已同步 GitHub 网站分类，请确认目标分类后发布。");
        }
        catch (Exception ex)
        {
            _categoryBox.Items.Clear();
            _categoryBox.Enabled = false;
            _adapted = null;
            _previewBox.Clear();
            SetStatus("同步分类失败：" + ex.Message);
            MessageBox.Show(this, ex.Message, "同步分类失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally { Enabled = true; }
    }

    private void AdaptCurrentNote()
    {
        try
        {
            if (string.IsNullOrWhiteSpace(_sourceBox.Text))
                throw new InvalidOperationException("请先选择 Typora 导出的 Markdown 文件。");

            if (_categoryBox.SelectedItem is not string category)
                throw new InvalidOperationException("请先连接 GitHub 并选择有效的知识分类。");
            _adapted = MarkdownAdapter.Build(
                _sourceBox.Text,
                _titleBox.Text,
                category,
                _datePicker.Value.Date,
                _tagsBox.Text);

            _previewBox.Text = _adapted.Markdown;
            var warningText = _adapted.Warnings.Count == 0
                ? ""
                : $"  图片提醒：{_adapted.Warnings.Count} 项（发布前请检查）";
            SetStatus($"已适配：{_adapted.Title}  ·  {_adapted.Category}  ·  {_adapted.Assets.Count} 张本地图片{warningText}");
        }
        catch (Exception ex)
        {
            _adapted = null;
            SetStatus("适配失败：" + ex.Message);
            MessageBox.Show(this, ex.Message, "无法适配笔记", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    private async Task PublishCurrentNoteAsync(Button publishButton, Button adaptButton)
    {
        if (!_connected || _publisher is null)
        {
            MessageBox.Show(this, "请先连接 GitHub。", "尚未连接", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }

        AdaptCurrentNote();
        if (_adapted is null)
            return;

        if (_adapted.Warnings.Count > 0)
        {
            var warning = string.Join(Environment.NewLine, _adapted.Warnings);
            var answer = MessageBox.Show(
                this,
                warning + Environment.NewLine + Environment.NewLine + "仍然继续发布吗？未找到的本地图片可能无法在网页显示。",
                "图片检查提醒",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Warning);
            if (answer != DialogResult.Yes)
                return;
        }

        var confirm = MessageBox.Show(
            this,
            $"即将把以下笔记直接提交到仓库 main 分支：{Environment.NewLine}{Environment.NewLine}{_adapted.Title}{Environment.NewLine}{_adapted.Category} · {_adapted.Date:yyyy-MM-dd}{Environment.NewLine}{Environment.NewLine}GitHub Actions 随后会自动部署。继续吗？",
            "确认发布",
            MessageBoxButtons.YesNo,
            MessageBoxIcon.Question);
        if (confirm != DialogResult.Yes)
            return;

        Enabled = false;
        publishButton.Enabled = false;
        adaptButton.Enabled = false;
        Cursor = Cursors.WaitCursor;
        SetStatus("正在连接 GitHub 并上传笔记，请不要关闭程序……");

        try
        {
            var url = await _publisher.PublishAsync(_adapted);
            SetStatus("上传成功。GitHub Actions 正在构建并部署网站。");
            _previewBox.AppendText(Environment.NewLine + Environment.NewLine + "发布地址：" + url);
            try { Clipboard.SetText(url); } catch { }
            MessageBox.Show(
                this,
                "笔记已提交到 GitHub。网站正在自动更新。\n\n文章地址已复制到剪贴板：\n" + url,
                "发布成功",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
        }
        catch (Exception ex)
        {
            SetStatus("发布失败：" + ex.Message);
            MessageBox.Show(
                this,
                ex.Message + Environment.NewLine + Environment.NewLine +
                "如果提示 main 分支已更新，请重新点击发布；程序会重新读取最新版本，不会强制覆盖远端内容。",
                "发布失败",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
        }
        finally
        {
            Enabled = true;
            publishButton.Enabled = true;
            adaptButton.Enabled = true;
            Cursor = Cursors.Default;
        }
    }

    private async Task ConnectAsync(Button connectButton)
    {
        var token = _tokenBox.Text.Trim();
        if (string.IsNullOrWhiteSpace(token))
        {
            MessageBox.Show(this, "请先粘贴 Fine-grained Personal Access Token。", "需要 Token", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }

        Enabled = false;
        connectButton.Enabled = false;
        SetStatus("正在验证 GitHub 凭据……");
        try
        {
            var candidate = new GithubPublisher(token);
            string login;
            string[] names;
            try
            {
                login = await candidate.ValidateAsync();
                names = await candidate.LoadCategoryNamesAsync();
                SaveToken(token);
            }
            catch { candidate.Dispose(); throw; }
            _publisher?.Dispose();
            _publisher = candidate;
            ApplyCategories(names);
            _connected = true;
            _connectionStatus.Text = "已连接：" + login;
            _connectionStatus.ForeColor = Color.DarkGreen;
            SetStatus("GitHub 连接成功。Token 已使用 Windows 当前用户 DPAPI 加密保存在本机。");
        }
        catch (Exception ex)
        {
            _connected = false;
            _publisher?.Dispose();
            _publisher = null;
            _categoryBox.Items.Clear();
            _categoryBox.Enabled = false;
            _adapted = null;
            _previewBox.Clear();
            _connectionStatus.Text = "连接失败";
            _connectionStatus.ForeColor = Color.DarkRed;
            SetStatus("连接失败：" + ex.Message);
            MessageBox.Show(this, ex.Message, "GitHub 连接失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally
        {
            Enabled = true;
            connectButton.Enabled = true;
        }
    }

    private void LoadSavedToken()
    {
        try
        {
            if (!File.Exists(TokenFilePath))
                return;

            var encrypted = File.ReadAllBytes(TokenFilePath);
            var tokenBytes = ProtectedData.Unprotect(encrypted, null, DataProtectionScope.CurrentUser);
            _tokenBox.Text = Encoding.UTF8.GetString(tokenBytes);
            _connectionStatus.Text = "检测到本机已保存的 Token，请点击连接验证";
        }
        catch
        {
            _connectionStatus.Text = "本机凭据无法读取，请重新创建 Token";
        }
    }

    private void SaveToken(string token)
    {
        var folder = Path.GetDirectoryName(TokenFilePath)!;
        Directory.CreateDirectory(folder);
        var encrypted = ProtectedData.Protect(
            Encoding.UTF8.GetBytes(token),
            null,
            DataProtectionScope.CurrentUser);
        File.WriteAllBytes(TokenFilePath, encrypted);
    }

    private void ClearSavedToken()
    {
        try
        {
            if (File.Exists(TokenFilePath))
                File.Delete(TokenFilePath);
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, ex.Message, "清除失败", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }

        _tokenBox.Clear();
        _publisher?.Dispose();
        _publisher = null;
        _connected = false;
        _categoryBox.Items.Clear();
        _categoryBox.Enabled = false;
        _adapted = null;
        _previewBox.Clear();
        _connectionStatus.Text = "尚未连接 GitHub";
        _connectionStatus.ForeColor = SystemColors.ControlText;
        SetStatus("已清除本机保存的 Token。");
    }

    private async Task OpenContentManagerAsync()
    {
        if (!_connected || string.IsNullOrWhiteSpace(_tokenBox.Text))
        {
            MessageBox.Show(this, "请先连接 GitHub，再管理网站内容。", "尚未连接", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }
        using var manager = new ContentManagerForm(_tokenBox.Text.Trim());
        manager.ShowDialog(this);
        await RefreshCategoriesAsync();
    }

    private void SetStatus(string message) => _statusLabel.Text = message;
}
