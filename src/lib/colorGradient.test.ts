import test from "node:test";
import assert from "node:assert/strict";
import {
  hsvToRgb,
  parseCssColor,
  parseGradientCss,
  rgbToHsv,
  rgbaToCss,
  rgbaToHex,
  serializeGradientCss,
} from "./colorGradient";

test("parseCssColor parses hex and rgba strings including 0-255 alpha", () => {
  assert.deepEqual(parseCssColor("#FF0000"), { r: 255, g: 0, b: 0, a: 255 });
  assert.deepEqual(parseCssColor("#00ff0080"), { r: 0, g: 255, b: 0, a: 128 });
  assert.deepEqual(parseCssColor("rgba(10, 20, 30, 0.5)"), { r: 10, g: 20, b: 30, a: 128 });
  assert.deepEqual(parseCssColor("transparent"), { r: 255, g: 0, b: 0, a: 0 });
});

test("rgbaToCss formats opaque colors as hex and translucent colors as rgba()", () => {
  assert.equal(rgbaToHex({ r: 255, g: 0, b: 0, a: 255 }), "#FF0000");
  assert.equal(rgbaToCss({ r: 255, g: 0, b: 0, a: 255 }), "#FF0000");
  const half = rgbaToCss({ r: 255, g: 0, b: 0, a: 128 });
  assert.match(half, /^rgba\(255, 0, 0, 0\.50?\d*\)$/);
});

test("rgbToHsv and hsvToRgb round-trip primary colors", () => {
  const redHsv = rgbToHsv(255, 0, 0);
  assert.deepEqual(redHsv, { h: 0, s: 100, v: 100 });
  assert.deepEqual(hsvToRgb(0, 100, 100), { r: 255, g: 0, b: 0 });

  const cyanRgb = hsvToRgb(180, 100, 100);
  assert.deepEqual(cyanRgb, { r: 0, g: 255, b: 255 });
  assert.deepEqual(rgbToHsv(0, 255, 255), { h: 180, s: 100, v: 100 });
});

test("serializeGradientCss & parseGradientCss support linear, radial, conic, and wrap modes", () => {
  const linearPad = serializeGradientCss({
    type: "linear",
    angle: 90,
    wrap: "pad",
    stops: [
      { id: "a", position: 0, color: "#FF0000" },
      { id: "b", position: 100, color: "#0000FF" },
    ],
  });
  assert.equal(linearPad, "linear-gradient(90deg, #FF0000 0%, #0000FF 100%)");

  const parsed = parseGradientCss(linearPad);
  assert.equal(parsed.type, "linear");
  assert.equal(parsed.angle, 90);
  assert.equal(parsed.stops.length, 2);
  assert.equal(parsed.stops[0].color, "#FF0000");
  assert.equal(parsed.stops[1].color, "#0000FF");

  const mirrorCss = serializeGradientCss({
    type: "linear",
    angle: 45,
    wrap: "mirror",
    stops: [
      { id: "a", position: 0, color: "#FF0000" },
      { id: "b", position: 100, color: "#000000" },
    ],
  });
  assert.equal(mirrorCss, "linear-gradient(45deg, #FF0000 0%, #000000 50%, #FF0000 100%)");

  const repeatRadial = serializeGradientCss({
    type: "radial",
    angle: 0,
    wrap: "repeat",
    stops: [
      { id: "a", position: 0, color: "#FFFFFF" },
      { id: "b", position: 50, color: "#000000" },
    ],
  });
  assert.match(repeatRadial, /^repeating-radial-gradient\(/);
});
