/*!
 * highlight.js —— 轻量语法高亮（零依赖，约 8KB）
 * 支持：python / javascript / typescript / c / cpp / java / go / rust / bash /
 *       json / yaml / xml-html-svg / css / sql / matlab / latex / diff / markdown
 * 对外接口： window.MiniHL.highlight(code, lang) -> HTML 字符串
 */
(function (global) {
  'use strict';

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }

  function kw(words) {
    return new RegExp('\\b(?:' + words.join('|') + ')\\b', 'y');
  }
  function words(str) { return str.trim().split(/\s+/); }

  /* ---------------- 语言定义 ---------------- */

  var PY_KW = words('False None True and as assert async await break class continue def del elif else except ' +
    'finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case');
  var PY_BI = words('abs all any bool bytes callable chr dict dir divmod enumerate eval filter float format ' +
    'frozenset getattr hasattr hash hex id input int isinstance issubclass iter len list map max min next object ' +
    'open ord pow print range repr reversed round set setattr slice sorted str sum super tuple type vars zip ' +
    'self cls super Exception ValueError TypeError KeyError IndexError RuntimeError NotImplementedError ' +
    'np pd plt torch nn F os sys json math random time re itertools collections functools copy glob shutil ' +
    'pathlib subprocess warnings logging tqdm argparse dataclass property staticmethod classmethod');

  var JS_KW = words('as async await break case catch class const continue debugger default delete do else export ' +
    'extends finally for from function get if implements import in instanceof interface let new of package private ' +
    'protected public return set static super switch this throw try typeof var void while with yield enum declare ' +
    'type namespace abstract readonly keyof infer is satisfies');
  var JS_BI = words('true false null undefined NaN Infinity console document window globalThis Math JSON Object ' +
    'Array String Number Boolean Symbol Promise Map Set WeakMap WeakSet Date RegExp Error TypeError Function ' +
    'process require module exports fetch setTimeout setInterval clearTimeout clearInterval localStorage');

  var C_KW = words('auto break case char const continue default do double else enum extern float for goto if inline ' +
    'int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile ' +
    'while bool true false class public private protected virtual override final namespace template typename using ' +
    'new delete this nullptr constexpr noexcept friend operator explicit mutable try catch throw dynamic_cast ' +
    'static_cast const_cast reinterpret_cast wchar_t size_t uint8_t uint16_t uint32_t uint64_t int8_t int16_t ' +
    'int32_t int64_t');
  var C_TYPES = words('FILE va_list ostream istream string vector map unordered_map set pair shared_ptr unique_ptr ' +
    'weak_ptr optional variant tuple array deque queue stack list');

  var JAVA_KW = words('abstract assert boolean break byte case catch char class const continue default do double ' +
    'else enum extends final finally float for goto if implements import instanceof int interface long native new ' +
    'package private protected public return short static strictfp super switch synchronized this throw throws ' +
    'transient try void volatile while var record sealed permits yield true false null');
  var JAVA_TYPES = words('String Integer Long Double Float Boolean Character Object List Map Set ArrayList HashMap ' +
    'HashSet Optional Stream Collectors Arrays Collections Exception RuntimeException System Math Thread Runnable');

  var GO_KW = words('break case chan const continue default defer else fallthrough for func go goto if import ' +
    'interface map package range return select struct switch type var nil true false make new len cap append copy ' +
    'delete panic recover string int int8 int16 int32 int64 uint float32 float64 bool byte rune error any');

  var RS_KW = words('as async await break const continue crate dyn else enum extern false fn for if impl in let loop ' +
    'match mod move mut pub ref return self Self static struct super trait true type unsafe use where while');
  var RS_TYPES = words('i8 i16 i32 i64 i128 u8 u16 u32 u64 u128 f32 f64 usize isize bool char str String Vec Option ' +
    'Result Box Rc Arc HashMap HashSet');

  var SH_KW = words('if then else elif fi for while until do done case esac function in return local export ' +
    'readonly declare source alias unset shift exit break continue eval exec trap set echo printf cd pwd test ' +
    'sudo apt yum pip conda python git docker make cmake npm pnpm yarn cargo go');
  var SQL_KW = words('select from where group by having order limit offset insert into values update set delete ' +
    'create table view index drop alter add join left right inner outer full on as and or not null is in between ' +
    'like distinct count sum avg min max union all case when then else end primary key foreign references ' +
    'default cascade with asc desc exists');
  var SQL_TYPES = words('int integer bigint smallint tinyint decimal numeric float double real char varchar text ' +
    'date datetime timestamp time boolean blob json');

  var ML_KW = words('function end if elseif else switch case otherwise for while break continue return global ' +
    'persistent try catch classdef properties methods events enumeration parfor spmd true false');
  var ML_BI = words('zeros ones eye rand randn linspace logspace size length numel reshape repmat cat sum mean ' +
    'std var min max abs sqrt exp log sin cos tan plot figure hold xlabel ylabel title legend axis grid disp ' +
    'fprintf sprintf error warning load save imread imwrite double single int32 uint8 cell struct arrayfun');

  var COMMON_NUM = /\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d+)?)\b/y;
  var C_STRING = /(?:u8|u|U|L)?R?"(?:\\.|[^"\\\n])*"|(?:u8|u|U|L)?'(?:\\.|[^'\\\n])*'/y;
  var QUOTED = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y;
  var OPERATOR = /[+\-*/%=<>!&|^~?@]+/y;
  var PUNCT = /[{}()[\].,;:]+/y;

  function rule(cls, re) { return [cls, re]; }

  var LANGS = {};

  LANGS.python = [
    rule('comment', /#[^\n]*/y),
    rule('string', /[rRbBuUfF]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/y),
    rule('meta', /@[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*/y),
    rule('number', /\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d+)?j?)\b/y),
    rule('keyword', kw(PY_KW)),
    rule('builtin', kw(PY_BI)),
    rule('func', /[A-Za-z_]\w*(?=\s*\()/y),
    rule('operator', OPERATOR),
    rule('punct', PUNCT)
  ];

  LANGS.javascript = [
    rule('comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y),
    rule('string', /`(?:\\[\s\S]|[^\\`])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y),
    rule('number', /\b(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d+)?n?)\b/y),
    rule('keyword', kw(JS_KW)),
    rule('builtin', kw(JS_BI)),
    rule('func', /[A-Za-z_$][\w$]*(?=\s*\()/y),
    rule('operator', /[+\-*/%=<>!&|^~?]+/y),
    rule('punct', /[{}()[\].,;:]+/y)
  ];

  LANGS.typescript = LANGS.javascript;

  LANGS.c = [
    rule('meta', /#[ \t]*[a-zA-Z_]\w*/y),
    rule('comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y),
    rule('string', C_STRING),
    rule('number', COMMON_NUM),
    rule('keyword', kw(C_KW)),
    rule('type', kw(C_TYPES)),
    rule('func', /[A-Za-z_]\w*(?=\s*\()/y),
    rule('operator', OPERATOR),
    rule('punct', PUNCT)
  ];
  LANGS.cpp = LANGS.c;

  LANGS.java = [
    rule('comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y),
    rule('string', /"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y),
    rule('meta', /@[A-Za-z_]\w*/y),
    rule('number', COMMON_NUM),
    rule('keyword', kw(JAVA_KW)),
    rule('type', kw(JAVA_TYPES)),
    rule('func', /[A-Za-z_]\w*(?=\s*\()/y),
    rule('operator', OPERATOR),
    rule('punct', PUNCT)
  ];

  LANGS.go = [
    rule('comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y),
    rule('string', /`[^`]*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y),
    rule('number', COMMON_NUM),
    rule('keyword', kw(GO_KW)),
    rule('func', /[A-Za-z_]\w*(?=\s*\()/y),
    rule('operator', OPERATOR),
    rule('punct', PUNCT)
  ];

  LANGS.rust = [
    rule('comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y),
    rule('meta', /#!?\[[^\]]*\]/y),
    rule('string', /r#*"[\s\S]*?"#*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y),
    rule('number', COMMON_NUM),
    rule('keyword', kw(RS_KW)),
    rule('type', kw(RS_TYPES)),
    rule('func', /[A-Za-z_]\w*!?(?=\s*[({])/y),
    rule('operator', OPERATOR),
    rule('punct', PUNCT)
  ];

  LANGS.bash = [
    rule('comment', /#[^\n]*/y),
    rule('string', /"(?:\\.|[^"\\])*"|'[^']*'/y),
    rule('variable', /\$\{[^}\n]*\}|\$[A-Za-z_]\w*|\$[0-9@*#?$!-]/y),
    rule('number', /\b\d+\b/y),
    rule('keyword', kw(SH_KW)),
    rule('operator', /[|&;<>()$=`\\]+/y),
    rule('punct', PUNCT)
  ];

  LANGS.json = [
    rule('attr', /"(?:\\.|[^"\\])*"(?=\s*:)/y),
    rule('string', /"(?:\\.|[^"\\])*"/y),
    rule('number', /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/y),
    rule('keyword', /\b(?:true|false|null)\b/y),
    rule('punct', /[{}\[\],:]+/y)
  ];

  LANGS.yaml = [
    rule('comment', /#[^\n]*/y),
    rule('attr', /[A-Za-z_][\w .-]*(?=\s*:(?:\s|$))/y),
    rule('meta', /(?:^|\s)[&*][\w-]+|^---$|^\s*-\s/y),
    rule('string', QUOTED),
    rule('number', /\b\d+(?:\.\d+)?\b/y),
    rule('keyword', /\b(?:true|false|null|yes|no|on|off)\b/yi),
    rule('punct', /[:\-[\]{},|>]+/y)
  ];

  LANGS.markup = [
    rule('comment', /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/y),
    rule('meta', /<!DOCTYPE[^>]*>/yi),
    rule('tag', /<\/?[A-Za-z][\w:.-]*|\/?>/y),
    rule('attr', /[A-Za-z_:][\w:.-]*(?=\s*=)/y),
    rule('string', QUOTED),
    rule('operator', /=/y)
  ];
  LANGS.xml = LANGS.markup;
  LANGS.svg = LANGS.markup;

  LANGS.css = [
    rule('comment', /\/\*[\s\S]*?\*\//y),
    rule('meta', /@[\w-]+/y),
    rule('comment', /#[0-9a-fA-F]{3,8}\b/y),
    rule('attr', /[a-zA-Z-]+(?=\s*:)/y),
    rule('string', QUOTED),
    rule('number', /-?\b\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|s|ms|deg|fr|pt)?\b/y),
    rule('keyword', /!important\b/y),
    rule('punct', /[{}();:,>+~[\]]+/y)
  ];

  LANGS.sql = [
    rule('comment', /--[^\n]*|\/\*[\s\S]*?\*\//y),
    rule('string', /'(?:''|[^'])*'/y),
    rule('number', /\b\d+(?:\.\d+)?\b/y),
    rule('keyword', kw(SQL_KW)),
    rule('type', kw(SQL_TYPES)),
    rule('operator', /[=<>!+\-*/|]+/y),
    rule('punct', /[();,.[\]]+/y)
  ];

  LANGS.matlab = [
    rule('comment', /%[^\n]*/y),
    rule('string', /'(?:''|[^'])*'/y),
    rule('number', COMMON_NUM),
    rule('keyword', kw(ML_KW)),
    rule('builtin', kw(ML_BI)),
    rule('func', /[A-Za-z_]\w*(?=\s*\()/y),
    rule('operator', OPERATOR),
    rule('punct', PUNCT)
  ];

  LANGS.latex = [
    rule('comment', /%[^\n]*/y),
    rule('keyword', /\\[a-zA-Z@]+\*?/y),
    rule('string', /\$\$[\s\S]*?\$\$|\$[^$\n]*\$/y),
    rule('operator', /[{}[\]&_^]/y)
  ];

  LANGS.markdown = [
    rule('keyword', /^\s{0,3}#{1,6}[^\n]*/y),
    rule('string', /`[^`\n]*`|```[\s\S]*?```/y),
    rule('meta', /^\s{0,3}(?:[-*+]|\d+[.)])\s/y),
    rule('operator', /[*_~>[\]()!]/y)
  ];

  /* ---------------- 别名 ---------------- */

  var ALIAS = {
    py: 'python', python3: 'python', py3: 'python', ipython: 'python',
    js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript', node: 'javascript',
    ts: 'typescript', tsx: 'typescript',
    h: 'c', hpp: 'cpp', hh: 'cpp', 'c++': 'cpp', cc: 'cpp', cxx: 'cpp', cuda: 'cpp', cu: 'cpp',
    golang: 'go', rs: 'rust',
    sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash', console_bash: 'bash', powershell: 'bash', ps1: 'bash',
    yml: 'yaml', toml: 'yaml', ini: 'yaml', conf: 'yaml',
    html: 'markup', htm: 'markup', vue: 'markup', xhtml: 'markup',
    scss: 'css', less: 'css', sass: 'css',
    postgres: 'sql', postgresql: 'sql', mysql: 'sql', sqlite: 'sql',
    m: 'matlab', octave: 'matlab',
    tex: 'latex', bib: 'latex',
    md: 'markdown', mdown: 'markdown',
    diff: 'diff', patch: 'diff',
    text: '', txt: '', plain: '', plaintext: '', log: '', output: '', none: '', '': ''
  };

  /* ---------------- 分词器 ---------------- */

  function tokenize(code, rules) {
    var out = '', pos = 0, n = code.length;
    while (pos < n) {
      var matched = false;
      for (var k = 0; k < rules.length; k++) {
        var re = rules[k][1];
        re.lastIndex = pos;
        var m = re.exec(code);
        if (m && m.index === pos && m[0].length > 0) {
          out += rules[k][0]
            ? '<span class="tok-' + rules[k][0] + '">' + esc(m[0]) + '</span>'
            : esc(m[0]);
          pos += m[0].length;
          matched = true;
          break;
        }
      }
      if (!matched) { out += esc(code[pos]); pos++; }
    }
    return out;
  }

  function highlightDiff(code) {
    return code.split('\n').map(function (line) {
      var cls = '';
      if (/^\+{3}|^-{3}/.test(line)) cls = 'tok-meta';
      else if (/^\+/.test(line)) cls = 'tok-ins';
      else if (/^-/.test(line)) cls = 'tok-del';
      else if (/^@@/.test(line)) cls = 'tok-meta';
      return cls ? '<span class="' + cls + '">' + esc(line) + '</span>' : esc(line);
    }).join('\n');
  }

  function normalizeLang(lang) {
    var raw = String(lang || '').trim().toLowerCase().split(/[\s,{]/)[0].replace(/^\./, '');
    if (Object.prototype.hasOwnProperty.call(ALIAS, raw)) return ALIAS[raw];
    if (Object.prototype.hasOwnProperty.call(LANGS, raw)) return raw;
    return '';
  }

  function highlight(code, lang) {
    var name = normalizeLang(lang);
    if (name === 'diff' || name === 'patch') return highlightDiff(code);
    var rules = LANGS[name];
    if (!rules) return esc(code);
    try {
      return tokenize(code, rules);
    } catch (err) {
      return esc(code);
    }
  }

  global.MiniHL = {
    highlight: highlight,
    languages: Object.keys(LANGS),
    normalizeLang: normalizeLang
  };
})(window);
