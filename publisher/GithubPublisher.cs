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
    private readonly ContentManager _content;

    public GithubPublisher(string token)
    {
        _content = new ContentManager(token);
        _client = new HttpClient
        {
            Timeout = TimeSpan.FromMinutes(3)
        };
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        _client.DefaultRequestHeaders.UserAgent.ParseAdd("YuanJinxuanPublisher/0.2.1");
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

    public Task<string[]> LoadCategoryNamesAsync() => _content.LoadCategoryNames();

    public Task<string> PublishAsync(AdaptedNote note) => _content.PublishNote(note);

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

    public void Dispose()
    {
        _content.Dispose();
        _client.Dispose();
    }
}
