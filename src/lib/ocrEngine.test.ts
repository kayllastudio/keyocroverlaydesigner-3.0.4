import test from "node:test";
import assert from "node:assert/strict";
import {
  computeChannelValue,
  computeOtsuThreshold,
  dilateBinary,
  formatClockDigits,
  getRequiredStabilityFrames,
  recognizeBinaryBuffer,
} from "./ocrEngine";

const SEGMENTS: Record<string, boolean[]> = {
  "0": [true, true, true, true, true, true, false],
  "1": [false, true, true, false, false, false, false],
  "2": [true, true, false, true, true, false, true],
  "3": [true, true, true, true, false, false, true],
  "4": [false, true, true, false, false, true, true],
  "5": [true, false, true, true, false, true, true],
  "6": [true, false, true, true, true, true, true],
  "7": [true, true, true, false, false, false, false],
  "8": [true, true, true, true, true, true, true],
  "9": [true, true, true, true, false, true, true],
};

function renderSyntheticSevenSegBuffer(tokens: string): {
  bin: Uint8Array;
  width: number;
  height: number;
} {
  const digitW = 24;
  const sepW = 8;
  const digitH = 44;
  const gap = 8;
  const padX = 6;
  const padY = 6;

  const chars = tokens.split("");
  const width =
    padX * 2 +
    chars.reduce((acc, ch, idx) => {
      const w = ch === ":" || ch === "." ? sepW : digitW;
      return acc + w + (idx < chars.length - 1 ? gap : 0);
    }, 0);
  const height = padY * 2 + digitH;
  const bin = new Uint8Array(width * height);

  const fillRect = (rx: number, ry: number, rw: number, rh: number) => {
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        if (x >= 0 && x < width && y >= 0 && y < height) {
          bin[y * width + x] = 1;
        }
      }
    }
  };

  let cursorX = padX;
  for (const ch of chars) {
    const oy = padY;
    if (ch === ":") {
      fillRect(cursorX + 1, oy + 11, 5, 5);
      fillRect(cursorX + 1, oy + 28, 5, 5);
      cursorX += sepW + gap;
      continue;
    }
    if (ch === ".") {
      fillRect(cursorX + 1, oy + digitH - 6, 5, 5);
      cursorX += sepW + gap;
      continue;
    }
    const ox = cursorX;
    const seg = SEGMENTS[ch];
    if (seg) {
      if (seg[0]) fillRect(ox + 4, oy, digitW - 8, 5); // a
      if (seg[1]) fillRect(ox + digitW - 5, oy + 3, 5, 17); // b
      if (seg[2]) fillRect(ox + digitW - 5, oy + 23, 5, 17); // c
      if (seg[3]) fillRect(ox + 4, oy + digitH - 5, digitW - 8, 5); // d
      if (seg[4]) fillRect(ox, oy + 23, 5, 17); // e
      if (seg[5]) fillRect(ox, oy + 3, 5, 17); // f
      if (seg[6]) fillRect(ox + 4, oy + 19, digitW - 8, 5); // g
    }
    cursorX += digitW + gap;
  }

  return { bin, width, height };
}

test("formatClockDigits formats all supported clock formats accurately", () => {
  assert.equal(formatClockDigits("54", "s.f"), "5.4");
  assert.equal(formatClockDigits("542", "s.ff"), "5.42");
  assert.equal(formatClockDigits("148", "ss.f"), "14.8");
  assert.equal(formatClockDigits("1485", "ss.ff"), "14.85");
  assert.equal(formatClockDigits("0428", "mm:ss"), "04:28");
  assert.equal(formatClockDigits("428", "mm:ss"), "4:28");
  assert.equal(formatClockDigits("011245", "mm:ss.ff"), "01:12.45");
  assert.equal(formatClockDigits("012415", "hh:mm:ss"), "01:24:15");
  assert.equal(formatClockDigits("01241532", "hh:mm:ss.ff"), "01:24:15.32");
  assert.equal(formatClockDigits("84", "none"), "84");
});

test("computeChannelValue isolates red, green, amber, and inverted channels", () => {
  assert.ok(computeChannelValue(255, 20, 20, "red") > 220);
  assert.ok(computeChannelValue(20, 255, 20, "red") === 0);
  assert.ok(computeChannelValue(20, 255, 20, "green") > 220);
  assert.ok(computeChannelValue(255, 180, 10, "amber") > 220);
  assert.equal(Math.round(computeChannelValue(0, 0, 0, "inverted")), 255);
});

test("computeOtsuThreshold separates bimodal dark/bright pixel distributions", () => {
  const gray = new Uint8ClampedArray(100);
  for (let i = 0; i < 70; i++) gray[i] = 20;
  for (let i = 70; i < 100; i++) gray[i] = 220;
  const thresh = computeOtsuThreshold(gray);
  assert.ok(thresh > 20 && thresh < 220);
});

test("dilateBinary expands active pixels by 1px radius", () => {
  const src = new Uint8Array(9);
  src[4] = 1; // center of 3x3
  const out = dilateBinary(src, 3, 3, 1);
  const sum = out.reduce((acc, v) => acc + v, 0);
  assert.equal(sum, 9);
});

test("recognizeBinaryBuffer decodes synthetic 7-segment digits 0-9", () => {
  for (const sample of ["84", "79", "012345", "6789"]) {
    const { bin, width, height } = renderSyntheticSevenSegBuffer(sample);
    const res = recognizeBinaryBuffer(bin, width, height, {
      timeFormat: "none",
      allowColon: false,
      allowDecimal: false,
    });
    assert.equal(res.cleanText, sample);
    assert.ok(res.confidence >= 0.7);
  }
});

test("recognizeBinaryBuffer formats clock digits cleanly when timeFormat is mm:ss", () => {
  const { bin, width, height } = renderSyntheticSevenSegBuffer("0428");
  const res = recognizeBinaryBuffer(bin, width, height, {
    timeFormat: "mm:ss",
    allowColon: true,
    allowDecimal: false,
  });
  assert.equal(res.cleanText, "04:28");
});

test("recognizeBinaryBuffer auto-detects transitions from mm:ss to s.f, s.ff, ss.f, ss.ff, mm:ss.ff, hh:mm:ss, hh:mm:ss.ff", () => {
  const cases: Array<{ input: string; expectedFormat: string; expectedText: string }> = [
    { input: "5.4", expectedFormat: "s.f", expectedText: "5.4" },
    { input: "5.42", expectedFormat: "s.ff", expectedText: "5.42" },
    { input: "14.8", expectedFormat: "ss.f", expectedText: "14.8" },
    { input: "14.85", expectedFormat: "ss.ff", expectedText: "14.85" },
    { input: "04:28", expectedFormat: "mm:ss", expectedText: "04:28" },
    { input: "01:12.45", expectedFormat: "mm:ss.ff", expectedText: "01:12.45" },
    { input: "01:24:15", expectedFormat: "hh:mm:ss", expectedText: "01:24:15" },
    { input: "01:24:15.32", expectedFormat: "hh:mm:ss.ff", expectedText: "01:24:15.32" },
  ];

  for (const c of cases) {
    const { bin, width, height } = renderSyntheticSevenSegBuffer(c.input);
    const res = recognizeBinaryBuffer(bin, width, height, {
      timeFormat: "mm:ss",
      autoTimeFormat: true,
      allowColon: true,
      allowDecimal: true,
    });
    assert.equal(res.detectedTimeFormat, c.expectedFormat, `format for ${c.input}`);
    assert.equal(res.cleanText, c.expectedText, `text for ${c.input}`);
  }
});

test("getRequiredStabilityFrames commits high-confidence sub-second race clocks immediately", () => {
  assert.equal(getRequiredStabilityFrames({ timeFormat: "s.f" }, 2, 0.95, "54"), 1);
  assert.equal(getRequiredStabilityFrames({ timeFormat: "s.ff" }, 2, 0.95, "542"), 1);
  assert.equal(getRequiredStabilityFrames({ timeFormat: "ss.f" }, 2, 0.95, "148"), 1);
  assert.equal(getRequiredStabilityFrames({ timeFormat: "mm:ss.ff" }, 2, 0.98, "012435"), 1);
  assert.equal(getRequiredStabilityFrames({ timeFormat: "ss.ff" }, 3, 0.92, "1485"), 1);
  assert.equal(getRequiredStabilityFrames({ timeFormat: "hh:mm:ss.ff" }, 3, 0.92, "01241532"), 1);
  assert.equal(getRequiredStabilityFrames({ timeFormat: "mm:ss" }, 2, 0.95, "1485", "ss.ff"), 1);
  assert.equal(getRequiredStabilityFrames({ timeFormat: "mm:ss.ff" }, 2, 0.72, "012435"), 2);
  assert.equal(getRequiredStabilityFrames({ timeFormat: "mm:ss.ff" }, 2, 0.95, "01?435"), 2);
  assert.equal(getRequiredStabilityFrames({ timeFormat: "none" }, 2, 0.99, "12"), 2);
  assert.equal(getRequiredStabilityFrames({ timeFormat: "mm:ss" }, 2, 0.99, "0428"), 2);
});
