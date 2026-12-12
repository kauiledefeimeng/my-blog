const root = document.documentElement;
const basePath = document.body.dataset.base || "";
const siteHeader = document.querySelector(".site-header");
const isHomePage = document.body.classList.contains("home-page");

function setTheme(theme) {
  root.dataset.theme = theme;
  try {
    localStorage.setItem("blog-theme", theme);
  } catch {
    // The selected theme still applies for the current page.
  }
}

document.querySelector(".theme-button")?.addEventListener("click", () => {
  setTheme(root.dataset.theme === "dark" ? "light" : "dark");
});

const menuButton = document.querySelector(".menu-button");
const siteNav = document.querySelector(".site-nav");
menuButton?.addEventListener("click", () => {
  const isOpen = siteNav.classList.toggle("is-open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
});

document.querySelectorAll(".site-nav a").forEach((link) => {
  link.addEventListener("click", () => {
    siteNav.classList.remove("is-open");
    menuButton?.setAttribute("aria-expanded", "false");
  });
});

document.addEventListener("click", (event) => {
  if (
    siteNav?.classList.contains("is-open") &&
    !siteNav.contains(event.target) &&
    !menuButton?.contains(event.target)
  ) {
    siteNav.classList.remove("is-open");
    menuButton?.setAttribute("aria-expanded", "false");
  }
});

document.querySelectorAll(".copy-code").forEach((button) => {
  button.addEventListener("click", async () => {
    const code = button.closest(".code-block")?.querySelector("code")?.innerText;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      button.textContent = "已复制";
      setTimeout(() => {
        button.textContent = "复制";
      }, 1600);
    } catch {
      button.textContent = "复制失败";
    }
  });
});

const backToTop = document.querySelector(".back-to-top");
backToTop?.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

const progressBar = document.querySelector(".reading-progress span");
const pageProgressBar = document.querySelector(".scroll-progress span");
const tocLinks = [...document.querySelectorAll(".toc a")];
const articleHeadings = tocLinks
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);

function updateScrollState() {
  backToTop?.classList.toggle("is-visible", window.scrollY > 600);
  siteHeader?.classList.toggle("is-solid", !isHomePage || window.scrollY > 42);
  siteHeader?.classList.toggle("is-transparent", isHomePage && window.scrollY <= 42);

  if (pageProgressBar) {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    pageProgressBar.style.width = `${Math.min(100, Math.max(0, (window.scrollY / Math.max(1, scrollable)) * 100))}%`;
  }

  if (progressBar) {
    const article = document.querySelector(".article-content");
    if (article) {
      const start = article.offsetTop;
      const end = start + article.offsetHeight - window.innerHeight;
      const progress = Math.min(
        1,
        Math.max(0, (window.scrollY - start + 120) / Math.max(1, end - start + 120)),
      );
      progressBar.style.width = `${progress * 100}%`;
    }
  }

  if (tocLinks.length) {
    let activeIndex = 0;
    articleHeadings.forEach((heading, index) => {
      if (heading.getBoundingClientRect().top < 150) activeIndex = index;
    });
    tocLinks.forEach((link, index) => {
      link.classList.toggle("is-active", index === activeIndex);
    });
  }
}

window.addEventListener("scroll", updateScrollState, { passive: true });
updateScrollState();

const searchDialog = document.querySelector("#search-dialog");
const searchInput = document.querySelector("#search-input");
const searchResults = document.querySelector("#search-results");
let searchIndexPromise;
let searchTimer;

function loadSearchIndex() {
  searchIndexPromise ??= fetch(`${basePath}/search-index.json`).then((response) => {
    if (!response.ok) throw new Error("Search index could not be loaded");
    return response.json();
  });
  return searchIndexPromise;
}

function openSearch() {
  if (!searchDialog) return;
  searchDialog.showModal();
  setTimeout(() => searchInput?.focus(), 30);
  loadSearchIndex().catch(() => {
    if (searchResults) {
      searchResults.innerHTML =
        '<p class="search-empty">搜索索引加载失败，请刷新后重试。</p>';
    }
  });
}

document.querySelector(".search-button")?.addEventListener("click", openSearch);

document.addEventListener("keydown", (event) => {
  const target = event.target;
  const isTyping =
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target?.isContentEditable;

  if (event.key === "/" && !isTyping && !searchDialog?.open) {
    event.preventDefault();
    openSearch();
  }
});

function renderSearchResults(items, query) {
  if (!searchResults) return;
  if (!query.trim()) {
    searchResults.innerHTML =
      '<p class="search-hint">输入关键词开始搜索</p>';
    return;
  }
  if (!items.length) {
    searchResults.innerHTML =
      '<p class="search-empty">没有找到相关文章，换个关键词试试。</p>';
    return;
  }
  searchResults.innerHTML = items
    .slice(0, 10)
    .map(
      (item) => `<a class="search-result" href="${item.url}">
        <strong>${escapeResult(item.title)}</strong>
        <span>${escapeResult(item.description)}</span>
      </a>`,
    )
    .join("");
}

function escapeResult(value) {
  const element = document.createElement("span");
  element.textContent = String(value || "");
  return element.innerHTML;
}

searchInput?.addEventListener("input", () => {
  clearTimeout(searchTimer);
  const query = searchInput.value;
  searchTimer = setTimeout(async () => {
    try {
      const index = await loadSearchIndex();
      const normalized = query.toLocaleLowerCase("zh-CN").trim();
      const results = index.filter((item) => {
        const haystack = [item.title, item.description, ...(item.tags || [])]
          .join(" ")
          .toLocaleLowerCase("zh-CN");
        return haystack.includes(normalized);
      });
      renderSearchResults(results, query);
    } catch {
      if (searchResults) {
        searchResults.innerHTML =
          '<p class="search-empty">搜索索引加载失败，请刷新后重试。</p>';
      }
    }
  }, 90);
});

searchDialog?.addEventListener("click", (event) => {
  if (event.target === searchDialog) searchDialog.close();
});

searchDialog?.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    searchDialog.close();
  }
});

searchDialog?.addEventListener("close", () => {
  if (searchInput) searchInput.value = "";
  renderSearchResults([], "");
});
