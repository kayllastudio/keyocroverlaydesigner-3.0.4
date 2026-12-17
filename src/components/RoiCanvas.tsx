import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode, RefObject } from "react";
import { Lock } from "lucide-react";
import type { OcrFieldKey, RoiBox, RoiReadResult } from "../types";

interface RoiCanvasProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  rois: RoiBox[];
  selectedRoiId: OcrFieldKey;
  results: Partial<Record<OcrFieldKey, RoiReadResult>>;
  showGrid: boolean;
  hideRois?: boolean;
  overlaySlot?: ReactNode;
  onSelectRoi: (id: OcrFieldKey) => void;
  onUpdateRoi: (id: OcrFieldKey, patch: Partial<RoiBox>) => void;
}

type DragMode =
  | { type: "move"; id: OcrFieldKey; startX: number; startY: number; orig: RoiBox }
  | {
      type: "resize";
      handle: "nw" | "ne" | "sw" | "se";
      id: OcrFieldKey;
      startX: number;
      startY: number;
      orig: RoiBox;
    }
  | null;

export function RoiCanvas({
  canvasRef,
  rois,
  selectedRoiId,
  results,
  showGrid,
  hideRois = false,
  overlaySlot,
  onSelectRoi,
  onUpdateRoi,
}: RoiCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragMode, setDragMode] = useState<DragMode>(null);

  useEffect(() => {
    if (!dragMode) return;

    const handleMove = (ev: PointerEvent) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dxPct = ((ev.clientX - dragMode.startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - dragMode.startY) / rect.height) * 100;
      const o = dragMode.orig;

      if (dragMode.type === "move") {
        const nx = Math.max(0, Math.min(100 - o.w, o.x + dxPct));
        const ny = Math.max(0, Math.min(100 - o.h, o.y + dyPct));
        onUpdateRoi(dragMode.id, {
          x: Number(nx.toFixed(2)),
          y: Number(ny.toFixed(2)),
        });
      } else {
        let nx = o.x;
        let ny = o.y;
        let nw = o.w;
        let nh = o.h;
        const minSize = 2.5;

        if (dragMode.handle.includes("e")) {
          nw = Math.max(minSize, Math.min(100 - o.x, o.w + dxPct));
        }
        if (dragMode.handle.includes("s")) {
          nh = Math.max(minSize, Math.min(100 - o.y, o.h + dyPct));
        }
        if (dragMode.handle.includes("w")) {
          const maxShift = o.w - minSize;
          const shift = Math.max(-o.x, Math.min(maxShift, dxPct));
          nx = o.x + shift;
          nw = o.w - shift;
        }
        if (dragMode.handle.includes("n")) {
          const maxShift = o.h - minSize;
          const shift = Math.max(-o.y, Math.min(maxShift, dyPct));
          ny = o.y + shift;
          nh = o.h - shift;
        }

        onUpdateRoi(dragMode.id, {
          x: Number(nx.toFixed(2)),
          y: Number(ny.toFixed(2)),
          w: Number(nw.toFixed(2)),
          h: Number(nh.toFixed(2)),
        });
      }
    };

    const handleUp = () => {
      setDragMode(null);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [dragMode, onUpdateRoi]);

  const startMove = (e: ReactPointerEvent, roi: RoiBox) => {
    e.stopPropagation();
    onSelectRoi(roi.id);
    setDragMode({
      type: "move",
      id: roi.id,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...roi },
    });
  };

  const startResize = (
    e: ReactPointerEvent,
    roi: RoiBox,
    handle: "nw" | "ne" | "sw" | "se"
  ) => {
    e.stopPropagation();
    onSelectRoi(roi.id);
    setDragMode({
      type: "resize",
      handle,
      id: roi.id,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...roi },
    });
  };

  return (
    <div
      ref={containerRef}
      data-testid="roi-canvas-stage"
      className="relative mx-auto w-full md:max-w-[calc(max(240px,(100vh-195px)*16/9))] aspect-video overflow-hidden rounded-lg border border-zinc-300 dark:border-zinc-800 bg-zinc-950 select-none touch-none"
    >
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        className="h-full w-full object-contain"
      />

      {showGrid && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid grid-cols-4 grid-rows-4"
        >
          {Array.from({ length: 16 }).map((_, idx) => (
            <div key={idx} className="border border-white/10" />
          ))}
        </div>
      )}

      {!hideRois && (
        <div className="absolute inset-0">
          {rois
            .filter((r) => r.enabled)
            .map((roi) => {
              const isSelected = roi.id === selectedRoiId;
              const res = results[roi.id];
              const val = res?.cleanText || "--";
              return (
                <div
                  key={roi.id}
                  onPointerDown={(e) => startMove(e, roi)}
                  style={{
                    left: `${roi.x}%`,
                    top: `${roi.y}%`,
                    width: `${roi.w}%`,
                    height: `${roi.h}%`,
                    borderColor: roi.color,
                    backgroundColor: isSelected ? `${roi.color}1c` : `${roi.color}0e`,
                    boxShadow: isSelected ? `0 0 0 1px ${roi.color}` : undefined,
                  }}
                  className="group absolute cursor-move border-2 transition-colors"
                >
                  <div
                    style={{ backgroundColor: roi.color }}
                    className="pointer-events-none absolute -top-4 sm:-top-5 left-0 flex max-w-[125px] sm:max-w-none items-center gap-1 sm:gap-1.5 rounded-t px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-[10px] font-semibold text-white whitespace-nowrap shadow-sm"
                  >
                    {roi.locked && <Lock className="h-2.5 w-2.5 shrink-0" />}
                    <span className="truncate">{roi.label}</span>
                    <span className="font-mono font-bold tabular-nums opacity-95 shrink-0">
                      {val}
                    </span>
                  </div>

                  {isSelected && (
                    <>
                      <button
                        type="button"
                        aria-label={`Resize ${roi.label} top-left`}
                        onPointerDown={(e) => startResize(e, roi, "nw")}
                        style={{ borderColor: roi.color }}
                        className="absolute -left-1.5 -top-1.5 h-3 w-3 cursor-nwse-resize rounded-xs border-2 bg-white"
                      />
                      <button
                        type="button"
                        aria-label={`Resize ${roi.label} top-right`}
                        onPointerDown={(e) => startResize(e, roi, "ne")}
                        style={{ borderColor: roi.color }}
                        className="absolute -right-1.5 -top-1.5 h-3 w-3 cursor-nesw-resize rounded-xs border-2 bg-white"
                      />
                      <button
                        type="button"
                        aria-label={`Resize ${roi.label} bottom-left`}
                        onPointerDown={(e) => startResize(e, roi, "sw")}
                        style={{ borderColor: roi.color }}
                        className="absolute -bottom-1.5 -left-1.5 h-3 w-3 cursor-nesw-resize rounded-xs border-2 bg-white"
                      />
                      <button
                        type="button"
                        aria-label={`Resize ${roi.label} bottom-right`}
                        onPointerDown={(e) => startResize(e, roi, "se")}
                        style={{ borderColor: roi.color }}
                        className="absolute -bottom-1.5 -right-1.5 h-3 w-3 cursor-nwse-resize rounded-xs border-2 bg-white"
                      />
                    </>
                  )}
                </div>
              );
            })}
        </div>
      )}

      {overlaySlot}
    </div>
  );
}
