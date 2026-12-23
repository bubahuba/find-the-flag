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

export type GalleryFilter = Challenge | "colors";

const GALLERY_COLOR_ORDER = Object.keys(COLOR_LABELS);

const GALLERY_TRAIT_ORDER: TraitType[] = [
  "has_cross",
  "has_crescent",
  "has_animal",
  "has_star",
  "has_stripes",
  "has_sea",
];

export function galleryChallengesMatch(a: Challenge, b: Challenge): boolean {
  if (a.type !== b.type) return false;
  if (a.type === "continent" && b.type === "continent") {
    return a.continent === b.continent;
  }
  if (a.type === "color" && b.type === "color") {
    return a.color === b.color;
  }
  return true;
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

export function galleryChallengeId(challenge: Challenge): string {
  switch (challenge.type) {
    case "continent":
      return `continent:${challenge.continent}`;
    case "color":
      return `color:${challenge.color}`;
    default:
      return challenge.type;
  }
}

/** URL segment for static `/world/[chip]` routes. */
export function galleryFilterToSlug(filter: GalleryFilter): string {
  if (filter === "colors") return "colors";
  if (filter.type === "continent") {
    return `continent-${filter.continent.toLowerCase().replace(/\s+/g, "-")}`;
  }
  return filter.type;
}

export function gallerySlugToFilter(
  slug: string,
  allFlags: Flag[],
  continentOrder: Continent[],
): GalleryFilter | null {
  if (slug === "colors") return "colors";
  if (slug.startsWith("continent-")) {
    const pool = buildChallengePool(allFlags);
    for (const c of pool) {
      if (c.type === "continent" && galleryFilterToSlug(c) === slug) {
        return c;
      }
    }
    for (const continent of continentOrder) {
      const candidate: Challenge = { type: "continent", continent };
      if (galleryFilterToSlug(candidate) === slug) return candidate;
    }
    return null;
  }
  if ((GALLERY_TRAIT_ORDER as readonly string[]).includes(slug)) {
    return { type: slug as TraitType };
  }
  return null;
}

export function allGalleryChipSlugs(
  allFlags: Flag[],
  continentOrder: Continent[],
): string[] {
  const { continents, traits, showColorChip } = galleryFilterChipPlan(
    allFlags,
    continentOrder,
  );
  const slugs = new Set<string>();
  if (showColorChip) slugs.add("colors");
  for (const c of continents) slugs.add(galleryFilterToSlug(c));
  for (const c of traits) slugs.add(galleryFilterToSlug(c));
  return [...slugs];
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

export function galleryFlagsOnScreen(
  allFlags: Flag[],
  mode: "all" | GalleryFilter,
): Flag[] {
  if (mode === "all") return allFlags;
  if (mode === "colors") {
    return galleryColorSections(allFlags).flatMap(({ flags }) => flags);
  }
  return galleryVisibleFlags(allFlags, mode);
}

export function isChipActive(
  chipSlug: string | null,
  pathname: string,
  filter: GalleryFilter,
): boolean {
  const filterSlug = galleryFilterToSlug(filter);
  if (chipSlug === null) {
    return pathname === "/world" || pathname === "/world/";
  }
  return chipSlug === filterSlug;
}