# 我的知识库｜首次发布笔记教程

网站地址：https://jxyuan666.github.io/

本网站使用 Hugo 生成页面，使用 GitHub Pages 托管。你在本地用 Typora 编写 Markdown 笔记，再通过 GitHub Desktop 上传到仓库；GitHub Actions 会自动构建并更新网站。

> 当前可用流程是「Typora + GitHub Desktop」。专用的 Windows 一键发布器（.exe）还在后续开发中，完成后会替代手动整理文件和 GitHub Desktop 上传步骤。

## 一、网站知识分类

首页只保留以下五个知识领域：

- **VASP**：第一性原理计算、结构优化、DOS/PDOS、Bader 电荷等。
- **Python**：科研编程、数据处理、自动化脚本和可视化。
- **Linux**：Linux 命令、Shell、服务器和 HPC 使用记录。
- **Physics**：物理理论、凝聚态物理和电子结构相关知识。
- **Mathematics**：数学基础、数值方法和计算中使用的数学工具。

新增笔记时，分类名称必须与上面完全一致（包括大小写）。

## 二、第一次使用前：准备软件

Windows 11 电脑需要准备：

1. **Typora**：编写和保存 Markdown 笔记（.md）。
2. **GitHub Desktop**：把本地笔记提交并上传到 GitHub。
3. **GitHub 账号**：需要对本仓库有写入权限。

下载地址：

- Typora：https://typora.io/
- GitHub Desktop：https://desktop.github.com/

Hugo Extended 不是发布所必需的软件。只有想在上传前本地预览整站时，才需要另外安装 Hugo Extended。

## 三、第一次设置：把网站仓库克隆到电脑

这一步通常只做一次。

1. 安装并打开 GitHub Desktop。
2. 登录拥有本网站仓库写入权限的 GitHub 账号。
3. 选择 **File → Clone repository**。
4. 选择 **URL** 标签。
5. 输入仓库地址：

   https://github.com/jxyuan666/jxyuan666.github.io

6. 选择本地保存位置，例如 `D:\GitHub\jxyuan666.github.io`。
7. 点击 **Clone**，等待下载完成。
8. 确认当前仓库为 `jxyuan666.github.io`，当前分支为 `main`。

以后所有笔记都在这个本地仓库目录中新增或修改，不要每篇笔记都重新 Clone。

## 四、在 Typora 中创建第一篇笔记

下面以一篇 VASP 笔记为例。

### 1. 创建文章目录

在本地仓库中创建以下目录：

```text
content/
└── notes/
    └── vasp/
        └── surface-relaxation/
            ├── index.md
            └── images/
```

如果目录不存在，就手动新建。目录名建议使用小写英文和连字符，避免空格及特殊字符。

- `vasp` 是分类存储目录。
- `surface-relaxation` 是这篇文章的独立目录。
- `index.md` 是文章正文。
- `images` 用来存放这篇文章使用的图片。

其他分类目录名分别使用 `python`、`linux`、`physics` 和 `mathematics`。

### 2. 用 Typora 打开 index.md 并填写元数据

在文档最开头填写：

```yaml
---
title: "VASP 表面弛豫计算流程"
date: 2026-12-03
categories:
  - "VASP"
tags:
  - "Surface"
  - "Structural Optimization"
draft: false
---
```

字段说明：

| 字段 | 含义 | 填写要求 |
|---|---|---|
| title | 网页显示的文章标题 | 必填 |
| date | 发布日期 | 使用 YYYY-MM-DD |
| categories | 所属知识领域 | 必须是五个既定分类之一 |
| tags | 文章标签 | 可选，可以有多个 |
| draft | 是否为草稿 | 正式发布填写 `false` |

日期仅为示例。实际发布时填写你希望显示的日期。

### 3. 编写正文

元数据下方直接编写 Markdown 正文，例如：

```markdown
## 1. 计算目的

记录本次 VASP 表面弛豫计算的目的和模型信息。

## 2. 初始结构

说明 POSCAR 的构建方法、晶格参数和原子层数。

## 3. INCAR 参数

本次结构优化使用以下参数：

```text
IBRION = 2
ISIF   = 2
EDIFF  = 1E-5
EDIFFG = -0.02
```

## 4. 计算结果

记录 CONTCAR、能量变化和结构分析结果。
```

正文中的标题、段落、列表、表格和代码块会由网站主题统一排版。

**不要再额外添加一个与 `title` 相同的一级标题（`# ...`）**，文章详情页会自动显示 Front Matter 中的标题。

### 4. 插入图片

建议每篇文章的图片都放在自己的 `images` 文件夹内。

确保图片实际复制到：

```text
content/notes/vasp/surface-relaxation/images/
```

正文使用相对路径引用：

```markdown
![弛豫前后的结构对比](images/structure.png)
```

不要引用电脑其他位置的绝对路径，例如 `C:\Users\...\structure.png`，这类路径在网站服务器上无法访问。

如果使用 Typora 的图片自动复制功能，可在 Typora 偏好设置中将图片复制位置设为当前文档目录下的 `images` 文件夹。插入图片后，检查图片文件确实出现在该目录中。

### 5. 保存并检查目录

在 Typora 中保存 `index.md`。有图片时，文章目录应类似：

```text
surface-relaxation/
├── index.md
└── images/
    └── structure.png
```

没有图片时，`images` 文件夹可以不创建。

## 五、上传笔记并发布网站

每次发布新文章时重复本节即可。

1. 打开 GitHub Desktop。
2. 确认当前仓库是 `jxyuan666.github.io`，当前分支是 `main`。
3. 左侧 **Changes** 中应出现新建的文章目录和文件。
4. 检查 `index.md` 和文章图片都在变更列表中。
5. 在左下角填写提交说明，例如：`Add VASP note: surface relaxation`。
6. 点击 **Commit to main**。
7. 点击顶部的 **Push origin**，把提交推送到 GitHub。

推送成功后，GitHub Actions 会自动运行 Hugo 构建和 GitHub Pages 部署。你不需要手动生成 HTML，也不需要上传 `public` 文件夹。

## 六、确认发布成功

1. 打开仓库 Actions 页面：https://github.com/jxyuan666/jxyuan666.github.io/actions
2. 找到最新一次「构建并发布 Hugo 知识库」工作流。
3. 等待状态变成绿色的 **Success**。
4. 打开网站：https://jxyuan666.github.io/
5. 在首页对应分类下检查文章标题和日期。
6. 点击文章标题，检查正文、代码块和图片是否正常显示。

新文章会按照 Front Matter 中的 `date` 自动排序，日期较新的文章排在前面。网站部署需要等待 GitHub Actions 完成，不是即时更新。

## 七、常见问题排查

### 首页没有出现文章

- 检查 `draft` 是否为 `false`。
- 检查 `categories` 是否与五个分类之一完全一致。
- 检查文章是否放在 `content/notes/` 目录下。
- 检查 `index.md` 的 YAML 元数据是否有缩进或标点错误。
- 检查 GitHub Desktop 是否已经 Push 到 GitHub。

### 文章标题或日期不正确

检查 `index.md` 开头的 `title` 和 `date` 字段。日期格式应为 `YYYY-MM-DD`。

### 图片无法显示

- 确认图片文件已经提交到 GitHub。
- 确认 Markdown 图片路径使用相对路径。
- 确认文件名大小写与实际文件一致。
- 确认图片位于该文章目录内的 `images` 文件夹。

### GitHub Actions 构建失败

打开 Actions 中失败的工作流，进入 `build` 步骤查看错误日志。常见原因包括 YAML 格式错误、分类字段写错或 Markdown 文件路径不符合目录结构。

### 网站没有立即更新

先确认 Actions 工作流已经成功，再刷新网站。可以尝试强制刷新浏览器缓存。

## 八、以后发布新笔记的最简流程

完成第一次设置后，日常发布只需要：

1. 在仓库对应分类下新建文章目录。
2. 用 Typora 编辑 `index.md` 和图片。
3. 填好标题、日期、分类，设置 `draft: false`。
4. 在 GitHub Desktop 中 Commit to main。
5. 点击 Push origin。
6. 等待 Actions 成功，检查网站。

后续的 Knowledge Publisher Windows 桌面版将进一步自动完成目录创建、标题和日期填写、分类选择、图片整理及 GitHub 上传。
