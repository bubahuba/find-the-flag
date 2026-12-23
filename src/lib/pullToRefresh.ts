const PULL_THRESHOLD = 72;
const MAX_PULL = 110;

function isInstalledPwa() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    /** @type {Navigator & { standalone?: boolean }} */ (navigator).standalone ===
      true
  );
}

function scrollAtTop() {
  return (
    window.scrollY <= 0 &&
    document.documentElement.scrollTop <= 0 &&
    document.body.scrollTop <= 0
  );
}

type PtrMessageKey = "pull" | "release" | "refreshing";

export function bindPullToRefresh({
  onRefresh,
  getMessage,
}: {
  onRefresh: () => Promise<void>;
  getMessage: (key: PtrMessageKey) => string;
}): void {
  if (!isInstalledPwa()) return;
  if (!window.matchMedia("(pointer: coarse)").matches) return;

  let touchStartY = 0;
  let tracking = false;
  let pullPx = 0;
  let refreshing = false;

  const root = document.createElement("div");
  root.className = "ptr";
  root.setAttribute("role", "status");
  root.setAttribute("aria-live", "polite");
  root.innerHTML =
    '<span class="ptr__spinner" aria-hidden="true"></span><span class="ptr__label"></span>';
  document.body.appendChild(root);
  const label = root.querySelector(".ptr__label");

  function setMessage(key: PtrMessageKey): void {
    if (label) label.textContent = getMessage(key);
  }

  function applyPull(px: number, { animate } = { animate: false }): void {
    pullPx = px;
    document.documentElement.style.setProperty("--ptr-pull", `${px}px`);
    document.documentElement.classList.toggle("ptr-dragging", px > 0 && !animate);
    root.classList.toggle("ptr--visible", px > 0 || refreshing);
    root.classList.toggle("ptr--ready", px >= PULL_THRESHOLD && !refreshing);
    root.classList.toggle("ptr--animating", animate);
    if (!refreshing) {
      if (px >= PULL_THRESHOLD) setMessage("release");
      else if (px > 8) setMessage("pull");
      else if (label) label.textContent = "";
    }
  }

  function resetPull() {
    document.documentElement.classList.remove("ptr-dragging");
    applyPull(0, { animate: true });
    tracking = false;
  }

  document.addEventListener(
    "touchstart",
    (e) => {
      if (refreshing || !scrollAtTop()) return;
      touchStartY = e.touches[0]?.clientY ?? 0;
      tracking = true;
    },
    { passive: true },
  );

  document.addEventListener(
    "touchmove",
    (e) => {
      if (!tracking || refreshing) return;
      if (!scrollAtTop()) {
        resetPull();
        return;
      }
      const y = e.touches[0]?.clientY ?? touchStartY;
      const delta = y - touchStartY;
      if (delta <= 0) {
        applyPull(0);
        return;
      }
      e.preventDefault();
      applyPull(Math.min(MAX_PULL, delta * 0.45));
    },
    { passive: false },
  );

  document.addEventListener(
    "touchend",
    async () => {
      if (!tracking || refreshing) return;
      tracking = false;
      if (pullPx < PULL_THRESHOLD) {
        resetPull();
        return;
      }

      refreshing = true;
      root.classList.add("ptr--refreshing");
      setMessage("refreshing");
      applyPull(PULL_THRESHOLD);
      document.documentElement.classList.add("ptr-page-refreshing");

      try {
        await onRefresh();
      } catch {
        refreshing = false;
        root.classList.remove("ptr--refreshing");
        document.documentElement.classList.remove("ptr-page-refreshing");
        resetPull();
      }
    },
    { passive: true },
  );

  document.addEventListener("touchcancel", () => {
    if (!refreshing) resetPull();
  });
}