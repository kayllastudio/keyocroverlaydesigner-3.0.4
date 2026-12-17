import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter type 0
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function wrapPngAsIco(pngBuffer, width, height) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(1, 4); // image count

  const entry = Buffer.alloc(16);
  entry[0] = width >= 256 ? 0 : width;
  entry[1] = height >= 256 ? 0 : height;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(pngBuffer.length, 8);
  entry.writeUInt32LE(22, 12); // offset after header+entry

  return Buffer.concat([header, entry, pngBuffer]);
}

function drawAppIcon(size = 256) {
  const rgba = Buffer.alloc(size * size * 4);

  const setPixel = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const idx = (y * size + x) * 4;
    const alpha = a / 255;
    const inv = 1 - alpha;
    rgba[idx] = Math.round(r * alpha + rgba[idx] * inv);
    rgba[idx + 1] = Math.round(g * alpha + rgba[idx + 1] * inv);
    rgba[idx + 2] = Math.round(b * alpha + rgba[idx + 2] * inv);
    rgba[idx + 3] = Math.min(255, Math.round(a + rgba[idx + 3] * inv));
  };

  const fillRoundedRect = (x0, y0, w, h, radius, colorFn) => {
    for (let y = Math.floor(y0); y < Math.ceil(y0 + h); y++) {
      for (let x = Math.floor(x0); x < Math.ceil(x0 + w); x++) {
        const rx = x < x0 + radius ? x0 + radius - x : x > x0 + w - radius - 1 ? x - (x0 + w - radius - 1) : 0;
        const ry = y < y0 + radius ? y0 + radius - y : y > y0 + h - radius - 1 ? y - (y0 + h - radius - 1) : 0;
        if (rx * rx + ry * ry <= radius * radius) {
          const [r, g, b, a] = colorFn(x, y);
          setPixel(x, y, r, g, b, a);
        }
      }
    }
  };

  // Outer dark slate rounded badge
  fillRoundedRect(12, 12, size - 24, size - 24, 48, (x, y) => {
    const t = (x + y) / (2 * size);
    return [
      Math.round(12 + t * 10),
      Math.round(19 + t * 14),
      Math.round(36 + t * 22),
      255,
    ];
  });

  // Emerald/Cyan border glow
  for (let y = 12; y < size - 12; y++) {
    for (let x = 12; x < size - 12; x++) {
      const dx = x < 60 ? 60 - x : x > size - 61 ? x - (size - 61) : 0;
      const dy = y < 60 ? 60 - y : y > size - 61 ? y - (size - 61) : 0;
      const dist = Math.hypot(dx, dy);
      const onOuter = dist <= 48 && dist >= 42;
      const onStraight =
        (dx === 0 && (y <= 18 || y >= size - 19)) ||
        (dy === 0 && (x <= 18 || x >= size - 19));
      if (onOuter || (onStraight && dist <= 48)) {
        const t = x / size;
        setPixel(x, y, Math.round(16 + t * 6), Math.round(185 - t * 2), Math.round(129 + t * 83), 240);
      }
    }
  }

  // Scoreboard inner screen
  fillRoundedRect(36, 68, size - 72, 120, 18, () => [8, 13, 24, 255]);

  // Top "LIVE" red dot + OCR scanline bar
  fillRoundedRect(50, 82, 14, 14, 7, () => [239, 68, 68, 255]);
  fillRoundedRect(72, 85, 62, 8, 4, () => [52, 211, 153, 210]);
  fillRoundedRect(148, 85, 58, 8, 4, () => [56, 189, 248, 210]);

  // Left Home score block (amber/emerald)
  fillRoundedRect(48, 108, 68, 64, 10, () => [20, 83, 45, 255]);
  // Digit "8" segments on left
  fillRoundedRect(66, 118, 32, 8, 3, () => [52, 211, 153, 255]);
  fillRoundedRect(66, 136, 32, 8, 3, () => [52, 211, 153, 255]);
  fillRoundedRect(66, 154, 32, 8, 3, () => [52, 211, 153, 255]);
  fillRoundedRect(62, 122, 8, 18, 3, () => [52, 211, 153, 255]);
  fillRoundedRect(94, 122, 8, 18, 3, () => [52, 211, 153, 255]);
  fillRoundedRect(62, 140, 8, 18, 3, () => [52, 211, 153, 255]);
  fillRoundedRect(94, 140, 8, 18, 3, () => [52, 211, 153, 255]);

  // Center colon
  fillRoundedRect(124, 126, 8, 8, 4, () => [226, 232, 240, 230]);
  fillRoundedRect(124, 146, 8, 8, 4, () => [226, 232, 240, 230]);

  // Right Away score block (cyan/blue)
  fillRoundedRect(140, 108, 68, 64, 10, () => [12, 74, 110, 255]);
  // Digit "9" segments on right
  fillRoundedRect(158, 118, 32, 8, 3, () => [56, 189, 248, 255]);
  fillRoundedRect(158, 136, 32, 8, 3, () => [56, 189, 248, 255]);
  fillRoundedRect(158, 154, 32, 8, 3, () => [56, 189, 248, 255]);
  fillRoundedRect(154, 122, 8, 18, 3, () => [56, 189, 248, 255]);
  fillRoundedRect(186, 122, 8, 40, 3, () => [56, 189, 248, 255]);

  // Bottom OCR reticle bar
  fillRoundedRect(54, 204, size - 108, 10, 5, (x) => {
    const t = x / size;
    return [Math.round(16 + t * 20), Math.round(185 + t * 20), Math.round(140 + t * 80), 235];
  });

  return rgba;
}

function drawLicenseIcon(size = 256) {
  const rgba = Buffer.alloc(size * size * 4);

  const setPixel = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const idx = (y * size + x) * 4;
    const alpha = a / 255;
    const inv = 1 - alpha;
    rgba[idx] = Math.round(r * alpha + rgba[idx] * inv);
    rgba[idx + 1] = Math.round(g * alpha + rgba[idx + 1] * inv);
    rgba[idx + 2] = Math.round(b * alpha + rgba[idx + 2] * inv);
    rgba[idx + 3] = Math.min(255, Math.round(a + rgba[idx + 3] * inv));
  };

  const fillRoundedRect = (x0, y0, w, h, radius, colorFn) => {
    for (let y = Math.floor(y0); y < Math.ceil(y0 + h); y++) {
      for (let x = Math.floor(x0); x < Math.ceil(x0 + w); x++) {
        const rx = x < x0 + radius ? x0 + radius - x : x > x0 + w - radius - 1 ? x - (x0 + w - radius - 1) : 0;
        const ry = y < y0 + radius ? y0 + radius - y : y > y0 + h - radius - 1 ? y - (y0 + h - radius - 1) : 0;
        if (rx * rx + ry * ry <= radius * radius) {
          const [r, g, b, a] = colorFn(x, y);
          setPixel(x, y, r, g, b, a);
        }
      }
    }
  };

  const fillRing = (cx, cy, rOuter, rInner, colorFn) => {
    for (let y = Math.floor(cy - rOuter); y <= Math.ceil(cy + rOuter); y++) {
      for (let x = Math.floor(cx - rOuter); x <= Math.ceil(cx + rOuter); x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= rOuter && d >= rInner) {
          const [r, g, b, a] = colorFn(x, y);
          setPixel(x, y, r, g, b, a);
        }
      }
    }
  };

  // Outer dark slate rounded badge
  fillRoundedRect(12, 12, size - 24, size - 24, 48, (x, y) => {
    const t = (x + y) / (2 * size);
    return [Math.round(11 + t * 10), Math.round(18 + t * 14), Math.round(32 + t * 20), 255];
  });

  // Emerald-gold border glow
  for (let y = 12; y < size - 12; y++) {
    for (let x = 12; x < size - 12; x++) {
      const dx = x < 60 ? 60 - x : x > size - 61 ? x - (size - 61) : 0;
      const dy = y < 60 ? 60 - y : y > size - 61 ? y - (size - 61) : 0;
      const dist = Math.hypot(dx, dy);
      const onOuter = dist <= 48 && dist >= 42;
      const onStraight =
        (dx === 0 && (y <= 18 || y >= size - 19)) ||
        (dy === 0 && (x <= 18 || x >= size - 19));
      if (onOuter || (onStraight && dist <= 48)) {
        const t = x / size;
        setPixel(x, y, Math.round(16 + t * 224), Math.round(185 - t * 25), Math.round(129 - t * 90), 240);
      }
    }
  }

  // Key bow (ring on left)
  fillRing(84, 124, 38, 20, () => [52, 211, 153, 255]);
  // Key blade (horizontal shaft)
  fillRoundedRect(114, 114, 96, 20, 8, (x) => {
    const t = (x - 114) / 96;
    return [Math.round(52 + t * 190), Math.round(211 - t * 35), Math.round(153 - t * 105), 255];
  });
  // Key teeth
  fillRoundedRect(160, 132, 16, 28, 4, () => [251, 191, 36, 255]);
  fillRoundedRect(186, 132, 16, 20, 4, () => [245, 158, 11, 255]);

  // 4-plan indicator dots across the bottom (Trial7, Monthly, Yearly, Lifetime)
  fillRoundedRect(60, 192, 24, 10, 5, () => [56, 189, 248, 240]);
  fillRoundedRect(96, 192, 24, 10, 5, () => [52, 211, 153, 240]);
  fillRoundedRect(132, 192, 24, 10, 5, () => [251, 191, 36, 240]);
  fillRoundedRect(168, 192, 28, 10, 5, () => [167, 139, 250, 240]);

  return rgba;
}

function resampleRgba(srcRgba, srcSize, dstSize) {
  if (srcSize === dstSize) return srcRgba;
  const dst = Buffer.alloc(dstSize * dstSize * 4);
  for (let y = 0; y < dstSize; y++) {
    const sy = ((y + 0.5) * srcSize) / dstSize - 0.5;
    const y0 = Math.max(0, Math.floor(sy));
    const y1 = Math.min(srcSize - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < dstSize; x++) {
      const sx = ((x + 0.5) * srcSize) / dstSize - 0.5;
      const x0 = Math.max(0, Math.floor(sx));
      const x1 = Math.min(srcSize - 1, x0 + 1);
      const fx = sx - x0;
      const dstIdx = (y * dstSize + x) * 4;
      for (let c = 0; c < 4; c++) {
        const c00 = srcRgba[(y0 * srcSize + x0) * 4 + c];
        const c10 = srcRgba[(y0 * srcSize + x1) * 4 + c];
        const c01 = srcRgba[(y1 * srcSize + x0) * 4 + c];
        const c11 = srcRgba[(y1 * srcSize + x1) * 4 + c];
        const top = c00 + (c10 - c00) * fx;
        const bot = c01 + (c11 - c01) * fx;
        dst[dstIdx + c] = Math.round(top + (bot - top) * fy);
      }
    }
  }
  return dst;
}

function buildMaskableRgba(srcRgba, srcSize, dstSize) {
  const dst = Buffer.alloc(dstSize * dstSize * 4);
  for (let i = 0; i < dstSize * dstSize; i++) {
    dst[i * 4] = 11;
    dst[i * 4 + 1] = 15;
    dst[i * 4 + 2] = 23;
    dst[i * 4 + 3] = 255;
  }
  const innerSize = Math.round(dstSize * 0.72);
  const offset = Math.round((dstSize - innerSize) / 2);
  const innerRgba = resampleRgba(srcRgba, srcSize, innerSize);
  for (let y = 0; y < innerSize; y++) {
    for (let x = 0; x < innerSize; x++) {
      const si = (y * innerSize + x) * 4;
      const di = ((y + offset) * dstSize + (x + offset)) * 4;
      const a = innerRgba[si + 3] / 255;
      const inv = 1 - a;
      dst[di] = Math.round(innerRgba[si] * a + dst[di] * inv);
      dst[di + 1] = Math.round(innerRgba[si + 1] * a + dst[di + 1] * inv);
      dst[di + 2] = Math.round(innerRgba[si + 2] * a + dst[di + 2] * inv);
      dst[di + 3] = 255;
    }
  }
  return dst;
}

const args = process.argv.slice(2);
const pwaMode = args.includes("--pwa");
const licenseMode = args.includes("--license");
const positionalDir = args.find((a) => !a.startsWith("--"));
const outDir = path.resolve(
  positionalDir || path.join(process.cwd(), pwaMode ? "public" : "electron/assets")
);
fs.mkdirSync(outDir, { recursive: true });

const baseRgba = licenseMode ? drawLicenseIcon(256) : drawAppIcon(256);

if (pwaMode) {
  const png192 = encodeRgbaPng(192, 192, resampleRgba(baseRgba, 256, 192));
  const png512 = encodeRgbaPng(512, 512, resampleRgba(baseRgba, 256, 512));
  const mask512 = encodeRgbaPng(512, 512, buildMaskableRgba(baseRgba, 256, 512));
  const apple180 = encodeRgbaPng(180, 180, resampleRgba(baseRgba, 256, 180));
  fs.writeFileSync(path.join(outDir, "pwa-192x192.png"), png192);
  fs.writeFileSync(path.join(outDir, "pwa-512x512.png"), png512);
  fs.writeFileSync(path.join(outDir, "pwa-maskable-512x512.png"), mask512);
  fs.writeFileSync(path.join(outDir, "apple-touch-icon.png"), apple180);
  console.log(`Generated PWA icons in ${outDir}`);
} else {
  const png = encodeRgbaPng(256, 256, baseRgba);
  const ico = wrapPngAsIco(png, 256, 256);
  fs.writeFileSync(path.join(outDir, "icon.png"), png);
  fs.writeFileSync(path.join(outDir, "icon.ico"), ico);
  console.log(`Generated icon.png (${png.length} bytes) and icon.ico (${ico.length} bytes) in ${outDir}`);
}
