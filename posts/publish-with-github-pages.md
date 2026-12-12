---
title: "把这个博客发布到 GitHub Pages"
date: 2026-12-08
description: "从创建仓库到绑定域名，一份按顺序操作的 GitHub Pages 上线清单。"
tags: ["教程", "GitHub"]
cover: "/assets/covers/github.svg"
pinned: false
draft: false
---

这个项目已经配置好自动构建和发布。你只需要把它上传到一个 GitHub 仓库，并打开 GitHub Pages。

## 第一步：创建仓库

登录 GitHub，点击右上角的 **New repository**。

仓库名称可以填 `my-blog`，可见性选择 **Public**。免费账户的 GitHub Pages 需要公开仓库。

不需要勾选自动生成 README、`.gitignore` 或 License，因为这个项目里已经有对应文件。

## 第二步：上传项目

在项目目录中依次执行：

```bash
git init
git add .
git commit -m "初始化个人博客"
git branch -M main
git remote add origin https://github.com/你的用户名/my-blog.git
git push -u origin main
```

将命令里的“你的用户名”换成实际的 GitHub 用户名。

## 第三步：允许 Actions 部署

打开仓库的 **Settings → Pages**，在 **Build and deployment** 中选择：

```text
Source: GitHub Actions
```

然后打开仓库的 **Actions** 页面，等待 `Deploy blog to GitHub Pages` 运行完成。

默认网址通常是：

```text
https://你的用户名.github.io/my-blog/
```

如果你把仓库命名为 `你的用户名.github.io`，网址就是：

```text
https://你的用户名.github.io/
```

构建脚本会自动识别仓库名称，所以不需要手动修改文章链接里的子路径。

## 以后怎么更新

新增或修改 Markdown 后，提交并推送：

```bash
git add .
git commit -m "发布新文章"
git push
```

GitHub Actions 会自动重新生成并部署网站。

## 可选：绑定自己的域名

拥有域名后，在仓库根目录新建一个名为 `CNAME` 的文件，里面只写域名，例如：

```text
blog.example.com
```

然后在域名服务商处添加 GitHub Pages 文档要求的 DNS 记录，并在 **Settings → Pages → Custom domain** 中填写同一个域名。

首次部署成功后再配置域名，会更方便排查问题。

