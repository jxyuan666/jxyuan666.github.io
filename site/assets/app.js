/*!
 * app.js —— 知识库前端应用
 * 路由：#/ 首页  ·  #/文件夹/子文件夹 目录  ·  #/文件夹/笔记.md 阅读
 */
(function () {
  'use strict';

  /* 部署在子路径时改这里，例如 GitHub 项目仓库 '/knowledge-notes' */
  var SITE_BASE = '';

  /* ------------------------------------------------------------------ */
  /* 图标                                                                */
  /* ------------------------------------------------------------------ */
  var I = {
    folder: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9.6 3.5H4.2A2.2 2.2 0 0 0 2 5.7v12.6a2.2 2.2 0 0 0 2.2 2.2h15.6a2.2 2.2 0 0 0 2.2-2.2V8.1a2.2 2.2 0 0 0-2.2-2.2h-7.3L10.9 4a1.2 1.2 0 0 0-.85-.5z"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6.5A2.5 2.5 0 0 0 4 4.5v15A2.5 2.5 0 0 0 6.5 22h11a2.5 2.5 0 0 0 2.5-2.5V8z"/><path d="M14 2v6h6"/><path d="M8.5 13.5h7M8.5 17h4.5"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10.5h18"/></svg>',
    tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.83 0l-7.2-7.2A2 2 0 0 1 2.75 12V5A2 2 0 0 1 4.75 3h7a2 2 0 0 1 1.42.59l7.43 7.43a2 2 0 0 1 0 2.83z"/><circle cx="7.7" cy="7.7" r="1.35"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 1.8"/></svg>',
    empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5L6 3.5h12l2.5 4v10a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M3.5 7.5H8l1.2 2.2h5.6L16 7.5h4.5"/></svg>',
    text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h16M4 11h16M4 16h10"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.2M12 19.8V22M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2 12h2.2M19.8 12H22M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1z"/></svg>'
  };

  /* ------------------------------------------------------------------ */
  /* 状态                                                                */
  /* ------------------------------------------------------------------ */
  var state = {
    manifest: null,
    dirIndex: {},
    files: {},
    flat: [],
    searchData: null,
    searchLower: null,
    noteCache: {},
    expanded: {},
    view: 'grid',
    sort: 'name',
    desc: false,
    activeTag: null,
    theme: 'light',
    currentPath: '',
    mathState: 'idle',
    results: [],
    cursor: 0
  };

  var LS = {
    get: function (k, d) {
      try { var v = localStorage.getItem('kb.' + k); return v === null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set: function (k, v) { try { localStorage.setItem('kb.' + k, JSON.stringify(v)); } catch (e) { /* 忽略 */ } }
  };

  var contentEl, pageEl;

  /* ------------------------------------------------------------------ */
  /* 小工具                                                              */
  /* ------------------------------------------------------------------ */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function encPath(p) { return String(p).split('/').map(encodeURIComponent).join('/'); }
  function decPath(p) {
    return String(p).split('/').map(function (s) {
      try { return decodeURIComponent(s); } catch (e) { return s; }
    }).join('/');
  }
  function dirname(p) { var i = p.lastIndexOf('/'); return i === -1 ? '' : p.slice(0, i); }
  function basename(p) { var i = p.lastIndexOf('/'); return i === -1 ? p : p.slice(i + 1); }
  function baseUrl() { return SITE_BASE + 'notes/'; }

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function fmtRelative(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    var diff = (Date.now() - d.getTime()) / 86400000;
    if (diff < 1) return '今天';
    if (diff < 2) return '昨天';
    if (diff < 30) return Math.floor(diff) + ' 天前';
    if (diff < 365) return Math.floor(diff / 30) + ' 个月前';
    return fmtDate(iso);
  }

  function fmtWords(n) {
    if (!n) return '';
    return n >= 10000 ? (n / 10000).toFixed(1) + ' 万字' : n + ' 字';
  }

  /* ------------------------------------------------------------------ */
  /* 主题                                                                */
  /* ------------------------------------------------------------------ */
  function applyTheme(t) {
    state.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    var icon = $('themeIcon');
    if (icon) icon.outerHTML = (t === 'dark' ? I.sun : I.moon).replace('<svg', '<svg id="themeIcon"');
    LS.set('theme', t);
  }

  function initTheme() {
    var saved = LS.get('theme', null);
    if (!saved) {
      saved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    applyTheme(saved);
  }

  /* ------------------------------------------------------------------ */
  /* 索引                                                                */
  /* ------------------------------------------------------------------ */
  function indexManifest(manifest) {
    state.manifest = manifest;
    state.files = manifest.files || {};
    state.dirIndex = {};
    state.flat = [];
    (function walk(node) {
      state.dirIndex[node.path] = node;
      var kids = node.children || [];
      for (var i = 0; i < kids.length; i++) {
        if (kids[i].type === 'dir') walk(kids[i]);
        else state.flat.push(kids[i].path);
      }
    })(manifest.tree);
  }

  /* ------------------------------------------------------------------ */
  /* 侧边栏文件树                                                        */
  /* ------------------------------------------------------------------ */
  function buildTree() {
    var tree = $('tree');
    tree.innerHTML = '';
    var kids = state.manifest.tree.children || [];
    if (!kids.length) {
      tree.innerHTML = '<div style="padding:14px 12px;color:var(--muted);font-size:12.5px">' +
        '还没有笔记。<br>在 notes/ 里新建 .md 文件即可。</div>';
      return;
    }
    kids.forEach(function (child) { tree.appendChild(makeNode(child)); });
  }

  function makeNode(node) {
    var wrap = document.createElement('div');
    wrap.className = 'tree-node' + (node.type === 'dir' ? ' is-dir' : '');
    wrap.dataset.path = node.path;

    var row = document.createElement('div');
    row.className = 'tree-row';
    row.dataset.path = node.path;

    var isDir = node.type === 'dir';
    row.innerHTML =
      '<span class="tree-caret' + (isDir ? '' : ' leaf') + '">' + I.chevron + '</span>' +
      '<span class="tree-icon">' + (isDir ? I.folder : I.file) + '</span>' +
      '<span class="tree-label">' + esc(isDir ? node.display : (state.files[node.path] || {}).title || node.name) + '</span>' +
      (isDir && node.files ? '<span class="tree-count">' + node.files + '</span>' : '');
    row.title = isDir ? node.path || '根目录' : (state.files[node.path] || {}).title || node.name;
    wrap.appendChild(row);

    if (isDir) {
      var box = document.createElement('div');
      box.className = 'tree-children';
      var open = !!state.expanded[node.path];
      box.style.display = open ? '' : 'none';
      if (open) wrap.classList.add('open');
      (node.children || []).forEach(function (c) { box.appendChild(makeNode(c)); });
      wrap.appendChild(box);

      row.addEventListener('click', function () {
        state.expanded[node.path] = !state.expanded[node.path];
        var nowOpen = state.expanded[node.path];
        wrap.classList.toggle('open', nowOpen);
        box.style.display = nowOpen ? '' : 'none';
        LS.set('expanded', state.expanded);
      });
    } else {
      row.addEventListener('click', function () { navigate(node.path); });
    }
    return wrap;
  }

  function expandAncestors(path) {
    var parts = String(path).split('/');
    if (parts.length > 1 && /\.(md|markdown)$/i.test(path)) parts.pop();
    else if (!/\.(md|markdown)$/i.test(path)) { /* 目录本身 */ }
    var acc = '';
    var changed = false;
    parts.forEach(function (p) {
      acc = acc ? acc + '/' + p : p;
      if (!state.expanded[acc]) { state.expanded[acc] = true; changed = true; }
    });
    if (changed) { LS.set('expanded', state.expanded); buildTree(); }
  }

  function syncTreeActive(path) {
    var rows = document.querySelectorAll('.tree-row');
    for (var i = 0; i < rows.length; i++) {
      rows[i].classList.toggle('active', rows[i].dataset.path === path);
    }
  }

  /* ------------------------------------------------------------------ */
  /* 面包屑                                                              */
  /* ------------------------------------------------------------------ */
  function renderCrumbs(path) {
    var el = $('crumbs');
    var html = '<a class="crumb" data-nav="">' +
      '<span class="tree-icon" style="color:var(--folder)">' + I.folder + '</span>根目录</a>';
    if (!path) { el.innerHTML = html; bindCrumbs(el); return; }

    var segs = path.split('/');
    var acc = '';
    segs.forEach(function (seg, idx) {
      acc = acc ? acc + '/' + seg : seg;
      var isLast = idx === segs.length - 1;
      var node = state.dirIndex[acc];
      var label = node ? node.display : (state.files[acc] ? state.files[acc].title : seg);
      html += '<span class="crumb-sep">' + I.chevron + '</span>' +
        '<a class="crumb' + (isLast ? ' current' : '') + '" data-nav="' + esc(acc) + '" title="' + esc(label) + '">' +
        esc(label) + '</a>';
    });
    el.innerHTML = html;
    bindCrumbs(el);
  }

  function bindCrumbs(el) {
    el.querySelectorAll('[data-nav]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        navigate(a.dataset.nav);
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* 路由                                                                */
  /* ------------------------------------------------------------------ */
  function navigate(path) {
    var target = '#/' + encPath(path || '');
    if (location.hash === target) route();
    else location.hash = target;
  }

  function parseHash() {
    var h = location.hash || '';
    if (h === '' || h === '#') return '';       /* 首次打开无哈希 → 首页 */
    if (h.indexOf('#/') !== 0) return null;     /* 页内锚点 → 交给浏览器 */
    return decPath(h.slice(2)).replace(/\/+$/, '');
  }

  function route() {
    var path = parseHash();
    if (path === null) return;            /* 页内锚点，交给浏览器 */

    /* 首页标签跳转：#/__tag__/标签名 */
    if (path.indexOf('__tag__/') === 0) {
      state.currentPath = '';
      state.activeTag = path.slice('__tag__/'.length);
      closeSidebar();
      pageEl.className = 'page';
      document.title = (state.manifest.site.title || '知识库');
      renderTagView(state.activeTag);
      syncTreeActive('');
      contentEl.scrollTop = 0;
      return;
    }

    state.currentPath = path;
    state.activeTag = null;
    closeSidebar();
    pageEl.className = 'page';
    document.body.classList.remove('reading');
    document.title = (state.manifest.site.title || '知识库');

    if (path) expandAncestors(path);

    if (!path) renderHome();
    else if (state.dirIndex[path]) renderFolder(path);
    else if (state.files[path]) { document.body.classList.add('reading'); renderNote(path); }
    else renderMissing(path);

    syncTreeActive(path);
    contentEl.scrollTop = 0;
  }

  function renderTagView(tag) {
    var paths = state.flat.filter(function (p) {
      return ((state.files[p] || {}).tags || []).indexOf(tag) !== -1;
    });
    var html = '<div class="folder-head">' +
      '<h1 class="folder-title">' + I.tag + esc(tag) + '</h1>' +
      '<div class="folder-desc">标签 · 共 ' + paths.length + ' 篇笔记</div></div>';
    if (!paths.length) {
      html += '<div class="empty">' + I.empty + '<p>没有使用这个标签的笔记</p></div>';
      pageEl.innerHTML = html;
      return;
    }
    html += '<div class="grid" id="tagGrid"></div>';
    pageEl.innerHTML = html;
    var host = $('tagGrid');
    paths.forEach(function (p) {
      host.appendChild(cardFor({ type: 'file', path: p, name: basename(p) }, 'file'));
    });
  }

  function renderMissing(path) {
    pageEl.innerHTML = '<div class="empty">' + I.empty +
      '<p>找不到这个位置：<code>' + esc(path) + '</code></p>' +
      '<p><a href="#/">返回首页</a></p></div>';
  }

  /* ------------------------------------------------------------------ */
  /* 首页                                                                */
  /* ------------------------------------------------------------------ */
  function renderHome() {
    var site = state.manifest.site;
    var st = state.manifest.stats;
    var rootKids = state.manifest.tree.children || [];
    var dirs = rootKids.filter(function (c) { return c.type === 'dir'; });
    /* index.md 已经在上面作为简介渲染，不再重复出现在卡片里 */
    var rootFiles = rootKids.filter(function (c) {
      return c.type === 'file' && !(c.name === 'index.md' && state.files['index.md']);
    });

    var recent = state.flat.slice().sort(function (a, b) {
      return new Date(state.files[b].mtime) - new Date(state.files[a].mtime);
    }).slice(0, 8);

    var tags = st.tags || [];

    var html =
      '<div class="hero">' +
        '<h1>' + esc(site.title || '我的知识库') + '</h1>' +
        '<p>' + esc(site.subtitle || '') + '</p>' +
        '<div class="hero-stats">' +
          '<div class="hero-stat"><div class="n">' + st.files + '</div><div class="l">篇笔记</div></div>' +
          '<div class="hero-stat"><div class="n">' + st.dirs + '</div><div class="l">个文件夹</div></div>' +
          '<div class="hero-stat"><div class="n">' + (st.words >= 10000 ? (st.words / 10000).toFixed(1) + '万' : st.words) + '</div><div class="l">总字数</div></div>' +
          '<div class="hero-stat"><div class="n">' + tags.length + '</div><div class="l">个标签</div></div>' +
        '</div>' +
      '</div>';

    if (state.files['index.md']) {
      html += '<div id="homeIntro" class="md" style="margin-bottom:8px"></div>';
    }

    html += '<div class="section-title">' + I.folder + '文件夹</div>';
    if (dirs.length || rootFiles.length) {
      html += '<div class="grid" id="homeGrid"></div>';
    } else {
      html += '<div class="empty">' + I.empty + '<p>还没有内容</p></div>';
    }

    html += '<div class="section-title">' + I.clock + '最近更新</div>';
    html += '<div class="recent-list">' + (recent.length ? recent.map(function (p) {
      var f = state.files[p];
      return '<a class="recent-item" href="#/' + encPath(p) + '">' + I.file +
        '<span class="t">' + esc(f.title) + '</span>' +
        '<span class="d">' + esc(fmtRelative(f.mtime)) + '</span></a>';
    }).join('') : '<div class="muted-note" style="padding:10px 13px">暂无笔记</div>') + '</div>';

    if (tags.length) {
      html += '<div class="section-title">' + I.tag + '标签</div><div class="bar">' +
        tags.slice(0, 40).map(function (t) {
          return '<a class="chip" href="#/__tag__/' + encodeURIComponent(t) + '">' + I.tag + esc(t) + '</a>';
        }).join('') + '</div>';
    }

    if (site.author || site.footer) {
      html += '<div class="muted-note" style="margin-top:34px;text-align:center">' +
        esc(site.footer || ('© ' + site.author)) + '</div>';
    }

    pageEl.innerHTML = html;

    var grid = $('homeGrid');
    if (grid) {
      dirs.forEach(function (d) { grid.appendChild(cardFor(d, 'dir')); });
      rootFiles.forEach(function (f) { grid.appendChild(cardFor(f, 'file')); });
    }

    if (state.files['index.md']) {
      var box = $('homeIntro');
      if (box) {
        loadNote('index.md').then(function (md) {
          var r = MiniMark.render(md, { noteDir: '', assetBase: baseUrl() });
          box.innerHTML = r.html;
        }).catch(function () { box.remove(); });
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* 文件夹页                                                            */
  /* ------------------------------------------------------------------ */
  function sortChildren(list) {
    var dir = state.desc ? -1 : 1;
    return list.slice().sort(function (a, b) {
      var av = a.type === 'dir' ? (a.display || a.name) : (state.files[a.path] || {}).title || a.name;
      var bv = b.type === 'dir' ? (b.display || b.name) : (state.files[b.path] || {}).title || b.name;
      if (state.sort === 'date') {
        var ad = a.type === 'dir' ? a.mtime : (state.files[a.path] || {}).mtime;
        var bd = b.type === 'dir' ? b.mtime : (state.files[b.path] || {}).mtime;
        return ((new Date(ad || 0)) - (new Date(bd || 0))) * dir;
      }
      return av.localeCompare(bv, 'zh-Hans-CN') * dir;
    });
  }

  function renderFolder(path) {
    var node = path ? state.dirIndex[path] : state.manifest.tree;
    var kids = node.children || [];
    var dirs = sortChildren(kids.filter(function (c) { return c.type === 'dir'; }));
    var allFiles = sortChildren(kids.filter(function (c) { return c.type === 'file'; }));
    /* _index.md 作为文件夹说明单独渲染，不重复出现在列表里 */
    var introFile = null;
    var files = allFiles.filter(function (f) {
      if (f.name === '_index.md' && !introFile) { introFile = f; return false; }
      return true;
    });

    if (state.activeTag) {
      dirs = [];
      files = files.filter(function (f) {
        return ((state.files[f.path] || {}).tags || []).indexOf(state.activeTag) !== -1;
      });
    }

    var tagSet = {};
    kids.forEach(function (c) {
      if (c.type === 'file') ((state.files[c.path] || {}).tags || []).forEach(function (t) { tagSet[t] = 1; });
    });
    var folderTags = Object.keys(tagSet).slice(0, 14);

    var html =
      '<div class="folder-head">' +
        '<h1 class="folder-title">' + (path ? I.folder : '') + esc(node.display || '根目录') + '</h1>' +
        '<div class="folder-desc">' + (path ? esc(path) + ' · ' : '') +
          files.length + ' 篇笔记' + (dirs.length ? ' · ' + dirs.length + ' 个子文件夹' : '') +
        '</div>' +
      '</div>';

    if (folderTags.length) {
      html += '<div class="bar">' +
        '<span class="chip' + (!state.activeTag ? ' on' : '') + '" data-tag="">全部</span>' +
        folderTags.map(function (t) {
          return '<span class="chip' + (state.activeTag === t ? ' on' : '') + '" data-tag="' + esc(t) + '">' +
            I.tag + esc(t) + '</span>';
        }).join('') + '</div>';
    }

    html += '<div id="folderIntro"></div>';

    if (dirs.length || files.length) {
      html += state.view === 'grid'
        ? '<div class="grid" id="folderGrid"></div>'
        : '<div class="list" id="folderGrid">' +
            '<div class="list-head"><div>名称</div><div class="col-size">大小</div><div>更新时间</div></div>' +
          '</div>';
    } else {
      html += '<div class="empty">' + I.empty + '<p>' +
        (state.activeTag ? '该标签下暂无笔记' : '这个文件夹还是空的') + '</p></div>';
    }

    pageEl.innerHTML = html;

    var host = $('folderGrid');
    dirs.forEach(function (d) { host.appendChild(cardFor(d, 'dir')); });
    files.forEach(function (f) { host.appendChild(cardFor(f, 'file')); });

    pageEl.querySelectorAll('[data-tag]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.activeTag = chip.dataset.tag || null;
        renderFolder(path);
        contentEl.scrollTop = 0;
      });
    });

    var introFiles = introFile ? [introFile] : [];
    if (introFiles.length) {
      var box = $('folderIntro');
      loadNote(introFiles[0].path).then(function (md) {
        var r = MiniMark.render(md, { noteDir: dirname(introFiles[0].path), assetBase: baseUrl() });
        box.innerHTML = '<div class="folder-intro md">' + r.html + '</div>';
      }).catch(function () { /* 忽略 */ });
    }
  }

  function cardFor(node, kind) {
    var isDir = kind === 'dir';
    var info = isDir ? null : (state.files[node.path] || {});
    var el = document.createElement('a');
    el.className = isDir ? 'card' : 'card';
    el.href = '#/' + encPath(node.path);

    var title = isDir ? node.display : (info.title || node.name);
    var icon = isDir ? I.folder : I.file;
    var meta = isDir
      ? (node.files + ' 篇' + (node.children.filter(function (c) { return c.type === 'dir'; }).length
          ? ' · ' + node.children.filter(function (c) { return c.type === 'dir'; }).length + ' 个子文件夹' : ''))
      : [fmtRelative(info.mtime), fmtWords(info.words)].filter(Boolean).join(' · ');

    var head = isDir
      ? '<div class="card-icon dir">' + icon + '</div>'
      : '<div class="card-icon md">' + icon + '</div>';

    var tagsHtml = (!isDir && (info.tags || []).length)
      ? '<div class="card-tags">' + info.tags.slice(0, 3).map(function (t) {
          return '<span class="tag">' + esc(t) + '</span>';
        }).join('') + '</div>'
      : '';

    var rowIcon = '<span style="display:contents">' + icon + '</span>';

    if (state.view === 'grid') {
      el.innerHTML = head +
        '<div class="card-body"><div class="card-name">' + esc(title) + '</div>' +
        '<div class="card-meta">' + esc(meta) + '</div>' + tagsHtml + '</div>';
    } else {
      el.className = 'row';
      el.innerHTML =
        '<div class="row-name' + (isDir ? ' dir' : '') + '">' + rowIcon + '<span>' + esc(title) + '</span></div>' +
        '<div class="col col-size">' + esc(isDir ? '' : fmtSize(info.size)) + '</div>' +
        '<div class="col">' + esc(isDir ? '' : fmtRelative(info.mtime)) + '</div>';
    }
    return el;
  }

  function fmtSize(b) {
    if (!b) return '';
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  }

  /* ------------------------------------------------------------------ */
  /* 笔记页                                                              */
  /* ------------------------------------------------------------------ */
  function loadNote(path) {
    if (state.noteCache[path]) return Promise.resolve(state.noteCache[path]);
    return fetch(baseUrl() + encPath(path), { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    }).then(function (txt) {
      state.noteCache[path] = txt;
      return txt;
    });
  }

  function renderNote(path) {
    var info = state.files[path];
    document.title = info.title + ' · ' + (state.manifest.site.title || '知识库');
    pageEl.innerHTML = '<div class="empty"><p>正在载入 …</p></div>';

    loadNote(path).then(function (md) {
      var r = MiniMark.render(md, { noteDir: dirname(path), assetBase: baseUrl() });
      var toc = r.toc.filter(function (t) { return t.level <= 4; });
      var withToc = r.toc.length >= 3;

      pageEl.className = 'page' + (withToc ? '' : ' narrow');

      var idx = state.flat.indexOf(path);
      var prev = idx > 0 ? state.flat[idx - 1] : null;
      var next = idx >= 0 && idx < state.flat.length - 1 ? state.flat[idx + 1] : null;

      var html =
        '<div class="note-head">' +
          '<h1 class="note-title">' + esc(info.title) + '</h1>' +
          '<div class="note-meta">' +
            (info.mtime ? '<span>' + I.calendar + ' ' + esc(fmtDate(info.mtime)) + '</span>' : '') +
            (info.words ? '<span class="dot"></span><span>' + esc(fmtWords(info.words)) + '</span>' : '') +
            (info.tags || []).map(function (t) {
              return '<span class="dot"></span><span class="tag">' + esc(t) + '</span>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="note-layout' + (withToc ? ' with-toc' : '') + '">' +
          '<article class="md" id="noteBody">' + r.html + '</article>' +
          (withToc ? '<aside class="toc-col"><nav class="toc" id="toc">' +
            '<div class="toc-title">目录</div>' +
            toc.map(function (t) {
              return '<a href="#' + t.id + '" data-anchor="' + t.id + '" class="lv' + t.level + '" title="' +
                esc(t.text) + '">' + esc(t.text) + '</a>';
            }).join('') + '</nav></aside>' : '') +
        '</div>';

      if (prev || next) {
        html += '<div class="pager">' +
          (prev ? '<a class="pager-item prev" href="#/' + encPath(prev) + '"><span class="k">上一篇</span>' +
            '<span class="v">' + esc(state.files[prev].title) + '</span></a>'
            : '<span class="pager-item placeholder"></span>') +
          (next ? '<a class="pager-item next" href="#/' + encPath(next) + '"><span class="k">下一篇</span>' +
            '<span class="v">' + esc(state.files[next].title) + '</span></a>'
            : '<span class="pager-item placeholder"></span>') +
          '</div>';
      }

      pageEl.innerHTML = html;

      /* 目录点击 + 滚动高亮 */
      var tocEl = $('toc');
      if (tocEl) {
        tocEl.querySelectorAll('a').forEach(function (a) {
          a.addEventListener('click', function (e) {
            e.preventDefault();
            var target = document.getElementById(a.dataset.anchor);
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        });
        setupScrollSpy(tocEl);
      }

      /* 页内锚点：交给浏览器但不要污染路由（#/ 开头的站内链接除外） */
      pageEl.querySelectorAll('#noteBody a[href^="#"]').forEach(function (a) {
        var href = a.getAttribute('href');
        if (href.indexOf('#/') === 0) return;
        a.addEventListener('click', function (e) {
          var id = href.slice(1);
          var target = id ? document.getElementById(id) : null;
          if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        });
      });

      /* 代码复制 */
      pageEl.querySelectorAll('.md-copy').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var block = btn.closest('.md-code-block');
          var code = block ? block.querySelector('code') : null;
          if (!code) return;
          copyText(code.innerText).then(function (ok) {
            btn.textContent = ok ? '已复制 ✓' : '复制失败';
            btn.classList.toggle('done', ok);
            setTimeout(function () { btn.textContent = '复制'; btn.classList.remove('done'); }, 1600);
          });
        });
      });

      renderMathIfNeeded();
    }).catch(function (err) {
      pageEl.innerHTML = '<div class="empty">' + I.empty +
        '<p>笔记载入失败：' + esc(err.message) + '</p>' +
        '<p class="muted-note">如果是本地直接双击打开 index.html，请改用 ' +
        '<code>python tools/build_site.py --serve</code> 启动本地服务。</p></div>';
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
    }
    return new Promise(function (resolve) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      resolve(ok);
    });
  }

  var spyHandler = null;
  function setupScrollSpy(tocEl) {
    if (spyHandler) contentEl.removeEventListener('scroll', spyHandler);
    var links = Array.prototype.slice.call(tocEl.querySelectorAll('a'));
    var ids = links.map(function (a) { return a.dataset.anchor; });
    var ticking = false;

    spyHandler = function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var best = -1;
        for (var i = 0; i < ids.length; i++) {
          var el = document.getElementById(ids[i]);
          if (!el) continue;
          if (el.getBoundingClientRect().top - contentEl.getBoundingClientRect().top <= 90) best = i;
          else break;
        }
        links.forEach(function (a, i) { a.classList.toggle('active', i === best); });
      });
    };
    contentEl.addEventListener('scroll', spyHandler, { passive: true });
    spyHandler();
  }

  /* ------------------------------------------------------------------ */
  /* 数学公式（可选，按需从 CDN 加载 KaTeX）                              */
  /* ------------------------------------------------------------------ */
  var KATEX = [
    ['https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/', 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/'],
    ['https://unpkg.com/katex@0.16.9/dist/', 'https://unpkg.com/katex@0.16.9/dist/'],
    ['https://lib.baomitu.com/KaTeX/0.16.9/', 'https://lib.baomitu.com/KaTeX/0.16.9/'],
    ['https://cdn.bootcdn.net/ajax/libs/KaTeX/0.16.9/', 'https://cdn.bootcdn.net/ajax/libs/KaTeX/0.16.9/']
  ];

  function loadScript(url, timeout) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; s.remove(); reject(new Error('timeout')); } }, timeout || 7000);
      s.src = url;
      s.onload = function () { if (!done) { done = true; clearTimeout(timer); resolve(); } };
      s.onerror = function () { if (!done) { done = true; clearTimeout(timer); s.remove(); reject(new Error('error')); } };
      document.head.appendChild(s);
    });
  }

  function renderMathIfNeeded() {
    var nodes = document.querySelectorAll('[data-tex]');
    if (!nodes.length || state.mathState === 'failed') return;
    if (state.mathState === 'ready') return paintMath();
    if (state.mathState === 'loading') return;

    state.mathState = 'loading';
    var i = 0;
    (function attempt() {
      if (i >= KATEX.length) { state.mathState = 'failed'; document.body.classList.add('no-katex'); return; }
      var base = KATEX[i++][0];
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = base + 'katex.min.css';
      document.head.appendChild(link);
      loadScript(base + 'katex.min.js').then(function () {
        state.mathState = 'ready';
        paintMath();
      }).catch(function () { link.remove(); attempt(); });
    })();
  }

  function paintMath() {
    var nodes = document.querySelectorAll('[data-tex]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.dataset.rendered) continue;
      var tex = el.getAttribute('data-tex');
      var display = el.classList.contains('math-block');
      try {
        window.katex.render(tex, el, { displayMode: display, throwOnError: false, errorColor: '#dc2626' });
        el.dataset.rendered = '1';
      } catch (e) { /* 保留原文 */ }
    }
  }

  /* ------------------------------------------------------------------ */
  /* 搜索                                                                */
  /* ------------------------------------------------------------------ */
  function ensureSearchData() {
    if (state.searchData) return Promise.resolve();
    return fetch(SITE_BASE + 'search-index.json', { cache: 'force-cache' }).then(function (r) {
      return r.json();
    }).then(function (data) {
      state.searchData = data;
      state.searchLower = {};
      Object.keys(data).forEach(function (k) { state.searchLower[k] = data[k].toLowerCase(); });
    });
  }

  function openSearch() {
    $('overlay').classList.add('open');
    var input = $('searchInput');
    input.value = '';
    input.focus();
    $('searchResults').innerHTML = '<div class="search-empty">输入关键词开始搜索</div>';
    state.results = [];
    state.cursor = 0;
    ensureSearchData();
  }

  function closeSearch() { $('overlay').classList.remove('open'); }

  function runSearch(q) {
    var query = q.trim().toLowerCase();
    var host = $('searchResults');
    if (!query) {
      host.innerHTML = '<div class="search-empty">输入关键词开始搜索</div>';
      state.results = [];
      return;
    }
    if (!state.searchData) {
      host.innerHTML = '<div class="search-empty">正在建立索引 …</div>';
      ensureSearchData().then(function () { runSearch(q); });
      return;
    }

    var hits = [];
    var paths = Object.keys(state.searchLower);
    for (var i = 0; i < paths.length; i++) {
      var p = paths[i];
      var lower = state.searchLower[p];
      var idx = lower.indexOf(query);
      if (idx === -1) continue;

      var info = state.files[p] || {};
      var titleLower = (info.title || '').toLowerCase();
      var tagHit = (info.tags || []).some(function (t) { return t.toLowerCase().indexOf(query) !== -1; });
      var count = lower.split(query).length - 1;

      var score = count;
      if (titleLower.indexOf(query) !== -1) score += 100;
      if (titleLower.indexOf(query) === 0) score += 40;
      if (tagHit) score += 50;

      hits.push({ path: p, score: score, idx: idx, count: count });
    }

    hits.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return new Date((state.files[b.path] || {}).mtime || 0) - new Date((state.files[a.path] || {}).mtime || 0);
    });
    hits = hits.slice(0, 60);
    state.results = hits;
    state.cursor = 0;

    if (!hits.length) {
      host.innerHTML = '<div class="search-empty">没有找到与「' + esc(q) + '」相关的笔记</div>';
      return;
    }

    host.innerHTML = hits.map(function (h, i) {
      var info = state.files[h.path] || {};
      var raw = state.searchData[h.path] || '';
      var start = Math.max(0, h.idx - 44);
      var end = Math.min(raw.length, h.idx + query.length + 76);
      var snippet = raw.slice(start, end).replace(/\s+/g, ' ').trim();
      var rel = h.idx - start;
      var marked = esc(snippet.slice(0, rel)) + '<mark>' +
        esc(snippet.slice(rel, rel + query.length)) + '</mark>' + esc(snippet.slice(rel + query.length));

      return '<div class="sr-item' + (i === 0 ? ' active' : '') + '" data-i="' + i + '" data-path="' + esc(h.path) + '">' +
        '<div class="sr-top"><span class="sr-title">' + highlightTitle(info.title || h.path, query) + '</span>' +
        '<span class="sr-dir">' + esc(dirname(h.path) || '根目录') + '</span></div>' +
        '<div class="sr-snippet">' + (start > 0 ? '… ' : '') + marked + (end < raw.length ? ' …' : '') + '</div>' +
        '</div>';
    }).join('');

    host.querySelectorAll('.sr-item').forEach(function (item) {
      item.addEventListener('click', function () {
        closeSearch();
        navigate(item.dataset.path);
      });
    });
  }

  function highlightTitle(title, query) {
    var t = String(title);
    var i = t.toLowerCase().indexOf(query);
    if (i === -1) return esc(t);
    return esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + query.length)) + '</mark>' + esc(t.slice(i + query.length));
  }

  function moveCursor(delta) {
    if (!state.results.length) return;
    state.cursor = (state.cursor + delta + state.results.length) % state.results.length;
    var items = document.querySelectorAll('.sr-item');
    items.forEach(function (el, i) { el.classList.toggle('active', i === state.cursor); });
    var active = items[state.cursor];
    if (active) active.scrollIntoView({ block: 'nearest' });
  }

  /* ------------------------------------------------------------------ */
  /* 事件绑定                                                            */
  /* ------------------------------------------------------------------ */
  function openSidebar() { $('app').classList.add('side-open'); }
  function closeSidebar() { $('app').classList.remove('side-open'); }

  function bindEvents() {
    $('brand').addEventListener('click', function () { navigate(''); });
    $('brand').addEventListener('keydown', function (e) { if (e.key === 'Enter') navigate(''); });
    $('menuBtn').addEventListener('click', openSidebar);
    $('backdrop').addEventListener('click', closeSidebar);

    $('sideSearch').addEventListener('click', openSearch);
    $('searchBtn').addEventListener('click', openSearch);
    $('overlay').addEventListener('mousedown', function (e) {
      if (e.target === $('overlay')) closeSearch();
    });

    var input = $('searchInput');
    input.addEventListener('input', function () { runSearch(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveCursor(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveCursor(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (state.results[state.cursor]) { closeSearch(); navigate(state.results[state.cursor].path); }
      } else if (e.key === 'Escape') { closeSearch(); }
    });

    $('themeBtn').addEventListener('click', function () {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    $('viewGrid').addEventListener('click', function () { setView('grid'); });
    $('viewList').addEventListener('click', function () { setView('list'); });

    $('sortBtn').addEventListener('click', function () {
      /* 名称 ↑ → 名称 ↓ → 时间 ↓ → 时间 ↑ → 名称 ↑ */
      if (state.sort === 'name' && !state.desc) { state.desc = true; }
      else if (state.sort === 'name' && state.desc) { state.sort = 'date'; state.desc = true; }
      else if (state.sort === 'date' && state.desc) { state.desc = false; }
      else { state.sort = 'name'; state.desc = false; }
      LS.set('sort', state.sort);
      LS.set('desc', state.desc);
      $('sortBtn').title = '排序：' + (state.sort === 'name' ? '名称' : '时间') + (state.desc ? ' ↓' : ' ↑');
      if (state.currentPath && state.dirIndex[state.currentPath]) renderFolder(state.currentPath);
      else route();
    });

    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
      if (typing) return;
      if (e.key === '/') { e.preventDefault(); openSearch(); }
      else if (e.key === 'Escape') closeSidebar();
    });

    window.addEventListener('hashchange', route);
  }

  function setView(v) {
    state.view = v;
    LS.set('view', v);
    $('viewGrid').classList.toggle('on', v === 'grid');
    $('viewList').classList.toggle('on', v === 'list');
    if (state.dirIndex[state.currentPath] !== undefined) renderFolder(state.currentPath);
  }

  /* ------------------------------------------------------------------ */
  /* 启动                                                                */
  /* ------------------------------------------------------------------ */
  function boot() {
    contentEl = $('content');
    pageEl = $('page');

    initTheme();
    state.view = LS.get('view', 'grid');
    state.sort = LS.get('sort', 'name');
    state.desc = LS.get('desc', false);
    state.expanded = LS.get('expanded', {});

    bindEvents();
    setView(state.view);

    fetch(SITE_BASE + 'manifest.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (manifest) {
      indexManifest(manifest);

      var site = manifest.site || {};
      $('brandTitle').textContent = site.title || '我的知识库';
      $('brandSub').textContent = site.subtitle || '';
      document.title = site.title || '我的知识库';

      var st = manifest.stats || {};
      $('footStats').textContent = (st.files || 0) + ' 篇 · ' + (st.dirs || 0) + ' 个文件夹';
      $('footUpdated').textContent = fmtRelative(manifest.generated);

      buildTree();
      route();
    }).catch(function (err) {
      pageEl.innerHTML = '<div class="empty">' + I.empty +
        '<h2 style="color:var(--text)">无法加载知识库索引</h2>' +
        '<p>' + esc(err.message) + '</p>' +
        '<p class="muted-note" style="max-width:520px;margin:14px auto 0;line-height:1.8">' +
        '请先在项目根目录执行构建命令后通过本地服务器访问：<br>' +
        '<code>python tools/build_site.py --serve</code></p></div>';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
