import React, { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import {
  buildDefaultGradient,
  clampInt,
  parseGradientCss,
  serializeGradientCss,
  type GradientKind,
  type GradientSpec,
  type GradientWrapMode,
} from "../lib/colorGradient";
import { DesignerColorModal } from "./DesignerColorModal";

interface DesignerGradientModalProps {
  open: boolean;
  initialGradient?: string | null;
  onApply: (gradientCss: string) => void;
  onClose: () => void;
}

const CHECKERBOARD_BG =
  "repeating-conic-gradient(#52525b 0% 25%, #27272a 0% 50%) 50% / 8px 8px";

export const DesignerGradientModal: React.FC<DesignerGradientModalProps> = ({
  open,
  initialGradient,
  onApply,
  onClose,
}) => {
  const [spec, setSpec] = useState<GradientSpec>(() => parseGradientCss(initialGradient));
  const [selectedStopId, setSelectedStopId] = useState<string>("stop-1");
  const [colorPickerStopId, setColorPickerStopId] = useState<string | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingStopIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const parsed = initialGradient?.includes("gradient(")
      ? parseGradientCss(initialGradient)
      : buildDefaultGradient();
    setSpec(parsed);
    setSelectedStopId(parsed.stops[0]?.id || "stop-1");
    setColorPickerStopId(null);
  }, [open, initialGradient]);

  const selectedStop = useMemo(
    () => spec.stops.find((s) => s.id === selectedStopId) || spec.stops[0],
    [spec.stops, selectedStopId]
  );

  const previewCss = useMemo(() => serializeGradientCss(spec), [spec]);

  if (!open) return null;

  const updateSelectedStop = (patch: { color?: string; position?: number }) => {
    if (!selectedStop) return;
    setSpec((prev) => ({
      ...prev,
      stops: prev.stops.map((s) =>
        s.id === selectedStop.id
          ? {
              ...s,
              ...(patch.color !== undefined ? { color: patch.color } : {}),
              ...(patch.position !== undefined
                ? { position: clampInt(patch.position, 0, 100) }
                : {}),
            }
          : s
      ),
    }));
  };

  const handleStopDrag = (clientX: number) => {
    const id = draggingStopIdRef.current;
    const track = trackRef.current;
    if (!id || !track) return;
    const rect = track.getBoundingClientRect();
    const pct = clampInt(((clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100);
    setSpec((prev) => ({
      ...prev,
      stops: prev.stops.map((s) => (s.id === id ? { ...s, position: pct } : s)),
    }));
  };

  const handleAddStop = () => {
    const id = `stop-${Date.now()}`;
    const pos = clampInt(((selectedStop?.position ?? 0) + 50) % 101, 0, 100);
    const nextColor = selectedStop?.color || "#38bdf8";
    setSpec((prev) => ({
      ...prev,
      stops: [...prev.stops, { id, position: pos, color: nextColor }],
    }));
    setSelectedStopId(id);
  };

  const handleRemoveStop = () => {
    if (spec.stops.length <= 2 || !selectedStop) return;
    const remaining = spec.stops.filter((s) => s.id !== selectedStop.id);
    setSpec((prev) => ({ ...prev, stops: remaining }));
    setSelectedStopId(remaining[0].id);
  };

  const angleTicks = Array.from({ length: 37 }, (_, i) => i);
  const stopForPicker = spec.stops.find((s) => s.id === colorPickerStopId) || null;

  return (
    <>
      <div
        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Gradient Editor"
          data-testid="designer-gradient-modal"
          className="w-full max-w-[460px] rounded-md border border-slate-700 bg-[#1a2029] text-slate-100 shadow-2xl overflow-hidden select-none"
        >
          {/* Title Bar */}
          <div className="flex items-center justify-between px-3 py-1.5 bg-[#232b37] border-b border-slate-700/80 text-xs font-medium text-slate-100">
            <span>Gradient Editor</span>
            <button
              type="button"
              aria-label="Close Gradient Editor"
              onClick={onClose}
              className="rounded p-0.5 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-4 space-y-4">
            {/* Gradient Type Select */}
            <select
              aria-label="Gradient Type"
              data-testid="gradient-type-select"
              value={spec.type}
              onChange={(e) => setSpec((prev) => ({ ...prev, type: e.target.value as GradientKind }))}
              className="w-full rounded-xs border border-slate-500 bg-white px-2.5 py-1.5 text-xs text-zinc-900 font-medium"
            >
              <option value="linear">Linear</option>
              <option value="radial">Radial</option>
              <option value="conic">Conic</option>
            </select>

            {/* Angle Slider + Ticks + Numeric Input */}
            <div className="grid grid-cols-[54px_1fr_54px] items-start gap-2.5">
              <span className="text-xs text-slate-200 pt-1">Angle</span>
              <div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={spec.angle}
                  aria-label="Gradient Angle"
                  data-testid="gradient-angle-slider"
                  onChange={(e) =>
                    setSpec((prev) => ({ ...prev, angle: clampInt(Number(e.target.value), 0, 360) }))
                  }
                  className="w-full h-1.5 cursor-pointer accent-sky-400"
                />
                <div className="flex items-center justify-between px-1 mt-0.5">
                  {angleTicks.map((t) => (
                    <span
                      key={t}
                      className={`w-px bg-slate-400/70 ${t % 6 === 0 ? "h-2" : "h-1"}`}
                    />
                  ))}
                </div>
              </div>
              <input
                type="number"
                min={0}
                max={360}
                value={spec.angle}
                aria-label="Gradient Angle Degrees"
                onChange={(e) =>
                  setSpec((prev) => ({ ...prev, angle: clampInt(Number(e.target.value), 0, 360) }))
                }
                className="w-full rounded-xs border border-slate-500 bg-white px-2 py-1 text-xs font-mono text-zinc-900 tabular-nums"
              />
            </div>

            {/* Wrap Dropdown */}
            <div className="grid grid-cols-[54px_210px] items-center gap-2.5">
              <span className="text-xs text-slate-200">Wrap</span>
              <select
                aria-label="Gradient Wrap"
                data-testid="gradient-wrap-select"
                value={spec.wrap}
                onChange={(e) =>
                  setSpec((prev) => ({ ...prev, wrap: e.target.value as GradientWrapMode }))
                }
                className="rounded-xs border border-slate-500 bg-white px-2.5 py-1 text-xs text-zinc-900 font-medium"
              >
                <option value="mirror">Mirror</option>
                <option value="pad">Pad</option>
                <option value="repeat">Repeat</option>
              </select>
            </div>

            {/* Gradient Preview + Interactive Stop Bar */}
            <div className="pt-2 space-y-2">
              <div
                className="h-6 rounded border border-slate-600/90 relative overflow-hidden"
                style={{ background: CHECKERBOARD_BG }}
              >
                <div
                  data-testid="gradient-preview-strip"
                  className="absolute inset-0"
                  style={{ background: previewCss }}
                />
              </div>

              <div
                ref={trackRef}
                data-testid="gradient-stops-track"
                className="relative h-7 flex items-center"
              >
                <div className="w-full h-[2px] bg-slate-400/75" />
                {spec.stops.map((stop) => {
                  const active = stop.id === selectedStop?.id;
                  return (
                    <button
                      key={stop.id}
                      type="button"
                      data-testid={`gradient-stop-handle-${stop.id}`}
                      aria-label={`Gradient stop at ${stop.position}%`}
                      onClick={() => setSelectedStopId(stop.id)}
                      onDoubleClick={() => {
                        setSelectedStopId(stop.id);
                        setColorPickerStopId(stop.id);
                      }}
                      onPointerDown={(e) => {
                        setSelectedStopId(stop.id);
                        draggingStopIdRef.current = stop.id;
                        e.currentTarget.setPointerCapture(e.pointerId);
                      }}
                      onPointerMove={(e) => {
                        if (draggingStopIdRef.current === stop.id) {
                          handleStopDrag(e.clientX);
                        }
                      }}
                      onPointerUp={(e) => {
                        draggingStopIdRef.current = null;
                        try {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        } catch {
                          // ignore
                        }
                      }}
                      style={{
                        left: `${clampInt(stop.position, 0, 100)}%`,
                        backgroundColor: stop.color,
                      }}
                      className={`absolute -translate-x-1/2 w-3.5 h-6 rounded-[2px] cursor-ew-resize transition-transform ${
                        active
                          ? "border-2 border-amber-400 ring-1 ring-amber-300/60 scale-105 z-10"
                          : "border border-slate-300 hover:border-white"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Selected Stop Color / Position + Apply Button */}
            {selectedStop && (
              <div className="grid grid-cols-[1fr_110px] gap-4 items-center">
                <div className="space-y-2.5">
                  <div className="grid grid-cols-[54px_1fr] items-center gap-2">
                    <span className="text-xs text-slate-200">Color</span>
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() => setColorPickerStopId(selectedStop.id)}
                        title="Edit stop color"
                        className="w-6 h-6 border border-slate-500 shrink-0 relative overflow-hidden"
                        style={{ background: CHECKERBOARD_BG }}
                      >
                        <span
                          className="absolute inset-0"
                          style={{ backgroundColor: selectedStop.color }}
                        />
                      </button>
                      <input
                        type="text"
                        aria-label="Stop Color Hex"
                        data-testid="gradient-stop-color-input"
                        value={selectedStop.color}
                        onChange={(e) => updateSelectedStop({ color: e.target.value })}
                        className="w-full border border-l-0 border-slate-500 bg-white px-2 py-0.5 text-xs font-mono text-zinc-900"
                      />
                      <button
                        type="button"
                        data-testid="gradient-stop-color-picker-btn"
                        aria-label="Open Color Picker for Stop"
                        onClick={() => setColorPickerStopId(selectedStop.id)}
                        className="ml-1 px-2 py-0.5 rounded-xs border border-slate-500 bg-[#2d3646] text-xs font-bold text-slate-100 hover:bg-slate-600"
                      >
                        ..
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-[54px_1fr] items-center gap-2">
                    <span className="text-xs text-slate-200">Position</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      aria-label="Stop Position"
                      data-testid="gradient-stop-position-input"
                      value={selectedStop.position}
                      onChange={(e) => updateSelectedStop({ position: Number(e.target.value) })}
                      className="w-full rounded-xs border border-slate-500 bg-white px-2 py-1 text-xs font-mono text-zinc-900 tabular-nums"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="gradient-modal-apply"
                  onClick={() => onApply(previewCss)}
                  className="h-[52px] w-full rounded-xs border border-slate-500 bg-[#323d4f] text-xs font-medium text-slate-100 hover:bg-[#3d4a60]"
                >
                  Apply
                </button>
              </div>
            )}

            {/* Add / Remove Stop */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                data-testid="gradient-add-stop"
                onClick={handleAddStop}
                className="rounded-xs border border-slate-500 bg-[#323d4f] px-3 py-1 text-xs font-medium text-slate-100 hover:bg-[#3d4a60]"
              >
                Add Stop
              </button>
              <button
                type="button"
                data-testid="gradient-remove-stop"
                disabled={spec.stops.length <= 2}
                onClick={handleRemoveStop}
                className="rounded-xs border border-slate-500 bg-[#323d4f] px-3 py-1 text-xs font-medium text-slate-100 hover:bg-[#3d4a60] disabled:opacity-40"
              >
                Remove Stop
              </button>
            </div>
          </div>

          {/* Footer OK / Cancel */}
          <div className="flex items-center justify-end gap-2 px-4 py-2.5 bg-[#151b23] border-t border-slate-700/80">
            <button
              type="button"
              data-testid="gradient-modal-ok"
              onClick={() => {
                onApply(previewCss);
                onClose();
              }}
              className="min-w-[82px] rounded-xs border border-sky-500/70 bg-sky-600 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-500"
            >
              OK
            </button>
            <button
              type="button"
              data-testid="gradient-modal-cancel"
              onClick={onClose}
              className="min-w-[82px] rounded-xs border border-slate-500 bg-[#323d4f] px-3 py-1 text-xs font-medium text-slate-100 hover:bg-[#3d4a60]"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>

      {/* Nested Solid Color Editor triggered by clicking ".." next to Stop Color */}
      <DesignerColorModal
        open={Boolean(stopForPicker)}
        initialColor={stopForPicker?.color || "#FF0000"}
        title="Color"
        onApply={(nextCss) => {
          if (!stopForPicker) return;
          setSpec((prev) => ({
            ...prev,
            stops: prev.stops.map((s) =>
              s.id === stopForPicker.id ? { ...s, color: nextCss } : s
            ),
          }));
        }}
        onClose={() => setColorPickerStopId(null)}
      />
    </>
  );
};
