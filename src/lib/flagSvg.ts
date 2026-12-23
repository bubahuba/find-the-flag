import type { Attachment } from "svelte/attachments";
import { observePanZoom } from "./flagPanZoom";

const svgTextCache = new Map<string, Promise<string>>();
/** Resolved SVG source text — enables synchronous hydrate after preload. */
const svgTextSync = new Map<string, string>();

let hydrateIdSeq = 0;

/** Fetch SVG text for flags in `grid` so tiles can paint before entrance animations. */
export function preloadFlagSvgsForGrid(
  flags: Iterable<{ image: string }>,
): Promise<void> {
  const paths = new Set<string>();
  for (const flag of flags) {
    const image = flag.image;
    paths.add(image.startsWith("/") ? image : `/${image}`);
  }
  return Promise.all([...paths].map((path) => loadSvgText(path))).then(() => {});
}

function loadSvgText(path: string): Promise<string> {
  const synced = svgTextSync.get(path);
  if (synced) return Promise.resolve(synced);

  let pending = svgTextCache.get(path);
  if (!pending) {
    pending = fetch(path, import.meta.env.DEV ? { cache: "no-store" } : undefined).then(
      (res) => {
        if (!res.ok) throw new Error(`Flag SVG: ${res.status}`);
        return res.text();
      },
    );
    pending = pending.then((text) => {
      svgTextSync.set(path, text);
      return text;
    });
    svgTextCache.set(path, pending);
  }
  return pending;
}

function paintFlagHost(host: HTMLElement, text: string): void {
  if (!host.isConnected) return;
  const idPrefix = `flag-${++hydrateIdSeq}`;
  host.innerHTML = prepareSvgMarkup(text, idPrefix);
  host.dataset.hydrated = "1";
  const pan = host.closest(".tile__flag-pan");
  if (pan instanceof HTMLElement && pan.closest(".tile__media--inspect")) {
    observePanZoom(pan);
  }
}

function tryHydrateHostSync(host: HTMLElement): boolean {
  const path = host.dataset.src;
  if (!path || host.dataset.hydrated === "1") return true;
  const text = svgTextSync.get(path);
  if (!text) return false;
  try {
    paintFlagHost(host, text);
    return true;
  } catch {
    return false;
  }
}

function uniquifySvgIds(svg: SVGElement, prefix: string): void {
  const map = new Map<string, string>();
  for (const el of svg.querySelectorAll("[id]")) {
    const old = el.getAttribute("id");
    if (!old) continue;
    const next = `${prefix}__${old}`;
    map.set(old, next);
    el.setAttribute("id", next);
  }
  if (map.size === 0) return;

  const entries = [...map.entries()].sort((a, b) => b[0].length - a[0].length);

  const esc = (id: string) => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const rewriteUrlRefs = (value: string): string => {
    let out = value;
    for (const [old, next] of entries) {
      out = out.replace(new RegExp(`url\\(#${esc(old)}\\)`, "gi"), `url(#${next})`);
    }
    return out;
  };

  const rewriteAttribute = (name: string, value: string): string => {
    const local = name.includes(":") ? name.slice(name.indexOf(":") + 1) : name;
    if (local === "href" && value.startsWith("#")) {
      const ref = value.slice(1);
      const mapped = map.get(ref);
      return mapped ? `#${mapped}` : value;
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

function uniquifySvgClasses(svg: SVGElement, prefix: string): void {
  const classNames = new Set<string>();

  for (const el of svg.querySelectorAll("[class]")) {
    for (const token of el.getAttribute("class")?.split(/\s+/) ?? []) {
      if (token) classNames.add(token);
    }
  }

  for (const style of svg.querySelectorAll("style")) {
    const text = style.textContent ?? "";
    const re = /\.([A-Za-z_][\w-]*)(?=[\s.{#,:>+~[\]]|$)/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
      classNames.add(match[1]!);
    }
  }

  if (classNames.size === 0) return;

  const pref = (name: string) => `${prefix}__${name}`;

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

function prepareSvgMarkup(text: string, idPrefix: string): string {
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

async function hydrateHost(host: HTMLElement): Promise<void> {
  const path = host.dataset.src;
  if (!path || host.dataset.hydrated === "1" || !host.isConnected) return;
  if (tryHydrateHostSync(host)) return;

  try {
    const text = await loadSvgText(path);
    if (!host.isConnected || host.dataset.hydrated === "1") return;
    paintFlagHost(host, text);
  } catch {
    if (!host.isConnected) return;
    host.innerHTML = `<img class="tile__flag-fallback" src="${path}" alt="" width="1200" height="800" decoding="async" />`;
    host.dataset.hydrated = "fallback";
  }
}

export function hydrateFlagSvgs(root: ParentNode): void {
  const hosts = root.querySelectorAll(".tile__flag[data-src]");
  for (const host of hosts) {
    if (host instanceof HTMLElement) void hydrateHost(host);
  }
}

/** Inline SVG from `data-src` on a `.tile__flag` host. */
export const attachFlagSvgHost: Attachment<HTMLElement> = (node) => {
  if (!tryHydrateHostSync(node)) void hydrateHost(node);
};