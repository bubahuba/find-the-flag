import { currentPanZoom, observePanZoom } from "./flagPanZoom";

const DRAG_THRESHOLD_PX = 10;
const INSPECT_ANIM_MS = 660;
/** Wait for pointer to rest before zooming (avoids zooming to tile entry point). */
const POINTER_SETTLE_MS = 140;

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

/** Clamped pan while `scale(s)` is applied (keeps the viewport inside the flag). */
function clampForScale(
  tx: number,
  ty: number,
  w: number,
  h: number,
  zoom: number,
  scale: number,
): { x: number; y: number } {
  const minX = w - w * zoom * scale;
  const minY = h - h * zoom * scale;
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

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

function inspectAnimDurationMs(): number {
  return matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : INSPECT_ANIM_MS;
}

type PanPose = { tx: number; ty: number; scale: number };

function transformAtFocal(
  focalX: number,
  focalY: number,
  from: PanPose,
  scale: number,
  w: number,
  h: number,
  zoom: number,
): { x: number; y: number } {
  const tx =
    focalX - ((focalX - from.tx) / from.scale) * scale;
  const ty =
    focalY - ((focalY - from.ty) / from.scale) * scale;
  return clampForScale(tx, ty, w, h, zoom, scale);
}

function focalForZoomOut(tx: number, ty: number, zoom: number): {
  x: number;
  y: number;
} {
  const denom = 1 - zoom;
  if (Math.abs(denom) < 1e-6) return { x: 0, y: 0 };
  return { x: tx / denom, y: ty / denom };
}

type PanAnimation = { cancel: () => void };

function animatePan(
  pan: HTMLElement,
  options: {
    from: PanPose;
    to: PanPose;
    focalX: number;
    focalY: number;
    w: number;
    h: number;
    zoom: number;
    onComplete?: () => void;
  },
): PanAnimation {
  const durationMs = inspectAnimDurationMs();
  const finish = (): void => {
    setPanTransform(pan, options.to.tx, options.to.ty, options.to.scale);
    options.onComplete?.();
  };

  if (durationMs <= 0) {
    finish();
    return { cancel: () => {} };
  }

  let rafId = 0;
  let cancelled = false;
  const start = performance.now();

  const frame = (now: number): void => {
    if (cancelled) return;
    const t = Math.min(1, (now - start) / durationMs);
    const eased = easeOutCubic(t);
    const scale =
      options.from.scale + (options.to.scale - options.from.scale) * eased;
    const { x, y } = transformAtFocal(
      options.focalX,
      options.focalY,
      options.from,
      scale,
      options.w,
      options.h,
      options.zoom,
    );
    setPanTransform(pan, x, y, scale);
    if (t < 1) {
      rafId = requestAnimationFrame(frame);
    } else {
      finish();
    }
  };

  rafId = requestAnimationFrame(frame);
  return {
    cancel: () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    },
  };
}

const hoverCapable = matchMedia("(hover: hover) and (pointer: fine)").matches;

function bindOne(media: HTMLElement, tile: HTMLButtonElement | null): void {
  const panNode = media.querySelector(".tile__flag-pan");
  if (!(panNode instanceof HTMLElement)) return;
  const pan = panNode;

  observePanZoom(pan);

  const pose: PanPose = {
    tx: 0,
    ty: 0,
    scale: 1 / currentPanZoom(pan),
  };

  function syncPose(tx: number, ty: number, scale: number): void {
    pose.tx = tx;
    pose.ty = ty;
    pose.scale = scale;
    setPanTransform(pan, tx, ty, scale);
  }

  function fitTransform(): void {
    const inv = 1 / currentPanZoom(pan);
    syncPose(0, 0, inv);
  }

  function applyInspectTransform(tx: number, ty: number): void {
    syncPose(tx, ty, 1);
  }

  fitTransform();

  let panAnimation: PanAnimation | null = null;

  function cancelPanAnimation(): void {
    panAnimation?.cancel();
    panAnimation = null;
  }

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

  function runZoomIn(
    focalX: number,
    focalY: number,
    w: number,
    h: number,
    zoom: number,
    targetX: number,
    targetY: number,
    onComplete: () => void,
  ): void {
    cancelPanAnimation();
    const from = { ...pose };
    const to: PanPose = { tx: targetX, ty: targetY, scale: 1 };
    panAnimation = animatePan(pan, {
      from,
      to,
      focalX,
      focalY,
      w,
      h,
      zoom,
      onComplete: () => {
        panAnimation = null;
        applyInspectTransform(targetX, targetY);
        onComplete();
      },
    });
  }

  function runZoomOut(
    w: number,
    h: number,
    zoom: number,
    onComplete?: () => void,
  ): void {
    cancelPanAnimation();
    const from = { ...pose };
    const inv = 1 / zoom;
    const to: PanPose = { tx: 0, ty: 0, scale: inv };
    const focal = focalForZoomOut(from.tx, from.ty, zoom);
    panAnimation = animatePan(pan, {
      from,
      to,
      focalX: focal.x,
      focalY: focal.y,
      w,
      h,
      zoom,
      onComplete: () => {
        panAnimation = null;
        fitTransform();
        onComplete?.();
      },
    });
  }

  const land = { cx: 0, cy: 0 };
  let settleTimer = 0;

  function clearSettleTimer(): void {
    window.clearTimeout(settleTimer);
    settleTimer = 0;
  }

  function scheduleZoomToLand(
    onStart: () => void,
    onZoomed: (targetX: number, targetY: number) => void,
  ): void {
    clearSettleTimer();
    settleTimer = window.setTimeout(() => {
      settleTimer = 0;
      onStart();
      const rect = media.getBoundingClientRect();
      const zoom = currentPanZoom(pan);
      const w = rect.width;
      const h = rect.height;
      const { x, y } = panForCursor(land.cx, land.cy, w, h, zoom);
      runZoomIn(land.cx, land.cy, w, h, zoom, x, y, () => {
        const r = media.getBoundingClientRect();
        const z = currentPanZoom(pan);
        const target = panForCursor(land.cx, land.cy, r.width, r.height, z);
        applyInspectTransform(target.x, target.y);
        media.classList.add("is-inspecting");
        onZoomed(target.x, target.y);
      });
    }, POINTER_SETTLE_MS);
  }

  if (hoverCapable) {
    let zoomActive = false;
    let enterPending = false;

    media.addEventListener("mousemove", (e) => {
      const rect = media.getBoundingClientRect();
      land.cx = e.clientX - rect.left;
      land.cy = e.clientY - rect.top;
      const zoom = currentPanZoom(pan);
      const w = rect.width;
      const h = rect.height;
      const { x, y } = panForCursor(land.cx, land.cy, w, h, zoom);

      if (zoomActive && !enterPending) {
        applyInspectTransform(x, y);
        return;
      }

      if (enterPending) return;

      scheduleZoomToLand(
        () => {
          enterPending = true;
        },
        () => {
          enterPending = false;
          zoomActive = true;
        },
      );
    });

    media.addEventListener("mouseleave", () => {
      clearSettleTimer();
      zoomActive = false;
      enterPending = false;
      cancelPanAnimation();
      media.classList.remove("is-inspecting");
      const rect = media.getBoundingClientRect();
      const zoom = currentPanZoom(pan);
      runZoomOut(rect.width, rect.height, zoom);
    });
    return;
  }

  let touchEnterPending = false;
  let touchZoomActive = false;
  let lastPointerClientX = 0;
  let lastPointerClientY = 0;

  media.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || touch.pointerId !== null) return;
    touch.pointerId = e.pointerId;
    touch.dragged = false;
    touchZoomActive = false;
    lastPointerClientX = e.clientX;
    lastPointerClientY = e.clientY;
    touch.startX = e.clientX;
    touch.startY = e.clientY;
    touch.basePanX = 0;
    touch.basePanY = 0;
    touch.panX = 0;
    touch.panY = 0;
    const rect = media.getBoundingClientRect();
    land.cx = e.clientX - rect.left;
    land.cy = e.clientY - rect.top;
    media.setPointerCapture(e.pointerId);

    scheduleZoomToLand(
      () => {
        touchEnterPending = true;
      },
      (targetX, targetY) => {
        touchEnterPending = false;
        touchZoomActive = true;
        touch.panX = targetX;
        touch.panY = targetY;
        touch.basePanX = targetX;
        touch.basePanY = targetY;
        touch.startX = lastPointerClientX;
        touch.startY = lastPointerClientY;
      },
    );
  });

  media.addEventListener("pointermove", (e) => {
    if (e.pointerId !== touch.pointerId) return;
    lastPointerClientX = e.clientX;
    lastPointerClientY = e.clientY;
    const rect = media.getBoundingClientRect();
    land.cx = e.clientX - rect.left;
    land.cy = e.clientY - rect.top;

    if (!touchZoomActive) {
      if (!touchEnterPending) {
        scheduleZoomToLand(
          () => {
            touchEnterPending = true;
          },
          (targetX, targetY) => {
            touchEnterPending = false;
            touchZoomActive = true;
            touch.panX = targetX;
            touch.panY = targetY;
            touch.basePanX = targetX;
            touch.basePanY = targetY;
            touch.startX = lastPointerClientX;
            touch.startY = lastPointerClientY;
          },
        );
      }
      return;
    }

    if (touchEnterPending) return;

    const dx = e.clientX - touch.startX;
    const dy = e.clientY - touch.startY;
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
    applyInspectTransform(touch.panX, touch.panY);
  });

  const endTouch = (e: PointerEvent) => {
    if (e.pointerId !== touch.pointerId) return;
    const didInspect = touchZoomActive;
    media.releasePointerCapture(e.pointerId);
    touch.pointerId = null;
    clearSettleTimer();
    touchEnterPending = false;
    touchZoomActive = false;
    cancelPanAnimation();
    media.classList.remove("is-inspecting");
    const rect = media.getBoundingClientRect();
    const zoom = currentPanZoom(pan);
    runZoomOut(rect.width, rect.height, zoom, () => {
      touch.panX = 0;
      touch.panY = 0;
    });

    if (didInspect && tile) {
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