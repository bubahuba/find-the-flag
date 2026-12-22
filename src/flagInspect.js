import {
  currentPanZoom,
  observePanZoom,
} from "./flagPanZoom.js";

const DRAG_THRESHOLD_PX = 10;

/** @param {number} tx @param {number} ty @param {number} w @param {number} h @param {number} zoom */
function clampPan(tx, ty, w, h, zoom) {
  const minX = w - w * zoom;
  const minY = h - h * zoom;
  return {
    x: Math.min(0, Math.max(minX, tx)),
    y: Math.min(0, Math.max(minY, ty)),
  };
}

/** @param {number} cx @param {number} cy @param {number} w @param {number} h @param {number} zoom */
function panForCursor(cx, cy, w, h, zoom) {
  return clampPan(cx * (1 - zoom), cy * (1 - zoom), w, h, zoom);
}

/** Shrink the high-res pan layer back into the tile (no bitmap upscale on zoom). */
/** @param {HTMLElement} pan */
function fitTransform(pan) {
  pan.style.transform = `scale(${1 / currentPanZoom(pan)})`;
}

/** @param {HTMLElement} pan @param {number} tx @param {number} ty */
function applyInspectTransform(pan, tx, ty) {
  pan.style.transform = `translate(${tx}px, ${ty}px)`;
}

const hoverCapable = matchMedia("(hover: hover) and (pointer: fine)").matches;

/**
 * @param {HTMLElement} media `.tile__media`
 * @param {HTMLButtonElement | null} tile parent button
 */
function bindOne(media, tile) {
  const pan = media.querySelector(".tile__flag-pan");
  if (!(pan instanceof HTMLElement)) return;

  observePanZoom(pan);
  fitTransform(pan);

  /** @type {{ panX: number, panY: number, startX: number, startY: number, basePanX: number, basePanY: number, pointerId: number | null, dragged: boolean }} */
  const touch = {
    panX: 0,
    panY: 0,
    startX: 0,
    startY: 0,
    basePanX: 0,
    basePanY: 0,
    pointerId: null,
    dragged: false,
  };

  if (hoverCapable) {
    media.addEventListener("mousemove", (e) => {
      const rect = media.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const zoom = currentPanZoom(pan);
      const { x, y } = panForCursor(cx, cy, rect.width, rect.height, zoom);
      media.classList.add("is-inspecting");
      applyInspectTransform(pan, x, y);
    });
    media.addEventListener("mouseleave", () => {
      media.classList.remove("is-inspecting");
      fitTransform(pan);
    });
    return;
  }

  media.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || touch.pointerId !== null) return;
    touch.pointerId = e.pointerId;
    touch.dragged = false;
    touch.startX = e.clientX;
    touch.startY = e.clientY;
    touch.basePanX = 0;
    touch.basePanY = 0;
    touch.panX = 0;
    touch.panY = 0;
    media.setPointerCapture(e.pointerId);
  });

  media.addEventListener("pointermove", (e) => {
    if (e.pointerId !== touch.pointerId) return;
    const dx = e.clientX - touch.startX;
    const dy = e.clientY - touch.startY;
    if (
      !touch.dragged &&
      Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX
    ) {
      touch.dragged = true;
      const rect = media.getBoundingClientRect();
      const cx = touch.startX - rect.left;
      const cy = touch.startY - rect.top;
      const zoom = currentPanZoom(pan);
      const centered = panForCursor(cx, cy, rect.width, rect.height, zoom);
      touch.panX = centered.x;
      touch.panY = centered.y;
      touch.basePanX = touch.panX;
      touch.basePanY = touch.panY;
      media.classList.add("is-inspecting");
    }
    if (!touch.dragged) return;

    const rect = media.getBoundingClientRect();
    const zoom = currentPanZoom(pan);
    const next = clampPan(
      touch.basePanX + dx,
      touch.basePanY + dy,
      rect.width,
      rect.height,
      zoom,
    );
    touch.panX = next.x;
    touch.panY = next.y;
    applyInspectTransform(pan, touch.panX, touch.panY);
  });

  const endTouch = (e) => {
    if (e.pointerId !== touch.pointerId) return;
    media.releasePointerCapture(e.pointerId);
    touch.pointerId = null;
    media.classList.remove("is-inspecting");
    fitTransform(pan);
    touch.panX = 0;
    touch.panY = 0;

    if (touch.dragged && tile) {
      tile.dataset.inspectDrag = "1";
    }
    touch.dragged = false;
  };

  media.addEventListener("pointerup", endTouch);
  media.addEventListener("pointercancel", endTouch);
}

/** @param {NodeListOf<Element> | Element[]} medias */
export function bindFlagInspect(medias) {
  for (const media of medias) {
    if (!(media instanceof HTMLElement)) continue;
    const tile = media.closest(".tile");
    bindOne(
      media,
      tile instanceof HTMLButtonElement ? tile : null,
    );
  }
}