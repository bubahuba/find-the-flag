/**
 * Dev only: drop any service worker / Cache Storage left on this origin
 * (e.g. another Vite app + PWA that used the same localhost port).
 */
if ("serviceWorker" in navigator) {
  void (async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((r) => r.unregister()));
    if ("caches" in globalThis) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  })();
}

export {};