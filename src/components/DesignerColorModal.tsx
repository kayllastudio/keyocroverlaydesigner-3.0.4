import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pipette, X } from "lucide-react";
import {
  clampInt,
  hsvToRgb,
  parseCssColor,
  rgbToHsv,
  rgbaToCss,
  rgbaToHex,
  type RgbaColor,
} from "../lib/colorGradient";

interface DesignerColorModalProps {
  open: boolean;
  initialColor: string;
  title?: string;
  onApply: (cssColor: string) => void;
  onClose: () => void;
}

const SWATCH_ROWS: string[][] = [
  [
    "#7f7f7f", "#ff0000", "#ff8000", "#ffff00", "#80ff00", "#00ff00",
    "#00ff80", "#00ffff", "#0080ff", "#0000ff", "#8000ff", "#ff00ff",
  ],
  [
    "#595959", "#a60000", "#a65300", "#a6a600", "#53a600", "#00a600",
    "#00a653", "#00a6a6", "#0053a6", "#0000a6", "#5300a6", "#a600a6",
  ],
  [
    "#3f3f3f", "#660000", "#663300", "#666600", "#336600", "#006600",
    "#006633", "#006666", "#003366", "#000066", "#330066", "#660066",
  ],
  [
    "#333333", "#cccccc", "#ff4d4d", "#ffa64d", "#ffff4d", "#a6ff4d",
    "#4dff4d", "#4dffa6", "#4dffff", "#4da6ff", "#4d4dff", "#a64dff", "#ff4dff",
  ],
  [
    "#666666", "#ffffff", "#ff8080", "#ffc080", "#ffff80", "#c0ff80",
    "#80ff80", "#80ffc0", "#80ffff", "#80c0ff", "#8080ff", "#c080ff", "#ff80ff",
  ],
];

const DEFAULT_CUSTOM_SWATCHES = [
  "#008a3e", "#80ffbf", "#a60000", "#737373", "#47d1ff", "#33ff80",
  "#000000", "#d9d9d9", "#b3b3b3", "#9973d9", "#80e5ff", "#2e96ff",
  "#ffffff",
];

const CHECKERBOARD_BG =
  "repeating-conic-gradient(#52525b 0% 25%, #27272a 0% 50%) 50% / 10px 10px";

export const DesignerColorModal: React.FC<DesignerColorModalProps> = ({
  open,
  initialColor,
  title = "Color",
  onApply,
  onClose,
}) => {
  const [rgba, setRgba] = useState<RgbaColor>(() => parseCssColor(initialColor));
  const [hexDraft, setHexDraft] = useState<string>(() =>
    rgbaToHex(parseCssColor(initialColor), false).slice(1)
  );
  const [customSwatches, setCustomSwatches] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem("keyscore_custom_color_swatches");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_CUSTOM_SWATCHES;
  });

  const spectrumRef = useRef<HTMLCanvasElement>(null);
  const pickingSpectrumRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const parsed = parseCssColor(initialColor);
    setRgba(parsed);
    setHexDraft(rgbaToHex(parsed, false).slice(1));
  }, [open, initialColor]);

  const hsv = useMemo(() => rgbToHsv(rgba.r, rgba.g, rgba.b), [rgba.r, rgba.g, rgba.b]);

  // Paint the 2D rainbow hue (X) + saturation-to-white (Y) spectrum canvas
  useEffect(() => {
    if (!open) return;
    const canvas = spectrumRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const hueGrad = ctx.createLinearGradient(0, 0, w, 0);
    hueGrad.addColorStop(0 / 6, "#ff0000");
    hueGrad.addColorStop(1 / 6, "#ffff00");
    hueGrad.addColorStop(2 / 6, "#00ff00");
    hueGrad.addColorStop(3 / 6, "#00ffff");
    hueGrad.addColorStop(4 / 6, "#0000ff");
    hueGrad.addColorStop(5 / 6, "#ff00ff");
    hueGrad.addColorStop(6 / 6, "#ff0000");
    ctx.fillStyle = hueGrad;
    ctx.fillRect(0, 0, w, h);

    const whiteTop = ctx.createLinearGradient(0, 0, 0, h);
    whiteTop.addColorStop(0, "rgba(255,255,255,1)");
    whiteTop.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = whiteTop;
    ctx.fillRect(0, 0, w, h);

    const darkFactor = 1 - hsv.v / 100;
    if (darkFactor > 0.005) {
      ctx.fillStyle = `rgba(0,0,0,${darkFactor.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }, [open, hsv.v]);

  if (!open) return null;

  const commitRgba = (next: RgbaColor) => {
    const clean: RgbaColor = {
      r: clampInt(next.r, 0, 255),
      g: clampInt(next.g, 0, 255),
      b: clampInt(next.b, 0, 255),
      a: clampInt(next.a, 0, 255),
    };
    setRgba(clean);
    setHexDraft(rgbaToHex(clean, false).slice(1));
  };

  const updateHsv = (h: number, s: number, v: number) => {
    const rgb = hsvToRgb(h, s, v);
    commitRgba({ ...rgb, a: rgba.a });
  };

  const pickSpectrumAt = (clientX: number, clientY: number) => {
    const canvas = spectrumRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const ry = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    const nextH = Math.round(rx * 360);
    const nextS = Math.round(ry * 100);
    const nextV = hsv.v === 0 ? 100 : hsv.v;
    updateHsv(nextH, nextS, nextV);
  };

  const handleHexChange = (val: string) => {
    const cleaned = val.replace(/^#/, "").toUpperCase().slice(0, 8);
    setHexDraft(cleaned);
    if (/^[0-9A-F]{6}([0-9A-F]{2})?$/.test(cleaned)) {
      const parsed = parseCssColor(`#${cleaned}`);
      setRgba((prev) => ({
        r: parsed.r,
        g: parsed.g,
        b: parsed.b,
        a: cleaned.length === 8 ? parsed.a : prev.a,
      }));
    }
  };

  const handleEyeDropper = async () => {
    const EyeDropperCtor = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (EyeDropperCtor) {
      try {
        const dropper = new EyeDropperCtor();
        const res = await dropper.open();
        if (res?.sRGBHex) {
          const parsed = parseCssColor(res.sRGBHex);
          commitRgba({ ...parsed, a: rgba.a });
          return;
        }
      } catch {
        // cancelled
      }
    }
  };

  const pushCustomSwatch = (hex: string) => {
    const next = [hex, ...customSwatches.filter((c) => c.toLowerCase() !== hex.toLowerCase())].slice(0, 14);
    setCustomSwatches(next);
    try {
      window.localStorage.setItem("keyscore_custom_color_swatches", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const previewCss = rgbaToCss(rgba);
  const opaqueCss = rgbaToHex({ ...rgba, a: 255 }, false);

  const renderChannelRow = (
    label: string,
    value: number,
    min: number,
    max: number,
    onChange: (val: number) => void,
    testId: string
  ) => (
    <div className="grid grid-cols-[18px_1fr_54px] items-center gap-2">
      <span className="text-[11px] font-medium text-zinc-200">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        data-testid={testId}
        aria-label={`${label} channel`}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 cursor-pointer accent-sky-400"
      />
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        aria-label={`${label} value`}
        onChange={(e) => onChange(clampInt(Number(e.target.value), min, max))}
        className="w-full rounded-sm border border-zinc-500 bg-white px-1.5 py-0.5 text-[11px] font-mono text-zinc-900 text-left tabular-nums"
      />
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid="designer-color-modal"
        className="w-full max-w-[540px] rounded-md border border-slate-700 bg-[#0d1118] text-slate-100 shadow-2xl overflow-hidden select-none"
      >
        {/* Title Bar */}
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#151c27] border-b border-slate-700/80 text-xs font-medium text-slate-100">
          <span>{title}</span>
          <button
            type="button"
            aria-label="Close Color Editor"
            onClick={onClose}
            className="rounded p-0.5 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Main Content */}
        <div className="p-3.5 bg-[#090c12]">
          <div className="grid grid-cols-[1fr_206px] gap-4">
            {/* Left: Spectrum + Swatch Grids */}
            <div className="flex flex-col gap-2.5">
              <div className="relative w-full h-[186px] border border-slate-700 overflow-hidden cursor-crosshair">
                <canvas
                  ref={spectrumRef}
                  width={296}
                  height={186}
                  data-testid="color-spectrum-canvas"
                  onPointerDown={(e) => {
                    pickingSpectrumRef.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pickSpectrumAt(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (!pickingSpectrumRef.current) return;
                    pickSpectrumAt(e.clientX, e.clientY);
                  }}
                  onPointerUp={(e) => {
                    pickingSpectrumRef.current = false;
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                  }}
                  className="w-full h-full block"
                />
                {/* Crosshair Indicator */}
                <div
                  style={{
                    left: `${(hsv.h / 360) * 100}%`,
                    top: `${(hsv.s / 100) * 100}%`,
                  }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.85)]"
                />
              </div>

              {/* Swatch Grids */}
              <div className="flex items-start justify-between gap-2">
                {/* Main Palette */}
                <div className="flex flex-col gap-0.5">
                  {SWATCH_ROWS.map((row, rowIdx) => (
                    <div
                      key={rowIdx}
                      className={`flex items-center gap-0.5 ${rowIdx < 3 ? "pl-[15px]" : ""}`}
                    >
                      {row.map((hex) => {
                        const isMatch = opaqueCss.toLowerCase() === hex.toLowerCase();
                        return (
                          <button
                            key={`${rowIdx}-${hex}`}
                            type="button"
                            title={hex}
                            aria-label={`Select color ${hex}`}
                            onClick={() => commitRgba({ ...parseCssColor(hex), a: rgba.a })}
                            style={{ backgroundColor: hex }}
                            className={`w-[13px] h-[13px] border ${
                              isMatch
                                ? "border-white ring-1 ring-sky-400 scale-110 z-10"
                                : "border-black/40 hover:border-white/80"
                            }`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>

                {/* Custom Saved Swatches */}
                <div className="grid grid-cols-6 gap-0.5">
                  {customSwatches.slice(0, 13).map((hex, i) => (
                    <button
                      key={`custom-${i}-${hex}`}
                      type="button"
                      title={hex}
                      aria-label={`Custom swatch ${hex}`}
                      onClick={() => commitRgba({ ...parseCssColor(hex), a: rgba.a })}
                      style={{ backgroundColor: hex }}
                      className="w-[14px] h-[14px] border border-slate-600/80 hover:border-white"
                    />
                  ))}
                  <button
                    type="button"
                    title="Save current color to swatches"
                    onClick={() => pushCustomSwatch(opaqueCss)}
                    className="w-[14px] h-[14px] border border-slate-600 bg-slate-800 text-[9px] leading-none text-slate-200 hover:bg-slate-700 flex items-center justify-center"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Preview + Hex + RGB + HSV + Bottom Alpha Transparency + Eyedropper */}
            <div className="flex flex-col justify-between">
              <div className="space-y-2.5">
                {/* Preview + Hex */}
                <div className="flex items-center gap-2">
                  <div
                    className="w-8 h-8 rounded-xs border border-slate-600 shrink-0 relative overflow-hidden"
                    style={{ background: CHECKERBOARD_BG }}
                  >
                    <div
                      data-testid="color-preview-swatch"
                      className="absolute inset-0"
                      style={{ backgroundColor: previewCss }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-200">#</span>
                  <input
                    type="text"
                    aria-label="Hex Color Code"
                    data-testid="color-hex-input"
                    value={hexDraft}
                    onChange={(e) => handleHexChange(e.target.value)}
                    className="w-full rounded-xs border border-slate-500 bg-white px-2 py-1 text-xs font-mono text-zinc-900"
                  />
                </div>

                {/* RGB Sliders */}
                <div className="space-y-1">
                  {renderChannelRow(
                    "R",
                    rgba.r,
                    0,
                    255,
                    (v) => commitRgba({ ...rgba, r: v }),
                    "color-slider-r"
                  )}
                  {renderChannelRow(
                    "G",
                    rgba.g,
                    0,
                    255,
                    (v) => commitRgba({ ...rgba, g: v }),
                    "color-slider-g"
                  )}
                  {renderChannelRow(
                    "B",
                    rgba.b,
                    0,
                    255,
                    (v) => commitRgba({ ...rgba, b: v }),
                    "color-slider-b"
                  )}
                </div>

                {/* HSV Sliders */}
                <div className="space-y-1 pt-1">
                  {renderChannelRow(
                    "H",
                    hsv.h,
                    0,
                    360,
                    (v) => updateHsv(v, hsv.s, hsv.v),
                    "color-slider-h"
                  )}
                  {renderChannelRow(
                    "S",
                    hsv.s,
                    0,
                    100,
                    (v) => updateHsv(hsv.h, v, hsv.v),
                    "color-slider-s"
                  )}
                  {renderChannelRow(
                    "V",
                    hsv.v,
                    0,
                    100,
                    (v) => updateHsv(hsv.h, hsv.s, v),
                    "color-slider-v"
                  )}
                </div>

                {/* Bottom Transparency / Alpha Slider (A: 0..255) */}
                <div className="pt-1.5 border-t border-slate-800/90">
                  {renderChannelRow(
                    "A",
                    rgba.a,
                    0,
                    255,
                    (v) => commitRgba({ ...rgba, a: v }),
                    "color-slider-alpha"
                  )}
                  <div className="mt-1 flex items-center justify-between text-[9.5px] text-slate-400">
                    <span>Transparency (Alpha)</span>
                    <span className="font-mono tabular-nums">
                      {Math.round((rgba.a / 255) * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Eyedropper Button */}
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleEyeDropper}
                  title="Pick color from screen"
                  aria-label="Color Eyedropper"
                  className="inline-flex items-center justify-center w-8 h-8 rounded border border-slate-600 bg-[#1e2634] text-slate-100 hover:bg-slate-700"
                >
                  <Pipette className="w-4 h-4 text-sky-300" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#121822] border-t border-slate-700/80">
          <button
            type="button"
            data-testid="color-modal-apply"
            onClick={() => {
              pushCustomSwatch(opaqueCss);
              onApply(previewCss);
            }}
            className="min-w-[76px] rounded border border-slate-600 bg-[#283244] px-3 py-1 text-xs font-medium text-slate-100 hover:bg-[#334157]"
          >
            Apply
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="color-modal-ok"
              onClick={() => {
                pushCustomSwatch(opaqueCss);
                onApply(previewCss);
                onClose();
              }}
              className="min-w-[76px] rounded border border-sky-500/70 bg-sky-600 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-500"
            >
              OK
            </button>
            <button
              type="button"
              data-testid="color-modal-cancel"
              onClick={onClose}
              className="min-w-[76px] rounded border border-slate-600 bg-[#283244] px-3 py-1 text-xs font-medium text-slate-100 hover:bg-[#334157]"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
