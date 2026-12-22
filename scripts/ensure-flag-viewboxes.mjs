/**
 * Add viewBox="0 0 <width> <height>" to flag SVGs that only have width/height.
 * Skips files that already have viewBox. Run after adding new flags under public/flags/.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const flagsDir = path.join(root, "public/flags");

/** @param {string} value */
function parseNum(value) {
  return parseFloat(String(value).replace(/px$/i, ""));
}

/** @param {string} text */
function addViewBox(text) {
  return text.replace(/^<svg\b([^>]*)>/i, (full, attrs) => {
    if (/\bviewBox=/i.test(attrs)) return full;

    const wm = attrs.match(/\bwidth=["']([^"']+)["']/i);
    const hm = attrs.match(/\bheight=["']([^"']+)["']/i);
    if (!wm || !hm) return full;

    const w = parseNum(wm[1]);
    const h = parseNum(hm[1]);
    if (!(w > 0 && h > 0)) return full;

    return `<svg${attrs} viewBox="0 0 ${w} ${h}">`;
  });
}

let changed = 0;
const missing = [];

for (const name of fs.readdirSync(flagsDir).filter((f) => f.endsWith(".svg"))) {
  const filePath = path.join(flagsDir, name);
  const orig = fs.readFileSync(filePath, "utf8");
  const next = addViewBox(orig);

  if (next !== orig) {
    fs.writeFileSync(filePath, next);
    changed++;
  }

  if (!/<svg[^>]*\bviewBox=/i.test(next)) {
    missing.push(name);
  }
}

console.log(`Updated ${changed} file(s) in public/flags`);
if (missing.length) {
  console.error("Still missing viewBox:", missing.join(", "));
  process.exit(1);
}