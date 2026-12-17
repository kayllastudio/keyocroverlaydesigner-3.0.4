export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number; // 0..255
}

export interface HsvColor {
  h: number; // 0..360
  s: number; // 0..100
  v: number; // 0..100
}

export type GradientKind = "linear" | "radial" | "conic";
export type GradientWrapMode = "pad" | "mirror" | "repeat";

export interface GradientStop {
  id: string;
  position: number; // 0..100
  color: string; // #RRGGBB or rgba(r,g,b,a)
}

export interface GradientSpec {
  type: GradientKind;
  angle: number; // 0..360
  wrap: GradientWrapMode;
  stops: GradientStop[];
}

export function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function rgbaToHex(rgba: RgbaColor, includeAlpha = false): string {
  const r = clampInt(rgba.r, 0, 255).toString(16).padStart(2, "0").toUpperCase();
  const g = clampInt(rgba.g, 0, 255).toString(16).padStart(2, "0").toUpperCase();
  const b = clampInt(rgba.b, 0, 255).toString(16).padStart(2, "0").toUpperCase();
  if (!includeAlpha) return `#${r}${g}${b}`;
  const a = clampInt(rgba.a, 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return `#${r}${g}${b}${a}`;
}

export function rgbaToCss(rgba: RgbaColor): string {
  const r = clampInt(rgba.r, 0, 255);
  const g = clampInt(rgba.g, 0, 255);
  const b = clampInt(rgba.b, 0, 255);
  const a = clampInt(rgba.a, 0, 255);
  if (a >= 255) {
    return rgbaToHex({ r, g, b, a: 255 }, false);
  }
  const alphaFloat = Math.round((a / 255) * 1000) / 1000;
  return `rgba(${r}, ${g}, ${b}, ${alphaFloat})`;
}

export function parseCssColor(input?: string | null): RgbaColor {
  const raw = (input || "").trim();
  if (!raw || raw === "transparent") {
    return { r: 255, g: 0, b: 0, a: raw === "transparent" ? 0 : 255 };
  }

  // #RGB, #RGBA, #RRGGBB, #RRGGBBAA
  const hexMatch = /^#([0-9a-f]{3,8})$/i.exec(raw);
  if (hexMatch) {
    const hex = hexMatch[1];
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) : 255;
      return { r, g, b, a };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) : 255;
      return { r, g, b, a };
    }
  }

  // rgb(...) or rgba(...)
  const rgbMatch = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(raw);
  if (rgbMatch) {
    const r = clampInt(Number(rgbMatch[1]), 0, 255);
    const g = clampInt(Number(rgbMatch[2]), 0, 255);
    const b = clampInt(Number(rgbMatch[3]), 0, 255);
    let a = 255;
    if (rgbMatch[4] !== undefined) {
      const alphaStr = rgbMatch[4].trim();
      if (alphaStr.endsWith("%")) {
        a = clampInt((parseFloat(alphaStr) / 100) * 255, 0, 255);
      } else {
        const num = Number(alphaStr);
        a = num <= 1 ? clampInt(num * 255, 0, 255) : clampInt(num, 0, 255);
      }
    }
    return { r, g, b, a };
  }

  return { r: 255, g: 0, b: 0, a: 255 };
}

export function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = clampInt(r, 0, 255) / 255;
  const gn = clampInt(g, 0, 255) / 255;
  const bn = clampInt(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;

  return {
    h: clampInt(h, 0, 360),
    s: clampInt(s, 0, 100),
    v: clampInt(v, 0, 100),
  };
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const vn = Math.max(0, Math.min(100, v)) / 100;

  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (hn < 60) {
    rp = c; gp = x; bp = 0;
  } else if (hn < 120) {
    rp = x; gp = c; bp = 0;
  } else if (hn < 180) {
    rp = 0; gp = c; bp = x;
  } else if (hn < 240) {
    rp = 0; gp = x; bp = c;
  } else if (hn < 300) {
    rp = x; gp = 0; bp = c;
  } else {
    rp = c; gp = 0; bp = x;
  }

  return {
    r: clampInt((rp + m) * 255, 0, 255),
    g: clampInt((gp + m) * 255, 0, 255),
    b: clampInt((bp + m) * 255, 0, 255),
  };
}

export function buildDefaultGradient(): GradientSpec {
  return {
    type: "linear",
    angle: 90,
    wrap: "mirror",
    stops: [
      { id: "stop-1", position: 0, color: "#FF0000" },
      { id: "stop-2", position: 100, color: "#000000" },
    ],
  };
}

export function serializeGradientCss(spec: GradientSpec): string {
  const sorted = [...spec.stops].sort((a, b) => a.position - b.position);
  if (sorted.length === 0) return "transparent";

  let effectiveStops = sorted;
  if (spec.wrap === "mirror" && sorted.length >= 2) {
    // Mirror stops inside a 0..100 span using first->last->first if repeat isn't desired,
    // or standard repeating when repeat is active.
    const mirrored: GradientStop[] = [
      ...sorted.map((s) => ({ ...s, position: Math.round((s.position / 2) * 10) / 10 })),
      ...[...sorted]
        .slice(0, -1)
        .reverse()
        .map((s, idx) => ({
          id: `${s.id}-m-${idx}`,
          position: Math.round((100 - s.position / 2) * 10) / 10,
          color: s.color,
        })),
    ];
    effectiveStops = mirrored;
  }

  const stopsStr = effectiveStops
    .map((s) => `${s.color} ${Math.max(0, Math.min(100, s.position))}%`)
    .join(", ");

  const angle = Math.round(((spec.angle % 360) + 360) % 360);
  const isRepeat = spec.wrap === "repeat";

  if (spec.type === "radial") {
    return `${isRepeat ? "repeating-radial-gradient" : "radial-gradient"}(circle at center, ${stopsStr})`;
  }
  if (spec.type === "conic") {
    return `${isRepeat ? "repeating-conic-gradient" : "conic-gradient"}(from ${angle}deg at 50% 50%, ${stopsStr})`;
  }
  return `${isRepeat ? "repeating-linear-gradient" : "linear-gradient"}(${angle}deg, ${stopsStr})`;
}

export function parseGradientCss(css?: string | null): GradientSpec {
  const raw = (css || "").trim();
  if (!raw || !raw.includes("gradient(")) {
    return buildDefaultGradient();
  }

  const lower = raw.toLowerCase();
  const type: GradientKind = lower.includes("radial-gradient")
    ? "radial"
    : lower.includes("conic-gradient")
      ? "conic"
      : "linear";
  const wrap: GradientWrapMode = lower.startsWith("repeating-") ? "repeat" : "pad";

  let angle = 90;
  const degMatch = /(\-?\d+(?:\.\d+)?)deg/i.exec(raw);
  if (degMatch) {
    angle = ((Math.round(Number(degMatch[1])) % 360) + 360) % 360;
  }

  const openParen = raw.indexOf("(");
  const closeParen = raw.lastIndexOf(")");
  const inner = openParen >= 0 && closeParen > openParen ? raw.slice(openParen + 1, closeParen) : "";

  // Split top-level commas (outside rgba(...))
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of inner) {
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());

  const stopParts = parts.filter((part, idx) => {
    if (idx === 0 && (part.includes("deg") || part.includes("to ") || part.includes("circle") || part.includes("ellipse") || part.includes("from "))) {
      return false;
    }
    return true;
  });

  const stops: GradientStop[] = [];
  stopParts.forEach((sp, i) => {
    const posMatch = /([\d.]+)%\s*$/.exec(sp);
    const position = posMatch
      ? Math.max(0, Math.min(100, Number(posMatch[1])))
      : stopParts.length > 1
        ? Math.round((i / (stopParts.length - 1)) * 100)
        : 0;
    const colorPart = (posMatch ? sp.slice(0, posMatch.index) : sp).trim();
    if (colorPart) {
      stops.push({
        id: `stop-${i + 1}`,
        position,
        color: colorPart,
      });
    }
  });

  if (stops.length < 2) {
    return buildDefaultGradient();
  }

  return { type, angle, wrap, stops };
}
