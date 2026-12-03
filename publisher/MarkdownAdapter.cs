using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace YuanJinxuanPublisher;

public sealed class NoteAsset
{
    public string Name { get; init; } = "";
    public byte[] Bytes { get; init; } = Array.Empty<byte>();
}

public sealed class AdaptedNote
{
    public string Title { get; init; } = "";
    public string Category { get; init; } = "";
    public DateTime Date { get; init; }
    public string Slug { get; set; } = "";
    public string Markdown { get; init; } = "";
    public List<NoteAsset> Assets { get; init; } = new();
    public List<string> Warnings { get; init; } = new();
}

public static class MarkdownAdapter
{
    private static readonly Regex FrontMatterRegex = new(
        @"\A\uFEFF?---\s*\r?\n(?<yaml>[\s\S]*?)\r?\n---\s*(?:\r?\n|$)",
        RegexOptions.Compiled);

    private static readonly Regex ImageRegex = new(
        @"!\[(?<alt>[^\]]*)\]\((?<target><[^>]+>|[^)\s]+)(?<tail>[^)]*)\)",
        RegexOptions.Compiled);

    public static string SuggestTitle(string filePath)
    {
        if (!File.Exists(filePath))
            return "";

        var raw = File.ReadAllText(filePath, Encoding.UTF8);
        var front = FrontMatterRegex.Match(raw);
        if (front.Success)
        {
            var titleMatch = Regex.Match(
                front.Groups["yaml"].Value,
                @"(?m)^\s*title:\s*(?<value>.+?)\s*$");
            if (titleMatch.Success)
                return Unquote(titleMatch.Groups["value"].Value.Trim());
            raw = raw[front.Length..];
        }

        var heading = Regex.Match(raw, @"(?m)^\s*#\s+(?<value>.+?)\s*$");
        if (heading.Success)
            return heading.Groups["value"].Value.Trim();

        return Path.GetFileNameWithoutExtension(filePath);
    }

    public static AdaptedNote Build(
        string sourcePath,
        string title,
        string category,
        DateTime date,
        string tagsText)
    {
        if (!File.Exists(sourcePath))
            throw new FileNotFoundException("找不到所选 Markdown 文件。", sourcePath);

        title = title.Trim();
        if (string.IsNullOrWhiteSpace(title))
            throw new InvalidOperationException("请填写文章标题。");

        var raw = File.ReadAllText(sourcePath, Encoding.UTF8);
        var front = FrontMatterRegex.Match(raw);
        var body = front.Success ? raw[front.Length..] : raw;
        body = RemoveDuplicateTitleHeading(body, title);

        var assets = new List<NoteAsset>();
        var warnings = new List<string>();
        var sourceDirectory = Path.GetDirectoryName(Path.GetFullPath(sourcePath))!;
        var copiedPaths = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var usedNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        body = ImageRegex.Replace(body, match =>
        {
            var rawTarget = match.Groups["target"].Value.Trim();
            var wrapped = rawTarget.StartsWith("<", StringComparison.Ordinal) &&
                          rawTarget.EndsWith(">", StringComparison.Ordinal);
            var target = wrapped ? rawTarget[1..^1] : rawTarget;

            if (target.StartsWith("http://", StringComparison.OrdinalIgnoreCase) ||
                target.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ||
                target.StartsWith("data:", StringComparison.OrdinalIgnoreCase) ||
                target.StartsWith("//", StringComparison.Ordinal))
                return match.Value;

            string localPath;
            try
            {
                localPath = ResolveLocalPath(target, sourceDirectory);
            }
            catch (Exception ex)
            {
                warnings.Add($"无法解析图片路径“{target}”：{ex.Message}");
                return match.Value;
            }

            if (!File.Exists(localPath))
            {
                warnings.Add($"未找到图片“{target}”。请确认图片文件与 Markdown 文件的相对位置。");
                return match.Value;
            }

            if (!copiedPaths.TryGetValue(localPath, out var assetName))
            {
                assetName = MakeUniqueAssetName(Path.GetFileName(localPath), usedNames);
                var bytes = File.ReadAllBytes(localPath);
                if (bytes.Length > 20 * 1024 * 1024)
                {
                    warnings.Add($"图片“{Path.GetFileName(localPath)}”超过 20 MB，未自动加入发布包。");
                    return match.Value;
                }

                copiedPaths[localPath] = assetName;
                assets.Add(new NoteAsset { Name = assetName, Bytes = bytes });
            }

            var alt = match.Groups["alt"].Value;
            var tail = match.Groups["tail"].Value;
            return $"![{alt}](images/{Uri.EscapeDataString(assetName)}{tail})";
        });

        var tagList = tagsText
            .Split(new[] { ',', ';', '，', '；' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var frontMatter = new StringBuilder();
        frontMatter.AppendLine("---");
        frontMatter.AppendLine($"title: {JsonSerializer.Serialize(title)}");
        frontMatter.AppendLine($"date: {date:yyyy-MM-dd}");
        frontMatter.AppendLine("categories:");
        frontMatter.AppendLine($"  - {JsonSerializer.Serialize(category)}");
        if (tagList.Count > 0)
        {
            frontMatter.AppendLine("tags:");
            foreach (var tag in tagList)
                frontMatter.AppendLine($"  - {JsonSerializer.Serialize(tag)}");
        }
        frontMatter.AppendLine("draft: false");
        frontMatter.AppendLine("---");
        frontMatter.AppendLine();

        var markdown = frontMatter + body.TrimStart('\r', '\n');
        if (!markdown.EndsWith("\n", StringComparison.Ordinal))
            markdown += "\n";

        return new AdaptedNote
        {
            Title = title,
            Category = category,
            Date = date.Date,
            Slug = MakeSlug(title),
            Markdown = markdown,
            Assets = assets,
            Warnings = warnings
        };
    }

    private static string RemoveDuplicateTitleHeading(string body, string title)
    {
        var lines = body.Replace("\r\n", "\n").Replace('\r', '\n').Split('\n').ToList();
        for (var i = 0; i < lines.Count; i++)
        {
            if (string.IsNullOrWhiteSpace(lines[i]))
                continue;

            var match = Regex.Match(lines[i], @"^\s*#\s+(?<heading>.+?)\s*#*\s*$");
            if (match.Success && string.Equals(match.Groups["heading"].Value.Trim(), title.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                lines.RemoveAt(i);
                while (i < lines.Count && string.IsNullOrWhiteSpace(lines[i]))
                    lines.RemoveAt(i);
            }
            break;
        }
        return string.Join(Environment.NewLine, lines);
    }

    private static string ResolveLocalPath(string target, string sourceDirectory)
    {
        var decoded = Uri.UnescapeDataString(target);
        if (decoded.StartsWith("file:", StringComparison.OrdinalIgnoreCase) &&
            Uri.TryCreate(decoded, UriKind.Absolute, out var fileUri))
            return Path.GetFullPath(fileUri.LocalPath);

        decoded = decoded.Replace('/', Path.DirectorySeparatorChar);
        if (Path.IsPathRooted(decoded) || Regex.IsMatch(decoded, @"^[A-Za-z]:[\\/]", RegexOptions.CultureInvariant))
            return Path.GetFullPath(decoded);

        return Path.GetFullPath(Path.Combine(sourceDirectory, decoded));
    }

    private static string MakeUniqueAssetName(string originalName, HashSet<string> usedNames)
    {
        var safe = Path.GetFileName(originalName);
        foreach (var invalid in Path.GetInvalidFileNameChars())
            safe = safe.Replace(invalid, '-');
        safe = Regex.Replace(safe, @"\s+", "-");
        if (string.IsNullOrWhiteSpace(safe))
            safe = "image";

        var stem = Path.GetFileNameWithoutExtension(safe);
        var extension = Path.GetExtension(safe);
        var candidate = safe;
        var index = 2;
        while (!usedNames.Add(candidate))
            candidate = $"{stem}-{index++}{extension}";
        return candidate;
    }

    private static string MakeSlug(string title)
    {
        var normalized = title.Normalize(NormalizationForm.FormKC).ToLowerInvariant();
        var builder = new StringBuilder();
        var previousDash = false;

        foreach (var ch in normalized)
        {
            if (char.IsLetterOrDigit(ch))
            {
                builder.Append(ch);
                previousDash = false;
            }
            else if (!previousDash && builder.Length > 0)
            {
                builder.Append('-');
                previousDash = true;
            }

            if (builder.Length >= 70)
                break;
        }

        var slug = builder.ToString().Trim('-');
        return string.IsNullOrWhiteSpace(slug) ? "note" : slug;
    }

    private static string Unquote(string value)
    {
        value = value.Trim();
        if (value.Length >= 2 &&
            ((value.StartsWith("\"", StringComparison.Ordinal) && value.EndsWith("\"", StringComparison.Ordinal)) ||
             (value.StartsWith("'", StringComparison.Ordinal) && value.EndsWith("'", StringComparison.Ordinal))))
            return value[1..^1];
        return value;
    }
}
