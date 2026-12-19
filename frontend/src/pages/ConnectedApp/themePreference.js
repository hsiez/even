const key = "eve-lens.theme";

export function restoreThemePreference(browser) {
  try {
    const theme = browser.localStorage.getItem(key);
    if (theme === "light" || theme === "dark")
      browser.document.documentElement.dataset.eveLensTheme = theme;
  } catch {
    return;
  }
}

export function saveThemePreference(browser, theme) {
  try {
    browser?.localStorage.setItem(key, theme);
  } catch {
    return;
  }
}
