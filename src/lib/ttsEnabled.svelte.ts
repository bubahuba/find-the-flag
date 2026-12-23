const TTS_STORAGE_KEY = "find-the-flag-tts";

function readFromStorage(): boolean {
  try {
    return (
      typeof localStorage !== "undefined" &&
      localStorage.getItem(TTS_STORAGE_KEY) === "1"
    );
  } catch {
    return false;
  }
}

/** Shared reactive TTS on/off (persists in `localStorage`). */
export const ttsState = $state({ enabled: readFromStorage() });

export function writeTtsEnabled(enabled: boolean): void {
  ttsState.enabled = enabled;
  try {
    if (typeof localStorage === "undefined") return;
    if (enabled) localStorage.setItem(TTS_STORAGE_KEY, "1");
    else localStorage.removeItem(TTS_STORAGE_KEY);
  } catch {
    /* private mode */
  }
}