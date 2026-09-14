/*!
 * markdown.js —— 轻量 Markdown 渲染器（零依赖）
 * 支持：标题、粗体/斜体/删除线、行内代码、围栏代码块、缩进代码块、引用、
 *       有序/无序/嵌套列表、任务列表、表格、分割线、链接、图片、自动链接、
 *       原始 HTML 透传、脚注式硬换行、$...$ / $$...$$ 数学公式占位。
 * 对外接口： window.MiniMark.render(src, options) -> { html, toc }
 */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* 工具                                                                */
  /* ------------------------------------------------------------------ */

  var HTML_ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) { return HTML_ESCAPE[c]; });
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/\n/g, ' ');
  }

  var SAFE_URL = /^(https?:|mailto:|tel:|ftp:|#|\/|\.\/|\.\.\/|[^a-z0-9+.-]|[a-z0-9+.-]+[^a-z0-9+.:-])/i;

  function safeUrl(url) {
    var u = String(url || '').trim();
    if (/^\s*javascript:/i.test(u) || /^\s*data:text\/html/i.test(u) || /^\s*vbscript:/i.test(u)) {
      return '#';
    }
    return u;
  }

  /* 标题 -> 锚点 id */
  function slugify(text, used) {
    var base = String(text)
      .toLowerCase()
      .replace(/<[^>]*>/g, '')
      .replace(/[`*_~\[\](){}#!]/g, '')
      .trim()
      .replace(/[\s\u3000]+/g, '-')
      .replace(/[^\w\u3400-\u9fff-]+/g, '')
      .replace(/-{2,}/g, '-')
      .replace(/^-|-$/g, '');
    if (!base) base = 'section';
    var id = base, n = 2;
    while (used[id]) { id = base + '-' + n++; }
    used[id] = true;
    return id;
  }

  /* ------------------------------------------------------------------ */
  /* 行内解析                                                            */
  /* ------------------------------------------------------------------ */

  var ESCAPABLE = /[\\`*_{}\[\]()#+\-.!~$<>|]/;

  function findClosing(text, start, marker, allowSpace) {
    var i = start;
    while (i < text.length) {
      var idx = text.indexOf(marker, i);
      if (idx === -1) return -1;
      if (idx > start) {
        var inner = text.slice(start, idx);
        if (!allowSpace && /^\s|\s$/.test(inner)) { i = idx + 1; continue; }
        if (inner.length) return idx;
      }
      i = idx + 1;
    }
    return -1;
  }

  function isWordChar(ch) { return !!ch && /[\w\u3400-\u9fff]/.test(ch); }

  function parseInline(text, ctx) {
    var out = '';
    var i = 0, n = text.length;

    while (i < n) {
      var c = text[i];

      /* 硬换行占位符 */
      if (c === '\u0000') { out += '<br>'; i++; continue; }

      /* 反斜杠转义 */
      if (c === '\\' && i + 1 < n && ESCAPABLE.test(text[i + 1])) {
        out += escapeHtml(text[i + 1]); i += 2; continue;
      }

      /* 行内代码 */
      if (c === '`') {
        var ticks = /^`+/.exec(text.slice(i))[0];
        var close = text.indexOf(ticks, i + ticks.length);
        if (close !== -1) {
          var code = text.slice(i + ticks.length, close);
          if (code.length && !/^`|`$/.test(code)) {
            if (/^\s|\s$/.test(code) && /\S/.test(code)) code = code.trim();
            out += '<code class="md-code-inline">' + escapeHtml(code) + '</code>';
            i = close + ticks.length; continue;
          }
        }
        out += escapeHtml(ticks); i += ticks.length; continue;
      }

      /* 图片 */
      if (c === '!' && text[i + 1] === '[') {
        var img = matchLink(text, i + 1);
        if (img) {
          var src = ctx.resolveUrl ? ctx.resolveUrl(img.href) : img.href;
          out += '<img src="' + escapeAttr(safeUrl(src)) + '" alt="' + escapeAttr(img.text.replace(/[*_`]/g, '')) + '"' +
            (img.title ? ' title="' + escapeAttr(img.title) + '"' : '') + ' loading="lazy">';
          i = img.end; continue;
        }
      }

      /* 链接 */
      if (c === '[') {
        var link = matchLink(text, i);
        if (link) {
          var href = safeUrl(ctx.resolveUrl ? ctx.resolveUrl(link.href) : link.href);
          var external = /^https?:/i.test(href);
          out += '<a href="' + escapeAttr(href) + '"' +
            (link.title ? ' title="' + escapeAttr(link.title) + '"' : '') +
            (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
            parseInline(link.text, ctx) + '</a>';
          i = link.end; continue;
        }
      }

      /* 自动链接 <http://...> 与行内原始 HTML */
      if (c === '<') {
        var auto = /^<((?:https?|ftp|mailto):[^\s>]+)>/.exec(text.slice(i));
        if (auto) {
          var ahref = safeUrl(auto[1]);
          out += '<a href="' + escapeAttr(ahref) + '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(auto[1]) + '</a>';
          i += auto[0].length; continue;
        }
        var tag = /^<\/?[a-zA-Z][^<>]*>|^<!--[\s\S]*?-->/.exec(text.slice(i));
        if (tag) { out += tag[0]; i += tag[0].length; continue; }
        out += '&lt;'; i++; continue;
      }

      /* 数学公式 */
      if (c === '$' && ctx.math !== false) {
        if (text[i + 1] === '$') {
          var dbl = text.indexOf('$$', i + 2);
          if (dbl !== -1 && dbl > i + 2) {
            out += mathSpan(text.slice(i + 2, dbl), true);
            i = dbl + 2; continue;
          }
        } else {
          var single = findClosing(text, i + 1, '$', false);
          if (single !== -1 && !/\s$/.test(text.slice(i + 1, single))) {
            out += mathSpan(text.slice(i + 1, single), false);
            i = single + 1; continue;
          }
        }
        out += '$'; i++; continue;
      }

      /* 粗体 / 斜体 */
      if (c === '*' || c === '_') {
        var run = /^(\*{1,3}|_{1,3})/.exec(text.slice(i))[0];
        var marker = run.length >= 2 ? run.slice(0, 2) : run.slice(0, 1);
        if (c === '_') {
          var prev = text[i - 1];
          if (isWordChar(prev) && isWordChar(text[i + marker.length])) { out += escapeHtml(marker); i += marker.length; continue; }
        }
        var end = findClosing(text, i + marker.length, marker, false);
        if (end === -1 && marker.length === 2 && run.length === 3) {
          marker = '*'; end = findClosing(text, i + 1, '*', false);
        }
        if (end !== -1) {
          var innerText = text.slice(i + marker.length, end);
          if (c === '_') {
            var after = text[end + marker.length];
            if (isWordChar(after)) { out += escapeHtml(marker); i += marker.length; continue; }
          }
          var inner = parseInline(innerText, ctx);
          out += marker.length === 2 ? '<strong>' + inner + '</strong>' : '<em>' + inner + '</em>';
          i = end + marker.length; continue;
        }
        out += escapeHtml(marker); i += marker.length; continue;
      }

      /* 删除线 */
      if (c === '~' && text[i + 1] === '~') {
        var sEnd = findClosing(text, i + 2, '~~', false);
        if (sEnd !== -1) {
          out += '<del>' + parseInline(text.slice(i + 2, sEnd), ctx) + '</del>';
          i = sEnd + 2; continue;
        }
      }

      /* 普通字符 */
      if (c === '\n') { out += ' '; i++; continue; }
      out += escapeHtml(c); i++;
    }
    return out;
  }

  function mathSpan(tex, block) {
    var body = escapeHtml(tex.trim());
    if (block) return '<div class="math-block" data-tex="' + escapeAttr(tex.trim()) + '">' + body + '</div>';
    return '<span class="math-inline" data-tex="' + escapeAttr(tex.trim()) + '">' + body + '</span>';
  }

  /* [text](href "title") —— 返回 {text, href, title, end} 或 null */
  function matchLink(text, start) {
    if (text[start] !== '[') return null;
    var depth = 0, i = start, close = -1;
    for (; i < text.length; i++) {
      var ch = text[i];
      if (ch === '\\') { i++; continue; }
      if (ch === '[') depth++;
      else if (ch === ']') { depth--; if (depth === 0) { close = i; break; } }
    }
    if (close === -1 || text[close + 1] !== '(') return null;

    var j = close + 2, pdepth = 1, urlEnd = -1;
    for (; j < text.length; j++) {
      var cj = text[j];
      if (cj === '\\') { j++; continue; }
      if (cj === '(') pdepth++;
      else if (cj === ')') { pdepth--; if (pdepth === 0) { urlEnd = j; break; } }
    }
    if (urlEnd === -1) return null;

    var raw = text.slice(close + 2, urlEnd).trim();
    var title = '';
    var href = raw;
    var titleMatch = /^(<[^>]*>|\S+)(?:\s+["'(]([\s\S]*)["')])?$/.exec(raw);
    if (titleMatch) {
      href = titleMatch[1].replace(/^<|>$/g, '');
      title = titleMatch[2] || '';
    }
    return { text: text.slice(start + 1, close), href: href, title: title, end: urlEnd + 1 };
  }

  /* ------------------------------------------------------------------ */
  /* 块级解析                                                            */
  /* ------------------------------------------------------------------ */

  var RE_ATX = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
  var RE_FENCE = /^\s{0,3}(`{3,}|~{3,})\s*([^\s`]*)\s*(.*)$/;
  var RE_HR = /^\s{0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/;
  var RE_QUOTE = /^\s{0,3}>\s?/;
  var RE_LIST = /^(\s*)([-*+]|\d{1,9}[.)])([ \t]+)([\s\S]*)$/;
  var RE_TABLE_SEP = /^\s*\|?[\s]*:?-{1,}:?[\s]*(\|[\s]*:?-{1,}:?[\s]*)*\|?\s*$/;
  var RE_SETEXT = /^\s{0,3}(=+|-+)\s*$/;
  var RE_INDENT_CODE = /^(?: {4}|\t)/;
  var RE_HTML_BLOCK = /^\s{0,3}<(\/?)([a-zA-Z][a-zA-Z0-9-]*)/;
  var HTML_BLOCK_TAGS = {
    address: 1, article: 1, aside: 1, blockquote: 1, details: 1, dialog: 1, dd: 1, div: 1,
    dl: 1, dt: 1, fieldset: 1, figcaption: 1, figure: 1, footer: 1, form: 1, h1: 1, h2: 1,
    h3: 1, h4: 1, h5: 1, h6: 1, header: 1, hr: 1, iframe: 1, li: 1, main: 1, nav: 1,
    ol: 1, p: 1, pre: 1, script: 1, section: 1, style: 1, summary: 1, table: 1, tbody: 1,
    td: 1, tfoot: 1, th: 1, thead: 1, tr: 1, ul: 1, video: 1, audio: 1, canvas: 1, svg: 1
  };

  function isBlank(line) { return !line || !line.trim(); }

  function startsBlock(lines, i) {
    var line = lines[i];
    if (isBlank(line)) return true;
    if (RE_ATX.test(line) || RE_FENCE.test(line) || RE_HR.test(line) || RE_QUOTE.test(line)) return true;
    if (RE_LIST.test(line)) return true;
    if (/^\s{0,3}\$\$\s*$/.test(line)) return true;
    if (/^\s{0,3}\\\[\s*$/.test(line)) return true;
    var html = RE_HTML_BLOCK.exec(line);
    if (html && html[0].trim().indexOf('<!--') === 0) return true;
    if (html && HTML_BLOCK_TAGS[html[2].toLowerCase()]) return true;
    if (line.indexOf('|') !== -1 && i + 1 < lines.length && RE_TABLE_SEP.test(lines[i + 1]) &&
        lines[i + 1].indexOf('-') !== -1) return true;
    return false;
  }

  function parseBlocks(lines, ctx) {
    var html = '';
    var i = 0;

    while (i < lines.length) {
      var line = lines[i];

      if (isBlank(line)) { i++; continue; }

      /* ---- 数学公式块 $$ ... $$ ---- */
      var mm = /^\s{0,3}\$\$\s*(.*)$/.exec(line);
      if (mm) {
        var buf = [], first = mm[1], done = false;
        if (/^(.*?)\$\$\s*$/.test(first) && first.trim()) {
          html += mathSpan(first.replace(/\$\$\s*$/, ''), true); i++; continue;
        }
        if (first.trim()) buf.push(first);
        i++;
        while (i < lines.length) {
          var endIdx = lines[i].indexOf('$$');
          if (endIdx !== -1) { buf.push(lines[i].slice(0, endIdx)); i++; done = true; break; }
          buf.push(lines[i]); i++;
        }
        html += mathSpan(buf.join('\n'), true);
        continue;
      }
      if (/^\s{0,3}\\\[\s*$/.test(line)) {
        var mbuf = []; i++;
        while (i < lines.length && !/^\s{0,3}\\\]\s*$/.test(lines[i])) { mbuf.push(lines[i]); i++; }
        i++;
        html += mathSpan(mbuf.join('\n'), true);
        continue;
      }

      /* ---- 围栏代码块 ---- */
      var fence = RE_FENCE.exec(line);
      if (fence) {
        var marker = fence[1][0];
        var len = fence[1].length;
        var lang = (fence[2] || '').toLowerCase();
        var rest = (fence[3] || '').trim();
        var tmatch = /(?:title|file|filename)=(?:"([^"]*)"|'([^']*)'|(\S+))/.exec(rest);
        var label = tmatch ? (tmatch[1] || tmatch[2] || tmatch[3]) : '';
        var code = [];
        i++;
        while (i < lines.length) {
          var closeRe = new RegExp('^\\s{0,3}' + (marker === '`' ? '`' : '~') + '{' + len + ',}\\s*$');
          if (closeRe.test(lines[i])) { i++; break; }
          code.push(lines[i]); i++;
        }
        html += renderCode(code.join('\n'), lang, label);
        continue;
      }

      /* ---- 分割线 ---- */
      if (RE_HR.test(line)) { html += '<hr>'; i++; continue; }

      /* ---- 标题 ---- */
      var atx = RE_ATX.exec(line);
      if (atx) {
        var level = atx[1].length;
        var text = atx[2];
        var id = slugify(text, ctx.slugUsed);
        var inner = parseInline(text, ctx);
        ctx.toc.push({ level: level, text: text.replace(/[*_`]/g, ''), id: id });
        html += '<h' + level + ' id="' + id + '" class="md-heading">' +
          '<a class="md-anchor" href="#' + id + '" aria-hidden="true">#</a>' + inner +
          '</h' + level + '>';
        i++; continue;
      }
      /* setext 标题 */
      if (!isBlank(line) && i + 1 < lines.length && RE_SETEXT.test(lines[i + 1]) &&
          !RE_LIST.test(line) && !RE_QUOTE.test(line)) {
        var lv = lines[i + 1].trim()[0] === '=' ? 1 : 2;
        var stext = line.trim();
        var sid = slugify(stext, ctx.slugUsed);
        ctx.toc.push({ level: lv, text: stext.replace(/[*_`]/g, ''), id: sid });
        html += '<h' + lv + ' id="' + sid + '" class="md-heading">' +
          '<a class="md-anchor" href="#' + sid + '" aria-hidden="true">#</a>' +
          parseInline(stext, ctx) + '</h' + lv + '>';
        i += 2; continue;
      }

      /* ---- 表格 ---- */
      if (line.indexOf('|') !== -1 && i + 1 < lines.length && RE_TABLE_SEP.test(lines[i + 1]) &&
          lines[i + 1].indexOf('-') !== -1) {
        var res = parseTable(lines, i, ctx);
        html += res.html; i = res.next; continue;
      }

      /* ---- 引用块 ---- */
      if (RE_QUOTE.test(line)) {
        var qbuf = [];
        while (i < lines.length) {
          if (RE_QUOTE.test(lines[i])) { qbuf.push(lines[i].replace(RE_QUOTE, '')); i++; continue; }
          if (!isBlank(lines[i]) && !startsBlock(lines, i)) { qbuf.push(lines[i]); i++; continue; }
          break;
        }
        html += '<blockquote class="md-quote">' + parseBlocks(qbuf, ctx) + '</blockquote>';
        continue;
      }

      /* ---- 列表 ---- */
      if (RE_LIST.test(line)) {
        var lr = parseList(lines, i, ctx);
        html += lr.html; i = lr.next; continue;
      }

      /* ---- 缩进代码块 ---- */
      if (RE_INDENT_CODE.test(line)) {
        var icode = [];
        while (i < lines.length && (RE_INDENT_CODE.test(lines[i]) || isBlank(lines[i]))) {
          if (isBlank(lines[i]) && (i + 1 >= lines.length || !RE_INDENT_CODE.test(lines[i + 1]))) break;
          icode.push(lines[i].replace(/^(?: {4}|\t)/, ''));
          i++;
        }
        while (icode.length && isBlank(icode[icode.length - 1])) icode.pop();
        html += renderCode(icode.join('\n'), '', '');
        continue;
      }

      /* ---- 原始 HTML 块 ---- */
      var hb = RE_HTML_BLOCK.exec(line);
      if (hb && (HTML_BLOCK_TAGS[hb[2].toLowerCase()] || line.trim().indexOf('<!--') === 0 ||
                 line.trim().indexOf('<!') === 0)) {
        var hbuf = [];
        while (i < lines.length && !isBlank(lines[i])) { hbuf.push(lines[i]); i++; }
        html += hbuf.join('\n');
        continue;
      }

      /* ---- 段落 ---- */
      var para = [];
      while (i < lines.length && !isBlank(lines[i])) {
        if (para.length && startsBlock(lines, i)) break;
        para.push(lines[i]); i++;
      }
      var ptext = para.join('\n')
        .replace(/(?: {2,}|\\)\n/g, '\u0000')
        .replace(/\n/g, ' ');
      html += '<p>' + parseInline(ptext, ctx) + '</p>';
    }

    return html;
  }

  /* ---- 代码块渲染 ---- */
  function renderCode(code, lang, label) {
    var hl = global.MiniHL;
    var body = hl ? hl.highlight(code, lang) : escapeHtml(code);
    var langLabel = label || (lang ? lang : '');
    return '<div class="md-code-block" data-lang="' + escapeAttr(lang) + '">' +
      '<div class="md-code-bar"><span class="md-code-lang">' + escapeHtml(langLabel) + '</span>' +
      '<button class="md-copy" type="button" title="复制代码">复制</button></div>' +
      '<pre><code class="language-' + escapeAttr(lang || 'text') + '">' + body + '</code></pre></div>';
  }

  /* ---- 表格 ---- */
  function splitRow(row) {
    var s = row.trim();
    if (s.charAt(0) === '|') s = s.slice(1);
    if (s.charAt(s.length - 1) === '|') s = s.slice(0, -1);
    var cells = [], cur = '', esc = false;
    for (var k = 0; k < s.length; k++) {
      var ch = s[k];
      if (esc) { cur += ch; esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === '|') { cells.push(cur); cur = ''; continue; }
      cur += ch;
    }
    cells.push(cur);
    return cells.map(function (c) { return c.trim(); });
  }

  function parseTable(lines, start, ctx) {
    var header = splitRow(lines[start]);
    var aligns = splitRow(lines[start + 1]).map(function (cell) {
      var left = cell.charAt(0) === ':';
      var right = cell.charAt(cell.length - 1) === ':';
      if (left && right) return 'center';
      if (right) return 'right';
      if (left) return 'left';
      return '';
    });
    var i = start + 2;
    var rows = [];
    while (i < lines.length && !isBlank(lines[i]) && lines[i].indexOf('|') !== -1 &&
           !RE_ATX.test(lines[i]) && !RE_FENCE.test(lines[i])) {
      rows.push(splitRow(lines[i])); i++;
    }
    var html = '<div class="md-table-wrap"><table class="md-table"><thead><tr>';
    header.forEach(function (cell, idx) {
      html += '<th' + (aligns[idx] ? ' style="text-align:' + aligns[idx] + '"' : '') + '>' +
        parseInline(cell, ctx) + '</th>';
    });
    html += '</tr></thead><tbody>';
    rows.forEach(function (row) {
      html += '<tr>';
      for (var c = 0; c < header.length; c++) {
        html += '<td' + (aligns[c] ? ' style="text-align:' + aligns[c] + '"' : '') + '>' +
          parseInline(row[c] === undefined ? '' : row[c], ctx) + '</td>';
      }
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    return { html: html, next: i };
  }

  /* ---- 列表 ---- */
  function parseList(lines, start, ctx) {
    var first = RE_LIST.exec(lines[start]);
    var baseIndent = first[1].length;
    var ordered = /^\d/.test(first[2]);
    var startNum = ordered ? parseInt(first[2], 10) : 1;
    var items = [];
    var cur = null;
    var i = start;
    var loose = false;

    function push() { if (cur) { items.push(cur); cur = null; } }

    while (i < lines.length) {
      var line = lines[i];

      if (isBlank(line)) {
        var j = i + 1;
        while (j < lines.length && isBlank(lines[j])) j++;
        if (j >= lines.length) { i = j; break; }
        var nm = RE_LIST.exec(lines[j]);
        var nIndent = (lines[j].match(/^\s*/) || [''])[0].length;
        if ((nm && nm[1].length <= baseIndent + 1) || nIndent > baseIndent) {
          loose = true;
          if (cur) cur.lines.push('');
          i = j; continue;
        }
        i = j; break;
      }

      var m = RE_LIST.exec(line);
      if (m && m[1].length <= baseIndent + 1 &&
          !(m[1].length < baseIndent && baseIndent > 0 && m[1].length < baseIndent)) {
        var contentIndent = m[1].length + m[2].length + m[3].length;
        var content = m[4];
        var task = null;
        var tm = /^\[([ xX])\]\s+/.exec(content);
        if (tm) { task = tm[1].toLowerCase() === 'x'; content = content.slice(tm[0].length); }
        push();
        cur = { lines: [content], task: task, contentIndent: contentIndent };
        i++;
        continue;
      }

      if (!cur) break;
      var indent = (line.match(/^\s*/) || [''])[0].length;
      if (indent <= baseIndent) break;
      cur.lines.push(line.slice(Math.min(cur.contentIndent, indent)));
      i++;
    }
    push();

    var tag = ordered ? 'ol' : 'ul';
    var html = '<' + tag + ' class="md-list' + (ordered ? ' md-list-ordered' : '') + '"' +
      (ordered && startNum !== 1 ? ' start="' + startNum + '"' : '') + '>';
    items.forEach(function (item) {
      var inner = parseBlocks(item.lines, ctx);
      var cls = '';
      if (item.task !== null) {
        cls = ' class="md-task' + (item.task ? ' md-task-done' : '') + '"';
        inner = '<input type="checkbox" disabled' + (item.task ? ' checked' : '') + '> ' + inner;
      }
      html += '<li' + cls + '>' + inner + '</li>';
    });
    html += '</' + tag + '>';
    return { html: html, next: i };
  }

  /* ------------------------------------------------------------------ */
  /* 对外接口                                                            */
  /* ------------------------------------------------------------------ */

  function defaultResolveUrl(href, noteDir, assetBase) {
    if (!href) return href;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(href)) return href;   /* 有协议的绝对地址 */
    if (href.charAt(0) === '#' || href.charAt(0) === '/') return href;
    var hashIdx = href.indexOf('#');
    var path = hashIdx === -1 ? href : href.slice(0, hashIdx);
    var hash = hashIdx === -1 ? '' : href.slice(hashIdx);
    if (!path) return href;
    var segs = path.split('/');
    var out = (noteDir || '').split('/').filter(Boolean);
    for (var k = 0; k < segs.length; k++) {
      var s = segs[k];
      if (s === '' || s === '.') continue;
      if (s === '..') { out.pop(); continue; }
      out.push(s);
    }
    var resolved = out.join('/');
    if (/\.(md|markdown)$/i.test(resolved)) return '#/' + encodeURI(resolved);
    return (assetBase === undefined ? 'notes/' : assetBase) + encodeURI(resolved) + hash;
  }

  function render(src, options) {
    options = options || {};
    var text = String(src == null ? '' : src).replace(/\r\n?/g, '\n').replace(/\t/g, '    ');

    var ctx = {
      toc: [],
      slugUsed: {},
      math: options.math !== false,
      resolveUrl: null
    };
    var noteDir = options.noteDir || '';
    var assetBase = options.assetBase;
    ctx.resolveUrl = function (href) {
      if (typeof options.resolveUrl === 'function') return options.resolveUrl(href);
      return defaultResolveUrl(href, noteDir, assetBase);
    };

    var html = parseBlocks(text.split('\n'), ctx);
    return { html: html, toc: ctx.toc };
  }

  global.MiniMark = {
    render: render,
    escapeHtml: escapeHtml,
    slugify: slugify,
    defaultResolveUrl: defaultResolveUrl
  };
})(window);
