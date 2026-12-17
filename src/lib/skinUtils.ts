import type { AppSkin, CustomSkinColors } from "../types";

export const DEFAULT_APP_SKIN: AppSkin = "3d";

export function resolveInitialSkin(saved: string | null | undefined): AppSkin {
  if (saved === "default" || saved === "3d" || saved === "light_gray" || saved === "custom") {
    return saved;
  }
  return DEFAULT_APP_SKIN;
}

export const DEFAULT_CUSTOM_SKIN: CustomSkinColors = {
  bg: "#0b101b",
  surface: "#141d2e",
  accent: "#38bdf8",
};

export interface CustomSkinSwatch {
  id: string;
  label: string;
  colors: CustomSkinColors;
}

export const CUSTOM_SKIN_SWATCHES: CustomSkinSwatch[] = [
  {
    id: "obsidian-mono",
    label: "Cobalt Slate",
    colors: { bg: "#0b101b", surface: "#151e30", accent: "#38bdf8" },
  },
  {
    id: "graphite-studio",
    label: "Emerald Broadcast",
    colors: { bg: "#0d131a", surface: "#16202a", accent: "#10b981" },
  },
  {
    id: "ash-contrast",
    label: "Indigo Arena",
    colors: { bg: "#101220", surface: "#1a1f33", accent: "#818cf8" },
  },
  {
    id: "daylight-mono",
    label: "Daylight Studio",
    colors: { bg: "#e8eef5", surface: "#ffffff", accent: "#0284c7" },
  },
];

export function normalizeHex(hex: string, fallback = "#18181b"): string {
  const cleaned = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [, r, g, b] = cleaned;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const safe = normalizeHex(hex);
  const num = parseInt(safe.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const lin = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

export function isColorDark(hex: string): boolean {
  return relativeLuminance(hex) < 0.34;
}

export function mixHex(hexA: string, hexB: string, ratioB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const t = Math.max(0, Math.min(1, ratioB));
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export interface ComputedSkinStyle {
  isDarkSurface: boolean;
  cssVars: Record<string, string>;
}

export function computeSkinStyle(
  skin: AppSkin,
  darkMode: boolean,
  custom: CustomSkinColors
): ComputedSkinStyle {
  if (skin === "light_gray") {
    return {
      isDarkSurface: false,
      cssVars: {
        "--skin-bg": "#e7edf5",
        "--skin-header-bg": "#f4f7fb",
        "--skin-panel-bg": "#ffffff",
        "--skin-subpanel-bg": "#eef3f8",
        "--skin-border": "#cbd5e1",
        "--skin-text": "#0f172a",
        "--skin-muted": "#475569",
        "--skin-accent": "#0284c7",
        "--skin-accent-contrast": "#ffffff",
        "--skin-accent-soft": "rgba(2, 132, 199, 0.11)",
        "--skin-panel-shadow": "0 1px 3px rgba(15, 23, 42, 0.07)",
        "--skin-btn-shadow": "none",
      },
    };
  }

  if (skin === "3d") {
    if (darkMode) {
      return {
        isDarkSurface: true,
        cssVars: {
          "--skin-bg": "#0b101b",
          "--skin-header-bg": "#101726",
          "--skin-panel-bg": "linear-gradient(160deg, #161f31 0%, #101725 100%)",
          "--skin-subpanel-bg": "#0d1320",
          "--skin-border": "#26324a",
          "--skin-text": "#f1f5f9",
          "--skin-muted": "#94a3b8",
          "--skin-accent": "#38bdf8",
          "--skin-accent-contrast": "#051423",
          "--skin-accent-soft": "rgba(56, 189, 248, 0.14)",
          "--skin-panel-shadow":
            "0 12px 26px -12px rgba(2, 6, 23, 0.78), 0 2px 6px rgba(2, 6, 23, 0.4), inset 0 1px 0 rgba(148, 163, 184, 0.12)",
          "--skin-btn-shadow":
            "0 2px 0 rgba(2, 6, 23, 0.48), inset 0 1px 0 rgba(148, 163, 184, 0.12)",
        },
      };
    }
    return {
      isDarkSurface: false,
      cssVars: {
        "--skin-bg": "#e7edf5",
        "--skin-header-bg": "#f7f9fc",
        "--skin-panel-bg": "linear-gradient(160deg, #ffffff 0%, #f1f5fa 100%)",
        "--skin-subpanel-bg": "#ecf1f7",
        "--skin-border": "#cbd5e1",
        "--skin-text": "#0f172a",
        "--skin-muted": "#475569",
        "--skin-accent": "#0284c7",
        "--skin-accent-contrast": "#ffffff",
        "--skin-accent-soft": "rgba(2, 132, 199, 0.10)",
        "--skin-panel-shadow":
          "0 10px 22px -10px rgba(15, 23, 42, 0.13), 0 2px 4px rgba(15, 23, 42, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
        "--skin-btn-shadow":
          "0 1px 0 rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
      },
    };
  }

  if (skin === "custom") {
    const bg = normalizeHex(custom.bg, DEFAULT_CUSTOM_SKIN.bg);
    const surface = normalizeHex(custom.surface, DEFAULT_CUSTOM_SKIN.surface);
    const accent = normalizeHex(custom.accent, DEFAULT_CUSTOM_SKIN.accent);
    const surfaceIsDark = isColorDark(surface);
    const bgIsDark = isColorDark(bg);
    const border = surfaceIsDark
      ? mixHex(surface, "#ffffff", 0.14)
      : mixHex(surface, "#0f172a", 0.16);
    const subpanel = surfaceIsDark
      ? mixHex(surface, "#000000", 0.25)
      : mixHex(surface, "#0f172a", 0.05);
    const text = surfaceIsDark ? "#f1f5f9" : "#0f172a";
    const muted = surfaceIsDark ? "#94a3b8" : "#475569";
    const accentContrast = isColorDark(accent) ? "#ffffff" : "#051423";
    const { r, g, b } = hexToRgb(accent);

    return {
      isDarkSurface: surfaceIsDark,
      cssVars: {
        "--skin-bg": bg,
        "--skin-header-bg": bgIsDark
          ? mixHex(bg, "#ffffff", 0.03)
          : mixHex(bg, "#ffffff", 0.35),
        "--skin-panel-bg": surface,
        "--skin-subpanel-bg": subpanel,
        "--skin-border": border,
        "--skin-text": text,
        "--skin-muted": muted,
        "--skin-accent": accent,
        "--skin-accent-contrast": accentContrast,
        "--skin-accent-soft": `rgba(${r}, ${g}, ${b}, 0.14)`,
        "--skin-panel-shadow": surfaceIsDark
          ? "0 4px 16px rgba(0, 0, 0, 0.28)"
          : "0 1px 3px rgba(0, 0, 0, 0.08)",
        "--skin-btn-shadow": "none",
      },
    };
  }

  // Default skin
  if (darkMode) {
    return {
      isDarkSurface: true,
      cssVars: {
        "--skin-bg": "#0c111d",
        "--skin-header-bg": "#111827",
        "--skin-panel-bg": "#151d2e",
        "--skin-subpanel-bg": "#0e1523",
        "--skin-border": "#26324a",
        "--skin-text": "#eef2f7",
        "--skin-muted": "#94a3b8",
        "--skin-accent": "#38bdf8",
        "--skin-accent-contrast": "#051423",
        "--skin-accent-soft": "rgba(56, 189, 248, 0.14)",
        "--skin-panel-shadow": "none",
        "--skin-btn-shadow": "none",
      },
    };
  }

  return {
    isDarkSurface: false,
    cssVars: {
      "--skin-bg": "#eff4fa",
      "--skin-header-bg": "#ffffff",
      "--skin-panel-bg": "#ffffff",
      "--skin-subpanel-bg": "#e9eff7",
      "--skin-border": "#cbd5e1",
      "--skin-text": "#0f172a",
      "--skin-muted": "#475569",
      "--skin-accent": "#0284c7",
      "--skin-accent-contrast": "#ffffff",
      "--skin-accent-soft": "rgba(2, 132, 199, 0.09)",
      "--skin-panel-shadow": "none",
      "--skin-btn-shadow": "none",
    },
  };
}
