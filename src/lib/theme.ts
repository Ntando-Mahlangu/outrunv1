export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "outrun-theme";

// Runs before hydration (see ThemeInitScript, strategy="beforeInteractive")
// so the correct theme is on <html> before first paint — no flash of the
// wrong theme. Dark is the default; only an explicit "light" in
// localStorage switches it, so a first-time visitor always sees the
// dark theme regardless of their OS preference (docs/outrun/01: the
// near-black "liquid chrome" look is the baseline, light is an opt-in).
export const THEME_INIT_SCRIPT = `
(function () {
  try {
    if (localStorage.getItem("${THEME_STORAGE_KEY}") === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    }
  } catch (e) {}
})();
`;
