import "./style.css";
import { bindFlagInspect } from "./flagInspect.js";
import {
  playApplause,
  playBoo,
  playNextRound,
  playSelect,
  playSubmit,
} from "./audio.js";
import {
  buildChallengePool,
  buildRound,
  challengeLabel,
  isGoodScore,
  isPerfectScore,
  scoreRound,
} from "./game.js";
import {
  LANGUAGES,
  getLang,
  localizedFlagName,
  setLang,
  t,
} from "./i18n.js";
import {
  cancelTaskSpeech,
  isTTSEnabled,
  isTTSSupported,
  prepareTTS,
  setTTSEnabled,
  speakTask,
} from "./tts.js";

const app = document.querySelector("#app");

/** @type {import('./types.js').Flag[]} */
let allFlags = [];
/** @type {ReturnType<typeof buildChallengePool>} */
let challengePool = [];
let poolIndex = 0;

/** @type {ReturnType<typeof buildRound> | null} */
let round = null;
/** @type {Set<string>} */
let selected = new Set();
let phase = "play";
/** @type {import('./game.js').RoundScore | null} */
let lastResult = null;

async function loadData() {
  const res = await fetch("/data/flags.json");
  if (!res.ok) throw new Error(t("loadError"));
  const data = await res.json();
  allFlags = data.flags;
  challengePool = buildChallengePool(allFlags);
  shuffleInPlace(challengePool);
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function nextRound() {
  if (challengePool.length === 0) {
    challengePool = buildChallengePool(allFlags);
    shuffleInPlace(challengePool);
  }
  for (let attempt = 0; attempt < challengePool.length; attempt++) {
    const challenge =
      challengePool[(poolIndex + attempt) % challengePool.length];
    try {
      round = buildRound(allFlags, challenge);
      poolIndex = (poolIndex + attempt + 1) % challengePool.length;
      selected = new Set();
      phase = "play";
      lastResult = null;
      render();
      announceTask();
      return;
    } catch {
      /* try another challenge */
    }
  }
  app.innerHTML = `<p class="error">${escapeHtml(t("roundError"))}</p>`;
}

function toggleFlag(id) {
  if (phase !== "play") return;
  const wasSelected = selected.has(id);
  if (wasSelected) selected.delete(id);
  else selected.add(id);
  void playSelect(!wasSelected);
  render();
}

function announceTask() {
  if (!round || phase !== "play") return;
  speakTask(challengeLabel(round.challenge), getLang());
}

function submitAnswer() {
  if (phase !== "play" || !round) return;
  cancelTaskSpeech();
  void playSubmit();
  phase = "result";
  lastResult = scoreRound(round.correctIds, [...selected]);
  const { n, x, wrong } = lastResult;
  const resultSound = async () => {
    if (isPerfectScore(lastResult)) await playApplause(true);
    else if (isGoodScore(n, x, wrong)) await playApplause(false);
    else await playBoo(x > 0 && (n === 0 || n / x < 0.35));
  };
  setTimeout(() => void resultSound(), 320);
  render();
}

function speechIconSvg(on) {
  if (on) {
    return `<svg class="speech-toggle__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
      <path d="M15.5 8.5a5 5 0 0 1 0 7" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
      <path d="M18 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg class="speech-toggle__icon" width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M11 5 6 9H3v6h3l5 4V5Z" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/>
    <path d="M17 9 21 13M21 9l-4 4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
  </svg>`;
}

function headerControlsHtml() {
  const current = getLang();
  const options = LANGUAGES.map(
    ({ code, label }) =>
      `<option value="${code}"${code === current ? " selected" : ""}>${escapeHtml(label)}</option>`,
  ).join("");
  const speechOn = isTTSEnabled();
  const speechLabel = speechOn ? t("speech_disable") : t("speech_enable");
  const speechHidden = isTTSSupported() ? "" : " hidden";
  return `
    <div class="header__controls">
      <div class="header__controls__row">
        <button
          type="button"
          class="speech-toggle${speechOn ? " speech-toggle--on" : ""}"
          id="speech-toggle"
          aria-pressed="${speechOn}"
          aria-label="${escapeHtml(speechLabel)}"
          title="${escapeHtml(speechLabel)}"${speechHidden}
        >
          ${speechIconSvg(speechOn)}
        </button>
        <select class="lang__select" id="lang" aria-label="${escapeHtml(t("languageLabel"))}">
          ${options}
        </select>
      </div>
    </div>`;
}

function render() {
  if (!round) return;

  const result = phase === "result" ? lastResult : null;

  const gridHtml = round.grid
    .map((flag) => {
      const isSel = selected.has(flag.id);
      const name = localizedFlagName(flag);
      let resultClass = "";
      if (phase === "result" && result) {
        const should = round.correctIds.has(flag.id);
        const picked = selected.has(flag.id);
        if (should && picked) resultClass = "tile--ok";
        else if (should && !picked) resultClass = "tile--miss";
        else if (!should && picked) resultClass = "tile--wrong";
      }
      return `
        <button
          type="button"
          class="tile ${isSel ? "tile--selected" : ""} ${resultClass}"
          data-id="${flag.id}"
          aria-pressed="${isSel}"
          aria-label="${escapeHtml(name)}"
          ${phase === "result" ? "disabled" : ""}
        >
          <span class="tile__media tile__media--inspect">
            <img src="/${flag.image}" alt="" loading="lazy" width="160" height="107" />
            ${
              resultClass === "tile--wrong"
                ? `<span class="tile__wrong-mark" aria-hidden="true"></span>`
                : ""
            }
          </span>
          ${
            phase === "result"
              ? `<span class="tile__name">${escapeHtml(name)}</span>`
              : ""
          }
        </button>`;
    })
    .join("");

  const footer =
    phase === "play"
      ? `<button type="button" class="btn btn--primary" id="submit">${escapeHtml(t("checkAnswers"))}</button>`
      : result
        ? `<div class="result">
    <p class="result__score">${escapeHtml(t("score", { n: result.n, x: result.x }))}</p>
    <p class="result__hint">${escapeHtml(resultHint(result.n, result.x, result.wrong))}</p>
    <button type="button" class="btn btn--primary" id="next">${escapeHtml(t("nextRound"))}</button>
  </div>`
        : "";

  app.innerHTML = `
    <header class="header">
      <div class="header__top">
        <div class="brand">
          <img src="/app-icons/icon-192.png" width="40" height="40" alt="" class="brand__icon" />
          <h1>${escapeHtml(t("appTitle"))}</h1>
        </div>
        ${headerControlsHtml()}
      </div>
      <p class="challenge" id="challenge-text">${escapeHtml(challengeLabel(round.challenge))}</p>
    </header>
    <main class="grid" role="group" aria-label="${escapeHtml(t("flagsGroup"))}">${gridHtml}</main>
    <footer class="footer">${footer}</footer>
  `;

  app.querySelectorAll(".tile").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (btn.dataset.inspectDrag === "1") {
        delete btn.dataset.inspectDrag;
        e.preventDefault();
        return;
      }
      toggleFlag(btn.dataset.id);
    });
  });
  bindFlagInspect(app.querySelectorAll(".tile__media--inspect"));
  app.querySelector("#submit")?.addEventListener("click", submitAnswer);
  app.querySelector("#next")?.addEventListener("click", () => {
    void playNextRound();
    nextRound();
  });
  app.querySelector("#lang")?.addEventListener("change", (e) => {
    const target = /** @type {HTMLSelectElement} */ (e.currentTarget);
    setLang(target.value);
    render();
    if (phase === "play") announceTask();
  });
  app.querySelector("#speech-toggle")?.addEventListener("click", () => {
    const next = !isTTSEnabled();
    setTTSEnabled(next);
    if (next && phase === "play") announceTask();
    else cancelTaskSpeech();
    render();
  });
}

function resultHint(n, x, wrong) {
  if (n === x && wrong === 0) return t("hint_perfect");
  if (isGoodScore(n, x, wrong)) return t("hint_good");
  if (n === 0) return t("hint_zero");
  return t("hint_close");
}

function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function boot() {
  prepareTTS();
  setLang(getLang());
  app.innerHTML = `<p class="loading">${escapeHtml(t("loading"))}</p>`;
  try {
    await loadData();
    nextRound();
  } catch (e) {
    app.innerHTML = `<p class="error">${escapeHtml(String(e.message || e))}</p>`;
  }
}

boot();