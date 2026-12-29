using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Encodings.Web;
using System.Text.RegularExpressions;

namespace YuanJinxuanPublisher;

// The publisher writes single-line TOML arrays and YAML front matter. Never run
// metadata edits against the article body; fail closed on unsupported syntax.
internal static class SiteMetadata
{
    private static readonly JsonSerializerOptions Quotes = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    private static readonly Regex Front = new(@"\A\uFEFF?---[ \t]*\r?\n(?<yaml>[\s\S]*?)^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)", RegexOptions.Multiline);
    private static readonly Regex Params = new(@"(?m)^\[params\][ \t]*(?:#[^\r\n]*)?\r?\n(?<body>[\s\S]*?)(?=^\[|\z)");
    private static readonly Regex CategoryLine = new(@"(?m)^[ \t]*categories[ \t]*=[ \t]*(?<array>\[[^\r\n]*\])[ \t]*(?:#[^\r\n]*)?(?=\r?$)");
    private static readonly Regex ListItem = new(@"\G[ \t]*(?<value>""(?:\\.|[^""\\])*""|'(?:''|[^'])*'|[^,\[\]\r\n]+?)[ \t]*(?:,|$)");
    private static readonly Regex DashLine = new(@"\G[ \t]*-[ \t]+(?<value>[^\r\n]*)(?:\r?\n|$)");

    internal static string Quote(string value) => JsonSerializer.Serialize(value, Quotes);

    private static string Scalar(string value)
    {
        value = value.Trim();
        if (value.StartsWith('"')) return JsonSerializer.Deserialize<string>(value) ?? "";
        if (value.StartsWith('\'') && value.EndsWith('\'')) return value[1..^1].Replace("''", "'");
        if (value.StartsWith('|') || value.StartsWith('>') || value.StartsWith('[') || value.StartsWith('{'))
            throw new InvalidOperationException("不支持该多行或复杂元数据格式，请使用普通字符串。");
        return Regex.Replace(value, @"[ \t]+#.*$", "").Trim();
    }

    private static string[] ArrayValues(string value)
    {
        value = value.Trim();
        if (!value.StartsWith('[') || !value.EndsWith(']')) throw new InvalidOperationException("分类必须使用字符串列表。");
        var inner = value[1..^1];
        var names = new List<string>();
        var i = 0;
        while (i < inner.Length && !string.IsNullOrWhiteSpace(inner[i..]))
        {
            var m = ListItem.Match(inner, i);
            if (!m.Success || m.Index != i || m.Length == 0) throw new InvalidOperationException("无法解析分类列表。");
            var name = Scalar(m.Groups["value"].Value);
            if (name.Length == 0) throw new InvalidOperationException("分类名不能为空。");
            names.Add(name);
            i += m.Length;
        }
        return names.ToArray();
    }

    private static Group ConfigArray(string config)
    {
        var section = Params.Match(config);
        if (!section.Success) throw new InvalidOperationException("hugo.toml 缺少 [params]。");
        var body = section.Groups["body"];
        var matches = CategoryLine.Matches(config, body.Index).Cast<Match>().TakeWhile(m => m.Index < body.Index + body.Length).ToArray();
        if (matches.Length != 1) throw new InvalidOperationException("hugo.toml 缺少唯一的 params.categories 单行列表。");
        return matches[0].Groups["array"];
    }

    internal static string[] CategoryNames(string config)
    {
        var names = ArrayValues(ConfigArray(config).Value);
        if (names.Length == 0 || names.Distinct(StringComparer.OrdinalIgnoreCase).Count() != names.Length)
            throw new InvalidOperationException("网站必须至少有一个分类，且分类名不能重复。");
        return names;
    }

    internal static string SetCategories(string config, IEnumerable<string> names)
    {
        var field = ConfigArray(config);
        var result = config[..field.Index] + "[" + string.Join(", ", names.Select(Quote)) + "]" + config[(field.Index + field.Length)..];
        CategoryNames(result);
        return result;
    }

    internal static string RequireCategory(IEnumerable<string> names, string category) =>
        names.FirstOrDefault(n => n.Equals(category, StringComparison.OrdinalIgnoreCase))
        ?? throw new InvalidOperationException("目标分类不存在或已删除，请刷新分类后重试。");

    internal static string Folder(string category)
    {
        var s = Regex.Replace(category.Normalize(NormalizationForm.FormKC).ToLowerInvariant(), @"[^a-z0-9]+", "-").Trim('-');
        return s.Length == 0 ? "category-" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(category))).ToLowerInvariant()[..8] : s;
    }

    private static Group Header(string markdown)
    {
        var m = Front.Match(markdown);
        if (!m.Success) throw new InvalidOperationException("Markdown 缺少完整的 YAML Front Matter（开头和结束的 ---）。");
        return m.Groups["yaml"];
    }

    private static Match? Field(string yaml, string key)
    {
        var fields = Regex.Matches(yaml, @"(?m)^" + Regex.Escape(key) + @"[ \t]*:[ \t]*(?<value>[^\r\n]*)(?:\r?\n|$)");
        if (fields.Count > 1) throw new InvalidOperationException("重复的元数据字段：" + key);
        return fields.Count == 1 ? fields[0] : null;
    }

    private static (int start, int length, string[] names) Categories(string yaml)
    {
        var field = Field(yaml, "categories");
        if (field is null) return (yaml.Length, 0, Array.Empty<string>());
        var value = field.Groups["value"].Value.Trim();
        var end = field.Index + field.Length;
        var names = new List<string>();
        if (value.Length > 0 && !value.StartsWith('#')) names.AddRange(ArrayValues(value));
        else
        {
            while (end < yaml.Length)
            {
                var item = DashLine.Match(yaml, end);
                if (!item.Success || item.Index != end) break;
                var name = Scalar(item.Groups["value"].Value);
                if (name.Length == 0) throw new InvalidOperationException("分类名称不能为空。");
                names.Add(name);
                end += item.Length;
            }
        }
        // A second indented/list continuation would be ambiguous. Do not overwrite it.
        var tail = yaml[end..];
        if (Regex.IsMatch(tail, @"\A(?:[ \t]*(?:#[^\r\n]*)?\r?\n)*(?:[ \t]+[^ \t\r\n#]|-[ \t]+)"))
            throw new InvalidOperationException("不支持复杂的 categories 元数据，请改为单行数组或连续的 YAML 列表。");
        return (field.Index, end - field.Index, names.ToArray());
    }

    internal static (string title, string date, string[] categories) Read(string markdown, string fallback)
    {
        var yaml = Header(markdown).Value;
        var title = Field(yaml, "title") is Match t ? Scalar(t.Groups["value"].Value) : fallback;
        var date = Field(yaml, "date") is Match d ? Scalar(d.Groups["value"].Value) : "";
        return (title.Length == 0 ? fallback : title, date, Categories(yaml).names);
    }

    internal static string SetCategory(string markdown, string category)
    {
        var header = Header(markdown);
        var (start, length, _) = Categories(header.Value);
        var newline = markdown.Contains("\r\n", StringComparison.Ordinal) ? "\r\n" : "\n";
        var index = header.Index + start;
        var result = markdown[..index] + "categories:" + newline + "  - " + Quote(category) + newline + markdown[(index + length)..];
        // Verify that the front matter remains readable and the category is exact.
        if (!Read(result, "").categories.SequenceEqual(new[] { category })) throw new InvalidOperationException("分类写入验证失败。");
        return result;
    }

    internal static string SetTitle(string markdown, string title)
    {
        var header = Header(markdown);
        var field = Field(header.Value, "title") ?? throw new InvalidOperationException("笔记缺少 title 元数据。");
        var value = field.Groups["value"];
        Scalar(value.Value); // reject unsupported multi-line title styles
        var index = header.Index + value.Index;
        return markdown[..index] + Quote(title) + markdown[(index + value.Length)..];
    }
}
