---
title: "这个博客的 Markdown 写作指南"
date: 2026-12-10
description: "新增文章、填写标题和标签，再用最常用的 Markdown 语法完成排版。"
tags: ["教程", "Markdown"]
cover: "/assets/covers/notes.svg"
pinned: false
draft: false
---

这个博客的每一篇文章都放在 `posts/` 目录中。复制一篇文章，修改文件名和开头的信息，就可以开始写新的内容。

## 文章开头

每篇文章开头都需要一段“frontmatter”，它用来记录文章信息：

```yaml
---
title: "我的新文章"
date: 2026-12-12
description: "显示在文章列表中的一小段简介。"
tags: ["学习", "记录"]
cover: "/assets/covers/notes.svg"
pinned: false
draft: false
---
```

文件名会成为文章链接的一部分。例如 `my-new-post.md` 会发布到：

```text
/posts/my-new-post/
```

建议使用英文小写单词和连字符，链接会更清楚。

## 常用语法

### 标题

```markdown
## 二级标题
### 三级标题
```

### 强调与链接

```markdown
**粗体文字**
*斜体文字*
~~删除线~~
[链接文字](https://example.com)
```

### 列表

```markdown
- 第一项
- 第二项

1. 第一步
2. 第二步
```

### 引用

```markdown
> 一段需要被强调的话。
```

### 图片

把图片放进 `assets/`，然后这样引用：

```markdown
![图片说明](/assets/example.png)
```

### 表格

| 项目 | 用途 |
| --- | --- |
| `title` | 文章标题 |
| `date` | 发布日期 |
| `tags` | 文章标签 |

## 草稿

把文章开头的 `draft` 改成 `true`，构建时就会暂时跳过这篇文章：

```yaml
draft: true
```

等准备发布时，再改回 `false`。

