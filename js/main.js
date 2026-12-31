(function () {
  const root = document.documentElement;
  const btn = document.getElementById("theme-toggle");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const sunIcon =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  const moonIcon =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  function syncThemeMeta(isDark) {
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = isDark ? "#0e0e11" : "#f5f5f2";
  }

  function renderIcon(isDark) {
    if (!btn) return;
    btn.innerHTML = isDark ? sunIcon : moonIcon;
    btn.setAttribute(
      "aria-label",
      isDark ? "Switch to light theme" : "Switch to dark theme",
    );
  }

  const initialDark = root.getAttribute("data-theme") === "dark";
  renderIcon(initialDark);
  syncThemeMeta(initialDark);

  if (btn) {
    btn.addEventListener("click", () => {
      const nextDark = root.getAttribute("data-theme") !== "dark";
      if (nextDark) {
        root.setAttribute("data-theme", "dark");
        localStorage.setItem("theme", "dark");
      } else {
        root.removeAttribute("data-theme");
        localStorage.setItem("theme", "light");
      }
      renderIcon(nextDark);
      syncThemeMeta(nextDark);
    });
  }

  // Sliding active nav underline
  const navList = document.querySelector(".nav-links");
  let navIndicator = null;

  if (navList) {
    navIndicator = document.createElement("span");
    navIndicator.className = "nav-indicator";
    navIndicator.setAttribute("aria-hidden", "true");
    navList.appendChild(navIndicator);
    navList.classList.add("has-indicator");
  }

  function moveIndicator(animate) {
    if (!navList || !navIndicator) return;
    const activeLink = navList.querySelector("a.active");

    if (!activeLink) {
      navIndicator.style.opacity = "0";
      return;
    }

    if (!animate) {
      navIndicator.classList.remove("is-ready");
    }

    const listRect = navList.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();

    navIndicator.style.width = `${linkRect.width}px`;
    navIndicator.style.transform = `translateX(${linkRect.left - listRect.left}px)`;
    navIndicator.style.opacity = "1";

    if (!animate) {
      void navIndicator.offsetWidth;
      navIndicator.classList.add("is-ready");
    }
  }

  function initPage() {
    document.querySelectorAll(".filters").forEach((group) => {
      const filterButtons = group.querySelectorAll(".filter-btn");
      const selector = group.dataset.filterTarget || ".project-card";
      const items = document.querySelectorAll(selector);

      if (filterButtons.length && items.length) {
        filterButtons.forEach((button) => {
          button.setAttribute(
            "aria-pressed",
            button.classList.contains("active"),
          );

          button.addEventListener("click", () => {
            const filter = button.dataset.filter;
            filterButtons.forEach((b) => {
              const isActive = b === button;
              b.classList.toggle("active", isActive);
              b.setAttribute("aria-pressed", isActive);
            });

            items.forEach((item) => {
              const match =
                filter === "all" || item.dataset.category === filter;
              item.classList.toggle("hidden", !match);
            });
          });
        });
      }
    });

    document.querySelectorAll(".thumb img").forEach((img) => {
      const hidePlaceholder = () => {
        const label = img.previousElementSibling;
        if (label && label.tagName === "SPAN") {
          label.remove();
        }
      };

      if (img.complete && img.naturalWidth > 0) {
        hidePlaceholder();
      } else {
        img.addEventListener("load", hidePlaceholder, { once: true });
      }
    });
  }

  function getPageKey(pathname) {
    const clean = pathname.replace(/\/+$/, "");
    const last = clean.split("/").pop();
    if (!last || last === "index" || last === "index.html") return "index";
    return last.replace(/\.html$/i, "").toLowerCase();
  }

  function updateActiveNav(targetUrl, animate) {
    const targetKey = getPageKey(targetUrl.pathname);
    document.querySelectorAll(".nav-links a").forEach((link) => {
      const linkUrl = new URL(link.href, window.location.href);
      const isExternal =
        link.target === "_blank" ||
        (targetUrl.protocol === "file:"
          ? linkUrl.protocol !== "file:"
          : linkUrl.origin !== targetUrl.origin);
      const isCurrent =
        !isExternal && getPageKey(linkUrl.pathname) === targetKey;
      link.classList.toggle("active", isCurrent);
      if (isCurrent) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
    moveIndicator(animate);
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let activeController = null;
  let currentKey = getPageKey(window.location.pathname);

  async function navigateTo(url, pushHistory) {
    const main = document.querySelector("main");
    if (!main) {
      window.location.href = url.href;
      return;
    }

    if (activeController) {
      activeController.abort();
    }
    const controller = new AbortController();
    activeController = controller;

    const exitMs = reducedMotion.matches ? 0 : 135;

    updateActiveNav(url, true);

    if (exitMs > 0) {
      main.classList.remove("is-entering");
      main.classList.add("is-leaving");
    }

    if (window.location.protocol === "file:") {
      await sleep(exitMs);
      if (!controller.signal.aborted) {
        window.location.href = url.href;
      }
      return;
    }

    try {
      const [res] = await Promise.all([
        fetch(url.href, {
          signal: controller.signal,
          headers: { "X-Requested-With": "fetch" },
        }),
        sleep(exitMs),
      ]);

      if (controller.signal.aborted) return;
      if (!res.ok) throw new Error("Navigation failed");

      const html = await res.text();
      if (controller.signal.aborted) return;

      const doc = new DOMParser().parseFromString(html, "text/html");
      const nextMain = doc.querySelector("main");
      if (!nextMain) {
        window.location.href = url.href;
        return;
      }

      // Swap DOM while main is completely invisible (opacity: 0)
      main.classList.remove("is-leaving");
      main.classList.add("is-entering");

      document.title = doc.title;
      main.innerHTML = nextMain.innerHTML;

      if (pushHistory) {
        window.history.pushState({}, "", url.href);
      }
      currentKey = getPageKey(url.pathname);

      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      initPage();

      // Force layout, then smoothly fade + rise new content in
      void main.offsetHeight;
      requestAnimationFrame(() => {
        if (!controller.signal.aborted) {
          main.classList.remove("is-entering");
        }
      });
    } catch (err) {
      if (err && err.name === "AbortError") return;
      window.location.href = url.href;
    } finally {
      if (activeController === controller) {
        activeController = null;
      }
    }
  }

  document.addEventListener("click", (e) => {
    const link = e.target.closest("a");
    if (!link) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
      return;
    if (link.target === "_blank" || link.hasAttribute("download")) return;

    const rawHref = link.getAttribute("href");
    if (
      !rawHref ||
      rawHref.startsWith("#") ||
      rawHref.startsWith("mailto:") ||
      rawHref.startsWith("tel:")
    ) {
      return;
    }

    const url = new URL(link.href, window.location.href);
    const isFile = window.location.protocol === "file:";

    if (isFile && url.protocol !== "file:") return;
    if (!isFile && url.origin !== window.location.origin) return;
    if (/\.pdf$/i.test(url.pathname)) return;

    const targetKey = getPageKey(url.pathname);
    if (targetKey === currentKey) {
      e.preventDefault();
      window.scrollTo({
        top: 0,
        behavior: reducedMotion.matches ? "auto" : "smooth",
      });
      return;
    }

    e.preventDefault();
    navigateTo(url, true);
  });

  window.addEventListener("popstate", () => {
    if (window.location.protocol === "file:") return;
    const nextKey = getPageKey(window.location.pathname);
    if (nextKey === currentKey) return;
    navigateTo(new URL(window.location.href), false);
  });

  window.addEventListener("pageshow", () => {
    const main = document.querySelector("main");
    if (main) {
      main.classList.remove("is-leaving", "is-entering");
    }
    currentKey = getPageKey(window.location.pathname);
    updateActiveNav(new URL(window.location.href), false);
  });

  window.addEventListener("resize", () => moveIndicator(false));

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => moveIndicator(false));
  }

  initPage();
  moveIndicator(false);
})();
