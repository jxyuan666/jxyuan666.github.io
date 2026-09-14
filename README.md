# 我的知识库 · GitHub Pages 云端笔记站

一个**云端网盘风格**的个人知识库：左边是文件夹树，右边是网格 / 列表视图，点开 `.md` 文件即可阅读。
所有内容都是纯 Markdown 文件，推送后 GitHub Actions 自动构建并发布。

- 线上地址：<https://jxyuan666.github.io/>
- 仓库地址：<https://github.com/jxyuan666/jxyuan666.github.io>

---

## 一、第一次使用（只做一次）

### 1. 在 GitHub 上建仓库

打开 <https://github.com/new>，填写：

| 项目 | 值 |
| :--- | :--- |
| Repository name | `jxyuan666.github.io`（必须完全一致） |
| 可见性 | Public（**私有仓库用不了免费的 Pages**） |
| Initialize this repository | **什么都不要勾选** |

### 2. 把本地文件推上去

双击 **`发布到GitHub.bat`**，脚本会自动完成初始化、提交和推送。
第一次推送会弹出 GitHub 登录窗口，按提示授权即可。

> 也可以手动执行：
>
> ```bash
> git init
> git branch -M main
> git remote add origin https://github.com/jxyuan666/jxyuan666.github.io.git
> git add -A
> git commit -m "初始化知识库"
> git push -u origin main
> ```

### 3. 打开 Pages

进入仓库 **Settings → Pages**，把 **Build and deployment → Source** 设为 **GitHub Actions**。

等 Actions 跑完（约 1 分钟），访问 <https://jxyuan666.github.io/> 即可。

---

## 二、日常使用

| 想做什么 | 怎么做 |
| :--- | :--- |
| 写新笔记 | 双击 `新建笔记.bat`，按提示输入标题和文件夹 |
| 本地看效果 | 双击 `预览网站.bat`，浏览器自动打开 <http://127.0.0.1:8000/> |
| 发布到线上 | 双击 `发布到GitHub.bat` |
| 直接用编辑器写 | 在 `notes/` 里新建 `.md` 文件即可，中文文件名没问题 |

也可以手动跑命令：

```bash
python tools/build_site.py --serve --watch   # 预览（改动自动重建）
python tools/build_site.py --clean           # 只构建到 dist/
node tools/selftest.js                       # 渲染器自检
```

---

## 三、目录结构

```text
.
├─ notes/                    ← 你只需要关心这个目录
│  ├─ index.md               首页简介
│  ├─ 00-入门指南/
│  ├─ 10-论文阅读/
│  ├─ 20-算法笔记/
│  ├─ 30-代码片段/
│  ├─ 40-实验记录/
│  └─ 90-日常杂记/
├─ site/                     网站外壳（HTML / CSS / JS，零外部依赖）
│  ├─ index.html
│  └─ assets/{app.js, style.css, markdown.js, highlight.js}
├─ tools/
│  ├─ build_site.py          构建脚本：扫描笔记 → manifest.json + 全文索引
│  ├─ selftest.js            渲染器自检（82 项）
│  └─ new_note.py            交互式新建笔记
├─ site.config.json          站点标题、副标题、作者
├─ .github/workflows/deploy.yml  自动构建与发布
└─ dist/                     构建产物（已 gitignore，由 Action 生成）
```

---

## 四、笔记写法

### 元信息（front-matter）

```markdown
---
title: 笔记标题
date: 2026-09-10
tags: [标签A, 标签B]
summary: 一句话摘要
---
```

| 字段 | 说明 |
| :--- | :--- |
| `title` | 卡片与页面标题；不写则取正文第一个 `#` 标题，再取文件名 |
| `date` | 显示日期，并用于「最近更新」排序 |
| `tags` | 标签，可用于筛选、搜索与标签页 |
| `summary` | 摘要 |
| `draft` | 写 `true` 则这篇不会发布 |

### 文件夹命名

`10-论文阅读` 这种带数字前缀的名字，**页面只显示「论文阅读」**，数字仅用于控制排序。

### 文件夹说明页

在文件夹里放 `_index.md`，内容会显示在该文件夹页面顶部。

### 图片与附件

放在笔记旁边，用相对路径引用，构建时会自动复制：

```markdown
![晶界分割结果](images/result.png)
```

### 链接其他笔记

```markdown
参见 [MC Dropout 与预测熵](不确定性量化/MC%20Dropout%20与预测熵.md)
```

构建时会自动转换成站内路由。

### 忽略某些文件

以 `.` 或 `_` 开头的文件 / 文件夹会被跳过（`_index.md` 除外），可以放草稿。

---

## 五、功能一览

- **文件夹树**：可展开折叠，自动定位到当前笔记，展开状态本地记忆
- **网格 / 列表视图**：一键切换，按名称或时间排序
- **全文搜索**：按 `/` 或 `Ctrl + K`，支持标题、标签、正文，带高亮片段
- **标签系统**：首页标签云 + 文件夹内标签筛选
- **笔记阅读**：右侧自动目录、滚动高亮、上一篇 / 下一篇
- **Markdown**：标题、表格、任务列表、嵌套列表、引用、代码高亮（16 种语言）、
  折叠块、原始 HTML、相对路径链接与图片自动重写
- **数学公式**：`$...$` 与 `$$...$$`，联网时自动加载 KaTeX，离线时优雅降级
- **代码复制**：代码块右上角一键复制
- **深色 / 浅色主题**：跟随系统，可手动切换并记忆
- **响应式**：手机上侧栏变成抽屉

---

## 六、技术说明

- **零外部依赖**：Markdown 渲染器和语法高亮都是自带的，不依赖任何 CDN，
  断网也能正常使用（只有数学公式需要联网加载 KaTeX）
- **构建脚本只用 Python 标准库**，不需要 `pip install`
- 构建时优先用 **git 提交时间** 作为笔记的更新时间，所以「最近更新」反映真实修改时间
- 站点是纯静态的，`dist/` 里是一堆 HTML / CSS / JS / JSON 文件

---

## 七、常见问题

**Q：为什么不能直接双击 `index.html`？**
浏览器不允许 `file://` 页面读取本地的 `manifest.json`。请用 `预览网站.bat` 启动本地服务。

**Q：改了笔记，线上没更新？**
打开仓库的 **Actions** 页看构建日志。最常见的原因是 Pages 的 Source 没设成
**GitHub Actions**，或者构建失败了（日志里有红叉）。

**Q：想换导航栏标题？**
改 `site.config.json` 里的 `title` / `subtitle`。

**Q：想部署到子路径（比如 `用户名.github.io/notes/`）？**
改 `site/assets/app.js` 第一行的 `SITE_BASE`，例如 `var SITE_BASE = '/notes';`。

**Q：仓库能不能设成私有？**
GitHub Pages 在私有仓库上需要付费计划。免费方案必须 Public。

**Q：内容会不会丢？**
不会。所有笔记都是仓库里的普通 `.md` 文件，本地也有一份，GitHub 上还有完整历史。
