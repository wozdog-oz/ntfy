// Custom fork: colour themes copied from the Daily Tasks app (Shared/Model/Appearance.swift, FR30).
// accent = buttons, counts and the header background; wash = soft tint behind the list.
export const COLOR_THEMES = {
  // Default, Grove, Iris and Rose: Allan's colours (2026-12-20); dark accents are lighter tints of them
  standard: { title: "Default", accent: { light: "#284473", dark: "#8fa8d4" }, header: "#284473", wash: "#284473" },
  grove: { title: "Grove", accent: { light: "#416943", dark: "#8fc492" }, header: "#416943", wash: "#416943" },
  ocean: { title: "Ocean", accent: { light: "#0B7FA0", dark: "#3BB4D6" }, header: "#0B7FA0", wash: "#0F8FB3" },
  ember: { title: "Ember", accent: { light: "#C9480C", dark: "#FF8A4C" }, header: "#C9480C", wash: "#E8590C" },
  iris: { title: "Iris", accent: { light: "#434064", dark: "#a9a5d6" }, header: "#434064", wash: "#434064" },
  rose: { title: "Rose", accent: { light: "#6f404c", dark: "#d39aa8" }, header: "#6f404c", wash: "#6f404c" },
};

export const DEFAULT_COLOR_THEME = "standard";

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** Mix `top` over `base` at `alpha` (0..1), as opaque hex */
export const mixHex = (base, top, alpha) => {
  const b = toRgb(base);
  const t = toRgb(top);
  return toHex(b.map((v, i) => v + (t[i] - v) * alpha));
};
