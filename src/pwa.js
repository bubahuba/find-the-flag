/** @type {((reloadPage?: boolean) => Promise<void>) | undefined} */
let applySwUpdate;

/** Check for a new service worker when the app returns to the foreground (iOS PWA). */
function bindUpdateOnVisible(registration) {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void registration.update();
    }
  });
}

export function initPwa() {
  if (import.meta.env.DEV || !("serviceWorker" in navigator)) return;

  void import("virtual:pwa-register").then(({ registerSW }) => {
    applySwUpdate = registerSW({
      immediate: true,
      onRegisteredSW(_url, registration) {
        if (registration) bindUpdateOnVisible(registration);
      },
    });
  });
}

/** Pull-to-refresh / manual refresh: check SW, activate waiting worker, reload. */
export async function refreshApp() {
  if (import.meta.env.DEV) {
    window.location.reload();
    return;
  }

  const registration = await navigator.serviceWorker.getRegistration();
  if (registration) {
    await registration.update();
    if (registration.waiting) {
      registration.waiting.postMessage({ type: "SKIP_WAITING" });
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener("controllerchange", resolve, {
          once: true,
        });
        setTimeout(resolve, 2_500);
      });
    }
  }

  if (applySwUpdate) {
    await applySwUpdate(true);
  }

  window.location.reload();
}