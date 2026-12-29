using System.Net;
using System.Text;
using System.Text.Json;
using YuanJinxuanPublisher;

static void Check(bool condition, string name)
{
    if (!condition) throw new Exception("Regression failed: " + name);
    Console.WriteLine("PASS: " + name);
}

const string cfg = "baseURL = \"https://example.test/\"\n[params]\n  categories = [\"VASP\", \"Mathematics\"]\n[other]\n  categories = [\"untouched\"]\n";
const string article = "---\r\ntitle: \"\\u5B9E\\u9A8C\"\r\ndate: 2026-12-29\r\ncategories:\r\n  - \"VASP\"\r\ntags:\r\n  - \"DFT\"\r\ndraft: false\r\n---\r\n\r\n# 正文\r\n![image](images/a.png)\r\n```yaml\r\ncategories:\r\n  - body\r\ntitle: body\r\n```\r\n";
var changed = SiteMetadata.SetCategory(article, "Machine");
Check(changed == article.Replace("  - \"VASP\"", "  - \"Machine\""), "move preserves every other byte, including body, tags and CRLF");
Check(SiteMetadata.Read(changed, "fallback").title == "实验", "Unicode title decoded");
Check(SiteMetadata.Read(changed, "fallback").categories.SequenceEqual(new[]{"Machine"}), "category read stops before tags");
var inline = article.Replace("categories:\r\n  - \"VASP\"", "categories: [\"VASP\", 'Other']");
Check(SiteMetadata.Read(inline, "").categories.SequenceEqual(new[]{"VASP", "Other"}), "inline category lists");
Check(SiteMetadata.SetCategory(inline, "Nutrition") == article.Replace("  - \"VASP\"", "  - \"Nutrition\""), "inline category move preserves body");
var renamed = SiteMetadata.SetTitle(article, "Title $1 中文");
Check(renamed.Contains("title: \"Title $1 中文\"") && renamed.EndsWith("title: body\r\n```\r\n"), "title rename does not touch code blocks");
var noCat = article.Replace("categories:\r\n  - \"VASP\"\r\n", "");
Check(SiteMetadata.Read(SiteMetadata.SetCategory(noCat, "Machine"), "").categories.Single() == "Machine", "insert missing category in front matter");
try { SiteMetadata.SetCategory("---\ntitle: broken\n", "Machine"); throw new Exception("Accepted truncated front matter"); }
catch (InvalidOperationException) { Console.WriteLine("PASS: malformed front matter rejected"); }
var newCfg = SiteMetadata.SetCategories(cfg, new[]{"VASP", "Nutrition", "Machine"});
Check(newCfg.Contains("[other]\n  categories = [\"untouched\"]"), "other TOML section untouched");
Check(SiteMetadata.CategoryNames(newCfg).SequenceEqual(new[]{"VASP", "Nutrition", "Machine"}), "dynamic config categories");

var api = new FakeGitHub(cfg, article);
using var manager = new ContentManager("fake", new HttpClient(api));
await manager.AddCategory("Nutrition");
await manager.AddCategory("Machine");
await manager.DeleteCategory("Mathematics", "Nutrition");
Check((await manager.LoadCategoryNames()).SequenceEqual(new[]{"VASP", "Nutrition", "Machine"}), "add/delete categories from live config");
var notes = await manager.Load();
var vasp = notes.notes.Single();
await manager.MoveNote(vasp, "machine");
Check(api.TextAt(FakeGitHub.NotePath) == changed, "move writes safe markdown to existing bundle");
Check(api.Files.ContainsKey(FakeGitHub.AssetPath), "move preserves image blob");
Check((await manager.Load()).notes.Single().Category == "Machine", "moved note visible in new category");
await manager.RenameCategory("Machine", "Machine Learning");
Check(api.TextAt(FakeGitHub.NotePath) == article.Replace("  - \"VASP\"", "  - \"Machine Learning\""), "category rename preserves body");
await manager.DeleteCategory("Machine Learning", "Nutrition");
Check((await manager.Load()).notes.Single().Category == "Nutrition", "category deletion moves articles without content loss");
await manager.AddCategory("Machine");
var newNote = new AdaptedNote { Title = "新笔记", Slug = "新笔记", Category = "machine", Markdown = article, Assets = new(){new NoteAsset {Name="a.png", Bytes=new byte[]{1,2,3}}} };
await manager.PublishNote(newNote);
Check(api.Files.ContainsKey("content/notes/machine/新笔记/index.md") && api.Files.ContainsKey("content/notes/machine/新笔记/images/a.png"), "publish to new Machine category with image");
Check(SiteMetadata.Read(api.TextAt("content/notes/machine/新笔记/index.md"), "").categories.Single() == "Machine", "canonical category casing for homepage");
await manager.PublishNote(newNote);
Check(api.Files.ContainsKey("content/notes/machine/新笔记-2/index.md"), "duplicate article does not overwrite original");
try { await manager.MoveNote(vasp, "Machine"); throw new Exception("Stale note accepted"); }
catch (Exception ex) when (ex.Message.Contains("更新")) { Console.WriteLine("PASS: stale note rejected"); }
Console.WriteLine("All publisher regressions passed.");

sealed class FakeGitHub : HttpMessageHandler
{
    internal const string NotePath = "content/notes/vasp/article/index.md";
    internal const string AssetPath = "content/notes/vasp/article/images/a.png";
    private readonly Dictionary<string, string> blobs = new();
    internal Dictionary<string, string> Files { get; private set; } = new();
    private Dictionary<string, string>? pending;
    private int serial;
    private string head = "head0";
    internal FakeGitHub(string cfg, string article)
    {
        Files["hugo.toml"] = AddBlob(Convert.ToBase64String(Encoding.UTF8.GetBytes(cfg)));
        Files[NotePath] = AddBlob(Convert.ToBase64String(Encoding.UTF8.GetBytes(article)));
        Files[AssetPath] = AddBlob("AQID");
    }
    internal string TextAt(string path) => Encoding.UTF8.GetString(Convert.FromBase64String(blobs[Files[path]]));
    private string AddBlob(string base64) { var sha = "blob" + ++serial; blobs[sha] = base64; return sha; }
    private static HttpResponseMessage Json(object value) => new(HttpStatusCode.OK) { Content = new StringContent(JsonSerializer.Serialize(value), Encoding.UTF8, "application/json") };
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage req, CancellationToken ct)
    {
        var path = req.RequestUri!.AbsolutePath;
        if (req.Method == HttpMethod.Get)
        {
            if (path.EndsWith("/git/ref/heads/main")) return Json(new { @object = new { sha = head } });
            if (path.Contains("/git/commits/")) return Json(new { tree = new { sha = "tree" + head } });
            if (path.Contains("/git/trees/")) return Json(new { truncated = false, tree = Files.Select(f => new { path = f.Key, sha=f.Value, type="blob" }) });
            if (path.Contains("/git/blobs/")) return Json(new { content = blobs[path.Split('/').Last()] });
        }
        using var payload = JsonDocument.Parse(await req.Content!.ReadAsStringAsync(ct));
        var body = payload.RootElement;
        if (path.EndsWith("/git/blobs")) return Json(new { sha = AddBlob(body.GetProperty("content").GetString()!) });
        if (path.EndsWith("/git/trees"))
        {
            pending = new Dictionary<string, string>(Files);
            foreach (var e in body.GetProperty("tree").EnumerateArray())
            {
                var name = e.GetProperty("path").GetString()!;
                var sha = e.GetProperty("sha").GetString();
                if (sha == null) pending.Remove(name); else pending[name] = sha;
            }
            return Json(new { sha = "pendingTree" });
        }
        if (path.EndsWith("/git/commits")) return Json(new { sha = "head" + ++serial });
        if (path.EndsWith("/git/refs/heads/main") && req.Method == HttpMethod.Patch)
        {
            Files = pending!; head = body.GetProperty("sha").GetString()!;
            return Json(new { @object = new { sha = head } });
        }
        throw new Exception("Unexpected API: " + req.Method + " " + path);
    }
}
