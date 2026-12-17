import type {
  ChannelIsolation,
  ClockTimeFormat,
  RoiBox,
  RoiReadResult,
} from "../types";

// 7-segment patterns: [a (top), b (top-right), c (bottom-right), d (bottom), e (bottom-left), f (top-left), g (middle)]
export const DIGIT_PATTERNS: Record<string, number[]> = {
  "0": [1, 1, 1, 1, 1, 1, 0],
  "1": [0, 1, 1, 0, 0, 0, 0],
  "2": [1, 1, 0, 1, 1, 0, 1],
  "3": [1, 1, 1, 1, 0, 0, 1],
  "4": [0, 1, 1, 0, 0, 1, 1],
  "5": [1, 0, 1, 1, 0, 1, 1],
  "6": [1, 0, 1, 1, 1, 1, 1],
  "7": [1, 1, 1, 0, 0, 0, 0],
  "8": [1, 1, 1, 1, 1, 1, 1],
  "9": [1, 1, 1, 1, 0, 1, 1],
};

export function computeChannelValue(
  r: number,
  g: number,
  b: number,
  channel: ChannelIsolation
): number {
  switch (channel) {
    case "red":
      return Math.max(0, Math.min(255, r * 1.15 - g * 0.45 - b * 0.45));
    case "amber":
      return Math.max(0, Math.min(255, r * 0.75 + g * 0.45 - b * 0.75));
    case "green":
      return Math.max(0, Math.min(255, g * 1.15 - r * 0.45 - b * 0.45));
    case "inverted": {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      return 255 - lum;
    }
    case "luminance":
    default:
      return 0.299 * r + 0.587 * g + 0.114 * b;
  }
}

export function computeOtsuThreshold(gray: Uint8ClampedArray): number {
  const hist = new Int32Array(256);
  for (let i = 0; i < gray.length; i++) {
    hist[gray[i]]++;
  }
  const total = gray.length;
  if (total === 0) return 128;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = 0;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar) {
      maxVar = between;
      threshold = t;
    }
  }
  return Math.max(35, Math.min(230, threshold));
}

export function dilateBinary(
  src: Uint8Array,
  width: number,
  height: number,
  radius: number
): Uint8Array {
  if (radius <= 0) return src;
  let current = src;
  for (let step = 0; step < radius; step++) {
    const next = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;
      for (let x = 0; x < width; x++) {
        if (current[rowOffset + x]) {
          next[rowOffset + x] = 1;
          continue;
        }
        let hit = 0;
        for (let dy = -1; dy <= 1 && !hit; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          const nRow = ny * width;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx >= 0 && nx < width && current[nRow + nx]) {
              hit = 1;
              break;
            }
          }
        }
        next[rowOffset + x] = hit;
      }
    }
    current = next;
  }
  return current;
}

export interface GlyphBox {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  pixelCount: number;
}

function sampleRegionDensity(
  bin: Uint8Array,
  imgW: number,
  box: GlyphBox,
  rx0: number,
  ry0: number,
  rx1: number,
  ry1: number
): number {
  const bw = box.x1 - box.x0 + 1;
  const bh = box.y1 - box.y0 + 1;
  const sx0 = Math.max(box.x0, Math.floor(box.x0 + rx0 * bw));
  const sx1 = Math.min(box.x1, Math.ceil(box.x0 + rx1 * bw) - 1);
  const sy0 = Math.max(box.y0, Math.floor(box.y0 + ry0 * bh));
  const sy1 = Math.min(box.y1, Math.ceil(box.y0 + ry1 * bh) - 1);
  let on = 0;
  let total = 0;
  for (let y = sy0; y <= sy1; y++) {
    const row = y * imgW;
    for (let x = sx0; x <= sx1; x++) {
      total++;
      if (bin[row + x]) on++;
    }
  }
  return total > 0 ? on / total : 0;
}

function isColonSeparator(
  bin: Uint8Array,
  imgW: number,
  box: GlyphBox,
  refHeight: number
): boolean {
  const w = box.x1 - box.x0 + 1;
  const h = box.y1 - box.y0 + 1;
  const aspect = w / Math.max(1, h);
  if (aspect < 0.45 && w < refHeight * 0.45 && h >= refHeight * 0.36) {
    let topOn = 0;
    let midOn = 0;
    let botOn = 0;
    let filledRows = 0;
    for (let y = box.y0; y <= box.y1; y++) {
      const relY = (y - box.y0) / Math.max(1, h - 1);
      let rowHits = 0;
      for (let x = box.x0; x <= box.x1; x++) {
        if (bin[y * imgW + x]) rowHits++;
      }
      if (rowHits > 0) {
        filledRows++;
        if (relY < 0.36) topOn++;
        else if (relY > 0.64) botOn++;
        else if (relY >= 0.4 && relY <= 0.6) midOn++;
      }
    }
    const rowFillRatio = filledRows / Math.max(1, h);
    if (
      topOn > 0 &&
      botOn > 0 &&
      midOn <= Math.max(0, Math.floor(h * 0.08)) &&
      (h < refHeight * 0.84 || rowFillRatio < 0.66)
    ) {
      return true;
    }
  }
  return false;
}

function isDecimalDotSeparator(
  box: GlyphBox,
  refHeight: number,
  bandTop: number,
  bandBottom: number
): boolean {
  const w = box.x1 - box.x0 + 1;
  const h = box.y1 - box.y0 + 1;
  if (h > refHeight * 0.44 || w > refHeight * 0.44) {
    return false;
  }
  const bandSpan = Math.max(1, bandBottom - bandTop);
  const centerY = (box.y0 + box.y1) / 2;
  const relY = (centerY - bandTop) / bandSpan;
  return relY >= 0.48;
}

function isColonOrDotSeparator(
  bin: Uint8Array,
  imgW: number,
  box: GlyphBox,
  refHeight: number
): boolean {
  const w = box.x1 - box.x0 + 1;
  const h = box.y1 - box.y0 + 1;
  if (h <= refHeight * 0.48 && w <= refHeight * 0.48) {
    return true;
  }
  return isColonSeparator(bin, imgW, box, refHeight);
}

export function detectClockFormatFromBoxes(
  bin: Uint8Array,
  imgW: number,
  rawBoxes: GlyphBox[],
  refHeight: number,
  currentFormat: ClockTimeFormat = "none"
): ClockTimeFormat | undefined {
  const tallBoxes = rawBoxes.filter((b) => {
    const bh = b.y1 - b.y0 + 1;
    return bh >= refHeight * 0.52 && !isColonSeparator(bin, imgW, b, refHeight);
  });
  if (tallBoxes.length === 0) return undefined;

  const bandTop =
    tallBoxes.map((b) => b.y0).sort((a, b) => a - b)[Math.floor(tallBoxes.length / 2)] ?? 0;
  const bandBottom =
    tallBoxes.map((b) => b.y1).sort((a, b) => a - b)[Math.floor(tallBoxes.length / 2)] ??
    Math.round(refHeight);

  type Token = { kind: "D" | ":" | "." };
  const tokens: Token[] = [];

  for (const box of rawBoxes) {
    if (isColonSeparator(bin, imgW, box, refHeight)) {
      tokens.push({ kind: ":" });
      continue;
    }
    if (isDecimalDotSeparator(box, refHeight, bandTop, bandBottom)) {
      tokens.push({ kind: "." });
      continue;
    }
    const bh = box.y1 - box.y0 + 1;
    if (bh >= refHeight * 0.52) {
      tokens.push({ kind: "D" });
    }
  }

  let colonCount = 0;
  let dotCount = 0;
  for (const t of tokens) {
    if (t.kind === ":") colonCount++;
    else if (t.kind === ".") dotCount++;
  }

  if (colonCount >= 2 && dotCount >= 1) {
    return "hh:mm:ss.ff";
  }
  if (colonCount >= 2) {
    return currentFormat === "mm:ss:ff" ? "mm:ss:ff" : "hh:mm:ss";
  }
  if (colonCount === 1 && dotCount >= 1) {
    return "mm:ss.ff";
  }
  if (colonCount === 1) {
    return "mm:ss";
  }
  if (dotCount >= 1) {
    const firstDotIdx = tokens.findIndex((t) => t.kind === ".");
    let beforeDigits = 0;
    let afterDigits = 0;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].kind !== "D") continue;
      if (i < firstDotIdx) beforeDigits++;
      else afterDigits++;
    }
    if (beforeDigits >= 1 && afterDigits >= 1) {
      const intTwo = beforeDigits >= 2;
      const fracTwo = afterDigits >= 2;
      if (!intTwo && !fracTwo) return "s.f";
      if (!intTwo && fracTwo) return "s.ff";
      if (intTwo && !fracTwo) return "ss.f";
      return "ss.ff";
    }
  }
  return undefined;
}

export function formatClockDigits(digits: string, fmt: ClockTimeFormat): string {
  if (!digits) return "";
  switch (fmt) {
    case "s.f": {
      const d = digits.length > 2 ? digits.slice(-2) : digits;
      if (d.length === 2) return `${d.slice(0, 1)}.${d.slice(1, 2)}`;
      return d;
    }
    case "s.ff": {
      const d = digits.length > 3 ? digits.slice(-3) : digits;
      if (d.length === 3) return `${d.slice(0, 1)}.${d.slice(1, 3)}`;
      if (d.length === 2) return `${d.slice(0, 1)}.${d.slice(1, 2)}`;
      return d;
    }
    case "ss.f": {
      const d = digits.length > 3 ? digits.slice(-3) : digits;
      if (d.length === 3) return `${d.slice(0, 2)}.${d.slice(2, 3)}`;
      if (d.length === 2) return `${d.slice(0, 1)}.${d.slice(1, 2)}`;
      return d;
    }
    case "ss.ff": {
      const d = digits.length > 4 ? digits.slice(-4) : digits;
      if (d.length === 4) return `${d.slice(0, 2)}.${d.slice(2, 4)}`;
      if (d.length === 3) return `${d.slice(0, 1)}.${d.slice(1, 3)}`;
      if (d.length === 2) return `${d.slice(0, 1)}.${d.slice(1, 2)}`;
      return d;
    }
    case "mm:ss": {
      const d = digits.length > 4 ? digits.slice(-4) : digits;
      if (d.length === 4) return `${d.slice(0, 2)}:${d.slice(2, 4)}`;
      if (d.length === 3) return `${d.slice(0, 1)}:${d.slice(1, 3)}`;
      return d;
    }
    case "hh:mm:ss":
    case "mm:ss:ff": {
      const d = digits.length > 6 ? digits.slice(-6) : digits;
      if (d.length === 6) return `${d.slice(0, 2)}:${d.slice(2, 4)}:${d.slice(4, 6)}`;
      if (d.length === 5) return `${d.slice(0, 1)}:${d.slice(1, 3)}:${d.slice(3, 5)}`;
      if (d.length === 4) return `${d.slice(0, 2)}:${d.slice(2, 4)}`;
      if (d.length === 3) return `${d.slice(0, 1)}:${d.slice(1, 3)}`;
      return d;
    }
    case "mm:ss.ff": {
      const d = digits.length > 6 ? digits.slice(-6) : digits;
      if (d.length === 6) return `${d.slice(0, 2)}:${d.slice(2, 4)}.${d.slice(4, 6)}`;
      if (d.length === 5) return `${d.slice(0, 1)}:${d.slice(1, 3)}.${d.slice(3, 5)}`;
      if (d.length === 4) return `${d.slice(0, 2)}.${d.slice(2, 4)}`;
      if (d.length === 3) return `${d.slice(0, 1)}.${d.slice(1, 3)}`;
      return d;
    }
    case "hh:mm:ss.ff": {
      const d = digits.length > 8 ? digits.slice(-8) : digits;
      if (d.length === 8) {
        return `${d.slice(0, 2)}:${d.slice(2, 4)}:${d.slice(4, 6)}.${d.slice(6, 8)}`;
      }
      if (d.length === 7) {
        return `${d.slice(0, 1)}:${d.slice(1, 3)}:${d.slice(3, 5)}.${d.slice(5, 7)}`;
      }
      if (d.length === 6) return `${d.slice(0, 2)}:${d.slice(2, 4)}.${d.slice(4, 6)}`;
      if (d.length === 5) return `${d.slice(0, 1)}:${d.slice(1, 3)}.${d.slice(3, 5)}`;
      if (d.length === 4) return `${d.slice(0, 2)}.${d.slice(2, 4)}`;
      if (d.length === 3) return `${d.slice(0, 1)}.${d.slice(1, 3)}`;
      return d;
    }
    case "auto": {
      if (digits.length >= 8) return formatClockDigits(digits, "hh:mm:ss.ff");
      if (digits.length === 6) return formatClockDigits(digits, "mm:ss.ff");
      if (digits.length === 4) return formatClockDigits(digits, "mm:ss");
      if (digits.length === 3) return formatClockDigits(digits, "ss.f");
      return digits;
    }
    case "none":
    default:
      return digits;
  }
}

export function getRequiredStabilityFrames(
  roi: Pick<RoiBox, "timeFormat" | "autoTimeFormat"> | undefined,
  configuredFrames: number,
  confidence: number,
  rawText?: string,
  detectedFormat?: ClockTimeFormat
): number {
  const activeFmt = detectedFormat ?? roi?.timeFormat;
  const isSubSecondClock =
    activeFmt === "s.f" ||
    activeFmt === "s.ff" ||
    activeFmt === "ss.f" ||
    activeFmt === "ss.ff" ||
    activeFmt === "mm:ss.ff" ||
    activeFmt === "mm:ss:ff" ||
    activeFmt === "hh:mm:ss.ff" ||
    activeFmt === "auto";

  if (
    isSubSecondClock &&
    confidence >= 0.85 &&
    (!rawText || !rawText.includes("?"))
  ) {
    return 1;
  }
  return Math.max(1, configuredFrames);
}

export function classifySevenSegmentGlyph(
  bin: Uint8Array,
  imgW: number,
  box: GlyphBox,
  medianHeight: number,
  allowColon: boolean,
  allowDecimal: boolean
): { char: string; confidence: number } {
  const w = box.x1 - box.x0 + 1;
  const h = box.y1 - box.y0 + 1;
  const aspect = w / Math.max(1, h);

  if (allowDecimal && h <= medianHeight * 0.36 && w <= medianHeight * 0.36) {
    return { char: ".", confidence: 0.92 };
  }

  if (allowColon && aspect < 0.42 && w < medianHeight * 0.4) {
    let topOn = 0;
    let midOn = 0;
    let botOn = 0;
    let filledRows = 0;
    for (let y = box.y0; y <= box.y1; y++) {
      const relY = (y - box.y0) / Math.max(1, h - 1);
      let rowHits = 0;
      for (let x = box.x0; x <= box.x1; x++) {
        if (bin[y * imgW + x]) rowHits++;
      }
      if (rowHits > 0) {
        filledRows++;
        if (relY < 0.36) topOn++;
        else if (relY > 0.64) botOn++;
        else if (relY >= 0.4 && relY <= 0.6) midOn++;
      }
    }
    const rowFillRatio = filledRows / Math.max(1, h);
    if (
      topOn > 0 &&
      botOn > 0 &&
      midOn <= Math.max(0, Math.floor(h * 0.06)) &&
      (h < medianHeight * 0.8 || rowFillRatio < 0.64)
    ) {
      return { char: ":", confidence: 0.95 };
    }
  }

  if (aspect < 0.36 && h >= medianHeight * 0.65) {
    return { char: "1", confidence: 0.94 };
  }

  const segScores = [
    sampleRegionDensity(bin, imgW, box, 0.24, 0.0, 0.76, 0.18),
    sampleRegionDensity(bin, imgW, box, 0.7, 0.1, 1.0, 0.47),
    sampleRegionDensity(bin, imgW, box, 0.7, 0.53, 1.0, 0.9),
    sampleRegionDensity(bin, imgW, box, 0.24, 0.82, 0.76, 1.0),
    sampleRegionDensity(bin, imgW, box, 0.0, 0.53, 0.3, 0.9),
    sampleRegionDensity(bin, imgW, box, 0.0, 0.1, 0.3, 0.47),
    sampleRegionDensity(bin, imgW, box, 0.24, 0.41, 0.76, 0.59),
  ];

  const maxSeg = Math.max(0.25, ...segScores);
  const norm = segScores.map((s) => Math.min(1, s / (maxSeg * 0.85)));

  let bestDigit = "?";
  let bestDist = Infinity;
  let secondDist = Infinity;

  for (const [digit, pattern] of Object.entries(DIGIT_PATTERNS)) {
    if (digit === "1" && aspect > 0.52) continue;
    let dist = 0;
    for (let i = 0; i < 7; i++) {
      const diff = norm[i] - pattern[i];
      dist += diff * diff;
    }
    if (dist < bestDist) {
      secondDist = bestDist;
      bestDist = dist;
      bestDigit = digit;
    } else if (dist < secondDist) {
      secondDist = dist;
    }
  }

  const margin = Math.max(0, secondDist - bestDist);
  const conf = Math.max(0.35, Math.min(0.99, 0.95 - bestDist * 0.18 + margin * 0.08));
  return { char: bestDigit, confidence: conf };
}

export function extractGlyphBoxes(
  bin: Uint8Array,
  width: number,
  height: number
): GlyphBox[] {
  const colCounts = new Int32Array(width);
  for (let x = 0; x < width; x++) {
    let cnt = 0;
    for (let y = 0; y < height; y++) {
      if (bin[y * width + x]) cnt++;
    }
    colCounts[x] = cnt;
  }

  const rawBoxes: GlyphBox[] = [];
  let inRun = false;
  let startX = 0;

  for (let x = 0; x < width; x++) {
    if (colCounts[x] > 0 && !inRun) {
      inRun = true;
      startX = x;
    } else if ((colCounts[x] === 0 || x === width - 1) && inRun) {
      const endX = colCounts[x] > 0 ? x : x - 1;
      inRun = false;
      let y0 = height;
      let y1 = -1;
      let pxCount = 0;
      for (let y = 0; y < height; y++) {
        for (let cx = startX; cx <= endX; cx++) {
          if (bin[y * width + cx]) {
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
            pxCount++;
          }
        }
      }
      if (y1 >= y0 && pxCount >= 6) {
        rawBoxes.push({ x0: startX, x1: endX, y0, y1, pixelCount: pxCount });
      }
    }
  }
  return rawBoxes;
}

export function recognizeBinaryBuffer(
  bin: Uint8Array,
  width: number,
  height: number,
  options: {
    timeFormat?: ClockTimeFormat;
    autoTimeFormat?: boolean;
    allowColon: boolean;
    allowDecimal: boolean;
  }
): {
  rawText: string;
  cleanText: string;
  confidence: number;
  digitCount: number;
  detectedTimeFormat?: ClockTimeFormat;
} {
  const rawBoxes = extractGlyphBoxes(bin, width, height);
  if (rawBoxes.length === 0) {
    return { rawText: "", cleanText: "", confidence: 0, digitCount: 0 };
  }

  const sortedDesc = rawBoxes
    .map((b) => b.y1 - b.y0 + 1)
    .sort((a, b) => b - a);
  const topSample = sortedDesc.slice(0, Math.max(1, Math.ceil(sortedDesc.length * 0.6)));
  const dominantHeight =
    topSample[Math.floor(topSample.length * 0.5)] || height * 0.5;

  const timeFormat: ClockTimeFormat = options.timeFormat ?? "none";

  if (timeFormat !== "none") {
    const detectedTimeFormat =
      options.autoTimeFormat || timeFormat === "auto"
        ? detectClockFormatFromBoxes(bin, width, rawBoxes, dominantHeight, timeFormat)
        : undefined;
    const effectiveFormat: ClockTimeFormat = detectedTimeFormat ?? timeFormat;

    const digitBoxes = rawBoxes.filter((b) => {
      const bh = b.y1 - b.y0 + 1;
      if (bh < dominantHeight * 0.55) return false;
      return !isColonOrDotSeparator(bin, width, b, dominantHeight);
    });

    if (digitBoxes.length === 0) {
      return { rawText: "", cleanText: "", confidence: 0, digitCount: 0 };
    }

    let rawDigits = "";
    let confSum = 0;
    for (const box of digitBoxes) {
      const res = classifySevenSegmentGlyph(
        bin,
        width,
        box,
        dominantHeight,
        false,
        false
      );
      rawDigits += res.char;
      confSum += res.confidence;
    }

    const cleanDigits = rawDigits.replace(/\?/g, "");
    const formatted = formatClockDigits(cleanDigits, effectiveFormat);
    const avgConf = confSum / digitBoxes.length;

    return {
      rawText: rawDigits,
      cleanText: formatted,
      confidence: Number(avgConf.toFixed(2)),
      digitCount: digitBoxes.length,
      detectedTimeFormat,
    };
  }

  const filteredBoxes = rawBoxes.filter((b) => {
    const bh = b.y1 - b.y0 + 1;
    const bw = b.x1 - b.x0 + 1;
    if (bh >= dominantHeight * 0.52) return true;
    if (options.allowDecimal && bh >= 4 && bw >= 3 && b.y0 > height * 0.55) return true;
    return false;
  });

  if (filteredBoxes.length === 0) {
    return { rawText: "", cleanText: "", confidence: 0, digitCount: 0 };
  }

  let text = "";
  let confSum = 0;
  for (const box of filteredBoxes) {
    const res = classifySevenSegmentGlyph(
      bin,
      width,
      box,
      dominantHeight,
      options.allowColon,
      options.allowDecimal
    );
    text += res.char;
    confSum += res.confidence;
  }

  const avgConf = confSum / filteredBoxes.length;
  const cleanText = text.replace(/\?/g, "");

  return {
    rawText: text,
    cleanText,
    confidence: Number(avgConf.toFixed(2)),
    digitCount: filteredBoxes.length,
  };
}

let cropCanvas: HTMLCanvasElement | null = null;
let previewCanvas: HTMLCanvasElement | null = null;

function getOffscreenCanvas(existing: HTMLCanvasElement | null, w: number, h: number) {
  const c = existing ?? document.createElement("canvas");
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  return c;
}

export function processRoiWithLocalOcr(
  source: HTMLCanvasElement | HTMLVideoElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
  roi: RoiBox,
  rotationDeg = 0
): RoiReadResult {
  if (!sourceWidth || !sourceHeight || roi.w <= 0.5 || roi.h <= 0.5) {
    return {
      id: roi.id,
      rawText: "",
      cleanText: "",
      confidence: 0,
      previewDataUrl: "",
      digitCount: 0,
      source: "local",
      updatedAt: Date.now(),
    };
  }

  const sx = (roi.x / 100) * sourceWidth;
  const sy = (roi.y / 100) * sourceHeight;
  const sw = Math.max(8, (roi.w / 100) * sourceWidth);
  const sh = Math.max(8, (roi.h / 100) * sourceHeight);

  const targetH = 64;
  const targetW = Math.max(24, Math.min(360, Math.round((sw / sh) * targetH)));

  cropCanvas = getOffscreenCanvas(cropCanvas, targetW, targetH);
  const ctx = cropCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      id: roi.id,
      rawText: "",
      cleanText: "",
      confidence: 0,
      previewDataUrl: "",
      digitCount: 0,
      source: "local",
      updatedAt: Date.now(),
    };
  }

  ctx.clearRect(0, 0, targetW, targetH);
  if (Math.abs(rotationDeg) > 0.05) {
    ctx.save();
    ctx.translate(targetW / 2, targetH / 2);
    ctx.rotate((rotationDeg * Math.PI) / 180);
    ctx.drawImage(source, sx, sy, sw, sh, -targetW / 2, -targetH / 2, targetW, targetH);
    ctx.restore();
  } else {
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetW, targetH);
  }

  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  const data = imgData.data;
  const gray = new Uint8ClampedArray(targetW * targetH);
  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;
    gray[i] = computeChannelValue(data[p], data[p + 1], data[p + 2], roi.channel);
  }

  const thresh = roi.autoThreshold ? computeOtsuThreshold(gray) : roi.threshold;
  let bin: Uint8Array = new Uint8Array(targetW * targetH);
  for (let i = 0; i < gray.length; i++) {
    bin[i] = gray[i] >= thresh ? 1 : 0;
  }

  if (roi.dilate > 0) {
    bin = dilateBinary(bin, targetW, targetH, roi.dilate);
  }

  previewCanvas = getOffscreenCanvas(previewCanvas, targetW, targetH);
  const pCtx = previewCanvas.getContext("2d");
  if (pCtx) {
    const pImg = pCtx.createImageData(targetW, targetH);
    for (let i = 0; i < bin.length; i++) {
      const p = i * 4;
      if (bin[i]) {
        pImg.data[p] = 52;
        pImg.data[p + 1] = 211;
        pImg.data[p + 2] = 153;
        pImg.data[p + 3] = 255;
      } else {
        pImg.data[p] = 11;
        pImg.data[p + 1] = 15;
        pImg.data[p + 2] = 23;
        pImg.data[p + 3] = 255;
      }
    }
    pCtx.putImageData(pImg, 0, 0);
  }

  const rec = recognizeBinaryBuffer(bin, targetW, targetH, {
    timeFormat: roi.timeFormat,
    autoTimeFormat: roi.autoTimeFormat,
    allowColon: roi.allowColon,
    allowDecimal: roi.allowDecimal,
  });

  return {
    id: roi.id,
    rawText: rec.rawText,
    cleanText: rec.cleanText,
    confidence: rec.confidence,
    previewDataUrl: previewCanvas ? previewCanvas.toDataURL("image/png") : "",
    digitCount: rec.digitCount,
    source: "local",
    detectedTimeFormat: rec.detectedTimeFormat,
    updatedAt: Date.now(),
  };
}
