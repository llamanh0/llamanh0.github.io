(function () {
  const root = document.documentElement;
  const btn = document.getElementById("theme-toggle");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const sunIcon =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  const moonIcon =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  function renderIcon(isDark) {
    if (!btn) return;
    btn.innerHTML = isDark ? sunIcon : moonIcon;
    btn.setAttribute(
      "aria-label",
      isDark ? "Switch to light theme" : "Switch to dark theme",
    );
  }

  renderIcon(root.getAttribute("data-theme") === "dark");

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
    const offsetX = linkRect.left - listRect.left;

    navIndicator.style.width = `${linkRect.width}px`;
    navIndicator.style.transform = `translateX(${offsetX}px)`;
    navIndicator.style.opacity = "1";

    if (!animate) {
      void navIndicator.offsetWidth;
      navIndicator.classList.add("is-ready");
    }
  }

  function initPage() {
    const filterButtons = document.querySelectorAll(".filter-btn");
    const cards = document.querySelectorAll(".project-card");

    if (filterButtons.length && cards.length) {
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

          cards.forEach((card) => {
            const match = filter === "all" || card.dataset.category === filter;
            card.classList.toggle("hidden", !match);
          });
        });
      });
    }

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
    const name = pathname.split("/").pop();
    return (name ? name.replace(/\.html$/i, "") : "index").toLowerCase();
  }

  function updateActiveNav(targetUrl, animate) {
    const targetKey = getPageKey(targetUrl.pathname);
    document.querySelectorAll(".nav-links a").forEach((link) => {
      const linkUrl = new URL(link.href, window.location.href);
      link.classList.toggle(
        "active",
        getPageKey(linkUrl.pathname) === targetKey,
      );
    });
    moveIndicator(animate);
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let isNavigating = false;
  let currentPath = window.location.pathname;

  async function navigateTo(url, pushHistory) {
    if (isNavigating) return;
    isNavigating = true;

    const main = document.querySelector("main");
    const exitDelay = reducedMotion.matches ? 0 : 140;

    updateActiveNav(url, true);

    if (main && exitDelay > 0) {
      main.classList.add("is-leaving");
    }

    if (window.location.protocol === "file:") {
      await sleep(exitDelay);
      window.location.href = url.href;
      return;
    }

    try {
      const [res] = await Promise.all([
        fetch(url.href, { headers: { "X-Requested-With": "fetch" } }),
        sleep(exitDelay),
      ]);

      if (!res.ok) throw new Error("Navigation failed");

      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      const nextMain = doc.querySelector("main");

      if (!nextMain || !main) {
        window.location.href = url.href;
        return;
      }

      document.title = doc.title;
      main.innerHTML = nextMain.innerHTML;

      if (pushHistory) {
        window.history.pushState({}, "", url.href);
      }
      currentPath = url.pathname;

      window.scrollTo({ top: 0, left: 0, behavior: "instant" });

      main.classList.remove("is-leaving");
      void main.offsetWidth;

      initPage();
      isNavigating = false;
    } catch {
      window.location.href = url.href;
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
    if (url.pathname === window.location.pathname) return;

    e.preventDefault();
    navigateTo(url, true);
  });

  window.addEventListener("popstate", () => {
    if (window.location.protocol === "file:") return;
    if (window.location.pathname === currentPath) return;
    navigateTo(new URL(window.location.href), false);
  });

  window.addEventListener("pageshow", () => {
    const main = document.querySelector("main");
    if (main) main.classList.remove("is-leaving");
    isNavigating = false;
    updateActiveNav(new URL(window.location.href), false);
  });

  window.addEventListener("resize", () => moveIndicator(false));

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => moveIndicator(false));
  }

  initPage();
  moveIndicator(false);
})();
