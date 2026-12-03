# 我的知识库

本仓库使用 Hugo 构建个人知识库，并通过 GitHub Actions 发布到 GitHub Pages。

网站地址：<https://jxyuan666.github.io/>

## 本地预览

安装 Hugo Extended 后，在仓库根目录运行：

```powershell
hugo server -D
```

浏览器打开 Hugo 输出的本地地址（通常是 http://localhost:1313）。

## 新建笔记

笔记放在 content/notes/ 下，建议按主题建立目录，并使用 Hugo leaf bundle：

```text
content/
  notes/
    VASP/
      surface-relaxation/
        index.md
        images/
          structure.png
```

文章 Front Matter 示例：

```yaml
---
title: "VASP 表面弛豫计算"
date: 2026-12-03
categories: ["VASP"]
tags: ["Surface", "DFT"]
draft: false
---
```

图片使用相对路径引用，例如：

```markdown
![结构示意图](images/structure.png)
```

## 发布

推送到 main 分支后，GitHub Actions 会自动构建并发布网站。Pull Request 会先执行构建检查，不会覆盖线上站点。

GitHub 仓库设置应为 **Settings → Pages → Build and deployment → Source → GitHub Actions**。

## 迁移说明

本次迁移保留了原有 site/、tools/、批处理脚本及 notes/ 目录作为备份；新的 Hugo 网站从 content/ 读取内容。确认 Hugo 版本稳定后，再决定是否清理旧程序。
