using System;
using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace YuanJinxuanPublisher;

public sealed class ContentManagerForm : Form
{
    private readonly string token;
    private readonly ContentManager manager;
    private readonly ListBox categories = new() { Dock = DockStyle.Fill };
    private readonly ListBox notes = new() { Dock = DockStyle.Fill };
    private readonly TextBox markdown = new() { Dock = DockStyle.Fill, Multiline = true, ScrollBars = ScrollBars.Both, WordWrap = false, Font = new Font("Consolas", 9F) };
    private readonly TextBox title = new() { Dock = DockStyle.Fill };
    private readonly ComboBox targetCategory = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 180 };
    private readonly Label status = new() { Dock = DockStyle.Bottom, Height = 28, TextAlign = ContentAlignment.MiddleLeft };
    private System.Collections.Generic.List<ManagedCategory> loadedCategories = new();
    private System.Collections.Generic.List<ManagedNote> loadedNotes = new();
    private ManagedNote? selectedNote;

    public ContentManagerForm(string githubToken)
    {
        token = githubToken;
        manager = new ContentManager(token);
        Text = "Yuan Jinxuan · 内容管理";
        StartPosition = FormStartPosition.CenterParent;
        Size = new Size(1180, 780);
        MinimumSize = new Size(950, 650);
        Font = new Font("Segoe UI", 9F);
        BuildUi();
        Shown += async (_, _) => await RunAction(RefreshData);
        FormClosed += (_, _) => manager.Dispose();
    }

    private void BuildUi()
    {
        var root = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 2, Padding = new Padding(12) };
        root.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 280));
        root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        root.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        root.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));
        Controls.Add(root);

        var left = new TableLayoutPanel { Dock = DockStyle.Fill, RowCount = 3, ColumnCount = 1 };
        left.RowStyles.Add(new RowStyle(SizeType.Absolute, 34));
        left.RowStyles.Add(new RowStyle(SizeType.Percent, 38));
        left.RowStyles.Add(new RowStyle(SizeType.Percent, 62));
        var catButtons = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        catButtons.Controls.Add(Button("新增分类", async () => await AddCategory()));
        catButtons.Controls.Add(Button("重命名", async () => await RenameCategory()));
        catButtons.Controls.Add(Button("删除分类", async () => await DeleteCategory()));
        left.Controls.Add(catButtons, 0, 0);
        left.Controls.Add(Group("知识分类", categories), 0, 1);
        left.Controls.Add(Group("笔记列表", notes), 0, 2);
        root.Controls.Add(left, 0, 0);

        var right = new TableLayoutPanel { Dock = DockStyle.Fill, RowCount = 3, ColumnCount = 1 };
        right.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));
        right.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));
        right.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var noteActions = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        noteActions.Controls.Add(Button("新增笔记", async () => await AddNote()));
        noteActions.Controls.Add(Button("重命名笔记", async () => await RenameNote()));
        noteActions.Controls.Add(Button("删除笔记", async () => await DeleteNote()));
        noteActions.Controls.Add(Button("刷新", async () => await RefreshData()));
        noteActions.Controls.Add(Button("全部笔记", () => { categories.ClearSelected(); FilterNotes(); return Task.CompletedTask; }));
        right.Controls.Add(noteActions, 0, 0);

        var moveRow = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        moveRow.Controls.Add(new Label { Text = "移动到分类：", AutoSize = true, Padding = new Padding(0, 7, 0, 0) });
        moveRow.Controls.Add(targetCategory);
        moveRow.Controls.Add(Button("移动笔记", async () => await MoveNote()));
        moveRow.Controls.Add(Button("从 .md 替换正文", async () => await ReplaceFromFile()));
        moveRow.Controls.Add(Button("保存正文修改", async () => await SaveMarkdown()));
        right.Controls.Add(moveRow, 0, 1);

        var editorGroup = new GroupBox { Text = "笔记 Markdown 正文（保留 Front Matter）", Dock = DockStyle.Fill, Padding = new Padding(8) };
        editorGroup.Controls.Add(markdown);
        right.Controls.Add(editorGroup, 0, 2);
        root.Controls.Add(right, 1, 0);
        root.Controls.Add(status, 0, 1);
        root.SetColumnSpan(status, 2);

        categories.SelectedIndexChanged += (_, _) => FilterNotes();
        notes.SelectedIndexChanged += (_, _) => SelectNote();
    }

    private static Control Group(string name, Control child)
    {
        var group = new GroupBox { Text = name, Dock = DockStyle.Fill, Padding = new Padding(6) };
        group.Controls.Add(child);
        return group;
    }

    private Button Button(string text, Func<Task> action)
    {
        var button = new Button { Text = text, AutoSize = true, Height = 30, Margin = new Padding(2) };
        button.Click += async (_, _) => await RunAction(action);
        return button;
    }

    private async Task RunAction(Func<Task> action)
    {
        Enabled = false;
        try { await action(); }
        catch (Exception ex) { SetStatus("操作失败：" + ex.Message); MessageBox.Show(this, ex.Message, "操作失败", MessageBoxButtons.OK, MessageBoxIcon.Error); }
        finally { Enabled = true; }
    }

    private async Task RefreshData() => await RefreshData(null);

    private async Task RefreshData(string? preferredCategory)
    {
        var previous = preferredCategory ?? (categories.SelectedItem as ManagedCategory)?.Name;
        var previousPath = selectedNote?.Path;
        SetStatus("正在从 GitHub 读取网站内容……");
        var data = await manager.Load();
        loadedCategories = data.categories;
        loadedNotes = data.notes;
        categories.Items.Clear();
        foreach (var c in loadedCategories) categories.Items.Add(c);
        targetCategory.Items.Clear();
        foreach (var c in loadedCategories) targetCategory.Items.Add(c.Name);
        if (targetCategory.Items.Count > 0) targetCategory.SelectedIndex = 0;
        var preferred = loadedCategories.FirstOrDefault(c => c.Name == previous);
        if (preferred != null) categories.SelectedItem = preferred;
        else if (categories.Items.Count > 0) categories.SelectedIndex = 0;
        FilterNotes();
        var note = notes.Items.Cast<ManagedNote>().FirstOrDefault(n => n.Path == previousPath);
        if (note != null) notes.SelectedItem = note;
        SetStatus($"已加载 {loadedCategories.Count} 个分类、{loadedNotes.Count} 篇笔记。所有变更会直接提交到 main 并触发网站部署。");
    }

    private void FilterNotes()
    {
        var selected = categories.SelectedItem as ManagedCategory;
        notes.Items.Clear();
        foreach (var n in loadedNotes.Where(n => selected == null || n.Category == selected.Name))
            notes.Items.Add(n);
    }

    private void SelectNote()
    {
        selectedNote = notes.SelectedItem as ManagedNote;
        if (selectedNote == null) { markdown.Clear(); title.Clear(); return; }
        markdown.Text = selectedNote.Markdown;
        title.Text = selectedNote.Title;
        var index = targetCategory.Items.IndexOf(selectedNote.Category);
        if (index >= 0) targetCategory.SelectedIndex = index;
        SetStatus($"{selectedNote.Category} / {selectedNote.Slug}  ·  {selectedNote.Date}");
    }

    private async Task AddCategory()
    {
        var name = Ask("新增知识分类", "分类名称：");
        if (name == null) return;
        await manager.AddCategory(name);
        await RefreshData(name);
    }

    private async Task RenameCategory()
    {
        if (categories.SelectedItem is not ManagedCategory c) throw new Exception("请先选择分类。");
        var name = Ask("重命名分类", "新分类名称：", c.Name);
        if (name == null) return;
        if (MessageBox.Show($"将分类“{c.Name}”改名为“{name}”，该分类下笔记的分类元数据也会同步更新。继续？", "确认重命名", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
        await manager.RenameCategory(c.Name, name);
        await RefreshData(name);
    }

    private async Task DeleteCategory()
    {
        if (categories.SelectedItem is not ManagedCategory c) throw new Exception("请先选择分类。");
        var targets = loadedCategories.Where(x => x.Name != c.Name).Select(x => x.Name).ToArray();
        if (targets.Length == 0) throw new Exception("至少保留一个分类。");
        var target = Choose("将分类中的笔记移动到", targets);
        if (target == null) return;
        if (MessageBox.Show($"删除分类“{c.Name}”？其中 {c.Count} 篇笔记会移动到“{target}”，不会删除文章正文。", "确认删除分类", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
        await manager.DeleteCategory(c.Name, target);
        await RefreshData(target);
    }

    private async Task AddNote()
    {
        if (loadedCategories.Count == 0) throw new Exception("请先创建知识分类。");
        var category = categories.SelectedItem as ManagedCategory ?? loadedCategories[0];
        using var dialog = new OpenFileDialog { Filter = "Markdown (*.md)|*.md", Title = "选择要新增的 Typora 笔记", CheckFileExists = true };
        if (dialog.ShowDialog(this) != DialogResult.OK) return;
        var titleValue = MarkdownAdapter.SuggestTitle(dialog.FileName);
        var date = DateTime.Today;
        var adapted = MarkdownAdapter.Build(dialog.FileName, titleValue, category.Name, date, "");
        if (adapted.Warnings.Count > 0) throw new Exception("图片路径检查失败：" + Environment.NewLine + string.Join(Environment.NewLine, adapted.Warnings));
        await manager.PublishNote(adapted);
        await RefreshData(category.Name);
    }

    private async Task RenameNote()
    {
        if (selectedNote == null) throw new Exception("请先选择笔记。");
        var newTitle = Ask("重命名笔记", "新标题：", selectedNote.Title);
        if (newTitle == null) return;
        if (MessageBox.Show($"将“{selectedNote.Title}”重命名为“{newTitle}”？", "确认重命名", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
        await manager.RenameNote(selectedNote, newTitle);
        await RefreshData();
    }

    private async Task DeleteNote()
    {
        if (selectedNote == null) throw new Exception("请先选择笔记。");
        if (MessageBox.Show($"确定永久删除“{selectedNote.Title}”及其文章图片？此操作会提交到 GitHub。", "确认删除笔记", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) return;
        await manager.DeleteNote(selectedNote);
        await RefreshData();
    }

    private async Task MoveNote()
    {
        if (selectedNote == null) throw new Exception("请先选择笔记。");
        if (targetCategory.SelectedItem is not string category) throw new Exception("请选择目标分类。");
        if (category == selectedNote.Category) return;
        await manager.MoveNote(selectedNote, category);
        await RefreshData(category);
        SetStatus("已移动到 " + category + "；正文和图片保持不变，网站正在部署。");
    }

    private async Task SaveMarkdown()
    {
        if (selectedNote == null) throw new Exception("请先选择笔记。");
        if (MessageBox.Show("将编辑器中的完整 Markdown 正文覆盖 GitHub 上的当前笔记？", "确认保存", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
        await manager.UpdateNote(selectedNote, markdown.Text);
        await RefreshData();
    }

    private async Task ReplaceFromFile()
    {
        if (selectedNote == null) throw new Exception("请先选择笔记。");
        using var dialog = new OpenFileDialog { Filter = "Markdown (*.md)|*.md", Title = "选择新的 Markdown 正文", CheckFileExists = true };
        if (dialog.ShowDialog(this) != DialogResult.OK) return;
        var body = System.IO.File.ReadAllText(dialog.FileName, System.Text.Encoding.UTF8);
        var adapted = MarkdownAdapter.Build(dialog.FileName, selectedNote.Title, selectedNote.Category, DateTime.TryParse(selectedNote.Date, out var d) ? d : DateTime.Today, "");
        if (adapted.Warnings.Count > 0) throw new Exception("图片路径检查失败：" + string.Join(Environment.NewLine, adapted.Warnings));
        await manager.UpdateNote(selectedNote, adapted.Markdown);
        await RefreshData();
    }

    private static string? Ask(string caption, string prompt, string initial = "")
    {
        using var form = new Form { Text = caption, StartPosition = FormStartPosition.CenterParent, Size = new Size(420, 150), FormBorderStyle = FormBorderStyle.FixedDialog, MinimizeBox = false, MaximizeBox = false };
        var label = new Label { Text = prompt, Left = 12, Top = 14, Width = 380 };
        var box = new TextBox { Text = initial, Left = 12, Top = 42, Width = 380 };
        var ok = new Button { Text = "确定", DialogResult = DialogResult.OK, Left = 230, Top = 76, Width = 75 };
        var cancel = new Button { Text = "取消", DialogResult = DialogResult.Cancel, Left = 315, Top = 76, Width = 75 };
        form.Controls.AddRange(new Control[] { label, box, ok, cancel });
        form.AcceptButton = ok; form.CancelButton = cancel;
        return form.ShowDialog() == DialogResult.OK ? box.Text.Trim() : null;
    }

    private static string? Choose(string prompt, string[] choices)
    {
        using var form = new Form { Text = prompt, StartPosition = FormStartPosition.CenterParent, Size = new Size(360, 150), FormBorderStyle = FormBorderStyle.FixedDialog };
        var combo = new ComboBox { Left = 12, Top = 15, Width = 320, DropDownStyle = ComboBoxStyle.DropDownList };
        combo.Items.AddRange(choices); combo.SelectedIndex = 0;
        var ok = new Button { Text = "确定", DialogResult = DialogResult.OK, Left = 170, Top = 55, Width = 75 };
        var cancel = new Button { Text = "取消", DialogResult = DialogResult.Cancel, Left = 255, Top = 55, Width = 75 };
        form.Controls.AddRange(new Control[] { combo, ok, cancel });
        form.AcceptButton = ok; form.CancelButton = cancel;
        return form.ShowDialog() == DialogResult.OK ? combo.SelectedItem?.ToString() : null;
    }

    private void SetStatus(string text) => status.Text = text;
}
