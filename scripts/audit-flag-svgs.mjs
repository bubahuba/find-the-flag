/**
 * Static audit of public/flags/*.svg — run: node scripts/audit-flag-svgs.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const flagsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/flags");

/** @param {string} text */
function collectIds(text) {
  return [...text.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
}

/** @param {string} text */
function collectFragmentRefs(text) {
  /** @type {{ attr: string, id: string }[]} */
  const refs = [];
  for (const m of text.matchAll(
    /(?:\bhref|xlink:href)\s*=\s*["']#([^"']+)["']/g,
  )) {
    refs.push({ attr: "href", id: m[1] });
  }
  for (const m of text.matchAll(/url\(#([^)]+)\)/g)) {
    refs.push({ attr: "url()", id: m[1] });
  }
  return refs;
}

/** @param {string} text @param {Set<string>} ids */
function brokenRefs(text, ids) {
  const bad = [];
  for (const { attr, id } of collectFragmentRefs(text)) {
    if (!ids.has(id)) bad.push(`${attr} → #${id}`);
  }
  return bad;
}

/**
 * Old flagSvg bug: replacing every `#id` substring corrupted hex fills like #b00 when id=b exists.
 * @param {string} text @param {Set<string>} ids
 */
function hexCorruptionRisk(text, ids) {
  /** @type {string[]} */
  const risks = [];
  for (const id of ids) {
    if (!/^[a-fA-F0-9]+$/.test(id)) continue;
    const re = new RegExp(`(?:fill|stroke)\\s*=\\s*["']#${id}[0-9a-fA-F]{2,}["']`, "g");
    if (re.test(text)) risks.push(`id="${id}" + hex fill/stroke containing #${id}…`);
  }
  return risks;
}

/** @param {string} text */
function viewBoxIssues(text) {
  const issues = [];
  const vb = text.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (!vb) {
    issues.push("missing viewBox");
    return issues;
  }
  const w = text.match(/\bwidth\s*=\s*["']([^"']+)["']/i);
  const h = text.match(/\bheight\s*=\s*["']([^"']+)["']/i);
  if (w && h) {
    const parts = vb[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4) {
      const vbW = parts[2];
      const vbH = parts[3];
      const pw = parseFloat(w[1]);
      const ph = parseFloat(h[1]);
      if (pw > 0 && ph > 0) {
        const ratioVb = vbW / vbH;
        const ratioPx = pw / ph;
        if (Math.abs(ratioVb - ratioPx) > 0.02) {
          issues.push(
            `viewBox aspect ${ratioVb.toFixed(3)} ≠ width/height ${ratioPx.toFixed(3)}`,
          );
        }
      }
    }
  }
  if (/preserveAspectRatio\s*=\s*["']none["']/i.test(text)) {
    issues.push("preserveAspectRatio=none (may stretch)");
  }
  return issues;
}

const files = fs.readdirSync(flagsDir).filter((f) => f.endsWith(".svg")).sort();

/** @type {Record<string, string[]>} */
const report = {
  brokenRefs: [],
  hexRisk: [],
  viewBox: [],
  uses: [],
};

for (const file of files) {
  const text = fs.readFileSync(path.join(flagsDir, file), "utf8");
  const ids = new Set(collectIds(text));
  const broken = brokenRefs(text, ids);
  if (broken.length) report.brokenRefs.push(`${file}: ${broken.join(", ")}`);

  const hex = hexCorruptionRisk(text, ids);
  if (hex.length) report.hexRisk.push(`${file}: ${hex.join("; ")}`);

  const vb = viewBoxIssues(text);
  if (vb.length) report.viewBox.push(`${file}: ${vb.join("; ")}`);

  const useCount = (text.match(/<use\b/g) || []).length;
  if (useCount) report.uses.push(`${file} (${useCount}× <use>)`);
}

console.log("=== Broken internal #refs ===");
console.log(report.brokenRefs.length ? report.brokenRefs.join("\n") : "(none)");

console.log("\n=== Hex + short id clash (broke inlined view before fix) ===");
console.log(report.hexRisk.length ? report.hexRisk.join("\n") : "(none)");

console.log("\n=== viewBox / aspect notes ===");
console.log(report.viewBox.length ? report.viewBox.join("\n") : "(none)");

console.log(`\n=== Files with <use> (${report.uses.length}) ===`);
console.log(report.uses.join("\n"));