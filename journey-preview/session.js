(() => {
  const page = document.querySelector(".session-page-theme");
  const button = page.querySelector(".session-page-theme__toggle");
  const storageKey = "mimi-personal-home-theme";

  function applyTheme(theme) {
    page.dataset.theme = theme;
    button.setAttribute("aria-pressed", String(theme === "dark"));
  }

  try {
    applyTheme(localStorage.getItem(storageKey) === "dark" ? "dark" : "light");
  } catch {
    applyTheme("light");
  }

  button.addEventListener("click", () => {
    const theme = page.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(theme);
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // Keep the theme active for this visit if storage is unavailable.
    }
  });
  button.hidden = false;
})();

(() => {
  const triggers = document.querySelectorAll(".journey-faq-trigger");
  for (const trigger of triggers) {
    trigger.addEventListener("click", () => {
      const open = trigger.getAttribute("aria-expanded") !== "true";
      for (const item of triggers) {
        const expanded = item === trigger && open;
        item.setAttribute("aria-expanded", String(expanded));
        document.getElementById(item.getAttribute("aria-controls"))
          .setAttribute("aria-hidden", String(!expanded));
      }
    });
  }
})();
