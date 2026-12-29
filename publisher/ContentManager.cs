using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace YuanJinxuanPublisher;

public sealed record ManagedNote(string Title, string Category, string Date, string Slug, string Path, string Markdown)
{
    public override string ToString() => Title;
}
public sealed record ManagedCategory(string Name, int Count)
{
    public override string ToString() => $"{Name} ({Count})";
}

public sealed class ContentManager : IDisposable
{
    private const string Owner = "jxyuan666";
    private const string Repo = "jxyuan666.github.io";
    private const string Api = "https://api.github.com";
    private readonly HttpClient http;

    public ContentManager(string token) : this(token, new HttpClient { Timeout = TimeSpan.FromMinutes(3) }) { }
    internal ContentManager(string token, HttpClient client)
    {
        http = client;
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        http.DefaultRequestHeaders.UserAgent.ParseAdd("YuanJinxuanPublisher/0.2.1");
        http.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
        http.DefaultRequestHeaders.Add("X-GitHub-Api-Version", "2022-11-28");
    }

    private sealed record Snapshot(string Head, string Tree, Dictionary<string, string> Files, string Config, string[] Names);

    private async Task<JsonDocument> Req(HttpMethod method, string path, object? body = null)
    {
        using var req = new HttpRequestMessage(method, Api + path);
        if (body != null) req.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");
        using var res = await http.SendAsync(req);
        var txt = await res.Content.ReadAsStringAsync();
        if (!res.IsSuccessStatusCode) throw new Exception($"GitHub API {(int)res.StatusCode}: {txt}");
        return JsonDocument.Parse(txt);
    }

    private async Task<(string head, string tree)> Head()
    {
        using var r = await Req(HttpMethod.Get, $"/repos/{Owner}/{Repo}/git/ref/heads/main");
        var h = r.RootElement.GetProperty("object").GetProperty("sha").GetString()!;
        using var c = await Req(HttpMethod.Get, $"/repos/{Owner}/{Repo}/git/commits/{h}");
        return (h, c.RootElement.GetProperty("tree").GetProperty("sha").GetString()!);
    }

    private async Task<string> BlobText(string sha)
    {
        using var r = await Req(HttpMethod.Get, $"/repos/{Owner}/{Repo}/git/blobs/{sha}");
        return Encoding.UTF8.GetString(Convert.FromBase64String(r.RootElement.GetProperty("content").GetString()!));
    }

    private async Task<string> Blob(byte[] bytes)
    {
        using var r = await Req(HttpMethod.Post, $"/repos/{Owner}/{Repo}/git/blobs", new { content = Convert.ToBase64String(bytes), encoding = "base64" });
        return r.RootElement.GetProperty("sha").GetString()!;
    }

    private async Task<Snapshot> ReadSnapshot()
    {
        var (head, tree) = await Head();
        using var t = await Req(HttpMethod.Get, $"/repos/{Owner}/{Repo}/git/trees/{tree}?recursive=1");
        if (t.RootElement.TryGetProperty("truncated", out var truncated) && truncated.GetBoolean())
            throw new Exception("仓库文件列表不完整，请勿修改内容。");
        var files = t.RootElement.GetProperty("tree").EnumerateArray().Where(x => x.GetProperty("type").GetString() == "blob")
            .ToDictionary(x => x.GetProperty("path").GetString()!, x => x.GetProperty("sha").GetString()!, StringComparer.Ordinal);
        var cfg = await BlobText(files["hugo.toml"]);
        return new Snapshot(head, tree, files, cfg, SiteMetadata.CategoryNames(cfg));
    }

    private static object Put(string path, string sha) => new { path, mode = "100644", type = "blob", sha };
    private static object Del(string path) => new { path, mode = "100644", type = "blob", sha = (string?)null };
    private async Task<object> PutText(string path, string value) => Put(path, await Blob(Encoding.UTF8.GetBytes(value)));

    private async Task Commit(string message, List<object> changes, Snapshot snapshot)
    {
        if (changes.Count == 0) return;
        var (head, _) = await Head();
        if (head != snapshot.Head) throw new Exception("仓库已被其他操作更新，请刷新列表后重试。");
        using var t = await Req(HttpMethod.Post, $"/repos/{Owner}/{Repo}/git/trees", new { base_tree = snapshot.Tree, tree = changes });
        var newTree = t.RootElement.GetProperty("sha").GetString()!;
        using var c = await Req(HttpMethod.Post, $"/repos/{Owner}/{Repo}/git/commits", new { message, tree = newTree, parents = new[] { snapshot.Head } });
        var commit = c.RootElement.GetProperty("sha").GetString()!;
        using var u = await Req(HttpMethod.Patch, $"/repos/{Owner}/{Repo}/git/refs/heads/main", new { sha = commit, force = false });
    }

    public async Task<string[]> LoadCategoryNames() => (await ReadSnapshot()).Names;

    private async Task<List<ManagedNote>> ReadNotes(Snapshot snapshot)
    {
        var notes = new List<ManagedNote>();
        foreach (var f in snapshot.Files.Where(x => Regex.IsMatch(x.Key, @"^content/notes/[^/]+/[^/]+/index\.md$")))
        {
            var parts = f.Key.Split('/');
            var md = await BlobText(f.Value);
            try
            {
                var meta = SiteMetadata.Read(md, parts[3]);
                var cat = meta.categories.FirstOrDefault() ?? snapshot.Names.FirstOrDefault(n => SiteMetadata.Folder(n) == parts[2]) ?? parts[2];
                notes.Add(new ManagedNote(meta.title, cat, meta.date, parts[3], f.Key, md));
            }
            catch (Exception ex) { throw new Exception($"无法读取文章 {f.Key}：{ex.Message}", ex); }
        }
        return notes.OrderBy(x => x.Category).ThenBy(x => x.Title).ToList();
    }

    public async Task<(List<ManagedCategory> categories, List<ManagedNote> notes)> Load()
    {
        var snapshot = await ReadSnapshot();
        var notes = await ReadNotes(snapshot);
        return (snapshot.Names.Select(n => new ManagedCategory(n, notes.Count(x => x.Category == n))).ToList(), notes);
    }

    public async Task<string> PublishNote(AdaptedNote note)
    {
        var snapshot = await ReadSnapshot();
        var category = SiteMetadata.RequireCategory(snapshot.Names, note.Category);
        var folder = SiteMetadata.Folder(category);
        var baseSlug = note.Slug;
        var slug = baseSlug;
        for (var suffix = 2; snapshot.Files.Keys.Any(p => p.StartsWith($"content/notes/{folder}/{slug}/", StringComparison.OrdinalIgnoreCase)); suffix++)
        {
            if (suffix > 100) throw new InvalidOperationException("无法为这篇笔记分配唯一目录名。");
            slug = $"{baseSlug}-{suffix}";
        }
        var prefix = $"content/notes/{folder}/{slug}";
        var markdown = SiteMetadata.SetCategory(note.Markdown, category);
        var changes = new List<object> { await PutText(prefix + "/index.md", markdown) };
        foreach (var asset in note.Assets)
            changes.Add(Put(prefix + "/images/" + asset.Name, await Blob(asset.Bytes)));
        await Commit("Publish note: " + note.Title, changes, snapshot);
        note.Slug = slug;
        return $"https://jxyuan666.github.io/notes/{Uri.EscapeDataString(folder)}/{Uri.EscapeDataString(slug)}/";
    }

    public async Task AddCategory(string name)
    {
        name = ValidateName(name);
        var s = await ReadSnapshot();
        if (s.Names.Contains(name, StringComparer.OrdinalIgnoreCase)) throw new Exception("分类已存在。");
        await Commit("Add category: " + name, new() { await PutText("hugo.toml", SiteMetadata.SetCategories(s.Config, s.Names.Append(name))) }, s);
    }

    public async Task RenameCategory(string oldName, string newName)
    {
        newName = ValidateName(newName);
        var s = await ReadSnapshot();
        oldName = SiteMetadata.RequireCategory(s.Names, oldName);
        if (oldName == newName) return;
        if (s.Names.Any(x => x != oldName && x.Equals(newName, StringComparison.OrdinalIgnoreCase))) throw new Exception("新分类名称已存在。");
        var notes = await ReadNotes(s);
        var changes = new List<object> { await PutText("hugo.toml", SiteMetadata.SetCategories(s.Config, s.Names.Select(x => x == oldName ? newName : x))) };
        foreach (var n in notes.Where(n => n.Category == oldName))
            changes.Add(await PutText(n.Path, SiteMetadata.SetCategory(n.Markdown, newName)));
        await Commit($"Rename category: {oldName} -> {newName}", changes, s);
    }

    public async Task DeleteCategory(string name, string target)
    {
        var s = await ReadSnapshot();
        name = SiteMetadata.RequireCategory(s.Names, name);
        target = SiteMetadata.RequireCategory(s.Names, target);
        if (s.Names.Length < 2) throw new Exception("至少保留一个分类。");
        if (name == target) throw new Exception("请选择不同的有效目标分类。");
        var notes = await ReadNotes(s);
        var changes = new List<object> { await PutText("hugo.toml", SiteMetadata.SetCategories(s.Config, s.Names.Where(x => x != name))) };
        foreach (var n in notes.Where(n => n.Category == name))
            changes.Add(await PutText(n.Path, SiteMetadata.SetCategory(n.Markdown, target)));
        await Commit($"Delete category: {name}; move notes to {target}", changes, s);
    }

    private async Task<string> CurrentNote(ManagedNote note, Snapshot snapshot)
    {
        if (!snapshot.Files.TryGetValue(note.Path, out var sha)) throw new Exception("笔记已移动或删除，请刷新列表。");
        var current = await BlobText(sha);
        if (current != note.Markdown) throw new Exception("笔记已被其他操作更新，请刷新列表后重试。");
        return current;
    }

    public async Task RenameNote(ManagedNote note, string title)
    {
        title = ValidateName(title);
        var s = await ReadSnapshot();
        var current = await CurrentNote(note, s);
        var updated = SiteMetadata.SetTitle(current, title);
        if (updated != current) await Commit($"Rename note: {note.Title} -> {title}", new() { await PutText(note.Path, updated) }, s);
    }

    public async Task MoveNote(ManagedNote note, string category)
    {
        var s = await ReadSnapshot();
        category = SiteMetadata.RequireCategory(s.Names, category);
        var current = await CurrentNote(note, s);
        var updated = SiteMetadata.SetCategory(current, category);
        // Hugo groups articles by front matter. Keep the bundle location and URL
        // stable so every relative image and existing external link still works.
        if (updated != current) await Commit($"Move note: {note.Title} -> {category}", new() { await PutText(note.Path, updated) }, s);
    }

    public async Task UpdateNote(ManagedNote note, string markdown)
    {
        var s = await ReadSnapshot();
        var current = await CurrentNote(note, s);
        var meta = SiteMetadata.Read(markdown, note.Slug);
        if (meta.categories.Length == 0) throw new Exception("请保留至少一个有效的 categories 分类。");
        foreach (var category in meta.categories)
            if (!s.Names.Contains(category, StringComparer.Ordinal)) throw new Exception("分类不存在或大小写与网站配置不一致：" + category);
        if (markdown != current) await Commit($"Update note: {note.Title}", new() { await PutText(note.Path, markdown) }, s);
    }

    public async Task DeleteNote(ManagedNote note)
    {
        var s = await ReadSnapshot();
        await CurrentNote(note, s);
        var prefix = note.Path[..^"index.md".Length];
        var files = s.Files.Keys.Where(p => p.StartsWith(prefix, StringComparison.Ordinal)).ToList();
        await Commit("Delete note: " + note.Title, files.Select(Del).ToList(), s);
    }

    public void Dispose() => http.Dispose();

    private static string ValidateName(string name)
    {
        name = (name ?? "").Trim();
        if (name.Length == 0 || name.Length > 80 || name.Contains('/') || name.Contains('\\') || name.Any(char.IsControl))
            throw new Exception("名称不能为空，不能超过 80 个字符，也不能包含斜杠或控制字符。");
        return name;
    }
}
