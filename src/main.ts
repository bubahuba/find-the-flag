if (import.meta.env.DEV) {
  void import("./devPwaCleanup");
}

import "./style.css";
import { bindFlagInspect } from "./flagInspect";
import { hydrateFlagSvgs } from "./flagSvg";
import {
  playApplause,
  playBoo,
  playNextRound,
  playSelect,
  playSubmit,
} from "./audio";
import { COLOR_LABELS, flagMatchesColor } from "./constants";
import {
  buildChallengePool,
  buildRound,
  challengeLabel,
  flagMatchesChallenge,
  isGoodScore,
  isPerfectScore,
  scoreRound,
} from "./game";
import {
  LANGUAGES,
  colorLabel,
  continentLabel,
  galleryChipLabel,
  getLang,
  localizedFlagName,
  setLang,
  t,
} from "./i18n";
import {
  cancelTaskSpeech,
  isTTSEnabled,
  isTTSSupported,
  prepareTTS,
  setTTSEnabled,
  speakTask,
} from "./tts";
import { bindPullToRefresh } from "./pullToRefresh";
import { initPwa, refreshApp } from "./pwa";
import type {
  Challenge,
  Continent,
  Flag,
  FlagColor,
  FlagsData,
  Round,
  TraitType,
} from "./types";
import type { RoundScore } from "./game";

const appRoot = document.querySelector("#app");
if (!(appRoot instanceof HTMLElement)) throw new Error("Missing #app root");
const app: HTMLElement = appRoot;

let allFlags: Flag[] = [];
let continentOrder: Continent[] = [];
let challengePool: Challenge[] = [];
let poolIndex = 0;

let round: Round | null = null;
let selected = new Set<string>();
let phase: "play" | "result" = "play";
let lastResult: RoundScore | null = null;

let view: "game" | "gallery" = "game";
let galleryRevealed = new Set<string>();
type GalleryFilter = Challenge | "colors";
let galleryFilter: GalleryFilter | null = null;

const GALLERY_COLOR_ORDER = Object.keys(COLOR_LABELS);

const GALLERY_TRAIT_ORDER: TraitType[] = [
  "has_cross",
  "has_crescent",
  "has_animal",
  "has_star",
  "has_stripes",
  "has_sea",
];

async function loadData(): Promise<void> {
  const res = await fetch("/data/flags.json");
  if (!res.ok) throw new Error(t("loadError"));
  const data = (await res.json()) as FlagsData;
  allFlags = data.flags;
  continentOrder = data.meta?.continentValues ?? [
    ...new Set(allFlags.map((f) => f.continent)),
  ];
  challengePool = buildChallengePool(allFlags);
  shuffleInPlace(challengePool);
}

function shuffleInPlace<T>(arr: T[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
}

function nextRound() {
  if (challengePool.length === 0) {
    challengePool = buildChallengePool(allFlags);
    shuffleInPlace(challengePool);
  }
  for (let attempt = 0; attempt < challengePool.length; attempt++) {
    const challenge =
      challengePool[(poolIndex + attempt) % challengePool.length]!;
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

function toggleFlag(id: string | undefined): void {
  if (!id) return;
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
    if (lastResult && isPerfectScore(lastResult)) await playApplause(true);
    else if (isGoodScore(n, x, wrong)) await playApplause(false);
    else await playBoo(x > 0 && (n === 0 || n / x < 0.35));
  };
  setTimeout(() => void resultSound(), 320);
  render();
}

function speechIconSvg(on: boolean): string {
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

function brandHeaderHtml() {
  const nav =
    view === "game"
      ? `<button type="button" class="brand__link" id="nav-all-flags">${escapeHtml(t("allFlags"))}</button>`
      : `<button type="button" class="brand__link" id="nav-back-game">${escapeHtml(t("backToGame"))}</button>`;
  return `
    <div class="brand">
      <img src="/app-icons/icon-192.png" width="40" height="40" alt="" class="brand__icon" />
      <div class="brand__heading">
        <h1>${escapeHtml(t("appTitle"))}</h1>
        ${nav}
      </div>
    </div>`;
}

function visualGroupsWithDuplicateOnScreen(visible: Flag[]): Set<string> {
  const counts = new Map<string, number>();
  for (const flag of visible) {
    if (!flag.visualGroup) continue;
    counts.set(flag.visualGroup, (counts.get(flag.visualGroup) ?? 0) + 1);
  }
  return new Set(
    [...counts.entries()].filter(([, n]) => n > 1).map(([group]) => group),
  );
}

function showVisualMarkFor(flag: Flag, visible: Flag[]): boolean {
  if (!flag.visualMarker || !flag.visualGroup) return false;
  return visualGroupsWithDuplicateOnScreen(visible).has(flag.visualGroup);
}

function flagMarkerLegendHtml(visible: Flag[]): string {
  if (!visible.some((f) => showVisualMarkFor(f, visible))) return "";
  const tip = t("flagVisualMarkerLegend");
  return `<p class="flag-marker-legend" title="${escapeHtml(tip)}"><span class="flag-marker-legend__mark" aria-hidden="true">*</span> <span class="flag-marker-legend__text">${escapeHtml(tip)}</span></p>`;
}

function headerShellHtml(visible: Flag[], extraBelowBrand = ""): string {
  return `
    <header class="header">
      <div class="header__top">
        ${brandHeaderHtml()}
        ${headerControlsHtml()}
      </div>
      ${flagMarkerLegendHtml(visible)}
      ${extraBelowBrand}
    </header>`;
}

function bindHeaderControls() {
  app.querySelector("#lang")?.addEventListener("change", (e) => {
    const target = e.currentTarget;
    if (!(target instanceof HTMLSelectElement)) return;
    setLang(target.value);
    render();
    if (view === "game" && phase === "play") announceTask();
  });
  app.querySelector("#speech-toggle")?.addEventListener("click", () => {
    const next = !isTTSEnabled();
    setTTSEnabled(next);
    if (next && view === "game" && phase === "play") announceTask();
    else cancelTaskSpeech();
    render();
  });
  app.querySelector("#nav-all-flags")?.addEventListener("click", () => {
    cancelTaskSpeech();
    view = "gallery";
    render();
  });
  app.querySelector("#nav-back-game")?.addEventListener("click", () => {
    cancelTaskSpeech();
    view = "game";
    render();
    if (phase === "play") announceTask();
  });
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

function compareFlagNames(a: Flag, b: Flag): number {
  const lang = getLang();
  return localizedFlagName(a).localeCompare(localizedFlagName(b), lang, {
    sensitivity: "base",
  });
}

function galleryChallengesMatch(a: Challenge, b: Challenge): boolean {
  if (a.type !== b.type) return false;
  if (a.type === "continent" && b.type === "continent") {
    return a.continent === b.continent;
  }
  if (a.type === "color" && b.type === "color") {
    return a.color === b.color;
  }
  return true;
}

function galleryFilterChipPlan(): {
  continents: Challenge[];
  traits: Challenge[];
  showColorChip: boolean;
} {
  const pool = buildChallengePool(allFlags);
  const continents = pool
    .filter((c) => c.type === "continent")
    .sort(
      (a, b) =>
        continentOrder.indexOf(a.continent) - continentOrder.indexOf(b.continent),
    );
  const traits = GALLERY_TRAIT_ORDER.flatMap((type) => {
    const hit = pool.find((c) => c.type === type);
    return hit ? [hit] : [];
  });
  return {
    continents,
    traits,
    showColorChip: pool.some((c) => c.type === "color"),
  };
}

function galleryChallengeId(challenge: Challenge): string {
  switch (challenge.type) {
    case "continent":
      return `continent:${challenge.continent}`;
    case "color":
      return `color:${challenge.color}`;
    default:
      return challenge.type;
  }
}

function galleryChallengeFromId(id: string): GalleryFilter | null {
  if (id === "colors") return "colors";
  if (id.startsWith("continent:")) {
    return {
      type: "continent",
      continent: id.slice("continent:".length) as Continent,
    };
  }
  if (id.startsWith("color:")) {
    return {
      type: "color",
      color: id.slice("color:".length) as FlagColor,
    };
  }
  if ((GALLERY_TRAIT_ORDER as readonly string[]).includes(id)) {
    return { type: id as TraitType };
  }
  return null;
}

function galleryVisibleFlags(): Flag[] {
  if (galleryFilter === null || galleryFilter === "colors") return [];
  const filter: Challenge = galleryFilter;
  return allFlags
    .filter((f) => flagMatchesChallenge(f, filter))
    .sort(compareFlagNames);
}

function galleryColorKeys(): FlagColor[] {
  const pool = buildChallengePool(allFlags);
  return pool
    .filter((c) => c.type === "color")
    .map((c) => c.color)
    .sort(
      (a, b) =>
        GALLERY_COLOR_ORDER.indexOf(a) - GALLERY_COLOR_ORDER.indexOf(b),
    );
}

function galleryColorSections(): { color: FlagColor; flags: Flag[] }[] {
  return galleryColorKeys().map((color) => ({
    color,
    flags: allFlags
      .filter((f) => flagMatchesColor(f.colors, color))
      .sort(compareFlagNames),
  }));
}

function galleryContinentSections(): { continent: Continent; flags: Flag[] }[] {
  const byContinent = new Map<Continent, Flag[]>();
  for (const flag of allFlags) {
    const list = byContinent.get(flag.continent);
    if (list) list.push(flag);
    else byContinent.set(flag.continent, [flag]);
  }
  for (const flags of byContinent.values()) flags.sort(compareFlagNames);
  return continentOrder
    .filter((continent) => byContinent.has(continent))
    .map((continent) => ({
      continent,
      flags: byContinent.get(continent) ?? [],
    }));
}

function galleryContinentHeadingId(continent: Continent): string {
  return `gallery-continent-${continent.replace(/\s/g, "-")}`;
}

function galleryFlagsOnScreen(): Flag[] {
  if (galleryFilter === null) return allFlags;
  if (galleryFilter === "colors") {
    return galleryColorSections().flatMap(({ flags }) => flags);
  }
  return galleryVisibleFlags();
}

function gallerySectionHtml(
  title: string,
  sectionId: string,
  flags: Flag[],
  visible: Flag[],
): string {
  const tiles = flags.map((flag) => galleryTileHtml(flag, visible)).join("");
  return `
      <section class="gallery-section" aria-labelledby="${escapeHtml(sectionId)}">
        <h2 class="gallery-section__title" id="${escapeHtml(sectionId)}">${escapeHtml(title)}</h2>
        <div class="grid gallery-section__grid" role="group" aria-label="${escapeHtml(title)}">${tiles}</div>
      </section>`;
}

function galleryTileHtml(flag: Flag, visible: Flag[]): string {
  const name = localizedFlagName(flag);
  const revealed = galleryRevealed.has(flag.id);
  return `
        <button
          type="button"
          class="tile gallery-tile${revealed ? " gallery-tile--revealed" : ""}"
          data-id="${flag.id}"
          data-name="${escapeHtml(name)}"
          aria-label="${escapeHtml(name)}"
          aria-pressed="${revealed}"
        >
          <span class="tile__media">
            <span class="tile__flag-pan">
              <span
                class="tile__flag"
                data-src="/${flag.image}"
                aria-hidden="true"
              ></span>
            </span>
            <span class="gallery-tile__caption" aria-hidden="true">
              <span class="gallery-tile__caption-text">${escapeHtml(name)}</span>
            </span>
            ${flagVisualMarkHtml(flag, visible)}
          </span>
        </button>`;
}

function renderGallery() {
  const visibleOnScreen = galleryFlagsOnScreen();
  const { continents, traits, showColorChip } = galleryFilterChipPlan();
  const chipHtml = (id: string, label: string, active: boolean) =>
    `<button
          type="button"
          class="gallery-chip${active ? " gallery-chip--active" : ""}"
          data-filter-id="${escapeHtml(id)}"
          aria-pressed="${active}"
        >${escapeHtml(label)}</button>`;

  const chips = [
    chipHtml("all", t("galleryFilterAll"), galleryFilter === null),
    ...continents.map((challenge) => {
      const id = galleryChallengeId(challenge);
      const active =
        galleryFilter !== null &&
        galleryFilter !== "colors" &&
        galleryChallengesMatch(galleryFilter, challenge);
      return chipHtml(id, galleryChipLabel(challenge), active);
    }),
    ...(showColorChip
      ? [chipHtml("colors", t("galleryFilterColors"), galleryFilter === "colors")]
      : []),
    ...traits.map((challenge) => {
      const id = galleryChallengeId(challenge);
      const active =
        galleryFilter !== null &&
        galleryFilter !== "colors" &&
        galleryChallengesMatch(galleryFilter, challenge);
      return chipHtml(id, galleryChipLabel(challenge), active);
    }),
  ].join("");

  let flagsBody;
  if (galleryFilter === null) {
    flagsBody = `<div class="gallery__sections">${galleryContinentSections()
      .map(({ continent, flags }) =>
        gallerySectionHtml(
          continentLabel(continent),
          galleryContinentHeadingId(continent),
          flags,
          visibleOnScreen,
        ),
      )
      .join("")}</div>`;
  } else if (galleryFilter === "colors") {
    flagsBody = `<div class="gallery__sections">${galleryColorSections()
      .map(({ color, flags }) =>
        gallerySectionHtml(
          colorLabel(color),
          `gallery-color-${color}`,
          flags,
          visibleOnScreen,
        ),
      )
      .join("")}</div>`;
  } else {
    const title = galleryChipLabel(galleryFilter);
    flagsBody = `<h2 class="gallery__selection-title">${escapeHtml(title)}</h2>
      <div class="grid gallery__grid" role="group" aria-label="${escapeHtml(title)}">${galleryVisibleFlags()
          .map((flag) => galleryTileHtml(flag, visibleOnScreen))
          .join("")}</div>`;
  }

  app.innerHTML = `
    ${headerShellHtml(visibleOnScreen)}
    <main class="gallery" aria-label="${escapeHtml(t("allFlagsGroup"))}">
      <div class="gallery-filters">
        <div class="gallery-filters__chips" role="group" aria-label="${escapeHtml(t("galleryFiltersLabel"))}">${chips}</div>
      </div>
      ${flagsBody}
    </main>
  `;

  bindHeaderControls();
  app.querySelectorAll(".gallery-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!(btn instanceof HTMLButtonElement)) return;
      const id = btn.dataset.filterId;
      if (!id) return;
      if (id === "all") galleryFilter = null;
      else {
        const next = galleryChallengeFromId(id);
        if (next) galleryFilter = next;
      }
      renderGallery();
    });
  });
  app.querySelectorAll(".gallery-tile").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!(btn instanceof HTMLButtonElement)) return;
      const id = btn.dataset.id;
      if (!id) return;
      const name = btn.dataset.name ?? "";
      const wasRevealed = galleryRevealed.has(id);
      if (wasRevealed) galleryRevealed.delete(id);
      else galleryRevealed.add(id);
      const nowRevealed = !wasRevealed;
      btn.classList.toggle("gallery-tile--revealed", nowRevealed);
      btn.setAttribute("aria-pressed", String(nowRevealed));
      if (nowRevealed && isTTSEnabled()) speakTask(name, getLang());
    });
  });
  hydrateFlagSvgs(app);
}

function renderGame(): void {
  const currentRound = round;
  if (!currentRound) return;

  const result = phase === "result" ? lastResult : null;

  const visibleOnScreen = currentRound.grid;

  const gridHtml = currentRound.grid
    .map((flag) => {
      const isSel = selected.has(flag.id);
      const name = localizedFlagName(flag);
      let resultClass = "";
      if (phase === "result" && result) {
        const should = currentRound.correctIds.has(flag.id);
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
            <span class="tile__flag-pan">
              <span
                class="tile__flag"
                data-src="/${flag.image}"
                aria-hidden="true"
              ></span>
            </span>
            ${
              resultClass === "tile--wrong"
                ? `<span class="tile__wrong-mark" aria-hidden="true"></span>`
                : ""
            }
            ${flagVisualMarkHtml(flag, visibleOnScreen)}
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
    ${headerShellHtml(visibleOnScreen, `<p class="challenge" id="challenge-text">${escapeHtml(challengeLabel(currentRound.challenge))}</p>`)}
    <main class="grid" role="group" aria-label="${escapeHtml(t("flagsGroup"))}">${gridHtml}</main>
    <footer class="footer">${footer}</footer>
  `;

  app.querySelectorAll(".tile").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (!(btn instanceof HTMLButtonElement)) return;
      if (btn.dataset.inspectDrag === "1") {
        delete btn.dataset.inspectDrag;
        e.preventDefault();
        return;
      }
      toggleFlag(btn.dataset.id);
    });
  });
  hydrateFlagSvgs(app);
  bindFlagInspect(app.querySelectorAll(".tile__media--inspect"));
  bindHeaderControls();
  app.querySelector("#submit")?.addEventListener("click", submitAnswer);
  app.querySelector("#next")?.addEventListener("click", () => {
    void playNextRound();
    nextRound();
  });
}

function render() {
  if (view === "gallery") {
    renderGallery();
    return;
  }
  renderGame();
}

function resultHint(n: number, x: number, wrong: number): string {
  if (n === x && wrong === 0) return t("hint_perfect");
  if (isGoodScore(n, x, wrong)) return t("hint_good");
  if (n === 0) return t("hint_zero");
  return t("hint_close");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function flagVisualMarkHtml(flag: Flag, visible: Flag[]): string {
  if (!showVisualMarkFor(flag, visible)) return "";
  const tip = t("flagVisualMarkerLegend");
  const mark = flag.visualMarker ?? "";
  return `<span class="tile__visual-mark" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}">${escapeHtml(mark)}</span>`;
}

async function boot() {
  prepareTTS();
  setLang(getLang());
  initPwa();
  bindPullToRefresh({
    onRefresh: refreshApp,
    getMessage: (key) => {
      if (key === "pull") return t("pullToRefresh");
      if (key === "release") return t("pullToRefreshRelease");
      return t("refreshing");
    },
  });
  app.innerHTML = `<p class="loading">${escapeHtml(t("loading"))}</p>`;
  try {
    await loadData();
    nextRound();
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    app.innerHTML = `<p class="error">${escapeHtml(message)}</p>`;
  }
}

boot();