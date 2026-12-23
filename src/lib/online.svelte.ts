export const onlineState = $state({
  online: typeof navigator !== "undefined" ? navigator.onLine : true,
});

/** Track `navigator.onLine` for UI and TTS gating. */
export function bindOnlineStatus(): () => void {
  if (typeof window === "undefined") return () => {};

  const sync = () => {
    onlineState.online = navigator.onLine;
  };

  sync();
  window.addEventListener("online", sync);
  window.addEventListener("offline", sync);
  return () => {
    window.removeEventListener("online", sync);
    window.removeEventListener("offline", sync);
  };
}