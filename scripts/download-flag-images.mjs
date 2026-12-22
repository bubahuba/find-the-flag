import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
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
const WIDTH = 160;
let ok = 0;
let fail = 0;

for (const flag of flags) {
  const url = `https://flagcdn.com/w${WIDTH}/${flag.id}.png`;
  const dest = join(flagsDir, `${flag.id}.png`);
  if (existsSync(dest)) {
    ok++;
    continue;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.statusText);
    const buf = Buffer.from(await res.arrayBuffer());
    writeFileSync(dest, buf);
    ok++;
    process.stdout.write(".");
  } catch (e) {
    fail++;
    console.warn(`\nFailed ${flag.id}: ${e.message}`);
  }
}

console.log(`\nFlags: ${ok} ok, ${fail} failed (${flags.length} total)`);