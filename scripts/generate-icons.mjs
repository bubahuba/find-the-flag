/**
 * Generates PWA icons (simple vector-style PNG via minimal SVG rasterization is heavy;
 * we write SVG icons and use sharp if available — otherwise copy from generated canvas in node).
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const __dirname = dirname(fileURLToPath(import.meta.url));
const iconsDir = join(__dirname, "..", "public", "app-icons");
mkdirSync(iconsDir, { recursive: true });

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return ~c >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crcBuf = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcBuf));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function writePng(path, size, draw) {
  const pixels = Buffer.alloc(size * size * 4);
  draw(pixels, size);
  const raw = Buffer.alloc(size * (1 + size * 4));
  let offset = 0;
  for (let y = 0; y < size; y++) {
    raw[offset++] = 0;
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      raw[offset++] = pixels[i];
      raw[offset++] = pixels[i + 1];
      raw[offset++] = pixels[i + 2];
      raw[offset++] = pixels[i + 3];
    }
  }
  const compressed = deflateSync(raw);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
}

function fillCircle(px, size, cx, cy, r, r8, g8, b8, a8 = 255) {
  const r2 = r * r;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        const i = (y * size + x) * 4;
        px[i] = r8;
        px[i + 1] = g8;
        px[i + 2] = b8;
        px[i + 3] = a8;
      }
    }
  }
}

function fillRect(px, size, x0, y0, w, h, r8, g8, b8, a8 = 255) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const i = (y * size + x) * 4;
      px[i] = r8;
      px[i + 1] = g8;
      px[i + 2] = b8;
      px[i + 3] = a8;
    }
  }
}

function drawIcon(pixels, size, maskable) {
  const pad = maskable ? Math.floor(size * 0.12) : 0;
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 11;
    pixels[i + 1] = 18;
    pixels[i + 2] = 32;
    pixels[i + 3] = 255;
  }

  const inner = size - pad * 2;
  const cx = size / 2;
  const cy = size / 2;

  fillCircle(pixels, size, cx, cy, inner * 0.48, 15, 61, 145);
  fillRect(
    pixels,
    size,
    Math.floor(cx - inner * 0.35),
    Math.floor(cy - inner * 0.08),
    Math.floor(inner * 0.7),
    Math.floor(inner * 0.16),
    220,
    38,
    38,
  );
  fillRect(
    pixels,
    size,
    Math.floor(cx - inner * 0.35),
    Math.floor(cy + inner * 0.12),
    Math.floor(inner * 0.7),
    Math.floor(inner * 0.16),
    255,
    255,
    255,
  );

  const glassR = inner * 0.22;
  const gx = cx + inner * 0.18;
  const gy = cy - inner * 0.12;
  fillCircle(pixels, size, gx, gy, glassR, 255, 214, 80);
  fillCircle(pixels, size, gx, gy, glassR * 0.65, 11, 18, 32);
  fillRect(
    pixels,
    size,
    Math.floor(gx + glassR * 0.35),
    Math.floor(gy + glassR * 0.35),
    Math.floor(glassR * 0.85),
    Math.floor(glassR * 0.18),
    255,
    214,
    80,
  );
}

for (const [name, size, maskable] of [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-512-maskable.png", 512, true],
]) {
  writePng(join(iconsDir, name), size, (px, s) => drawIcon(px, s, maskable));
}

writeFileSync(
  join(iconsDir, "icon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="#0b1220"/>
  <circle cx="256" cy="256" r="200" fill="#0f3d91"/>
  <rect x="96" y="220" width="320" height="48" fill="#dc2626"/>
  <rect x="96" y="280" width="320" height="48" fill="#ffffff"/>
  <circle cx="330" cy="200" r="72" fill="none" stroke="#ffd54f" stroke-width="28"/>
  <line x1="382" y1="252" x2="452" y2="322" stroke="#ffd54f" stroke-width="28" stroke-linecap="round"/>
</svg>`,
);

console.log("Wrote PWA icons to public/app-icons/");