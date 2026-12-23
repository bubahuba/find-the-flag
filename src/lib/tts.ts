import { unlockGameAudio } from "./audio";
import { onlineState } from "./online.svelte";
import { LANGUAGES, type LangCode } from "./i18n";
import { ttsState, writeTtsEnabled } from "./ttsEnabled.svelte";

/** Preferred BCP 47 tags per UI language (first match wins). */
const LOCALE_PREF: Record<LangCode, string[]> = {
  /** British English before US — clearer alternate to the default Samantha/Alex stack. */
  en: ["en-GB", "en-IE", "en-AU", "en-US", "en"],
  cs: ["cs-CZ", "cs"],
  sk: ["sk-SK", "sk"],
  de: ["de-DE", "de-AT", "de-CH", "de"],
  es: ["es-ES", "es-MX", "es-US", "es"],
  fr: ["fr-FR", "fr-CA", "fr"],
  it: ["it-IT", "it"],
  pt: ["pt-PT", "pt-BR", "pt"],
  pl: ["pl-PL", "pl"],
  nl: ["nl-NL", "nl-BE", "nl"],
  uk: ["uk-UA", "uk"],
  ar: ["ar-SA", "ar-AE", "ar"],
  he: ["he-IL", "he"],
  zh: ["zh-CN", "zh-TW", "zh-HK", "zh"],
  ja: ["ja-JP", "ja"],
};

/** Sub-locale tie-breaker: voice `name` substring, earlier = better. */
const VOICE_NAME_PREF: Partial<Record<LangCode, string[]>> = {
  en: [
    "Daniel",
    "Kate",
    "Arthur",
    "Serena",
    "Stephanie",
    "Oliver",
    "Karen",
    "Lee",
    "Tessa",
    "Samantha",
    "Alex",
  ],
};

const voiceByLang = new Map<string, SpeechSynthesisVoice | null>();

let pendingTaskSpeech: { text: string; lang: string } | null = null;
let speechGestureUnlocked = false;
let unlockListenersAttached = false;

export function isTTSSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function isTTSEnabled(): boolean {
  return ttsState.enabled;
}

export function setTTSEnabled(enabled: boolean): void {
  writeTtsEnabled(enabled);
  if (!enabled) {
    pendingTaskSpeech = null;
    if (isTTSSupported()) window.speechSynthesis.cancel();
  }
}

function normalizeLangTag(tag: string): string {
  return tag.replace(/_/g, "-").toLowerCase();
}

function pickVoiceForLang(
  voices: SpeechSynthesisVoice[],
  langCode: string,
): SpeechSynthesisVoice | null {
  const prefs =
    (LOCALE_PREF as Record<string, string[]>)[langCode] ?? [langCode];
  let best: { voice: SpeechSynthesisVoice; score: number } | null = null;

  for (const voice of voices) {
    const vl = normalizeLangTag(voice.lang);
    let score = 0;
    for (let i = 0; i < prefs.length; i++) {
      const pref = prefs[i]!.toLowerCase();
      if (vl === pref || vl.startsWith(`${pref}-`)) {
        score = 1000 - i * 10;
        break;
      }
    }
    if (score === 0 && vl.startsWith(langCode.toLowerCase())) {
      score = 100;
    }
    if (score === 0) continue;
    if (voice.localService) score += 5;

    const namePrefs = VOICE_NAME_PREF[langCode as LangCode];
    if (namePrefs) {
      const vn = voice.name;
      for (let i = 0; i < namePrefs.length; i++) {
        if (vn.includes(namePrefs[i]!)) {
          score += 30 - i;
          break;
        }
      }
    }

    if (!best || score > best.score) {
      best = { voice, score };
    }
  }
  return best?.voice ?? null;
}

function assignVoices(): void {
  if (!isTTSSupported()) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return;
  for (const { code } of LANGUAGES) {
    voiceByLang.set(code, pickVoiceForLang(voices, code));
  }
}

let voicesListenerAttached = false;

/** Call once at startup; voices may load asynchronously. */
export function prepareTTS(): void {
  if (!isTTSSupported()) return;
  assignVoices();
  if (voicesListenerAttached) return;
  voicesListenerAttached = true;
  const synth = window.speechSynthesis;
  synth.onvoiceschanged = () => {
    assignVoices();
  };
}

function detachUnlockListeners(): void {
  if (!unlockListenersAttached) return;
  unlockListenersAttached = false;
  document.removeEventListener("pointerdown", onSpeechUnlockGesture, true);
  document.removeEventListener("keydown", onSpeechUnlockGesture, true);
}

function onSpeechUnlockGesture(): void {
  if (speechGestureUnlocked) return;
  speechGestureUnlocked = true;
  detachUnlockListeners();
  void unlockGameAudio().then(() => flushPendingTaskSpeech());
}

function attachUnlockListeners(): void {
  if (unlockListenersAttached || speechGestureUnlocked) return;
  unlockListenersAttached = true;
  document.addEventListener("pointerdown", onSpeechUnlockGesture, true);
  document.addEventListener("keydown", onSpeechUnlockGesture, true);
}

function flushPendingTaskSpeech(): void {
  if (!pendingTaskSpeech) return;
  const { text, lang } = pendingTaskSpeech;
  pendingTaskSpeech = null;
  speakTaskImmediate(text, lang);
}

function speakTaskImmediate(
  text: string,
  langCode: string,
  hooks?: { onStart?: () => void },
): void {
  if (!isTTSSupported() || !text.trim()) return;

  assignVoices();
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const prefs = (LOCALE_PREF as Record<string, string[]>)[langCode];
  const voice = voiceByLang.get(langCode);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = prefs?.[0] ?? langCode;
  }

  utterance.rate = 0.92;
  utterance.pitch = 1;
  utterance.onstart = () => {
    speechGestureUnlocked = true;
    detachUnlockListeners();
    pendingTaskSpeech = null;
    hooks?.onStart?.();
  };

  try {
    window.speechSynthesis.speak(utterance);
  } catch {
    /* older WebKit */
  }
}

export function cancelTaskSpeech(): void {
  if (!isTTSSupported()) return;
  pendingTaskSpeech = null;
  window.speechSynthesis.cancel();
}

/**
 * Speak the round task; on iOS waits for the first tap/key if autoplay is blocked.
 */
export function speakTask(text: string, langCode: string): void {
  if (!onlineState.online || !isTTSEnabled() || !isTTSSupported() || !text.trim()) {
    return;
  }

  pendingTaskSpeech = { text, lang: langCode };

  if (speechGestureUnlocked) {
    flushPendingTaskSpeech();
    return;
  }

  attachUnlockListeners();
  speakTaskImmediate(text, langCode);
}

/** For debugging / accessibility tooling. */
export function getAssignedVoiceName(langCode: string): string | null {
  return voiceByLang.get(langCode)?.name ?? null;
}