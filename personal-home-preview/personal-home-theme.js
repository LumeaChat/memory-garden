(() => {
  const page = document.querySelector(".personal-home");
  const button = page.querySelector(".personal-home__theme-toggle");
  const storageKey = "mimi-personal-home-theme";

  function applyTheme(theme) {
    page.dataset.theme = theme;
    button.setAttribute("aria-pressed", String(theme === "dark"));
  }

  const plum = new URLSearchParams(window.location.search).get("plum");
  if (plum === "original") page.dataset.plum = "original";

  if (plum === "original" || plum === "rich") {
    applyTheme("dark");
  } else {
    try {
      applyTheme(localStorage.getItem(storageKey) === "dark" ? "dark" : "light");
    } catch {
      applyTheme("light");
    }
  }

  button.addEventListener("click", () => {
    const theme = page.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(theme);
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // The toggle still works for this visit when storage is unavailable.
    }
  });
  button.hidden = false;
})();
