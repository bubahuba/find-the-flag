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
  ru: ["ru-RU", "ru"],
  uk: ["uk-UA", "uk"],
  zh: ["zh-CN", "zh-TW", "zh-HK", "zh"],
  ja: ["ja-JP", "ja"],
};

/** @type {Map<string, SpeechSynthesisVoice | null>} */
const voiceByLang = new Map();

export function isTTSSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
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

/** Call once at startup; voices may load asynchronously. */
export function prepareTTS() {
  if (!isTTSSupported()) return;
  assignVoices();
  window.speechSynthesis.addEventListener("voiceschanged", assignVoices);
}

export function cancelTaskSpeech() {
  if (!isTTSSupported()) return;
  window.speechSynthesis.cancel();
}

/**
 * Read the round task aloud in the given UI language.
 * @param {string} text — localized challenge only
 * @param {string} langCode
 */
export function speakTask(text, langCode) {
  if (!isTTSSupported() || !text.trim()) return;

  assignVoices();
  cancelTaskSpeech();

  const utterance = new SpeechSynthesisUtterance(text);
  const prefs = LOCALE_PREF[langCode];
  utterance.lang = prefs?.[0] ?? langCode;

  const voice = voiceByLang.get(langCode);
  if (voice) utterance.voice = voice;

  utterance.rate = 0.92;
  utterance.pitch = 1;

  window.speechSynthesis.speak(utterance);
}

/** For debugging / accessibility tooling. */
export function getAssignedVoiceName(langCode) {
  return voiceByLang.get(langCode)?.name ?? null;
}