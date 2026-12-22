import { unlockGameAudio } from "./audio.js";
import { LANGUAGES } from "./i18n.js";

/** Preferred BCP 47 tags per UI language (first match wins). */
const LOCALE_PREF = {
  en: ["en-US", "en-GB", "en-AU", "en"],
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

/** @type {Map<string, SpeechSynthesisVoice | null>} */
const voiceByLang = new Map();

const TTS_STORAGE_KEY = "find-the-flag-tts";

/** @type {{ text: string; lang: string } | null} */
let pendingTaskSpeech = null;
let speechGestureUnlocked = false;
let unlockListenersAttached = false;

export function isTTSSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function isTTSEnabled() {
  try {
    return localStorage.getItem(TTS_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/** @param {boolean} enabled */
export function setTTSEnabled(enabled) {
  try {
    if (enabled) localStorage.setItem(TTS_STORAGE_KEY, "1");
    else localStorage.removeItem(TTS_STORAGE_KEY);
  } catch {
    /* private mode */
  }
  if (!enabled) {
    pendingTaskSpeech = null;
    if (isTTSSupported()) window.speechSynthesis.cancel();
  }
}

function normalizeLangTag(tag) {
  return tag.replace(/_/g, "-").toLowerCase();
}

/**
 * @param {SpeechSynthesisVoice[]} voices
 * @param {string} langCode
 */
function pickVoiceForLang(voices, langCode) {
  const prefs = LOCALE_PREF[langCode] || [langCode];
  /** @type {{ voice: SpeechSynthesisVoice; score: number } | null} */
  let best = null;

  for (const voice of voices) {
    const vl = normalizeLangTag(voice.lang);
    let score = 0;
    for (let i = 0; i < prefs.length; i++) {
      const pref = prefs[i].toLowerCase();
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
    if (!best || score > best.score) {
      best = { voice, score };
    }
  }
  return best?.voice ?? null;
}

function assignVoices() {
  if (!isTTSSupported()) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return;
  for (const { code } of LANGUAGES) {
    voiceByLang.set(code, pickVoiceForLang(voices, code));
  }
}

let voicesListenerAttached = false;

/** Call once at startup; voices may load asynchronously. */
export function prepareTTS() {
  if (!isTTSSupported()) return;
  assignVoices();
  if (voicesListenerAttached) return;
  voicesListenerAttached = true;
  const synth = window.speechSynthesis;
  synth.onvoiceschanged = () => {
    assignVoices();
  };
}

function detachUnlockListeners() {
  if (!unlockListenersAttached) return;
  unlockListenersAttached = false;
  document.removeEventListener("pointerdown", onSpeechUnlockGesture, true);
  document.removeEventListener("keydown", onSpeechUnlockGesture, true);
}

function onSpeechUnlockGesture() {
  if (speechGestureUnlocked) return;
  speechGestureUnlocked = true;
  detachUnlockListeners();
  void unlockGameAudio().then(() => flushPendingTaskSpeech());
}

function attachUnlockListeners() {
  if (unlockListenersAttached || speechGestureUnlocked) return;
  unlockListenersAttached = true;
  document.addEventListener("pointerdown", onSpeechUnlockGesture, true);
  document.addEventListener("keydown", onSpeechUnlockGesture, true);
}

function flushPendingTaskSpeech() {
  if (!pendingTaskSpeech) return;
  const { text, lang } = pendingTaskSpeech;
  pendingTaskSpeech = null;
  speakTaskImmediate(text, lang);
}

/**
 * @param {string} text
 * @param {string} langCode
 * @param {{ onStart?: () => void }} [hooks]
 */
function speakTaskImmediate(text, langCode, hooks) {
  if (!isTTSSupported() || !text.trim()) return;

  assignVoices();
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const prefs = LOCALE_PREF[langCode];
  utterance.lang = prefs?.[0] ?? langCode;

  const voice = voiceByLang.get(langCode);
  if (voice) utterance.voice = voice;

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

export function cancelTaskSpeech() {
  if (!isTTSSupported()) return;
  pendingTaskSpeech = null;
  window.speechSynthesis.cancel();
}

/**
 * Speak the round task; on iOS waits for the first tap/key if autoplay is blocked.
 * @param {string} text
 * @param {string} langCode
 */
export function speakTask(text, langCode) {
  if (!isTTSEnabled() || !isTTSSupported() || !text.trim()) return;

  pendingTaskSpeech = { text, lang: langCode };

  if (speechGestureUnlocked) {
    flushPendingTaskSpeech();
    return;
  }

  attachUnlockListeners();
  speakTaskImmediate(text, langCode);
}

/** For debugging / accessibility tooling. */
export function getAssignedVoiceName(langCode) {
  return voiceByLang.get(langCode)?.name ?? null;
}