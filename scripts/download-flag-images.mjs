import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
  unlinkSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const flagsDir = join(root, "public", "flags");
const dataPath = join(root, "public", "data", "flags.json");

mkdirSync(flagsDir, { recursive: true });

if (!existsSync(dataPath)) {
  console.error("Run npm run build:data first");
  process.exit(1);
}

const { flags } = JSON.parse(readFileSync(dataPath, "utf8"));
let ok = 0;
let fail = 0;
const failedIds = [];

for (const flag of flags) {
  const url = `https://flagcdn.com/${flag.id}.svg`;
  const dest = join(flagsDir, `${flag.id}.svg`);
  if (existsSync(dest)) {
    ok++;
    continue;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    const text = await res.text();
    if (!text.includes("<svg")) throw new Error("not SVG");
    writeFileSync(dest, text, "utf8");
    ok++;
    process.stdout.write(".");
  } catch (e) {
    fail++;
    failedIds.push(flag.id);
    console.warn(`\nFailed ${flag.id}: ${e.message}`);
  }
}

// Drop legacy PNGs after migrating to SVG
for (const name of readdirSync(flagsDir)) {
  if (name.endsWith(".png")) {
    unlinkSync(join(flagsDir, name));
  }
}

console.log(
  `\nFlags: ${ok} ok, ${fail} failed (${flags.length} total, format SVG via flagcdn.com)`,
);
if (failedIds.length) {
  console.error("Missing:", failedIds.join(", "));
  process.exit(1);
}