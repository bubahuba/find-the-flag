/**
 * Builds public/data/flags.json from flagcdn codes + masons40 properties + miqwit ISO3 + countries-list.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { countries } from "countries-list";
import worldCountries from "world-countries";
import { extractColorsFromSvg } from "./flag-colors-from-svg.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const cache = join(root, "data", "cache");

/** @type {const} */
export const CONTINENTS = [
  "Africa",
  "Antarctica",
  "Asia",
  "Europe",
  "North America",
  "Oceania",
  "South America",
];

/** @type {const} */
export const FLAG_COLORS = [
  "red",
  "blue",
  "light_blue",
  "green",
  "yellow",
  "white",
  "black",
  "orange",
  "purple",
  "brown",
  "pink",
  "grey",
];

const CONTINENT_MAP = {
  AF: "Africa",
  AN: "Antarctica",
  AS: "Asia",
  EU: "Europe",
  NA: "North America",
  OC: "Oceania",
  SA: "South America",
};

const twoToThree = JSON.parse(
  readFileSync(
    join(
      root,
      "node_modules/countries-list/minimal/countries.2to3.min.json",
    ),
    "utf8",
  ),
);

/** Cross on flag: dataset gaps filled manually (Swiss, Greek canton, Tonga, etc.). */
/** Crescent on flag: mason gaps / false positives adjusted manually. */
const CRESCENT_ISO2 = new Set(["bn", "ly"]);

const CRESCENT_EXCLUDE_ISO2 = new Set(["hr", "md", "mu", "mn", "pa", "pw"]);

/** Animal on flag: mason false positives (emblem elsewhere, not on the flag). */
const ANIMAL_EXCLUDE_ISO2 = new Set(["es", "hr", "mt"]);

const ANIMAL_ISO2 = new Set([]);

const CROSS_ISO2 = new Set([
  "ax",
  "ch",
  "dk",
  "dm",
  "do",
  "fi",
  "fj",
  "fo",
  "gb",
  "gd",
  "gg",
  "gr",
  "im",
  "is",
  "je",
  "jm",
  "ky",
  "mt",
  "no",
  "se",
  "to",
  "tv",
  "vu",
  "ws",
]);

/** ISO 3166-1 alpha-2 → landlocked (from world-countries). */
const LANDLOCKED_BY_ISO2 = new Map(
  worldCountries.map((c) => [c.cca2.toLowerCase(), Boolean(c.landlocked)]),
);

/** Country or territory bordered by the sea (not landlocked). */
function hasSeaBorder(iso2) {
  const lower = iso2.toLowerCase();
  if (LANDLOCKED_BY_ISO2.has(lower)) {
    return !LANDLOCKED_BY_ISO2.get(lower);
  }
  const parent = lower.split("-")[0];
  if (LANDLOCKED_BY_ISO2.has(parent)) {
    return !LANDLOCKED_BY_ISO2.get(parent);
  }
  return false;
}

const NAME_ALIASES = {
  "côte d'ivoire": "Ivory Coast",
  "cote d'ivoire": "Ivory Coast",
  "czechia": "Czech Republic",
  "dr congo": "Democratic Republic of the Congo",
  "republic of the congo": "Republic of the Congo",
  "united kingdom of great britain and northern ireland": "United Kingdom",
  "united states": "United States of America",
  "russia": "Russian Federation",
  "south korea": "Korea, Republic of",
  "north korea": "Korea, Democratic People's Republic of",
  "vatican city": "Holy See",
  "cape verde": "Cabo Verde",
  "east timor": "Timor-Leste",
  "swaziland": "Eswatini",
  "macau": "Macao",
};

function normalizeName(s) {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function mapRawColor(c) {
  if (c === "gold") return "yellow";
  if (c === "silver") return "grey";
  return c;
}

function masonFallbackColors(props) {
  const set = new Set();
  for (const c of props?.colors || []) {
    const mapped = mapRawColor(c);
    if (FLAG_COLORS.includes(mapped)) set.add(mapped);
  }
  return [...set].sort();
}

/** Prefer colors measured from the local SVG; blue vs light_blue by luminance. */
function colorsForFlag(iso2, props) {
  const svgPath = join(root, "public", "flags", `${iso2}.svg`);
  if (existsSync(svgPath)) {
    const fromSvg = extractColorsFromSvg(readFileSync(svgPath, "utf8"));
    if (fromSvg.length) return fromSvg;
  }
  return masonFallbackColors(props);
}

function continentForIso2(iso2) {
  const upper = iso2.length === 2 ? iso2.toUpperCase() : null;
  if (upper && countries[upper]) {
    const code = countries[upper].continent;
    return CONTINENT_MAP[code] ?? "Asia";
  }
  return null;
}

const masonByNorm = new Map();
const mason = JSON.parse(
  readFileSync(join(cache, "flag_property_data.json"), "utf8"),
);
for (const [name, props] of Object.entries(mason)) {
  masonByNorm.set(normalizeName(name), { name, props });
}

const miqwitList = JSON.parse(
  readFileSync(join(cache, "miqwit_flags.json"), "utf8"),
);
const miqwitByA3 = new Map();
for (const row of miqwitList) {
  if (!row.iso || row.iso === "ISO") continue;
  miqwitByA3.set(row.iso.toLowerCase(), row);
}

const flagcdn = JSON.parse(
  readFileSync(join(cache, "flagcdn_codes.json"), "utf8"),
);

/** Skip non-country decorative codes in the game pool */
const SKIP_CODES = new Set(["eu", "un", "xk"]);

const entries = [];

for (const [iso2, flagcdnName] of Object.entries(flagcdn)) {
  if (SKIP_CODES.has(iso2)) continue;
  if (iso2.startsWith("us-")) continue;

  const normFlagcdn = normalizeName(flagcdnName);
  const alias = NAME_ALIASES[normFlagcdn];
  let masonEntry =
    masonByNorm.get(normFlagcdn) ||
    (alias ? masonByNorm.get(normalizeName(alias)) : null);

  if (!masonEntry) {
    for (const [norm, entry] of masonByNorm) {
      if (norm.includes(normFlagcdn) || normFlagcdn.includes(norm)) {
        masonEntry = entry;
        break;
      }
    }
  }

  const props = masonEntry?.props;
  const stateName = masonEntry?.name ?? flagcdnName;

  const a3 = twoToThree[iso2.toUpperCase()]?.toLowerCase();
  const miq = a3 ? miqwitByA3.get(a3) : null;

  const continent = continentForIso2(iso2.split("-")[0]);

  const baseIso = iso2.split("-")[0].toUpperCase();
  const isSovereign = Boolean(countries[iso2.toUpperCase()]);
  const isKnownTerritory = Boolean(countries[baseIso]) && iso2.includes("-");

  if (!props && !isSovereign) continue;
  if (!props && isKnownTerritory) continue;
  if (!continent) continue;

  const colors = colorsForFlag(iso2, props);

  const has_stripes = props
    ? Boolean(props.horizontal_stripes || props.vertical_stripes)
    : Boolean(
        miq &&
          (miq.stripes_horizontal ||
            miq.stripes_vertical ||
            miq.stripes_oblique),
      );

  const has_star = props
    ? Boolean(props.star || props.sun)
    : Boolean(miq && (miq.num_stars || miq.pattern_sun));

  let has_cross =
    CROSS_ISO2.has(iso2) ||
    Boolean(props?.nordic_cross) ||
    Boolean(
      miq &&
        (miq.scandinavian_cross ||
          miq.centered_cross ||
          miq.diagonales ||
          miq.union_jack),
    );

  if (iso2 === "ch" || iso2 === "gr" || iso2 === "to") has_cross = true;

  let has_crescent =
    CRESCENT_ISO2.has(iso2) ||
    Boolean(props?.crescent) ||
    Boolean(miq && miq.pattern_moon);

  if (CRESCENT_EXCLUDE_ISO2.has(iso2) && !CRESCENT_ISO2.has(iso2)) {
    has_crescent = false;
  }

  let has_animal =
    ANIMAL_ISO2.has(iso2) ||
    Boolean(props?.contains_animal) ||
    Boolean(miq && miq.pattern_bird);

  if (ANIMAL_EXCLUDE_ISO2.has(iso2) && !ANIMAL_ISO2.has(iso2)) {
    has_animal = false;
  }

  const has_sea = hasSeaBorder(iso2);

  entries.push({
    id: iso2,
    stateName,
    continent: continent ?? "Oceania",
    colors,
    has_star,
    has_stripes,
    has_sea,
    has_cross,
    has_crescent,
    has_animal,
    image: `flags/${iso2}.svg`,
  });
}

entries.sort((a, b) => a.id.localeCompare(b.id, "en"));

const outDir = join(root, "public", "data");
mkdirSync(outDir, { recursive: true });

const catalog = {
  meta: {
    name: "Find the flag!",
    version: 1,
    continentValues: CONTINENTS,
    colorValues: FLAG_COLORS,
    generatedAt: new Date().toISOString(),
    count: entries.length,
  },
  flags: entries,
};

writeFileSync(
  join(outDir, "flags.json"),
  JSON.stringify(catalog, null, 2),
  "utf8",
);

console.log(`Wrote ${entries.length} flags to public/data/flags.json`);