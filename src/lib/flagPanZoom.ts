/** Visual inspect magnification (when pointer zoom is active). */
export const BASE_INSPECT_ZOOM = 4.5;

/** Min CSS pixels on the long edge of the pan layer — SVG draws at this size, then shrinks to fit the tile. */
export const MIN_FLAG_PAN_PX = 1000;

export function panZoomForViewport(
  viewportWidthPx: number,
  viewportHeightPx: number,
): number {
  const longer = Math.max(viewportWidthPx, viewportHeightPx);
  if (longer <= 0) return BASE_INSPECT_ZOOM;
  return Math.max(BASE_INSPECT_ZOOM, MIN_FLAG_PAN_PX / longer);
}

export function setPanZoom(
  pan: HTMLElement,
  viewportWidthPx: number,
  viewportHeightPx: number,
): number {
  const zoom = panZoomForViewport(viewportWidthPx, viewportHeightPx);
  pan.style.setProperty("--inspect-zoom", String(zoom));
  return zoom;
}

const observers = new WeakMap<HTMLElement, ResizeObserver>();

/**
 * Keep `--inspect-zoom` in sync with tile size (game + gallery). Idempotent per pan node.
 */
export function observePanZoom(pan: HTMLElement): void {
  if (observers.has(pan)) return;

  const media = pan.closest(".tile__media");
  const measureTarget = media instanceof HTMLElement ? media : pan.parentElement;
  if (!measureTarget) return;

  const sync = () => {
    const rect = measureTarget.getBoundingClientRect();
    setPanZoom(pan, rect.width, rect.height);
  };

  sync();
  const ro = new ResizeObserver(sync);
  ro.observe(measureTarget);
  observers.set(pan, ro);
}

export function currentPanZoom(pan: HTMLElement): number {
  const raw = getComputedStyle(pan).getPropertyValue("--inspect-zoom").trim();
  const zoom = Number.parseFloat(raw);
  return Number.isFinite(zoom) && zoom > 0 ? zoom : BASE_INSPECT_ZOOM;
}