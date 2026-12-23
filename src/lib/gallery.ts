import { COLOR_LABELS, flagMatchesColor } from "./constants";
import { buildChallengePool, flagMatchesChallenge } from "./game";
import { compareFlagNames } from "./flags";
import type {
  Challenge,
  Continent,
  Flag,
  FlagColor,
  TraitType,
} from "./types";

/** Top-level gallery routes under `/world`. */
export type GalleryMainView = "continents" | "colors" | "style";

const GALLERY_COLOR_ORDER = Object.keys(COLOR_LABELS);

const GALLERY_TRAIT_ORDER: TraitType[] = [
  "has_cross",
  "has_crescent",
  "has_animal",
  "has_star",
  "has_stripes",
  "has_sea",
];

export function parseGalleryMainView(pathname: string): GalleryMainView {
  const path = pathname.replace(/\/$/, "");
  if (path === "/world/colors") return "colors";
  if (path === "/world/style") return "style";
  return "continents";
}

export function galleryMainPrerenderPaths(): GalleryMainView[] {
  return ["continents", "colors", "style"];
}

export function galleryFilterChipPlan(
  allFlags: Flag[],
  continentOrder: Continent[],
): {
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

export function galleryVisibleFlags(
  allFlags: Flag[],
  filter: Challenge,
): Flag[] {
  return allFlags
    .filter((f) => flagMatchesChallenge(f, filter))
    .sort((a, b) => compareFlagNames(a, b));
}

export function galleryColorKeys(allFlags: Flag[]): FlagColor[] {
  const pool = buildChallengePool(allFlags);
  return pool
    .filter((c) => c.type === "color")
    .map((c) => c.color)
    .sort(
      (a, b) =>
        GALLERY_COLOR_ORDER.indexOf(a) - GALLERY_COLOR_ORDER.indexOf(b),
    );
}

export function galleryColorSections(
  allFlags: Flag[],
): { color: FlagColor; flags: Flag[] }[] {
  return galleryColorKeys(allFlags).map((color) => ({
    color,
    flags: allFlags
      .filter((f) => flagMatchesColor(f.colors, color))
      .sort((a, b) => compareFlagNames(a, b)),
  }));
}

export function galleryStyleSections(
  allFlags: Flag[],
  continentOrder: Continent[],
): { challenge: Extract<Challenge, { type: TraitType }>; flags: Flag[] }[] {
  const { traits } = galleryFilterChipPlan(allFlags, continentOrder);
  return traits.map((challenge) => ({
    challenge: challenge as Extract<Challenge, { type: TraitType }>,
    flags: galleryVisibleFlags(allFlags, challenge),
  }));
}

export function galleryContinentSections(
  allFlags: Flag[],
  continentOrder: Continent[],
): { continent: Continent; flags: Flag[] }[] {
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

export function galleryContinentHeadingId(continent: Continent): string {
  return `gallery-continent-${continent.replace(/\s/g, "-")}`;
}

export function galleryStyleHeadingId(type: TraitType): string {
  return `gallery-style-${type}`;
}

export function galleryFlagsOnScreen(
  allFlags: Flag[],
  view: GalleryMainView,
  continentOrder: Continent[],
): Flag[] {
  if (view === "continents") return allFlags;
  if (view === "colors") {
    return galleryColorSections(allFlags).flatMap(({ flags }) => flags);
  }
  return galleryStyleSections(allFlags, continentOrder).flatMap(
    ({ flags }) => flags,
  );
}