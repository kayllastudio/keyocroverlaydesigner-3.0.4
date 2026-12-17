import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  Circle,
  GripHorizontal,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  AnimationDirection,
  AnimationEasingType,
  AnimationTransitionType,
  CenterAxis,
  OverlayElement,
  OverlayStoryboardAnimation,
  OverlayTemplate,
  StoryboardType,
} from "../types";
import {
  ANIMATION_EASINGS,
  ANIMATION_GALLERY_CATALOG,
  ANIMATION_TRANSITIONS,
  getElementStoryboardAnimations,
  type AnimationGlyphType,
} from "../lib/overlayEngine";

interface DesignerAnimationPopupProps {
  template: OverlayTemplate;
  activeStoryboard: StoryboardType;
  selectedElement: OverlayElement | null;
  onClose: () => void;
  onStoryboardChange: (sb: StoryboardType) => void;
  onUpsertSlotAnimation: (
    elementId: string,
    storyboard: StoryboardType,
    slot: 1 | 2 | 3,
    patch: Partial<OverlayStoryboardAnimation>
  ) => void;
  onDeleteSlotAnimation: (
    elementId: string,
    storyboard: StoryboardType,
    slot: 1 | 2 | 3
  ) => void;
}

const COMPASS_DIRECTIONS: {
  dir: AnimationDirection;
  label: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { dir: "top-left", label: "Top Left", Icon: ArrowUpLeft },
  { dir: "top", label: "Top", Icon: ArrowUp },
  { dir: "top-right", label: "Top Right", Icon: ArrowUpRight },
  { dir: "left", label: "Left", Icon: ArrowLeft },
  { dir: "center", label: "Center", Icon: Circle },
  { dir: "right", label: "Right", Icon: ArrowRight },
  { dir: "bottom-left", label: "Bottom Left", Icon: ArrowDownLeft },
  { dir: "bottom", label: "Bottom", Icon: ArrowDown },
  { dir: "bottom-right", label: "Bottom Right", Icon: ArrowDownRight },
];

const TransitionGlyph: React.FC<{ glyph: AnimationGlyphType }> = ({ glyph }) => {
  switch (glyph) {
    case "none":
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4">
          <rect
            x="2"
            y="2"
            width="24"
            height="16"
            rx="2"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.4"
          />
          <line x1="6" y1="15" x2="22" y2="5" stroke="#a1a1aa" strokeWidth="1.5" />
        </svg>
      );
    case "fade":
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4">
          <rect x="2" y="2" width="24" height="16" rx="2" fill="#e4e4e7" fillOpacity="0.2" />
          <rect x="10" y="2" width="16" height="16" rx="2" fill="#e4e4e7" fillOpacity="0.65" />
        </svg>
      );
    case "reveal":
    case "wipe":
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4">
          <rect x="2" y="2" width="24" height="16" rx="2" fill="#27272a" stroke="currentColor" strokeOpacity="0.4" />
          <rect x="2" y="2" width="14" height="16" rx="1" fill="#d4d4d8" />
          <path d="M16 10h6m-2-2l2 2-2 2" stroke="#fafafa" strokeWidth="1.4" fill="none" />
        </svg>
      );
    case "fly":
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4">
          <rect x="11" y="3" width="15" height="14" rx="2" fill="#d4d4d8" />
          <path d="M3 10h7m-2-2l2 2-2 2" stroke="#a1a1aa" strokeWidth="1.5" fill="none" />
        </svg>
      );
    case "zoom":
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4">
          <rect x="3" y="2" width="22" height="16" rx="2" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeDasharray="2 2" />
          <rect x="8" y="5" width="12" height="10" rx="1.5" fill="#d4d4d8" />
        </svg>
      );
    case "rotate":
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4">
          <rect x="8" y="4" width="12" height="12" rx="2" fill="#d4d4d8" transform="rotate(-18 14 10)" />
        </svg>
      );
    case "expand":
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4">
          <rect x="5" y="3" width="18" height="14" rx="2" fill="#d4d4d8" fillOpacity="0.85" />
          <path d="M2 10h4m16 0h4" stroke="#a1a1aa" strokeWidth="1.4" />
        </svg>
      );
    case "bounce":
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4">
          <path d="M3 16 Q9 2 14 15 Q19 6 25 14" fill="none" stroke="#d4d4d8" strokeWidth="1.6" />
          <circle cx="25" cy="14" r="2" fill="#fafafa" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 28 20" className="w-6 h-4">
          <rect x="3" y="3" width="4" height="14" fill="#e4e4e7" />
          <rect x="9" y="3" width="4" height="14" fill="#d4d4d8" fillOpacity="0.7" />
          <rect x="15" y="3" width="4" height="14" fill="#a1a1aa" fillOpacity="0.5" />
          <rect x="21" y="3" width="4" height="14" fill="none" stroke="currentColor" strokeOpacity="0.4" />
        </svg>
      );
  }
};

export const DesignerAnimationPopup: React.FC<DesignerAnimationPopupProps> = ({
  template,
  activeStoryboard,
  selectedElement,
  onClose,
  onStoryboardChange,
  onUpsertSlotAnimation,
  onDeleteSlotAnimation,
}) => {
  const [activeSlot, setActiveSlot] = useState<1 | 2 | 3>(1);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== "undefined" ? Math.max(24, Math.round(window.innerWidth / 2 - 340)) : 240,
    y: 120,
  }));

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => ({
        x: Math.max(12, Math.min(window.innerWidth - 660, prev.x)),
        y: Math.max(60, Math.min(window.innerHeight - 360, prev.y)),
      }));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const elementAnims = selectedElement
    ? getElementStoryboardAnimations(template, selectedElement, activeStoryboard)
    : [];
  const slotAnim = elementAnims.find((a) => a.slot === activeSlot) || null;

  const currentType: AnimationTransitionType = slotAnim?.transition || "none";
  const currentDelay = slotAnim?.delay ?? 0;
  const currentDuration = slotAnim?.duration ?? 0.45;
  const currentEasing: AnimationEasingType = slotAnim?.easing || "cubic-out";
  const currentDir: AnimationDirection = slotAnim?.direction || "bottom";
  const currentAxis: CenterAxis = slotAnim?.centerAxis || "XY";
  const currentDistance = slotAnim?.distance ?? 140;
  const currentReverse = Boolean(slotAnim?.reverse);

  const applyPatch = (patch: Partial<OverlayStoryboardAnimation>) => {
    if (!selectedElement) return;
    onUpsertSlotAnimation(selectedElement.id, activeStoryboard, activeSlot, {
      transition: currentType === "none" ? "reveal" : currentType,
      delay: currentDelay,
      duration: currentDuration,
      easing: currentEasing,
      direction: currentDir,
      centerAxis: currentAxis,
      distance: currentDistance,
      reverse: currentReverse,
      ...patch,
    });
  };

  const startDragWindow = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, select, input")) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...pos };
    const onMove = (ev: PointerEvent) => {
      setPos({
        x: Math.max(8, Math.min(window.innerWidth - 400, orig.x + (ev.clientX - startX))),
        y: Math.max(52, Math.min(window.innerHeight - 200, orig.y + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div
      role="dialog"
      aria-label="Animations Menu"
      data-testid="designer-animation-popup"
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, width: "min(660px, calc(100vw - 24px))" }}
      className="fixed z-40 rounded-md border border-zinc-700 bg-[#121216]/98 text-zinc-100 shadow-2xl backdrop-blur-md overflow-hidden"
    >
      {/* Draggable Header */}
      <div
        onPointerDown={startDragWindow}
        className="flex items-center justify-between gap-2 border-b border-zinc-800 bg-[#18181e] px-2.5 py-1.5 cursor-move select-none"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <Sparkles className="w-3 h-3 text-zinc-300 shrink-0" />
          <span className="text-[11px] font-semibold truncate">
            Animations — {selectedElement ? selectedElement.name : "No Layer Selected"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Popup Storyboard"
            value={activeStoryboard}
            onChange={(e) => onStoryboardChange(e.target.value as StoryboardType)}
            className="h-6 rounded border border-zinc-700 bg-[#0d0d11] px-1.5 text-[10px] font-medium text-zinc-100"
          >
            <option value="TransitionIn">TransitionIn</option>
            <option value="TransitionOut">TransitionOut</option>
            <option value="DataChangeIn">DataChangeIn</option>
            <option value="DataChangeOut">DataChangeOut</option>
          </select>
          <button
            type="button"
            aria-label="Close Animations Popup"
            onClick={onClose}
            className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body: Slots 1/2/3 | 12-Effect Gallery + Extended Selector | Timing + Compass */}
      <div className="flex flex-col sm:flex-row gap-2.5 p-2.5">
        {/* Slots 1 / 2 / 3 */}
        <div className="flex sm:flex-col items-center gap-1 sm:border-r sm:border-zinc-800 sm:pr-2 shrink-0">
          <span className="text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
            Slots
          </span>
          {([1, 2, 3] as const).map((slotNum) => {
            const hasAnim = elementAnims.some((a) => a.slot === slotNum && a.transition !== "none");
            const isActive = activeSlot === slotNum;
            return (
              <button
                key={slotNum}
                type="button"
                aria-label={`Animation Slot ${slotNum}`}
                data-testid={`anim-popup-slot-${slotNum}`}
                onClick={() => setActiveSlot(slotNum)}
                className={`w-7 h-7 rounded font-mono text-[11px] font-bold border transition-colors ${
                  isActive
                    ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                    : hasAnim
                      ? "bg-zinc-800 border-zinc-500 text-zinc-100"
                      : "bg-[#0d0d11] border-zinc-800 text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {slotNum}
              </button>
            );
          })}
          {slotAnim && (
            <button
              type="button"
              aria-label="Delete Slot Animation"
              title="Remove this slot's animation"
              onClick={() =>
                selectedElement &&
                onDeleteSlotAnimation(selectedElement.id, activeStoryboard, activeSlot)
              }
              className="w-7 h-7 sm:mt-auto rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 flex items-center justify-center border border-zinc-800"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* 12-Effect Gallery + Full 39 GT Effects Dropdown */}
        <div className="flex-1 min-w-[220px] flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[10px] text-zinc-400">
            <span>Effects Gallery (12)</span>
            <span className="font-mono">
              Active: <strong className="text-zinc-100">{currentType}</strong>
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {ANIMATION_GALLERY_CATALOG.map((item) => {
              const selected = currentType === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!selectedElement}
                  onClick={() => {
                    if (item.id === "none") {
                      if (selectedElement) {
                        onDeleteSlotAnimation(selectedElement.id, activeStoryboard, activeSlot);
                      }
                      return;
                    }
                    applyPatch({ transition: item.id });
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 p-1 rounded border text-center transition-colors disabled:opacity-40 ${
                    selected
                      ? "bg-zinc-800 border-zinc-400 text-zinc-100"
                      : "bg-[#0d0d11] border-zinc-800 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                  }`}
                >
                  <TransitionGlyph glyph={item.glyph} />
                  <span className="text-[9.5px] leading-tight truncate w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
          <label className="flex items-center justify-between gap-2 text-[10px] text-zinc-400 pt-1 border-t border-zinc-800">
            <span>All GT Effects (39)</span>
            <select
              aria-label="All GT Animation Effects"
              disabled={!selectedElement}
              value={currentType}
              onChange={(e) => {
                const val = e.target.value as AnimationTransitionType;
                if (val === "none" && selectedElement) {
                  onDeleteSlotAnimation(selectedElement.id, activeStoryboard, activeSlot);
                } else {
                  applyPatch({ transition: val });
                }
              }}
              className="flex-1 h-6 rounded border border-zinc-700 bg-[#0d0d11] px-1.5 text-[10px] text-zinc-100"
            >
              {ANIMATION_TRANSITIONS.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Timing + Direction Compass */}
        <div className="flex items-start gap-2.5 sm:pl-2.5 sm:border-l sm:border-zinc-800 shrink-0">
          <div className="flex flex-col gap-1 w-36">
            <span className="text-[10px] font-semibold text-zinc-200">Timing</span>
            <label className="flex items-center justify-between gap-1 text-[10px] text-zinc-400">
              <span>Delay (s)</span>
              <input
                type="number"
                step={0.05}
                min={0}
                max={20}
                disabled={!selectedElement}
                value={currentDelay}
                onChange={(e) =>
                  applyPatch({ delay: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-14 h-5 px-1 rounded bg-[#0d0d11] border border-zinc-700 font-mono text-[10px] text-zinc-100"
              />
            </label>
            <label className="flex items-center justify-between gap-1 text-[10px] text-zinc-400">
              <span>Duration</span>
              <input
                type="number"
                step={0.05}
                min={0.05}
                max={20}
                disabled={!selectedElement}
                value={currentDuration}
                onChange={(e) =>
                  applyPatch({ duration: Math.max(0.05, Number(e.target.value) || 0.4) })
                }
                className="w-14 h-5 px-1 rounded bg-[#0d0d11] border border-zinc-700 font-mono text-[10px] text-zinc-100"
              />
            </label>
            <label className="flex items-center justify-between gap-1 text-[10px] text-zinc-400">
              <span>Style</span>
              <select
                aria-label="Popup Easing Style"
                disabled={!selectedElement}
                value={currentEasing}
                onChange={(e) =>
                  applyPatch({ easing: e.target.value as AnimationEasingType })
                }
                className="w-22 h-5 px-1 rounded bg-[#0d0d11] border border-zinc-700 text-[10px] text-zinc-100"
              >
                {ANIMATION_EASINGS.map((ease) => (
                  <option key={ease.id} value={ease.id}>
                    {ease.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-1 text-[10px] text-zinc-400">
              <span>Distance %</span>
              <input
                type="number"
                step={10}
                min={20}
                max={400}
                disabled={!selectedElement}
                value={currentDistance}
                onChange={(e) =>
                  applyPatch({ distance: Math.max(10, Number(e.target.value) || 140) })
                }
                className="w-14 h-5 px-1 rounded bg-[#0d0d11] border border-zinc-700 font-mono text-[10px] text-zinc-100"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[10px] text-zinc-300 pt-0.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!selectedElement}
                checked={currentReverse}
                onChange={(e) => applyPatch({ reverse: e.target.checked })}
                className="w-3 h-3 accent-zinc-200"
              />
              <span>Reverse</span>
            </label>
            {!slotAnim && selectedElement && (
              <button
                type="button"
                onClick={() => applyPatch({ transition: "reveal", delay: 0, duration: 0.45 })}
                className="mt-0.5 flex items-center justify-center gap-1 h-5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-600 text-[10px] font-medium"
              >
                <Plus className="w-3 h-3" />
                Enable Slot {activeSlot}
              </button>
            )}
          </div>

          <div className="flex flex-col gap-1 items-center">
            <span className="text-[10px] font-semibold text-zinc-200">Direction</span>
            <div className="grid grid-cols-3 gap-0.5 bg-[#0d0d11] p-1 rounded border border-zinc-800">
              {COMPASS_DIRECTIONS.map(({ dir, label, Icon }) => {
                const active = currentDir === dir;
                return (
                  <button
                    key={dir}
                    type="button"
                    aria-label={`Popup Direction ${label}`}
                    title={label}
                    disabled={!selectedElement}
                    onClick={() => applyPatch({ direction: dir })}
                    className={`w-5 h-5 rounded flex items-center justify-center transition-colors ${
                      active
                        ? "bg-zinc-100 text-zinc-950"
                        : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                  </button>
                );
              })}
            </div>
            {currentDir === "center" && (
              <div className="flex items-center gap-0.5">
                {(["X", "Y", "XY"] as const).map((ax) => (
                  <button
                    key={ax}
                    type="button"
                    disabled={!selectedElement}
                    onClick={() => applyPatch({ centerAxis: ax })}
                    className={`px-1 py-0 rounded text-[9px] font-mono ${
                      currentAxis === ax
                        ? "bg-zinc-100 text-zinc-950"
                        : "bg-zinc-800 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {ax}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
