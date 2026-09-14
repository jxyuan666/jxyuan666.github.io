/**
 * selftest.js —— 前端渲染器的自检脚本（Node 环境）
 * 用法： node tools/selftest.js
 * 不依赖任何第三方包；渲染结果有问题时会以非零退出码结束。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const sandbox = { console };
sandbox.window = sandbox;
sandbox.global = sandbox;
vm.createContext(sandbox);

for (const f of ['site/assets/highlight.js', 'site/assets/markdown.js']) {
  const code = fs.readFileSync(path.join(root, f), 'utf8');
  vm.runInContext(code, sandbox, { filename: f });
}

const MiniMark = sandbox.MiniMark;
const MiniHL = sandbox.MiniHL;

let pass = 0;
const failures = [];
const warnings = [];

function check(name, cond, detail) {
  if (cond) { pass++; return; }
  failures.push(name + (detail ? '  →  ' + detail : ''));
}

/* 用户自己写的内容只警告、不阻断构建 */
function warn(msg) { warnings.push(msg); }

function render(src, opts) {
  return MiniMark.render(src, Object.assign({ noteDir: 'dir/sub', assetBase: 'notes/' }, opts || {}));
}

/* ---------------- 标题与目录 ---------------- */
{
  const r = render('# 一级标题\n\n正文\n\n## 二级标题\n\n### 三级标题\n');
  check('标题渲染', /<h1 id="一级标题"[^>]*>/.test(r.html), r.html.slice(0, 120));
  check('目录收集', r.toc.length === 3, 'toc=' + r.toc.length);
  check('目录层级', r.toc[1].level === 2 && r.toc[1].text === '二级标题');
}

/* ---------------- 段落与行内 ---------------- */
{
  const r = render('这是 **粗体** 和 *斜体* 以及 `code` 和 ~~删除~~。\n');
  check('粗体', r.html.includes('<strong>粗体</strong>'));
  check('斜体', r.html.includes('<em>斜体</em>'));
  check('行内代码', r.html.includes('<code class="md-code-inline">code</code>'));
  check('删除线', r.html.includes('<del>删除</del>'));
}

/* ---------------- 不应误伤下划线 ---------------- */
{
  const r = render('变量 snake_case_name 和 a_b_c 不应该变成斜体。\n');
  check('下划线不误伤', !r.html.includes('<em>'), r.html);
}

/* ---------------- 代码块 ---------------- */
{
  const r = render('```python\nx = 1  # 注释\nprint(snake_case)\n```\n');
  check('代码块结构', r.html.includes('class="md-code-block"') && r.html.includes('md-copy'));
  check('代码高亮注释', r.html.includes('tok-comment'));
  check('语言标签', r.html.includes('>python<'));
  const r2 = render('```\nplain <b>text</b>\n```\n');
  check('无语言代码块转义', r2.html.includes('&lt;b&gt;'));
  const r3 = render('```js title="train.js"\nconst a = 1;\n```\n');
  check('代码块标题', r3.html.includes('>train.js<'), r3.html.match(/md-code-lang">[^<]*</));
}

/* ---------------- 列表 ---------------- */
{
  const r = render('- 第一项\n- 第二项\n  - 嵌套 A\n  - 嵌套 B\n- 第三项\n');
  const uls = (r.html.match(/<ul/g) || []).length;
  check('嵌套无序列表', uls === 2, 'ul 数量=' + uls);
  check('列表项数量', (r.html.match(/<li/g) || []).length === 5);

  const r2 = render('1. 一\n2. 二\n   1. 子项\n3. 三\n');
  check('有序列表 start', r2.html.includes('<ol'));
  check('嵌套有序列表', (r2.html.match(/<ol/g) || []).length === 2);
  check('有序列表 li 数', (r2.html.match(/<li/g) || []).length === 4, r2.html);

  const r3 = render('- [x] 完成\n- [ ] 未完成\n');
  check('任务列表', r3.html.includes('md-task-done') && r3.html.includes('type="checkbox"'));
  check('任务列表勾选', r3.html.includes('checked'));
}

/* ---------------- 引用 ---------------- */
{
  const r = render('> 第一层\n>\n> > 第二层\n\n后续段落\n');
  check('嵌套引用', (r.html.match(/<blockquote/g) || []).length === 2, r.html);
  check('引用后有段落', r.html.includes('<p>后续段落</p>'));
}

/* ---------------- 表格 ---------------- */
{
  const r = render('| A | B |\n| :-- | --: |\n| 1 | 2 |\n| 3 | 4 |\n');
  check('表格结构', r.html.includes('<table class="md-table">'));
  check('表头数量', (r.html.match(/<th[ >]/g) || []).length === 2);
  check('数据行数量', (r.html.match(/<tr>/g) || []).length === 3, r.html);
  check('对齐样式', r.html.includes('text-align:right'));
}

/* ---------------- 链接与图片 ---------------- */
{
  const r = render('[站内笔记](其他/笔记.md) 和 [外部](https://example.com) 与 ![图](images/a.png)\n');
  check('站内链接转路由', r.html.includes('href="#/dir/sub/' + encodeURIComponent('其他') + '/' +
    encodeURIComponent('笔记') + '.md"'), r.html);
  check('外部链接新窗口', r.html.includes('target="_blank"'));
  check('图片路径重写', r.html.includes('src="notes/dir/sub/images/a.png"'), r.html);
  const r2 = render('[危险](javascript:alert(1))\n');
  check('危险链接被拦截', !/href="javascript:/i.test(r2.html), r2.html);
}

/* ---------------- 硬换行 ---------------- */
{
  const r = render('第一行  \n第二行\n');
  check('行尾两空格换行', r.html.includes('<br>'), r.html);
}

/* ---------------- 数学公式 ---------------- */
{
  const r = render('行内 $a^2+b^2=c^2$ 与块级：\n\n$$\n\\int_0^1 x dx\n$$\n');
  check('行内公式', r.html.includes('math-inline') && r.html.includes('data-tex="a^2+b^2=c^2"'), r.html);
  check('块级公式', r.html.includes('math-block'), r.html);
}

/* ---------------- 原始 HTML ---------------- */
{
  const r = render('<details>\n<summary>展开</summary>\n\n内容\n\n</details>\n');
  check('details 透传', r.html.includes('<details>') && r.html.includes('<summary>展开</summary>'));
}

/* ---------------- setext 标题 ---------------- */
{
  const r = render('标题文字\n=====\n\n段落\n');
  check('setext 一级标题', r.html.includes('<h1 id="标题文字"'), r.html);
}

/* ---------------- 分割线 ---------------- */
{
  const r = render('上面\n\n---\n\n下面\n');
  check('分割线', r.html.includes('<hr>'), r.html);
}

/* ---------------- 转义 ---------------- */
{
  const r = render('5 < 6 & 7 > 4 与 "引号" 和 \'单引号\'\n');
  check('HTML 转义', r.html.includes('5 &lt; 6 &amp; 7 &gt; 4'), r.html);
  check('引号转义', r.html.includes('&quot;引号&quot;'));
}

/* ---------------- 高亮器 ---------------- */
{
  check('python 关键字', MiniHL.highlight('def f():', 'python').includes('tok-keyword'));
  check('bash 变量', MiniHL.highlight('echo $HOME', 'bash').includes('tok-variable'));
  check('未知语言原样转义', MiniHL.highlight('<a>', 'brainfuck') === '&lt;a&gt;');
  check('diff 高亮', MiniHL.highlight('+added\n-removed', 'diff').includes('tok-ins'));
  check('别名 py→python', MiniHL.normalizeLang('py') === 'python');
  check('别名 yml→yaml', MiniHL.normalizeLang('yml') === 'yaml');
  check('空语言不高亮', MiniHL.highlight('x = 1', '') === 'x = 1');
}

/* ---------------- 真实笔记全量渲染 ---------------- */
{
  const notesDir = path.join(root, 'notes');
  const files = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.md$/i.test(e.name)) files.push(p);
    }
  })(notesDir);

  check('找到示例笔记', files.length > 0, '数量=' + files.length);

  let totalToc = 0;
  for (const f of files) {
    const rel = path.relative(notesDir, f).split(path.sep).join('/');
    const src = fs.readFileSync(f, 'utf8');
    let out;
    try {
      out = MiniMark.render(src, { noteDir: path.posix.dirname(rel), assetBase: 'notes/' });
    } catch (err) {
      check('渲染 ' + rel, false, err.message);
      continue;
    }
    totalToc += out.toc.length;
    if (out.html.includes('```')) warn(rel + '：正文里存在未被当作代码块的 ```');
    if (out.html.includes('<p></p>')) warn(rel + '：产生了空段落');
    const open = (out.html.match(/<div/g) || []).length;
    const close = (out.html.match(/<\/div>/g) || []).length;
    if (open !== close) warn(rel + '：<div> 标签不配对（' + open + ' 开 / ' + close + ' 闭）');
  }
  check('笔记目录可解析', totalToc > 20, 'toc 总数=' + totalToc);
}

/* ---------------- 前后端一致性 ---------------- */
{
  const appSrc = fs.readFileSync(path.join(root, 'site/assets/app.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'site/assets/style.css'), 'utf8');

  try { new vm.Script(appSrc, { filename: 'app.js' }); check('app.js 语法正确', true); }
  catch (e) { check('app.js 语法正确', false, e.message); }

  /* app.js 运行时动态创建的 id，不需要出现在 index.html 里 */
  const dynamic = new Set(['homeGrid', 'homeIntro', 'folderGrid', 'folderIntro', 'tagGrid', 'toc', 'noteBody']);

  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
  const usedDollar = new Set([...appSrc.matchAll(/\$\('([^']+)'\)/g)].map(m => m[1]));
  const missingIds = [...usedDollar].filter(u => !ids.has(u) && !dynamic.has(u));
  check('index.html 覆盖全部 $() 引用', missingIds.length === 0, '缺少: ' + missingIds.join(', '));

  const need = ['md-heading', 'md-anchor', 'md-code-inline', 'md-code-block', 'md-code-bar', 'md-copy',
    'md-quote', 'md-list', 'md-task', 'md-table', 'md-table-wrap', 'math-block', 'math-inline',
    'tok-keyword', 'tok-string', 'tok-comment', 'tok-ins', 'tok-del',
    'card', 'grid', 'row', 'tree-row', 'crumb', 'toc', 'chip', 'folder-intro',
    'search-panel', 'sr-item', 'hero', 'pager-item', 'overlay', 'sidebar', 'topbar'];
  const missingCss = need.filter(c => css.indexOf('.' + c) === -1);
  check('style.css 覆盖关键样式类', missingCss.length === 0, '缺少: ' + missingCss.join(', '));

  const assets = [...html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)].map(m => m[1]);
  const missingAssets = assets.filter(a => !fs.existsSync(path.join(root, 'site', a)));
  check('index.html 引用的静态资源存在', missingAssets.length === 0, '缺少: ' + missingAssets.join(', '));
  check('index.html 引入全部三个脚本', assets.filter(a => a.endsWith('.js')).length === 3, assets.join(', '));
}

/* ---------------- 输出 ---------------- */
if (warnings.length) {
  console.log('\n! 提示（不影响构建）：' + warnings.length + ' 条');
  warnings.forEach(w => console.log('   · ' + w));
}
if (failures.length) {
  console.log('\n× 自检未通过：' + failures.length + ' 项失败 / ' + (pass + failures.length) + ' 项\n');
  failures.forEach(f => console.log('   · ' + f));
  process.exit(1);
}
console.log('\n√ 自检全部通过（' + pass + ' 项）\n');
