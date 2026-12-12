import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const postsDir = path.join(rootDir, "posts");
const assetsDir = path.join(rootDir, "assets");
const srcDir = path.join(rootDir, "src");
const distDir = path.join(rootDir, "dist");

const config = JSON.parse(
  await fs.readFile(path.join(rootDir, "site.config.json"), "utf8"),
);

const isGitHubActions = process.env.GITHUB_ACTIONS === "true";
const [owner = "yourname", repoName = "my-blog"] = (
  (isGitHubActions && process.env.GITHUB_REPOSITORY) || "yourname/my-blog"
).split("/");

let customDomain = "";
try {
  customDomain = (await fs.readFile(path.join(rootDir, "CNAME"), "utf8")).trim();
} catch {
  customDomain = "";
}

function normalizeBasePath(value) {
  if (!value || value === "/") return "";
  const trimmed = value.trim().replace(/^\/+|\/+$/g, "");
  return trimmed ? `/${trimmed}` : "";
}

const inferredBasePath =
  customDomain || !isGitHubActions || repoName.endsWith(".github.io")
    ? ""
    : `/${repoName}`;
const basePath =
  config.basePath && config.basePath !== "/"
    ? normalizeBasePath(config.basePath)
    : normalizeBasePath(inferredBasePath);

const siteUrl = customDomain
  ? `https://${customDomain}`
  : isGitHubActions
    ? `https://${owner}.github.io${basePath}`
    : `http://127.0.0.1:4173${basePath}`;

function withBase(url = "") {
  if (!url) return basePath || "/";
  if (/^(?:[a-z]+:)?\/\//i.test(url) || url.startsWith("mailto:")) return url;
  if (url.startsWith("#")) return url;
  if (url.startsWith("/")) return `${basePath}${url}` || "/";
  return `${basePath}/${url}`.replace(/\/{2,}/g, "/");
}

function absoluteUrl(url = "") {
  return new URL(withBase(url), `${siteUrl}/`).href;
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeXml(value = "") {
  return escapeHtml(value);
}

function safeUrl(value = "") {
  const url = String(value).trim().replace(/^<|>$/g, "");
  if (/^(?:https?:|mailto:|tel:|#|\/|\.\/|\.\.\/)/i.test(url)) return url;
  return "#";
}

function parseFrontmatter(source) {
  const normalized = source.replace(/\r\n?/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { data: {}, body: normalized };
  }

  const end = normalized.indexOf("\n---", 4);
  if (end === -1) return { data: {}, body: normalized };

  const raw = normalized.slice(4, end);
  const body = normalized.slice(end + 4).replace(/^\n+/, "");
  const data = {};

  for (const line of raw.split("\n")) {
    const match = line.match(/^([\w-]+):\s*(.*)$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    let value = rawValue.trim();

    if (value.startsWith("[") && value.endsWith("]")) {
      try {
        value = JSON.parse(value.replace(/'/g, '"'));
      } catch {
        value = value
          .slice(1, -1)
          .split(",")
          .map((item) => item.trim().replace(/^["']|["']$/g, ""))
          .filter(Boolean);
      }
    } else if (value === "true" || value === "false") {
      value = value === "true";
    } else {
      value = value.replace(/^["']|["']$/g, "");
    }

    data[key] = value;
  }

  return { data, body };
}

function formatDate(date, style = "long") {
  const parsed = new Date(`${date}T12:00:00+08:00`);
  if (Number.isNaN(parsed.getTime())) return String(date);
  if (style === "short") {
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .format(parsed)
      .replaceAll("/", ".");
  }
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(parsed);
}

function readingTime(markdown) {
  const chineseCharacters = (markdown.match(/[\u3400-\u9fff]/g) || []).length;
  const latinWords = (markdown.replace(/[\u3400-\u9fff]/g, " ").match(/\b\w+\b/g) || [])
    .length;
  return Math.max(1, Math.ceil((chineseCharacters + latinWords * 1.6) / 400));
}

function slugifyHeading(value) {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/<[^>]+>/g, "")
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .replace(/\s+/g, "-") || "section"
  );
}

function renderInline(input = "") {
  const tokens = [];
  const keep = (html) => {
    const key = `@@INLINE_TOKEN_${tokens.length}@@`;
    tokens.push(html);
    return key;
  };

  let text = String(input);

  text = text.replace(/`([^`\n]+)`/g, (_, code) => {
    return keep(`<code>${escapeHtml(code)}</code>`);
  });

  text = text.replace(
    /!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)/g,
    (_, alt, url, title) => {
      const safe = safeUrl(url);
      const resolved = safe.startsWith("/") ? withBase(safe) : safe;
      return keep(
        `<img src="${escapeHtml(resolved)}" alt="${escapeHtml(alt)}"${
          title ? ` title="${escapeHtml(title)}"` : ""
        } loading="lazy">`,
      );
    },
  );

  text = text.replace(
    /\[([^\]]+)\]\((\S+?)(?:\s+"([^"]*)")?\)/g,
    (_, label, url, title) => {
      const safe = safeUrl(url);
      const resolved = safe.startsWith("/") ? withBase(safe) : safe;
      const external = /^https?:\/\//i.test(resolved);
      return keep(
        `<a href="${escapeHtml(resolved)}"${
          title ? ` title="${escapeHtml(title)}"` : ""
        }${external ? ' target="_blank" rel="noreferrer"' : ""}>${escapeHtml(label)}</a>`,
      );
    },
  );

  text = escapeHtml(text);
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
  text = text.replace(
    /(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,!，。！？])/g,
    "$1<em>$2</em>",
  );

  for (let index = 0; index < tokens.length; index += 1) {
    text = text.replace(`@@INLINE_TOKEN_${index}@@`, tokens[index]);
  }

  return text;
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isBlockStart(lines, index) {
  const line = lines[index] || "";
  if (!line.trim()) return true;
  if (/^```/.test(line)) return true;
  if (/^#{1,6}\s+/.test(line)) return true;
  if (/^>\s?/.test(line)) return true;
  if (/^\s*(?:[-*+]|\d+\.)\s+/.test(line)) return true;
  if (/^\s*(?:---+|\*\*\*+)\s*$/.test(line)) return true;
  if (
    line.includes("|") &&
    /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(
      lines[index + 1] || "",
    )
  ) {
    return true;
  }
  return false;
}

function renderMarkdown(markdown) {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const output = [];
  const headings = [];
  const headingIds = new Map();
  let index = 0;

  const uniqueHeadingId = (text) => {
    const base = slugifyHeading(text);
    const count = headingIds.get(base) || 0;
    headingIds.set(base, count + 1);
    return count ? `${base}-${count + 1}` : base;
  };

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.match(/^```([\w-]*)\s*$/);
    if (fence) {
      const language = fence[1] || "text";
      const code = [];
      index += 1;
      while (index < lines.length && !/^```\s*$/.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1;
      output.push(`<figure class="code-block">
  <figcaption><span>${escapeHtml(language)}</span><button class="copy-code" type="button">复制</button></figcaption>
  <pre><code class="language-${escapeHtml(language)}">${escapeHtml(code.join("\n"))}</code></pre>
</figure>`);
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].replace(/\s+#+\s*$/, "");
      const id = uniqueHeadingId(text);
      if (level === 2 || level === 3) {
        headings.push({ level, text: text.replace(/[*_`]/g, ""), id });
      }
      output.push(
        `<h${level} id="${escapeHtml(id)}">${renderInline(text)}</h${level}>`,
      );
      index += 1;
      continue;
    }

    if (/^\s*(?:---+|\*\*\*+)\s*$/.test(line)) {
      output.push("<hr>");
      index += 1;
      continue;
    }

    if (
      line.includes("|") &&
      /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(
        lines[index + 1] || "",
      )
    ) {
      const headers = splitTableRow(line);
      index += 2;
      const rows = [];
      while (
        index < lines.length &&
        lines[index].trim() &&
        lines[index].includes("|")
      ) {
        rows.push(splitTableRow(lines[index]));
        index += 1;
      }
      output.push(`<div class="table-wrap"><table>
  <thead><tr>${headers.map((cell) => `<th>${renderInline(cell)}</th>`).join("")}</tr></thead>
  <tbody>${rows
    .map(
      (row) =>
        `<tr>${headers
          .map((_, cellIndex) => `<td>${renderInline(row[cellIndex] || "")}</td>`)
          .join("")}</tr>`,
    )
    .join("")}</tbody>
</table></div>`);
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quoteLines = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^>\s?/, ""));
        index += 1;
      }
      output.push(
        `<blockquote>${quoteLines
          .filter(Boolean)
          .map((item) => `<p>${renderInline(item)}</p>`)
          .join("")}</blockquote>`,
      );
      continue;
    }

    const listMatch = line.match(/^(\s*)([-*+]|\d+\.)\s+(.+)$/);
    if (listMatch) {
      const ordered = /\d+\./.test(listMatch[2]);
      const items = [];
      while (index < lines.length) {
        const current = lines[index].match(/^(\s*)([-*+]|\d+\.)\s+(.+)$/);
        if (!current || /\d+\./.test(current[2]) !== ordered) break;
        let item = current[3];
        const task = item.match(/^\[([ xX])\]\s*(.*)$/);
        const checkbox = task
          ? `<input type="checkbox" disabled${task[1].toLowerCase() === "x" ? " checked" : ""}>`
          : "";
        if (task) item = task[2];
        items.push(`<li${checkbox ? ' class="task-item"' : ""}>${checkbox}${renderInline(item)}</li>`);
        index += 1;
      }
      const tag = ordered ? "ol" : "ul";
      output.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length && !isBlockStart(lines, index)) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    output.push(`<p>${renderInline(paragraph.join("\n"))}</p>`);
  }

  return { html: output.join("\n"), headings };
}

const postFiles = (await fs.readdir(postsDir)).filter((file) =>
  file.endsWith(".md"),
);

const posts = [];
for (const file of postFiles) {
  const source = await fs.readFile(path.join(postsDir, file), "utf8");
  const { data, body } = parseFrontmatter(source);
  if (data.draft === true) continue;

  const slug = file.replace(/\.md$/, "");
  const date = String(data.date || "1970-01-01");
  const title = String(data.title || slug);
  const description = String(
    data.description ||
      body
        .replace(/^#{1,6}\s+.*$/gm, "")
        .replace(/[`*_>#[\]()!-]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 120),
  );
  const tags = Array.isArray(data.tags)
    ? data.tags.map(String)
    : data.tags
      ? [String(data.tags)]
      : [];

  posts.push({
    slug,
    title,
    date,
    description,
    tags,
    cover: String(data.cover || "/assets/covers/notes.svg"),
    pinned: data.pinned === true,
    body,
    url: `/posts/${slug}/`,
    readingTime: readingTime(body),
  });
}

posts.sort((a, b) => {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  return new Date(b.date) - new Date(a.date);
});

const archivePosts = [...posts].sort(
  (a, b) => new Date(b.date) - new Date(a.date),
);
const allTags = [...new Set(posts.flatMap((post) => post.tags))].sort((a, b) =>
  a.localeCompare(b, "zh-CN"),
);
const stats = {
  posts: posts.length,
  tags: allTags.length,
  words: posts.reduce(
    (total, post) => total + (post.body.match(/\S/gu) || []).length,
    0,
  ),
};

const aboutSource = await fs.readFile(path.join(rootDir, "about.md"), "utf8");
const about = parseFrontmatter(aboutSource);
const aboutRendered = renderMarkdown(about.body);

function icon(name) {
  const icons = {
    home: '<path d="m3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"/>',
    posts:
      '<path d="M5 3h11l3 3v15H5z"/><path d="M15 3v4h4M8 11h8M8 15h8M8 19h5"/>',
    tags:
      '<path d="M20.6 13.6 12 22.2 1.8 12V1.8h10.2l8.6 8.6a1 1 0 0 1 0 1.4Z"/><circle cx="7.2" cy="7.2" r="1.4"/>',
    about:
      '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    search:
      '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    github:
      '<path d="M15 22v-4.2c.1-1.1-.4-2.1-1.2-2.8 4-.4 8.2-2 8.2-8.7a6.8 6.8 0 0 0-1.8-4.7 6.3 6.3 0 0 0-.2-4.7s-1.4-.4-4.7 1.8a16.4 16.4 0 0 0-8.6 0C3.4-7.5 2-7.1 2-7.1a6.3 6.3 0 0 0-.2 4.7A6.8 6.8 0 0 0 0 2.3c0 6.7 4.2 8.3 8.2 8.7A3.7 3.7 0 0 0 7 13.8V18"/>',
    mail:
      '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    arrow:
      '<path d="M5 12h14M13 6l6 6-6 6"/>',
  };
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.arrow}</svg>`;
}

function homeHero() {
  return `<section class="sakura-hero" style="background-image:url('${escapeHtml(withBase(config.hero))}')">
  <div class="hero-shade"></div>
  <div class="focusinfo">
    <a class="header-avatar" href="${escapeHtml(withBase("/about/"))}" aria-label="关于我">
      <img src="${escapeHtml(withBase(config.avatar))}" alt="${escapeHtml(config.author)} 的头像">
    </a>
    <h1>HI, ${escapeHtml(config.author.toLocaleUpperCase("en"))}<span>!</span></h1>
    ${
      config.subtitle
        ? `<div class="header-info"><p>${escapeHtml(config.subtitle)}</p></div>`
        : ""
    }
    <div class="hero-socials">
      ${(config.links || [])
        .map(
          (link) =>
            `<a href="${escapeHtml(safeUrl(link.url))}"${
              /^https?:/i.test(link.url)
                ? ' target="_blank" rel="noreferrer"'
                : ""
            } aria-label="${escapeHtml(link.label)}">${icon(link.icon)}</a>`,
        )
        .join("")}
    </div>
  </div>
  <a class="hero-scroll" href="#main-content" aria-label="向下浏览"><span></span></a>
</section>`;
}

function featureStrip() {
  return `<section class="top-feature" aria-label="精选文章">
  <div class="section-title">
    <h2><span class="leaf-mark">◆</span> Focus</h2>
    <p>近期的文章与记录</p>
  </div>
  <div class="feature-content">
    ${posts
      .slice(0, 3)
      .map(
        (post, index) => `<a class="feature-item feature-${index + 1}" href="${escapeHtml(withBase(post.url))}">
      <img src="${escapeHtml(withBase(post.cover))}" alt="" loading="${index ? "lazy" : "eager"}">
      <span class="feature-overlay"></span>
      <span class="feature-title">${escapeHtml(post.title)}</span>
    </a>`,
      )
      .join("")}
  </div>
</section>`;
}

function postCard(post) {
  return `<article class="post-list-thumb${post.pinned ? " is-pinned" : ""}">
  <div class="post-content-wrap">
    <div class="post-date">
      <span>${escapeHtml(formatDate(post.date, "short"))}</span>
      ${post.pinned ? "<em>置顶</em>" : ""}
    </div>
    <h2 class="post-title"><a href="${escapeHtml(withBase(post.url))}">${escapeHtml(post.title)}</a></h2>
    <div class="post-meta">
      <span>${post.readingTime} 分钟阅读</span>
      <span>${post.tags.length} 个标签</span>
    </div>
    <p class="post-text">${escapeHtml(post.description)}</p>
    <a class="post-more" href="${escapeHtml(withBase(post.url))}">阅读全文 <span>→</span></a>
  </div>
  <a class="post-thumb" href="${escapeHtml(withBase(post.url))}" tabindex="-1" aria-hidden="true">
    <img src="${escapeHtml(withBase(post.cover))}" alt="" loading="lazy">
  </a>
</article>`;
}

function pageShell({
  title,
  description,
  content,
  hero = "",
  current = "",
  type = "website",
  image = config.hero,
  bodyClass = "",
}) {
  const fullTitle = title
    ? `${title} - ${config.title}`
    : config.subtitle
      ? `${config.title} - ${config.subtitle}`
      : config.title;
  const canonical = absoluteUrl(current);
  const nav = [
    { href: "/", label: "首页" },
    { href: "/posts/", label: "文章" },
    { href: "/tags/", label: "标签" },
    { href: "/about/", label: "关于" },
  ];

  return `<!doctype html>
<html lang="zh-CN" class="no-js">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#edf5f2">
  <meta name="description" content="${escapeHtml(description || config.description)}">
  <meta name="generator" content="Markdown Journal">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <link rel="icon" href="${escapeHtml(withBase("/assets/favicon.svg"))}" type="image/svg+xml">
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(config.title)}" href="${escapeHtml(withBase("/feed.xml"))}">
  <meta property="og:type" content="${escapeHtml(type)}">
  <meta property="og:title" content="${escapeHtml(title || config.title)}">
  <meta property="og:description" content="${escapeHtml(description || config.description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(absoluteUrl(image))}">
  <meta name="twitter:card" content="summary_large_image">
  <title>${escapeHtml(fullTitle)}</title>
  <script>
    document.documentElement.classList.remove("no-js");
    try {
      const saved = localStorage.getItem("blog-theme");
      const theme = saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      document.documentElement.dataset.theme = theme;
    } catch {}
  </script>
  <link rel="stylesheet" href="${escapeHtml(withBase("/styles.css"))}">
</head>
<body class="${escapeHtml(bodyClass)}${current === "/" ? " home-page" : " inner-page"}" data-base="${escapeHtml(basePath)}">
  <a class="skip-link" href="#main-content">跳到正文</a>
  <div class="scroll-progress"><span></span></div>

  <header class="site-header${current === "/" ? " is-transparent" : " is-solid"}">
    <div class="header-inner">
      <a class="brand" href="${escapeHtml(withBase("/"))}">
        <img src="${escapeHtml(withBase("/assets/favicon.svg"))}" alt="">
        <span>${escapeHtml(config.title)}</span>
      </a>
      <button class="icon-button menu-button" type="button" aria-label="打开导航" aria-expanded="false" aria-controls="site-nav">
        <span></span><span></span><span></span>
      </button>
      <nav class="site-nav" id="site-nav" aria-label="主导航">
        ${nav
          .map(
            (item) =>
              `<a href="${escapeHtml(withBase(item.href))}"${
                current === item.href ? ' aria-current="page"' : ""
              }><span>${item.label}</span></a>`,
          )
          .join("")}
      </nav>
      <div class="header-actions">
        <button class="icon-button search-button" type="button" aria-label="搜索文章">
          ${icon("search")}
          <span class="shortcut">/</span>
        </button>
        <button class="icon-button theme-button" type="button" aria-label="切换明暗主题">
          <svg class="sun-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
          <svg class="moon-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.1A8.5 8.5 0 0 1 9.9 3.5 8.5 8.5 0 1 0 20.5 14Z"/></svg>
        </button>
      </div>
    </div>
  </header>

  ${hero}

  <div class="site-wrapper">
    <main id="main-content">
      ${content}
    </main>
    <footer class="site-footer">
      <p>${escapeHtml(config.footer)}</p>
      <p>© ${new Date().getFullYear()} ${escapeHtml(config.author)} · 内容许可：${escapeHtml(config.license)}</p>
    </footer>
  </div>

  <dialog class="search-dialog" id="search-dialog">
    <form method="dialog" class="search-dialog-head">
      <label for="search-input">搜索文章</label>
      <button class="icon-button" value="cancel" aria-label="关闭搜索">×</button>
    </form>
    <div class="search-box">
      ${icon("search")}
      <input id="search-input" type="search" placeholder="输入标题、简介或标签…" autocomplete="off">
      <kbd>Esc</kbd>
    </div>
    <div class="search-results" id="search-results">
      <p class="search-hint">输入关键词开始搜索</p>
    </div>
  </dialog>

  <button class="back-to-top" type="button" aria-label="回到顶部">↑</button>
  <script src="${escapeHtml(withBase("/client.js"))}" defer></script>
</body>
</html>`;
}

function homePage() {
  const content = `${featureStrip()}
<section class="site-main-home">
  <div class="section-title discovery-title">
    <div>
      <h2><span class="leaf-mark">◆</span> Discovery</h2>
      <p>共 ${stats.posts} 篇文章，${stats.tags} 个标签</p>
    </div>
    <a href="${escapeHtml(withBase("/posts/"))}">查看归档 <span>→</span></a>
  </div>
  <div class="post-list">
    ${posts.slice(0, 6).map(postCard).join("")}
  </div>
</section>`;

  return pageShell({
    title: "",
    description: config.description,
    content,
    hero: homeHero(),
    current: "/",
  });
}

function postsPage() {
  const groups = new Map();
  for (const post of archivePosts) {
    const year = post.date.slice(0, 4);
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(post);
  }

  const content = `<section class="page-hero compact">
  <span class="eyebrow">ALL STORIES</span>
  <h2>文章归档</h2>
  <p>共 ${stats.posts} 篇文章。慢慢写，也慢慢读。</p>
</section>
<section class="archive-list">
  ${[...groups.entries()]
    .map(
      ([year, list]) => `<div class="archive-year">
    <h2>${escapeHtml(year)}</h2>
    <div class="archive-items">
      ${list
        .map(
          (post) => `<a class="archive-item" href="${escapeHtml(withBase(post.url))}">
        <div class="archive-thumb"><img src="${escapeHtml(withBase(post.cover))}" alt="" loading="lazy"></div>
        <div class="archive-copy">
          <h3>${escapeHtml(post.title)}</h3>
          <p>${escapeHtml(post.description)}</p>
          <div><time datetime="${escapeHtml(post.date)}">${escapeHtml(formatDate(post.date))}</time><span>${post.readingTime} 分钟</span></div>
        </div>
        <span class="archive-arrow">${icon("arrow")}</span>
      </a>`,
        )
        .join("")}
    </div>
  </div>`,
    )
    .join("")}
</section>`;

  return pageShell({
    title: "文章",
    description: `浏览 ${config.title} 的全部文章。`,
    content,
    current: "/posts/",
  });
}

function tagsPage() {
  const content = `<section class="page-hero compact">
  <span class="eyebrow">TOPICS</span>
  <h2>文章标签</h2>
  <p>沿着感兴趣的关键词，找到相关的记录。</p>
</section>
<section class="tag-cloud">
  ${allTags
    .map((tag) => {
      const count = posts.filter((post) => post.tags.includes(tag)).length;
      return `<a href="${escapeHtml(withBase(`/tags/${encodeURIComponent(tag)}/`))}"><span># ${escapeHtml(tag)}</span><sup>${count}</sup></a>`;
    })
    .join("")}
</section>
<section class="section-block tag-preview">
  <div class="section-heading"><div><span class="eyebrow">EXPLORE</span><h2>标签下的文章</h2></div></div>
  <div class="post-list">
    ${posts.slice(0, 3).map(postCard).join("")}
  </div>
</section>`;

  return pageShell({
    title: "标签",
    description: `按标签浏览 ${config.title} 的文章。`,
    content,
    current: "/tags/",
  });
}

function tagPage(tag) {
  const taggedPosts = posts.filter((post) => post.tags.includes(tag));
  const content = `<section class="page-hero compact">
  <a class="back-link" href="${escapeHtml(withBase("/tags/"))}">← 所有标签</a>
  <span class="eyebrow">TOPIC</span>
  <h2># ${escapeHtml(tag)}</h2>
  <p>这个标签下共有 ${taggedPosts.length} 篇文章。</p>
</section>
<section class="post-list standalone-grid">
  ${taggedPosts.map(postCard).join("")}
</section>`;

  return pageShell({
    title: `# ${tag}`,
    description: `浏览标签 ${tag} 下的文章。`,
    content,
    current: `/tags/${encodeURIComponent(tag)}/`,
  });
}

function articlePage(post) {
  const rendered = renderMarkdown(post.body);
  const postIndex = archivePosts.findIndex((item) => item.slug === post.slug);
  const newer = postIndex > 0 ? archivePosts[postIndex - 1] : null;
  const older =
    postIndex < archivePosts.length - 1 ? archivePosts[postIndex + 1] : null;

  const toc = rendered.headings.length
    ? `<nav class="toc" aria-label="文章目录">
    <span>本文目录</span>
    <ol>${rendered.headings
      .map(
        (heading) =>
          `<li class="toc-level-${heading.level}"><a href="#${escapeHtml(heading.id)}">${escapeHtml(heading.text)}</a></li>`,
      )
      .join("")}</ol>
  </nav>`
    : `<nav class="toc"><span>本文目录</span><p>这篇文章没有小标题。</p></nav>`;

  const content = `<article class="article-shell">
  <header class="article-header">
    <div class="article-cover" style="background-image:url('${escapeHtml(withBase(post.cover))}')"></div>
    <div class="article-heading">
      <div class="tag-list">${post.tags
        .map(
          (tag) =>
            `<a href="${escapeHtml(withBase(`/tags/${encodeURIComponent(tag)}/`))}">#${escapeHtml(tag)}</a>`,
        )
        .join("")}</div>
      <h2>${escapeHtml(post.title)}</h2>
      <p class="article-description">${escapeHtml(post.description)}</p>
      <div class="article-meta">
        <span>${escapeHtml(config.author)}</span>
        <time datetime="${escapeHtml(post.date)}">${escapeHtml(formatDate(post.date))}</time>
        <span>${post.readingTime} 分钟阅读</span>
      </div>
    </div>
  </header>
  <div class="article-layout">
    <div class="article-content">
      ${toc}
      ${rendered.html}
      <div class="article-end"><span></span></div>
      <div class="license-note">本文采用 ${escapeHtml(config.license)} 许可协议，转载请注明出处。</div>
      <nav class="post-neighbors" aria-label="上下篇">
        ${
          newer
            ? `<a href="${escapeHtml(withBase(newer.url))}"><span>上一篇</span><strong>${escapeHtml(newer.title)}</strong></a>`
            : "<span></span>"
        }
        ${
          older
            ? `<a class="next" href="${escapeHtml(withBase(older.url))}"><span>下一篇</span><strong>${escapeHtml(older.title)}</strong></a>`
            : "<span></span>"
        }
      </nav>
    </div>
  </div>
</article>
<div class="reading-progress" aria-hidden="true"><span></span></div>`;

  return pageShell({
    title: post.title,
    description: post.description,
    content,
    current: post.url,
    type: "article",
    image: post.cover,
    bodyClass: "article-page",
  });
}

function aboutPage() {
  const content = `<article class="about-card">
  <header class="about-header">
    <span class="eyebrow">ABOUT</span>
    <h2>${escapeHtml(about.data.title || "关于我")}</h2>
    <p>${escapeHtml(about.data.description || config.description)}</p>
  </header>
  <div class="article-content about-content">
    ${aboutRendered.html}
  </div>
</article>`;

  return pageShell({
    title: "关于",
    description: about.data.description || config.description,
    content,
    current: "/about/",
  });
}

function notFoundPage() {
  return pageShell({
    title: "页面不存在",
    description: "你访问的页面不存在。",
    current: "/404.html",
    content: `<section class="not-found">
  <span>404</span>
  <h2>这一页还没有被写下</h2>
  <p>可能是链接有误，也可能是文章被移动了。</p>
  <a class="primary-button" href="${escapeHtml(withBase("/"))}">返回首页</a>
</section>`,
  });
}

async function writeRoute(route, html) {
  const cleanRoute = route.replace(/^\/|\/$/g, "");
  const target =
    cleanRoute && path.extname(cleanRoute)
      ? path.join(distDir, cleanRoute)
      : path.join(distDir, cleanRoute, "index.html");
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, html, "utf8");
}

async function copyDirectory(source, destination) {
  await fs.mkdir(destination, { recursive: true });
  for (const entry of await fs.readdir(source, { withFileTypes: true })) {
    const sourcePath = path.join(source, entry.name);
    const destinationPath = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      await copyDirectory(sourcePath, destinationPath);
    } else {
      await fs.copyFile(sourcePath, destinationPath);
    }
  }
}

await fs.rm(distDir, { recursive: true, force: true });
await fs.mkdir(distDir, { recursive: true });
await copyDirectory(assetsDir, path.join(distDir, "assets"));
await fs.copyFile(path.join(srcDir, "styles.css"), path.join(distDir, "styles.css"));
await fs.copyFile(path.join(srcDir, "client.js"), path.join(distDir, "client.js"));

if (customDomain) {
  await fs.writeFile(path.join(distDir, "CNAME"), `${customDomain}\n`, "utf8");
}
await fs.writeFile(path.join(distDir, ".nojekyll"), "", "utf8");

await writeRoute("/", homePage());
await writeRoute("/posts/", postsPage());
await writeRoute("/tags/", tagsPage());
await writeRoute("/about/", aboutPage());
await writeRoute("/404.html", notFoundPage());

for (const post of posts) {
  await writeRoute(post.url, articlePage(post));
}

for (const tag of allTags) {
  await writeRoute(`/tags/${tag}/`, tagPage(tag));
}

const searchIndex = posts.map((post) => ({
  title: post.title,
  description: post.description,
  tags: post.tags,
  date: post.date,
  url: withBase(post.url),
}));
await fs.writeFile(
  path.join(distDir, "search-index.json"),
  JSON.stringify(searchIndex),
  "utf8",
);

const feed = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(config.title)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(config.description)}</description>
    <language>zh-CN</language>
    <atom:link href="${escapeXml(absoluteUrl("/feed.xml"))}" rel="self" type="application/rss+xml"/>
    ${archivePosts
      .map(
        (post) => `<item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(absoluteUrl(post.url))}</link>
      <guid isPermaLink="true">${escapeXml(absoluteUrl(post.url))}</guid>
      <pubDate>${new Date(`${post.date}T00:00:00+08:00`).toUTCString()}</pubDate>
      <description>${escapeXml(post.description)}</description>
    </item>`,
      )
      .join("\n    ")}
  </channel>
</rss>`;
await fs.writeFile(path.join(distDir, "feed.xml"), feed, "utf8");

const sitemapRoutes = [
  "/",
  "/posts/",
  "/tags/",
  "/about/",
  ...posts.map((post) => post.url),
  ...allTags.map((tag) => `/tags/${encodeURIComponent(tag)}/`),
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapRoutes
  .map(
    (route) => `  <url>
    <loc>${escapeXml(absoluteUrl(route))}</loc>
  </url>`,
  )
  .join("\n")}
</urlset>`;
await fs.writeFile(path.join(distDir, "sitemap.xml"), sitemap, "utf8");
await fs.writeFile(
  path.join(distDir, "robots.txt"),
  `User-agent: *\nAllow: /\nSitemap: ${absoluteUrl("/sitemap.xml")}\n`,
  "utf8",
);

console.log(`Built ${posts.length} posts, ${allTags.length} tags -> ${distDir}`);
