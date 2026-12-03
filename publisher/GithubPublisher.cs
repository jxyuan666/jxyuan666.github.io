using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;

namespace YuanJinxuanPublisher;

public sealed class GithubPublisher : IDisposable
{
    private const string Owner = "jxyuan666";
    private const string Repository = "jxyuan666.github.io";
    private const string Branch = "main";
    private const string ApiRoot = "https://api.github.com";

    private readonly HttpClient _client;

    public GithubPublisher(string token)
    {
        _client = new HttpClient
        {
            Timeout = TimeSpan.FromMinutes(3)
        };
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        _client.DefaultRequestHeaders.UserAgent.ParseAdd("YuanJinxuanPublisher/0.1.0");
        _client.DefaultRequestHeaders.Accept.Add(
            new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
        _client.DefaultRequestHeaders.Add("X-GitHub-Api-Version", "2022-11-28");
    }

    public async Task<string> ValidateAsync()
    {
        using var user = await SendJsonAsync(HttpMethod.Get, "/user");
        using var repo = await SendJsonAsync(HttpMethod.Get, $"/repos/{Owner}/{Repository}");

        var login = user.RootElement.TryGetProperty("login", out var loginElement)
            ? loginElement.GetString() ?? "GitHub 用户"
            : "GitHub 用户";

        var defaultBranch = repo.RootElement.TryGetProperty("default_branch", out var branchElement)
            ? branchElement.GetString()
            : Branch;

        if (!string.Equals(defaultBranch, Branch, StringComparison.Ordinal))
            throw new InvalidOperationException($"仓库默认分支当前为“{defaultBranch}”，发布器预期使用 main。请先检查仓库设置。");

        if (repo.RootElement.TryGetProperty("permissions", out var permissions) &&
            permissions.TryGetProperty("push", out var canPush) &&
            canPush.ValueKind == JsonValueKind.False)
            throw new InvalidOperationException("当前 Token 没有该仓库的写入权限。请授予 Contents: Read and write。");

        return login;
    }

    public async Task<string> PublishAsync(AdaptedNote note)
    {
        var categoryFolder = CategoryFolder(note.Category);
        var slug = note.Slug;

        for (var suffix = 2; await FilePathExistsAsync($"content/notes/{categoryFolder}/{slug}/index.md"); suffix++)
        {
            slug = $"{note.Slug}-{suffix}";
            if (suffix > 100)
                throw new InvalidOperationException("无法为这篇笔记分配唯一目录名。");
        }
        note.Slug = slug;

        using var reference = await SendJsonAsync(HttpMethod.Get, $"/repos/{Owner}/{Repository}/git/ref/heads/{Branch}");
        var parentSha = reference.RootElement.GetProperty("object").GetProperty("sha").GetString()
            ?? throw new InvalidOperationException("无法读取 main 分支的最新提交。");

        using var parentCommit = await SendJsonAsync(HttpMethod.Get, $"/repos/{Owner}/{Repository}/git/commits/{parentSha}");
        var baseTreeSha = parentCommit.RootElement.GetProperty("tree").GetProperty("sha").GetString()
            ?? throw new InvalidOperationException("无法读取仓库 Git tree。");

        var entries = new List<object>();
        var notePath = $"content/notes/{categoryFolder}/{slug}/index.md";
        var noteBlob = await CreateBlobAsync(Encoding.UTF8.GetBytes(note.Markdown));
        entries.Add(new { path = notePath, mode = "100644", type = "blob", sha = noteBlob });

        foreach (var asset in note.Assets)
        {
            var assetBlob = await CreateBlobAsync(asset.Bytes);
            entries.Add(new
            {
                path = $"content/notes/{categoryFolder}/{slug}/images/{asset.Name}",
                mode = "100644",
                type = "blob",
                sha = assetBlob
            });
        }

        using var tree = await SendJsonAsync(
            HttpMethod.Post,
            $"/repos/{Owner}/{Repository}/git/trees",
            new { base_tree = baseTreeSha, tree = entries });

        var newTreeSha = tree.RootElement.GetProperty("sha").GetString()
            ?? throw new InvalidOperationException("GitHub 没有返回新 tree 的 SHA。");

        using var commit = await SendJsonAsync(
            HttpMethod.Post,
            $"/repos/{Owner}/{Repository}/git/commits",
            new
            {
                message = $"Publish note: {note.Title}",
                tree = newTreeSha,
                parents = new[] { parentSha }
            });

        var newCommitSha = commit.RootElement.GetProperty("sha").GetString()
            ?? throw new InvalidOperationException("GitHub 没有返回新 commit 的 SHA。");

        using var updatedRef = await SendJsonAsync(
            HttpMethod.Patch,
            $"/repos/{Owner}/{Repository}/git/refs/heads/{Branch}",
            new { sha = newCommitSha, force = false });

        return $"https://jxyuan666.github.io/notes/{Uri.EscapeDataString(slug)}/";
    }

    private async Task<string> CreateBlobAsync(byte[] bytes)
    {
        using var blob = await SendJsonAsync(
            HttpMethod.Post,
            $"/repos/{Owner}/{Repository}/git/blobs",
            new
            {
                content = Convert.ToBase64String(bytes),
                encoding = "base64"
            });

        return blob.RootElement.GetProperty("sha").GetString()
            ?? throw new InvalidOperationException("GitHub 没有返回文件 Blob SHA。");
    }

    private async Task<bool> FilePathExistsAsync(string path)
    {
        var escaped = string.Join("/", path.Split('/').Select(Uri.EscapeDataString));
        using var request = new HttpRequestMessage(
            HttpMethod.Get,
            $"{ApiRoot}/repos/{Owner}/{Repository}/contents/{escaped}?ref={Branch}");

        using var response = await _client.SendAsync(request);
        if (response.StatusCode == HttpStatusCode.NotFound)
            return false;

        var responseText = await response.Content.ReadAsStringAsync();
        if (!response.IsSuccessStatusCode)
            throw new InvalidOperationException($"检查文章路径失败：{(int)response.StatusCode} {responseText}");

        return true;
    }

    private async Task<JsonDocument> SendJsonAsync(HttpMethod method, string path, object? body = null)
    {
        using var request = new HttpRequestMessage(method, ApiRoot + path);
        if (body is not null)
        {
            var json = JsonSerializer.Serialize(body);
            request.Content = new StringContent(json, Encoding.UTF8, "application/json");
        }

        using var response = await _client.SendAsync(request);
        var responseText = await response.Content.ReadAsStringAsync();

        if (!response.IsSuccessStatusCode)
        {
            var detail = responseText;
            try
            {
                using var error = JsonDocument.Parse(responseText);
                if (error.RootElement.TryGetProperty("message", out var message))
                    detail = message.GetString() ?? responseText;
            }
            catch
            {
                // Keep the original response text if it is not JSON.
            }

            throw new InvalidOperationException(
                $"GitHub API 请求失败（HTTP {(int)response.StatusCode}）：{detail}");
        }

        return JsonDocument.Parse(string.IsNullOrWhiteSpace(responseText) ? "{}" : responseText);
    }

    private static string CategoryFolder(string category) => category switch
    {
        "VASP" => "vasp",
        "Python" => "python",
        "Linux" => "linux",
        "Physics" => "physics",
        "Mathematics" => "mathematics",
        _ => throw new InvalidOperationException("未知知识分类。")
    };

    public void Dispose() => _client.Dispose();
}
