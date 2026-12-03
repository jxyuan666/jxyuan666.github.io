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

public sealed record ManagedNote(string Title, string Category, string Date, string Slug, string Path, string Markdown);
public sealed record ManagedCategory(string Name, string Folder, int Count);

public sealed class ContentManager
{
    private const string Owner = "jxyuan666";
    private const string Repo = "jxyuan666.github.io";
    private const string Api = "https://api.github.com";
    private readonly HttpClient http = new();

    public ContentManager(string token)
    {
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        http.DefaultRequestHeaders.UserAgent.ParseAdd("YuanJinxuanPublisher/0.2.0");
        http.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
        http.DefaultRequestHeaders.Add("X-GitHub-Api-Version", "2022-11-28");
    }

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
        var b = Regex.Replace(r.RootElement.GetProperty("content").GetString()!, @"\s+", "");
        return Encoding.UTF8.GetString(Convert.FromBase64String(b));
    }

    private async Task<string> Blob(byte[] bytes)
    {
        using var r = await Req(HttpMethod.Post, $"/repos/{Owner}/{Repo}/git/blobs", new { content = Convert.ToBase64String(bytes), encoding = "base64" });
        return r.RootElement.GetProperty("sha").GetString()!;
    }

    private static object Put(string path, string sha) => new { path, mode = "100644", type = "blob", sha };
    private static object Del(string path) => new { path, mode = "100644", type = "blob", sha = (string?)null };

    private async Task Commit(string message, List<object> changes, string? expectedHead = null)
    {
        var (head, tree) = await Head();
        if (expectedHead != null && head != expectedHead) throw new Exception("仓库已被其他操作更新，请刷新列表后重试。");
        using var t = await Req(HttpMethod.Post, $"/repos/{Owner}/{Repo}/git/trees", new { base_tree = tree, tree = changes });
        var newTree = t.RootElement.GetProperty("sha").GetString()!;
        using var c = await Req(HttpMethod.Post, $"/repos/{Owner}/{Repo}/git/commits", new { message, tree = newTree, parents = new[] { head } });
        var commit = c.RootElement.GetProperty("sha").GetString()!;
        using var u = await Req(HttpMethod.Patch, $"/repos/{Owner}/{Repo}/git/refs/heads/main", new { sha = commit, force = false });
    }

    private static string[] CategoryNames(string cfg)
    {
        var m = Regex.Match(cfg, @"(?m)^\s*categories\s*=\s*\[(?<x>[^\]]*)\]");
        if (!m.Success) throw new Exception("hugo.toml 缺少 params.categories。");
        return Regex.Matches(m.Groups["x"].Value, "\"(?:\\\\.|[^\"\\\\])*\"")
            .Select(x => JsonSerializer.Deserialize<string>(x.Value)!).ToArray();
    }

    private static string SetCategories(string cfg, IEnumerable<string> names)
    {
        var line = "categories = [" + string.Join(", ", names.Select(JsonSerializer.Serialize)) + "]";
        return Regex.Replace(cfg, @"(?m)^(\s*)categories\s*=\s*\[[^\]\r\n]*\]", m => m.Groups[1].Value + line, 1);
    }

    private static string Folder(string category)
    {
        var s = Regex.Replace(category.Normalize(NormalizationForm.FormKC).ToLowerInvariant(), @"[^a-z0-9]+", "-").Trim('-');
        if (s.Length == 0) s = "category-" + Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes(category))).ToLowerInvariant()[..8];
        return s;
    }

    private static (string title, string date, string[] categories) Meta(string md, string fallback)
    {
        var fm = Regex.Match(md, @"\A\uFEFF?---\s*\r?\n(?<y>[\s\S]*?)\r?\n---");
        var y = fm.Success ? fm.Groups["y"].Value : "";
        var title = Regex.Match(y, @"(?m)^title:\s*(.+)$").Groups[1].Value.Trim().Trim('"', ''');
        var date = Regex.Match(y, @"(?m)^date:\s*(.+)$").Groups[1].Value.Trim().Trim('"', ''');
        var cats = Regex.Match(y, @"(?ms)^categories:\s*\r?\n(?<v>(?:\s+-.*\r?\n?)*)").Groups["v"].Value;
        var names = Regex.Matches(cats, @"(?m)^\s+-\s*(.+)$").Select(x => x.Groups[1].Value.Trim().Trim('"', ''')).ToArray();
        return (title.Length == 0 ? fallback : title, date.Length == 0 ? "" : date, names);
    }

    public async Task<(List<ManagedCategory> categories, List<ManagedNote> notes)> Load()
    {
        var (head, treeSha) = await Head();
        using var t = await Req(HttpMethod.Get, $"/repos/{Owner}/{Repo}/git/trees/{treeSha}?recursive=1");
        var files = t.RootElement.GetProperty("tree").EnumerateArray().Where(x => x.GetProperty("type").GetString() == "blob")
            .Select(x => (path:x.GetProperty("path").GetString()!, sha:x.GetProperty("sha").GetString()!)).ToList();
        var cfg = files.First(x => x.path == "hugo.toml");
        var names = CategoryNames(await BlobText(cfg.sha));
        var notes = new List<ManagedNote>();
        foreach (var f in files.Where(x => Regex.IsMatch(x.path, @"^content/notes/[^/]+/[^/]+/index\.md$")))
        {
            var parts = f.path.Split('/');
            var slug = parts[3];
            var md = await BlobText(f.sha);
            var meta = Meta(md, slug);
            var cat = meta.categories.FirstOrDefault() ?? names.FirstOrDefault(n => Folder(n) == parts[2]) ?? parts[2];
            notes.Add(new ManagedNote(meta.title, cat, meta.date, slug, f.path, md));
        }
        var cats = names.Select(n => new ManagedCategory(n, Folder(n), notes.Count(x => x.Category == n))).ToList();
        return (cats, notes.OrderBy(x => x.Category).ThenBy(x => x.Title).ToList());
    }

    public async Task AddCategory(string name)
    {
        name = name.Trim();
        if (name.Length == 0 || name.Contains('/') || name.Contains('\\')) throw new Exception("分类名称无效。");
        var (cats, _) = await Load();
        if (cats.Any(x => x.Name.Equals(name, StringComparison.OrdinalIgnoreCase))) throw new Exception("分类已存在。");
        var (head, _) = await Head();
        var cfg = await Req(HttpMethod.Get, $"/repos/{Owner}/{Repo}/contents/hugo.toml?ref=main");
        var text = Encoding.UTF8.GetString(Convert.FromBase64String(Regex.Replace(cfg.RootElement.GetProperty("content").GetString()!, @"\s+", "")));
        var sha = await Blob(Encoding.UTF8.GetBytes(SetCategories(text, cats.Select(x => x.Name).Append(name))));
        await Commit("Add category: " + name, new() { Put("hugo.toml", sha) }, head);
    }

    public async Task RenameCategory(string oldName, string newName)
    {
        newName = newName.Trim();
        if (newName.Length == 0 || newName.Contains('/') || newName.Contains('\\')) throw new Exception("分类名称无效。");
        var (cats, notes) = await Load();
        if (!cats.Any(x => x.Name == oldName)) throw new Exception("分类不存在。");
        if (cats.Any(x => x.Name == newName)) throw new Exception("新分类名称已存在。");
        var (head, _) = await Head();
        var cfg = await Req(HttpMethod.Get, $"/repos/{Owner}/{Repo}/contents/hugo.toml?ref=main");
        var text = Encoding.UTF8.GetString(Convert.FromBase64String(Regex.Replace(cfg.RootElement.GetProperty("content").GetString()!, @"\s+", "")));
        var changes = new List<object>();
        changes.Add(Put("hugo.toml", await Blob(Encoding.UTF8.GetBytes(SetCategories(text, cats.Select(x => x.Name == oldName ? newName : x.Name))))));
        foreach (var n in notes.Where(x => x.Category == oldName))
        {
            var newPath = $"content/notes/{Folder(newName)}/{n.Slug}/index.md";
            var updated = Regex.Replace(n.Markdown, @"(?m)^title:.*$", "title: " + JsonSerializer.Serialize(n.Title));
            updated = Regex.Replace(updated, @"(?ms)^categories:\s*\r?\n(?:\s+-.*\r?\n?)*", "categories:\n  - " + JsonSerializer.Serialize(newName) + "\n");
            changes.Add(Put(newPath, await Blob(Encoding.UTF8.GetBytes(updated))));
            changes.Add(Del(n.Path));
        }
        await Commit($"Rename category: {oldName} -> {newName}", changes, head);
    }

    public async Task DeleteCategory(string name, string target)
    {
        var (cats, notes) = await Load();
        if (cats.Count < 2) throw new Exception("至少保留一个分类。");
        if (name == target || !cats.Any(x => x.Name == target)) throw new Exception("请选择不同的有效目标分类。");
        var (head, _) = await Head();
        var cfg = await Req(HttpMethod.Get, $"/repos/{Owner}/{Repo}/contents/hugo.toml?ref=main");
        var text = Encoding.UTF8.GetString(Convert.FromBase64String(Regex.Replace(cfg.RootElement.GetProperty("content").GetString()!, @"\s+", "")));
        var changes = new List<object> { Put("hugo.toml", await Blob(Encoding.UTF8.GetBytes(SetCategories(text, cats.Where(x => x.Name != name).Select(x => x.Name))))) };
        foreach (var n in notes.Where(x => x.Category == name))
        {
            var newPath = $"content/notes/{Folder(target)}/{n.Slug}/index.md";
            var updated = Regex.Replace(n.Markdown, @"(?ms)^categories:\s*\r?\n(?:\s+-.*\r?\n?)*", "categories:\n  - " + JsonSerializer.Serialize(target) + "\n");
            changes.Add(Put(newPath, await Blob(Encoding.UTF8.GetBytes(updated))));
            changes.Add(Del(n.Path));
        }
        await Commit($"Delete category: {name}; move notes to {target}", changes, head);
    }

    public async Task RenameNote(ManagedNote note, string title)
    {
        title = title.Trim();
        if (title.Length == 0) throw new Exception("标题不能为空。");
        var (head, _) = await Head();
        var updated = Regex.Replace(note.Markdown, @"(?m)^title:.*$", "title: " + JsonSerializer.Serialize(title));
        var slug = Folder(title);
        var path = $"content/notes/{Folder(note.Category)}/{slug}/index.md";
        if (path != note.Path)
        {
            var exists = (await Load()).notes.Any(x => x.Path == path);
            if (exists) throw new Exception("同名目录已存在。");
        }
        var sha = await Blob(Encoding.UTF8.GetBytes(updated));
        var changes = new List<object> { Put(path, sha) };
        if (path != note.Path) changes.Add(Del(note.Path));
        await Commit($"Rename note: {note.Title} -> {title}", changes, head);
    }

    public async Task MoveNote(ManagedNote note, string category)
    {
        var (cats, _) = await Load();
        if (!cats.Any(x => x.Name == category)) throw new Exception("目标分类不存在。");
        var (head, _) = await Head();
        var updated = Regex.Replace(note.Markdown, @"(?ms)^categories:\s*\r?\n(?:\s+-.*\r?\n?)*", "categories:\n  - " + JsonSerializer.Serialize(category) + "\n");
        var path = $"content/notes/{Folder(category)}/{note.Slug}/index.md";
        var sha = await Blob(Encoding.UTF8.GetBytes(updated));
        await Commit($"Move note: {note.Title} -> {category}", new() { Put(path, sha), Del(note.Path) }, head);
    }

    public async Task DeleteNote(ManagedNote note)
    {
        var (head, tree) = await Head();
        using var t = await Req(HttpMethod.Get, $"/repos/{Owner}/{Repo}/git/trees/{tree}?recursive=1");
        var prefix = note.Path[..^"index.md".Length];
        var files = t.RootElement.GetProperty("tree").EnumerateArray()
            .Where(x => x.GetProperty("type").GetString() == "blob" && x.GetProperty("path").GetString()!.StartsWith(prefix))
            .Select(x => x.GetProperty("path").GetString()!).ToList();
        await Commit("Delete note: " + note.Title, files.Select(Del).Cast<object>().ToList(), head);
    }
}
