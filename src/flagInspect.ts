import { currentPanZoom, observePanZoom } from "./flagPanZoom";

const DRAG_THRESHOLD_PX = 10;

function clampPan(
  tx: number,
  ty: number,
  w: number,
  h: number,
  zoom: number,
): { x: number; y: number } {
  const minX = w - w * zoom;
  const minY = h - h * zoom;
  return {
    x: Math.min(0, Math.max(minX, tx)),
    y: Math.min(0, Math.max(minY, ty)),
  };
}

function panForCursor(
  cx: number,
  cy: number,
  w: number,
  h: number,
  zoom: number,
): { x: number; y: number } {
  return clampPan(cx * (1 - zoom), cy * (1 - zoom), w, h, zoom);
}

function setPanTransform(
  pan: HTMLElement,
  tx: number,
  ty: number,
  scale: number,
): void {
  pan.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
}

function fitTransform(pan: HTMLElement): void {
  setPanTransform(pan, 0, 0, 1 / currentPanZoom(pan));
}

function applyInspectTransform(pan: HTMLElement, tx: number, ty: number): void {
  setPanTransform(pan, tx, ty, 1);
}

/** After the first enter frame, disable transition so pan tracks the pointer. */
function lockInspectTransition(media: HTMLElement): void {
  requestAnimationFrame(() => {
    media.classList.add("is-inspecting");
  });
}

const hoverCapable = matchMedia("(hover: hover) and (pointer: fine)").matches;

function bindOne(media: HTMLElement, tile: HTMLButtonElement | null): void {
  const pan = media.querySelector(".tile__flag-pan");
  if (!(pan instanceof HTMLElement)) return;

  observePanZoom(pan);
  fitTransform(pan);

  const touch = {
    panX: 0,
    panY: 0,
    startX: 0,
    startY: 0,
    basePanX: 0,
    basePanY: 0,
    pointerId: null as number | null,
    dragged: false,
  };

  if (hoverCapable) {
    let hoverInspecting = false;

    media.addEventListener("mousemove", (e) => {
      const rect = media.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const zoom = currentPanZoom(pan);
      const { x, y } = panForCursor(cx, cy, rect.width, rect.height, zoom);

      if (!hoverInspecting) {
        hoverInspecting = true;
        applyInspectTransform(pan, x, y);
        lockInspectTransition(media);
        return;
      }

      applyInspectTransform(pan, x, y);
    });
    media.addEventListener("mouseleave", () => {
      hoverInspecting = false;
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
    if (!touch.dragged && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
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
      applyInspectTransform(pan, touch.panX, touch.panY);
      lockInspectTransition(media);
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

  const endTouch = (e: PointerEvent) => {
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

export function bindFlagInspect(medias: NodeListOf<Element> | Element[]): void {
  for (const media of medias) {
    if (!(media instanceof HTMLElement)) continue;
    const tile = media.closest(".tile");
    bindOne(media, tile instanceof HTMLButtonElement ? tile : null);
  }
}