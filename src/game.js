import { COLOR_LABELS, flagMatchesColor } from "./constants.js";
import { colorLabel, continentLabel, t } from "./i18n.js";

const GRID_SIZE = 20;
const GOOD_SCORE_RATIO = 0.8;

/**
 * @typedef {import('./types.js').Flag} Flag
 * @typedef {import('./types.js').Challenge} Challenge
 */

/** @param {Flag} flag @param {Challenge} challenge */
export function flagMatchesChallenge(flag, challenge) {
  switch (challenge.type) {
    case "color":
      return flagMatchesColor(flag.colors, challenge.color);
    case "has_cross":
      return flag.has_cross;
    case "has_crescent":
      return flag.has_crescent;
    case "has_animal":
      return flag.has_animal;
    case "has_star":
      return flag.has_star;
    case "has_stripes":
      return flag.has_stripes;
    case "has_sea":
      return flag.has_sea;
    case "continent":
      return flag.continent === challenge.continent;
    default:
      return false;
  }
}

/** @param {Flag[]} allFlags */
export function buildChallengePool(allFlags) {
  /** @type {Challenge[]} */
  const challenges = [];

  for (const color of Object.keys(COLOR_LABELS)) {
    const matches = allFlags.filter((f) => flagMatchesColor(f.colors, color));
    if (matches.length >= 4) challenges.push({ type: "color", color });
  }

  for (const type of [
    "has_cross",
    "has_crescent",
    "has_animal",
    "has_star",
    "has_stripes",
    "has_sea",
  ]) {
    const matches = allFlags.filter((f) => f[type]);
    if (matches.length >= 4) challenges.push({ type });
  }

  const continents = [...new Set(allFlags.map((f) => f.continent))];
  for (const continent of continents) {
    const matches = allFlags.filter((f) => f.continent === continent);
    if (matches.length >= 4) challenges.push({ type: "continent", continent });
  }

  return challenges;
}

/** @param {Challenge} c */
export function challengeLabel(c) {
  switch (c.type) {
    case "color":
      return t("challenge_color", { color: colorLabel(c.color) });
    case "has_cross":
      return t("challenge_has_cross");
    case "has_crescent":
      return t("challenge_has_crescent");
    case "has_animal":
      return t("challenge_has_animal");
    case "has_star":
      return t("challenge_has_star");
    case "has_stripes":
      return t("challenge_has_stripes");
    case "has_sea":
      return t("challenge_has_sea");
    case "continent":
      return t("challenge_continent", {
        continent: continentLabel(c.continent),
      });
    default:
      return t("challenge_fallback");
  }
}

/**
 * @param {Flag[]} allFlags
 * @param {Challenge} challenge
 */
export function buildRound(allFlags, challenge) {
  const matching = allFlags.filter((f) => flagMatchesChallenge(f, challenge));
  const nonMatching = allFlags.filter(
    (f) => !flagMatchesChallenge(f, challenge),
  );

  if (matching.length < 2) {
    throw new Error("Not enough matching flags for this challenge");
  }

  const targetCorrect = Math.min(
    matching.length,
    Math.max(4, Math.floor(GRID_SIZE * 0.45)),
  );
  const correctInGrid = shuffle(matching).slice(0, targetCorrect);
  const wrongCount = GRID_SIZE - correctInGrid.length;
  const wrongInGrid = shuffle(nonMatching).slice(
    0,
    Math.min(wrongCount, nonMatching.length),
  );

  let grid = shuffle([...correctInGrid, ...wrongInGrid]);
  while (grid.length < Math.min(GRID_SIZE, allFlags.length)) {
    const extra = shuffle(nonMatching).find(
      (f) => !grid.some((g) => g.id === f.id),
    );
    if (!extra) break;
    grid.push(extra);
  }

  const correctIds = new Set(
    grid.filter((f) => flagMatchesChallenge(f, challenge)).map((f) => f.id),
  );

  return {
    challenge,
    grid,
    correctIds,
    totalCorrect: correctIds.size,
  };
}

/** @typedef {{ n: number, x: number, wrong: number }} RoundScore */

/** @param {RoundScore} score */
export function isPerfectScore(score) {
  return score.n === score.x && score.x > 0 && score.wrong === 0;
}

/**
 * @param {Set<string>} correctIds
 * @param {string[]} selectedIds
 * @returns {RoundScore}
 */
export function scoreRound(correctIds, selectedIds) {
  const selected = new Set(selectedIds);
  let n = 0;
  let wrong = 0;
  for (const id of correctIds) {
    if (selected.has(id)) n++;
  }
  for (const id of selected) {
    if (!correctIds.has(id)) wrong++;
  }
  return { n, x: correctIds.size, wrong };
}

export function isGoodScore(n, x, wrong = 0) {
  if (x === 0 || wrong > 0) return false;
  return n / x >= GOOD_SCORE_RATIO;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}