/**
 * Extract palette colors from flag SVGs (FlagCDN-style flat fills).
 */

/** @type {readonly string[]} */
export const PALETTE = [
  "red",
  "blue",
  "light_blue",
  "green",
  "yellow",
  "white",
  "black",
  "orange",
  "purple",
  "brown",
  "pink",
  "grey",
];

const NAMED = /** @type {Record<string, string>} */ ({
  aliceblue: "#f0f8ff",
  aqua: "#00ffff",
  black: "#000000",
  blue: "#0000ff",
  gray: "#808080",
  grey: "#808080",
  red: "#ff0000",
  white: "#ffffff",
  yellow: "#ffff00",
  green: "#008000",
  orange: "#ffa500",
  purple: "#800080",
  pink: "#ffc0cb",
  brown: "#a52a2a",
});

/**
 * @param {string} raw
 * @returns {{ r: number; g: number; b: number } | null}
 */
function parseCssColor(raw) {
  if (!raw) return null;
  let s = raw.trim().toLowerCase();
  if (s === "none" || s === "transparent" || s === "currentcolor") return null;

  if (NAMED[s]) s = NAMED[s];

  let m = s.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    let hex = m[1];
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    if (hex.length === 8) hex = hex.slice(0, 6);
    const n = parseInt(hex, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  m = s.match(/^rgba?\(\s*([\d.]+)[,%\s]+([\d.]+)[,%\s]+([\d.]+)/);
  if (m) {
    return {
      r: clamp255(m[1]),
      g: clamp255(m[2]),
      b: clamp255(m[3]),
    };
  }

  return null;
}

function clamp255(n) {
  const x = Number(n);
  if (x <= 1) return Math.round(x * 255);
  return Math.round(Math.min(255, Math.max(0, x)));
}

/**
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @returns {[number, number, number]}
 */
function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  switch (max) {
    case rn:
      h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
      break;
    case gn:
      h = ((bn - rn) / d + 2) / 6;
      break;
    default:
      h = ((rn - gn) / d + 4) / 6;
  }
  return [h * 360, s, l];
}

/**
 * @param {number} r
 * @param {number} g
 * @param {number} b
 * @returns {string | null}
 */
export function classifyRgb(r, g, b) {
  const [h, s, l] = rgbToHsl(r, g, b);

  if (l < 0.13 && s < 0.5) return "black";
  if (l > 0.92 && s < 0.12) return "white";
  if (s < 0.1) return l > 0.82 ? "white" : "grey";

  if (h >= 15 && h < 42 && s > 0.45) {
    if (l < 0.42) return "brown";
    return "orange";
  }
  if (h >= 42 && h < 68) return "yellow";
  if (h >= 68 && h < 170) return "green";
  if (h >= 170 && h < 260) {
    return l >= 0.37 ? "light_blue" : "blue";
  }
  if (h >= 260 && h < 295) return "purple";
  if (h >= 295 && h < 330) return "purple";
  if (h >= 330 && h < 345) return l > 0.58 ? "pink" : "red";
  if (l < 0.4 && s < 0.35) return "brown";
  return "red";
}

/**
 * @param {string} svg
 * @returns {string[]}
 */
export function extractColorsFromSvg(svg) {
  const colorStrings = new Set();

  const attrRe =
    /\b(?:fill|stroke)\s*=\s*["']([^"']+)["']/gi;
  let match;
  while ((match = attrRe.exec(svg))) {
    colorStrings.add(match[1]);
  }

  const styleBlock = svg.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  if (styleBlock) {
    const decl =
      /(?:fill|stroke)\s*:\s*([^;"}\s]+)/gi;
    while ((match = decl.exec(styleBlock[1]))) {
      colorStrings.add(match[1]);
    }
  }

  const inlineStyle =
    /style\s*=\s*["'][^"']*?(?:fill|stroke)\s*:\s*([^;"']+)/gi;
  while ((match = inlineStyle.exec(svg))) {
    colorStrings.add(match[1]);
  }

  const hexInSvg = svg.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  for (const hex of hexInSvg) {
    colorStrings.add(hex);
  }

  const pathTags = svg.match(/<path\b[^>]*>/gi) || [];
  for (const tag of pathTags) {
    if (/\bfill\s*=/i.test(tag) || /\bstroke\s*=/i.test(tag)) continue;
    const d = tag.match(/\bd\s*=\s*["']([^"']+)["']/i)?.[1] ?? "";
    if (/M0\s+0\s*h/i.test(d) || /^M0\s+0[^a-z]/i.test(d)) {
      colorStrings.add("#000000");
    }
  }

  /** @type {Set<string>} */
  const palette = new Set();
  for (const raw of colorStrings) {
    const rgb = parseCssColor(raw);
    if (!rgb) continue;
    const label = classifyRgb(rgb.r, rgb.g, rgb.b);
    if (label && PALETTE.includes(label)) palette.add(label);
  }

  return [...palette].sort();
}