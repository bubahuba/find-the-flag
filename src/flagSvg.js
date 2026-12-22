import { observePanZoom } from "./flagPanZoom.js";

/** @type {Map<string, Promise<string>>} */
const svgTextCache = new Map();

let hydrateIdSeq = 0;

/**
 * @param {string} path e.g. `/flags/hr.svg`
 */
function loadSvgText(path) {
  let pending = svgTextCache.get(path);
  if (!pending) {
    pending = fetch(path, import.meta.env.DEV ? { cache: "no-store" } : undefined).then(
      (res) => {
        if (!res.ok) throw new Error(`Flag SVG: ${res.status}`);
        return res.text();
      },
    );
    svgTextCache.set(path, pending);
  }
  return pending;
}

/**
 * IDs must be unique in the HTML document when SVGs are inlined; duplicate id="a"
 * breaks `<use href="#a">` (e.g. Barbados trident).
 *
 * @param {SVGElement} svg
 * @param {string} prefix
 */
function uniquifySvgIds(svg, prefix) {
  /** @type {Map<string, string>} */
  const map = new Map();
  for (const el of svg.querySelectorAll("[id]")) {
    const old = el.getAttribute("id");
    if (!old) continue;
    const next = `${prefix}__${old}`;
    map.set(old, next);
    el.setAttribute("id", next);
  }
  if (map.size === 0) return;

  const entries = [...map.entries()].sort((a, b) => b[0].length - a[0].length);

  /** @param {string} id */
  const esc = (id) => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  /** @param {string} value */
  const rewriteUrlRefs = (value) => {
    let out = value;
    for (const [old, next] of entries) {
      out = out.replace(new RegExp(`url\\(#${esc(old)}\\)`, "gi"), `url(#${next})`);
    }
    return out;
  };

  /** @param {string} name @param {string} value */
  const rewriteAttribute = (name, value) => {
    const local = name.includes(":") ? name.slice(name.indexOf(":") + 1) : name;
    if (local === "href" && value.startsWith("#")) {
      const ref = value.slice(1);
      return map.has(ref) ? `#${map.get(ref)}` : value;
    }
    if (
      local === "clip-path" ||
      local === "mask" ||
      local === "filter" ||
      local === "style" ||
      value.includes("url(#")
    ) {
      return rewriteUrlRefs(value);
    }
    return value;
  };

  for (const el of svg.querySelectorAll("*")) {
    for (const attr of Array.from(el.attributes)) {
      if (!attr.value.includes("#")) continue;
      const rewritten = rewriteAttribute(attr.name, attr.value);
      if (rewritten !== attr.value) el.setAttribute(attr.name, rewritten);
    }
  }
}

/**
 * Embedded `<style>` rules are global in the document; minified class names (`.F`)
 * collide across flags (e.g. Andorra yellow vs Uruguay brown).
 *
 * @param {SVGElement} svg
 * @param {string} prefix
 */
function uniquifySvgClasses(svg, prefix) {
  /** @type {Set<string>} */
  const classNames = new Set();

  for (const el of svg.querySelectorAll("[class]")) {
    for (const token of el.getAttribute("class")?.split(/\s+/) ?? []) {
      if (token) classNames.add(token);
    }
  }

  for (const style of svg.querySelectorAll("style")) {
    const text = style.textContent ?? "";
    const re = /\.([A-Za-z_][\w-]*)(?=[\s.{#,:>+~[\]]|$)/g;
    let match;
    while ((match = re.exec(text)) !== null) {
      classNames.add(match[1]);
    }
  }

  if (classNames.size === 0) return;

  /** @param {string} name */
  const pref = (name) => `${prefix}__${name}`;

  for (const style of svg.querySelectorAll("style")) {
    let text = style.textContent ?? "";
    const sorted = [...classNames].sort((a, b) => b.length - a.length);
    for (const name of sorted) {
      const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      text = text.replace(
        new RegExp(`\\.${esc}(?=[\\s.{#,:>+~\\[]|$)`, "g"),
        `.${pref(name)}`,
      );
    }
    style.textContent = text;
  }

  for (const el of svg.querySelectorAll("[class]")) {
    const next = el
      .getAttribute("class")
      ?.split(/\s+/)
      .filter(Boolean)
      .map((name) => pref(name))
      .join(" ");
    if (next) el.setAttribute("class", next);
    else el.removeAttribute("class");
  }
}

/**
 * @param {string} text
 * @param {string} idPrefix
 */
function prepareSvgMarkup(text, idPrefix) {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.querySelector("svg");
  if (!svg) throw new Error("Flag SVG: missing root");
  if (doc.querySelector("parsererror")) throw new Error("Flag SVG: parse error");
  if (!svg.getAttribute("viewBox")) {
    throw new Error("Flag SVG: missing viewBox (run npm run flags:viewbox)");
  }

  uniquifySvgIds(svg, idPrefix);
  uniquifySvgClasses(svg, idPrefix);

  svg.removeAttribute("width");
  svg.removeAttribute("height");
  if (!svg.getAttribute("preserveAspectRatio")) {
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  }
  svg.setAttribute("overflow", "visible");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("aria-hidden", "true");
  svg.style.shapeRendering = "geometricPrecision";
  if (!svg.getAttribute("xmlns")) {
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  }

  return svg.outerHTML;
}

/** @param {HTMLElement} host */
async function hydrateHost(host) {
  const path = host.dataset.src;
  if (!path || host.dataset.hydrated === "1") return;

  try {
    const text = await loadSvgText(path);
    const idPrefix = `flag-${++hydrateIdSeq}`;
    host.innerHTML = prepareSvgMarkup(text, idPrefix);
    host.dataset.hydrated = "1";
    const pan = host.closest(".tile__flag-pan");
    if (pan instanceof HTMLElement) observePanZoom(pan);
  } catch {
    host.innerHTML = `<img class="tile__flag-fallback" src="${path}" alt="" width="1200" height="800" decoding="async" />`;
    host.dataset.hydrated = "fallback";
  }
}

/** @param {ParentNode} root */
export function hydrateFlagSvgs(root) {
  const hosts = root.querySelectorAll(".tile__flag[data-src]");
  for (const host of hosts) {
    if (host instanceof HTMLElement) void hydrateHost(host);
  }
}