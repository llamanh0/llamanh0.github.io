(function () {
  const root = document.documentElement;
  const btn = document.getElementById("theme-toggle");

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

  // Project filter
  const filterButtons = document.querySelectorAll(".filter-btn");
  const cards = document.querySelectorAll(".project-card");

  if (filterButtons.length && cards.length) {
    filterButtons.forEach((button) => {
      button.setAttribute("aria-pressed", button.classList.contains("active"));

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

  // Hide placeholder label once a thumbnail finishes loading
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
})();
