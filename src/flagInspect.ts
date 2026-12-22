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

/** Matches `.tile__flag-pan` transition duration in style.css. */
const INSPECT_ENTER_TRANSITION_MS = 660;

type InspectEnterLock = { cancel: () => void };

/**
 * Keep CSS transition enabled until zoom-in finishes, then lock for pointer tracking.
 * Adding `is-inspecting` on the next frame was cancelling the enter animation.
 */
function beginInspectEnter(
  media: HTMLElement,
  pan: HTMLElement,
  onLocked?: () => void,
): InspectEnterLock {
  let finished = false;

  const finish = (): void => {
    if (finished) return;
    finished = true;
    pan.removeEventListener("transitionend", onTransitionEnd);
    window.clearTimeout(fallbackId);
    media.classList.add("is-inspecting");
    onLocked?.();
  };

  const onTransitionEnd = (e: TransitionEvent): void => {
    if (e.target !== pan || e.propertyName !== "transform") return;
    finish();
  };

  pan.addEventListener("transitionend", onTransitionEnd);
  const fallbackId = window.setTimeout(
    finish,
    INSPECT_ENTER_TRANSITION_MS + 50,
  );

  return {
    cancel: () => {
      if (finished) return;
      finished = true;
      pan.removeEventListener("transitionend", onTransitionEnd);
      window.clearTimeout(fallbackId);
    },
  };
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
  let touchEnterPending = false;
  let touchEnterLock: InspectEnterLock | null = null;

  if (hoverCapable) {
    let hoverInspecting = false;
    let enterPending = false;
    let enterLock: InspectEnterLock | null = null;

    media.addEventListener("mousemove", (e) => {
      const rect = media.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const zoom = currentPanZoom(pan);
      const { x, y } = panForCursor(cx, cy, rect.width, rect.height, zoom);

      if (!hoverInspecting) {
        hoverInspecting = true;
        enterPending = true;
        applyInspectTransform(pan, x, y);
        enterLock = beginInspectEnter(media, pan, () => {
          enterPending = false;
          enterLock = null;
        });
        return;
      }

      if (enterPending) return;

      applyInspectTransform(pan, x, y);
    });
    media.addEventListener("mouseleave", () => {
      hoverInspecting = false;
      enterPending = false;
      enterLock?.cancel();
      enterLock = null;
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
      touchEnterPending = true;
      touchEnterLock = beginInspectEnter(media, pan, () => {
        touchEnterPending = false;
        touchEnterLock = null;
      });
    }
    if (!touch.dragged) return;
    if (touchEnterPending) return;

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
    touchEnterPending = false;
    touchEnterLock?.cancel();
    touchEnterLock = null;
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