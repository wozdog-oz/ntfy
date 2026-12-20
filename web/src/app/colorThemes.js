// Custom fork: colour themes copied from the Daily Tasks app (Shared/Model/Appearance.swift, FR30).
// accent = buttons, counts and the header background; wash = soft tint behind the list.
export const COLOR_THEMES = {
  standard: { title: "Default", accent: { light: "#554d5e", dark: "#b4abbf" }, header: "#554d5e", wash: null },
  grove: { title: "Grove", accent: { light: "#2E8F4B", dark: "#4CC46C" }, header: "#2E8F4B", wash: "#34A853" },
  ocean: { title: "Ocean", accent: { light: "#0B7FA0", dark: "#3BB4D6" }, header: "#0B7FA0", wash: "#0F8FB3" },
  ember: { title: "Ember", accent: { light: "#C9480C", dark: "#FF8A4C" }, header: "#C9480C", wash: "#E8590C" },
  iris: { title: "Iris", accent: { light: "#6A4BEA", dark: "#9F8BFF" }, header: "#6A4BEA", wash: "#7D5CFF" },
  rose: { title: "Rose", accent: { light: "#CC356B", dark: "#FF6F9E" }, header: "#CC356B", wash: "#E0457B" },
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
