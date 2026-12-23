import type { Action } from "svelte/action";
import {
  currentPanZoom,
  observePanZoom,
  setPanZoom,
} from "./flagPanZoom";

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

/** Map pointer across the viewport: edges of the screen ↔ edges of the pannable flag. */
function panForScreenEdges(
  cx: number,
  cy: number,
  w: number,
  h: number,
  zoom: number,
): { x: number; y: number } {
  const minX = w - w * zoom;
  const minY = h - h * zoom;
  const tx = w > 0 ? minX * (1 - cx / w) : 0;
  const ty = h > 0 ? minY * (1 - cy / h) : 0;
  return clampPan(tx, ty, w, h, zoom);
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
  if (typeof matchMedia === "undefined") return INSPECT_ANIM_MS;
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

function hoverCapable(): boolean {
  if (typeof matchMedia === "undefined") return false;
  return matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function inspectViewportMetrics(media: HTMLElement): {
  width: number;
  height: number;
  offsetLeft: number;
  offsetTop: number;
} {
  if (media.classList.contains("flag-inspect-fullscreen")) {
    const vv = window.visualViewport;
    if (vv) {
      return {
        width: vv.width,
        height: vv.height,
        offsetLeft: vv.offsetLeft,
        offsetTop: vv.offsetTop,
      };
    }
    const rect = media.getBoundingClientRect();
    return {
      width: rect.width,
      height: rect.height,
      offsetLeft: rect.left,
      offsetTop: rect.top,
    };
  }
  const rect = media.getBoundingClientRect();
  return {
    width: rect.width,
    height: rect.height,
    offsetLeft: rect.left,
    offsetTop: rect.top,
  };
}

let touchScrollLockDepth = 0;

function onDocumentTouchMoveWhileInspect(e: TouchEvent): void {
  if (touchScrollLockDepth > 0) e.preventDefault();
}

function lockTouchPageScroll(): void {
  if (touchScrollLockDepth === 0) {
    document.body.classList.add("flag-inspect-scroll-lock");
    document.addEventListener("touchmove", onDocumentTouchMoveWhileInspect, {
      passive: false,
      capture: true,
    });
  }
  touchScrollLockDepth += 1;
}

function unlockTouchPageScroll(): void {
  if (touchScrollLockDepth === 0) return;
  touchScrollLockDepth -= 1;
  if (touchScrollLockDepth === 0) {
    document.body.classList.remove("flag-inspect-scroll-lock");
    document.removeEventListener(
      "touchmove",
      onDocumentTouchMoveWhileInspect,
      true,
    );
  }
}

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

  function panForTileCenter(
    w: number,
    h: number,
    zoom: number,
    screenEdgePan: boolean,
  ): { x: number; y: number; focalX: number; focalY: number } {
    const focalX = w / 2;
    const focalY = h / 2;
    const panAt = screenEdgePan ? panForScreenEdges : panForCursor;
    const { x, y } = panAt(focalX, focalY, w, h, zoom);
    return { x, y, focalX, focalY };
  }

  type FullscreenHome = { parent: HTMLElement; next: ChildNode | null };
  let fullscreenHome: FullscreenHome | null = null;

  function inspectViewportSize(): { w: number; h: number } {
    const vp = inspectViewportMetrics(media);
    return { w: vp.width, h: vp.height };
  }

  function beginCenterZoomIn(
    onStart: () => void,
    onZoomed: (targetX: number, targetY: number) => void,
    screenEdgePan = false,
  ): void {
    onStart();
    const { w, h } = inspectViewportSize();
    const zoom = currentPanZoom(pan);
    const { x, y, focalX, focalY } = panForTileCenter(w, h, zoom, screenEdgePan);

    if (screenEdgePan) {
      cancelPanAnimation();
      applyInspectTransform(x, y);
      media.classList.add("is-inspecting");
      onZoomed(x, y);
      return;
    }

    runZoomIn(focalX, focalY, w, h, zoom, x, y, () => {
      const size = inspectViewportSize();
      const z = currentPanZoom(pan);
      const target = panForTileCenter(size.w, size.h, z, screenEdgePan);
      applyInspectTransform(target.x, target.y);
      media.classList.add("is-inspecting");
      onZoomed(target.x, target.y);
    });
  }

  const touchPanNorm = { u: 0.5, v: 0.5 };
  let visualViewportListener: (() => void) | null = null;

  function applyFullscreenViewportBox(): void {
    const vv = window.visualViewport;
    if (vv) {
      media.style.top = `${vv.offsetTop}px`;
      media.style.left = `${vv.offsetLeft}px`;
      media.style.width = `${vv.width}px`;
      media.style.height = `${vv.height}px`;
      media.style.right = "auto";
      media.style.bottom = "auto";
      setPanZoom(pan, vv.width, vv.height);
      return;
    }
    const { w, h } = inspectViewportSize();
    setPanZoom(pan, w, h);
  }

  function clearFullscreenViewportBox(): void {
    media.style.top = "";
    media.style.left = "";
    media.style.width = "";
    media.style.height = "";
    media.style.right = "";
    media.style.bottom = "";
  }

  function applyTouchPanFromPointer(
    cx: number,
    cy: number,
    w: number,
    h: number,
  ): void {
    touchPanNorm.u = w > 0 ? cx / w : 0.5;
    touchPanNorm.v = h > 0 ? cy / h : 0.5;
    const zoom = currentPanZoom(pan);
    const { x, y } = panForScreenEdges(cx, cy, w, h, zoom);
    applyInspectTransform(x, y);
  }

  function reapplyTouchPanForViewport(): void {
    const vp = inspectViewportMetrics(media);
    const cx = touchPanNorm.u * vp.width;
    const cy = touchPanNorm.v * vp.height;
    applyTouchPanFromPointer(cx, cy, vp.width, vp.height);
  }

  function bindVisualViewportSync(): void {
    if (visualViewportListener || !window.visualViewport) return;
    visualViewportListener = () => {
      if (!media.classList.contains("flag-inspect-fullscreen")) return;
      applyFullscreenViewportBox();
      if (touchZoomActive || isZoomedIn()) {
        reapplyTouchPanForViewport();
      } else {
        fitTransform();
      }
    };
    window.visualViewport.addEventListener("resize", visualViewportListener);
    window.visualViewport.addEventListener("scroll", visualViewportListener);
  }

  function unbindVisualViewportSync(): void {
    if (!visualViewportListener || !window.visualViewport) return;
    window.visualViewport.removeEventListener("resize", visualViewportListener);
    window.visualViewport.removeEventListener("scroll", visualViewportListener);
    visualViewportListener = null;
  }

  function enterTouchFullscreen(): void {
    if (media.classList.contains("flag-inspect-fullscreen")) return;
    const rect = media.getBoundingClientRect();
    if (tile) tile.style.minHeight = `${rect.height}px`;
    if (!fullscreenHome && media.parentElement instanceof HTMLElement) {
      fullscreenHome = {
        parent: media.parentElement,
        next: media.nextSibling,
      };
      document.body.appendChild(media);
    }
    media.classList.add("flag-inspect-fullscreen");
    applyFullscreenViewportBox();
    bindVisualViewportSync();
    fitTransform();
  }

  function restoreTileInspectViewport(): void {
    unbindVisualViewportSync();
    if (!media.classList.contains("flag-inspect-fullscreen")) {
      fitTransform();
      return;
    }
    media.classList.remove("flag-inspect-fullscreen");
    clearFullscreenViewportBox();
    if (fullscreenHome) {
      const { parent, next } = fullscreenHome;
      if (next && next.parentNode === parent) {
        parent.insertBefore(media, next);
      } else {
        parent.appendChild(media);
      }
      fullscreenHome = null;
    }
    if (tile) tile.style.minHeight = "";
    const rect = media.getBoundingClientRect();
    setPanZoom(pan, rect.width, rect.height);
    fitTransform();
  }

  function scheduleTouchCenterZoom(
    onStart: () => void,
    onZoomed: (targetX: number, targetY: number) => void,
  ): void {
    clearSettleTimer();
    settleTimer = window.setTimeout(() => {
      settleTimer = 0;
      enterTouchFullscreen();
      requestAnimationFrame(() => {
        applyFullscreenViewportBox();
        fitTransform();
        beginCenterZoomIn(onStart, onZoomed, true);
      });
    }, POINTER_SETTLE_MS);
  }

  function pointerPositionInInspectViewport(e: PointerEvent): {
    cx: number;
    cy: number;
    width: number;
    height: number;
  } {
    const vp = inspectViewportMetrics(media);
    return {
      cx: e.clientX - vp.offsetLeft,
      cy: e.clientY - vp.offsetTop,
      width: vp.width,
      height: vp.height,
    };
  }

  if (hoverCapable()) {
    let zoomActive = false;
    let enterPending = false;

    media.addEventListener("mouseenter", () => {
      if (zoomActive || enterPending) return;
      beginCenterZoomIn(
        () => {
          enterPending = true;
        },
        () => {
          enterPending = false;
          zoomActive = true;
        },
      );
    });

    media.addEventListener("mousemove", (e) => {
      if (!zoomActive || enterPending) return;
      const rect = media.getBoundingClientRect();
      land.cx = e.clientX - rect.left;
      land.cy = e.clientY - rect.top;
      const zoom = currentPanZoom(pan);
      const { x, y } = panForCursor(
        land.cx,
        land.cy,
        rect.width,
        rect.height,
        zoom,
      );
      applyInspectTransform(x, y);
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

  let touchPointerId: number | null = null;
  let touchEnterPending = false;
  let touchZoomActive = false;
  let lastPointerClientX = 0;
  let lastPointerClientY = 0;
  let touchScrollLockedForGesture = false;

  function touchBeginEnter(): void {
    touchEnterPending = true;
    if (!touchScrollLockedForGesture) {
      lockTouchPageScroll();
      touchScrollLockedForGesture = true;
    }
  }

  function touchEndScrollLock(): void {
    if (touchScrollLockedForGesture) {
      unlockTouchPageScroll();
      touchScrollLockedForGesture = false;
    }
  }

  function isZoomedIn(): boolean {
    const inv = 1 / currentPanZoom(pan);
    return pose.scale > inv + 0.001;
  }

  function touchOnZoomed(): void {
    touchEnterPending = false;
    touchZoomActive = true;
    if (touchPointerId !== null) {
      try {
        media.setPointerCapture(touchPointerId);
      } catch {
        /* older WebKit */
      }
    }
    const { w, h } = inspectViewportSize();
    applyTouchPanFromPointer(land.cx, land.cy, w, h);
  }

  media.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || touchPointerId !== null) return;
      touchPointerId = e.pointerId;
      touchZoomActive = false;
      lastPointerClientX = e.clientX;
      lastPointerClientY = e.clientY;
      const pos = pointerPositionInInspectViewport(e);
      land.cx = pos.cx;
      land.cy = pos.cy;

      scheduleTouchCenterZoom(touchBeginEnter, () => {
        touchOnZoomed();
      });
    },
    { passive: true },
  );

  media.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== touchPointerId) return;
      lastPointerClientX = e.clientX;
      lastPointerClientY = e.clientY;
      const pos = pointerPositionInInspectViewport(e);
      land.cx = pos.cx;
      land.cy = pos.cy;

      if (!touchZoomActive) {
        if (!touchEnterPending) {
          scheduleTouchCenterZoom(touchBeginEnter, () => {
            touchOnZoomed();
          });
        }
        return;
      }

      if (touchEnterPending) return;

      e.preventDefault();

      applyTouchPanFromPointer(land.cx, land.cy, pos.width, pos.height);
    },
    { passive: false },
  );

  const endTouch = (e: PointerEvent): void => {
    if (e.pointerId !== touchPointerId) return;
    const didInspect = touchZoomActive;
    const wasFullscreen = media.classList.contains("flag-inspect-fullscreen");
    const needsZoomOut =
      didInspect || isZoomedIn() || wasFullscreen || touchEnterPending;

    clearSettleTimer();
    touchEnterPending = false;
    touchZoomActive = false;
    touchPointerId = null;
    try {
      media.releasePointerCapture(e.pointerId);
    } catch {
      /* */
    }

    media.classList.remove("is-inspecting");

    const vp = inspectViewportMetrics(media);
    const zoomLevel = currentPanZoom(pan);

    touchEndScrollLock();

    const finishRestore = (): void => {
      restoreTileInspectViewport();
    };

    if (needsZoomOut) {
      runZoomOut(vp.width, vp.height, zoomLevel, finishRestore);
      if (didInspect && tile) tile.dataset.inspectDrag = "1";
    } else {
      cancelPanAnimation();
      finishRestore();
    }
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

/** Svelte action for `.tile__media--inspect` on game tiles. */
export const flagInspect: Action<HTMLElement, HTMLButtonElement | undefined> = (
  media,
  tile = undefined,
) => {
  const button =
    tile ?? (media.closest(".tile") instanceof HTMLButtonElement
      ? media.closest(".tile")
      : null);
  bindOne(
    media,
    button instanceof HTMLButtonElement ? button : null,
  );
  return {};
};