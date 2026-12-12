# moonwithsand

一个零依赖、用 Markdown 写作、由 GitHub Actions 自动发布到 GitHub Pages 的个人博客。视觉采用 Sakura 的静态版设计：全屏封面、居中头像、悬浮导航、Focus 卡片和图文横向文章列表。

页面包含首页、文章归档、标签、搜索、关于页、RSS、站点地图和暗色模式。文章内容保存在自己的 Git 仓库中，不依赖数据库或服务器。

## 本地预览

需要 Node.js 20 或更高版本。

```bash
node scripts/serve.mjs
```

打开 `http://127.0.0.1:4173/` 即可预览。也可以只构建网站：

```bash
node scripts/build.mjs
```

生成结果位于 `dist/`。

## 第一次修改

编辑 `site.config.json`，修改博客名称、简介、作者、头像、社交链接和邮箱。

当前示例素材全部是中性抽象插图，不包含人物形象。正式使用前也可以替换为自己的图片：

- `assets/avatar.svg`：抽象叶子头像，可替换为正方形图片。
- `assets/hero.svg`：抽象山野封面，可替换为横图，尺寸至少为 `1600 × 900`。

替换后保持文件名不变，或者在 `site.config.json` 中修改对应路径。

三篇示例文章位于 `posts/`。修改 `posts/hello-world.md` 作为第一篇正式文章，或者直接删除全部示例后新建文章。

## 新建文章

在 `posts/` 中新建一个 `.md` 文件，例如 `reading-notes.md`：

```markdown
---
title: "我的阅读笔记"
date: 2026-12-12
description: "出现在文章列表里的一句话简介。"
tags: ["阅读", "笔记"]
cover: "/assets/covers/notes.svg"
pinned: false
draft: false
---

从这里开始写正文。
```

文件名会成为文章网址的一部分，建议使用英文小写单词和连字符。

## 发布到 GitHub Pages

1. 在 GitHub 创建一个名为 `my-blog` 的公开仓库。
2. 将本项目推送到仓库的 `main` 分支。
3. 打开仓库的 **Settings → Pages**。
4. 将 **Source** 设为 **GitHub Actions**。
5. 等待 **Actions** 中的部署任务完成。

项目站点地址通常是：

```text
https://你的用户名.github.io/my-blog/
```

如果仓库名称是 `你的用户名.github.io`，地址则是 `https://你的用户名.github.io/`。构建脚本会自动识别正确的子路径。

详细步骤见示例文章 `posts/publish-with-github-pages.md`。

## 原版 Sakura 与这个静态版

原版 [Sakura](https://github.com/mashirozx/sakura) 是 WordPress 主题，需要 PHP 和数据库，不能直接运行在 GitHub Pages 上。

本项目将它最具辨识度的视觉结构转成了静态网页，并保留 Markdown、Git 和 GitHub Pages 的长期写作流程。如果你以后希望使用完整 WordPress 原版，需要准备支持 PHP 和 MySQL 的主机，将解压后的主题放到 `wp-content/themes/Sakura/`，再在 WordPress 后台启用。

## 可选：绑定域名

在项目根目录新建 `CNAME` 文件，只写一个域名：

```text
blog.example.com
```

构建时会自动将 `CNAME` 复制到发布目录。之后按照 GitHub Pages 的提示配置 DNS 和 HTTPS。

## 目录说明

```text
posts/                  Markdown 文章
assets/                 图片、头像和横幅
scripts/build.mjs       静态网站生成器
scripts/serve.mjs       本地预览服务器
src/styles.css          页面样式
src/client.js           交互脚本
site.config.json        站点配置
.github/workflows/      GitHub Pages 自动部署
```

## 许可说明

页面布局参考自 Sakura 主题，示例头像和封面为本项目原创的抽象插图。Sakura 采用 GPL-2.0-or-later 许可，许可全文位于 `licenses/Sakura-GPL-2.0.txt`。

