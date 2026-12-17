import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  GripVertical,
  Layers,
  Palette,
  Play,
  PowerOff,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import type {
  AppLang,
  BroadcastState,
  OverlayControllerState,
  OverlayTemplate,
} from "../types";
import { I18N } from "../lib/i18n";
import { buildBindingContext } from "../lib/overlayEngine";
import {
  normalizeNetworkPort,
  resolveNetworkHost,
  type NetworkHostMode,
} from "../lib/outputFormatter";
import {
  clampSidebarWidthPx,
  loadPagePanelOrder,
  reorderPanelList,
  savePagePanelOrder,
} from "../lib/panelLayout";
import { OverlayStagePreview } from "./OverlayElementView";

interface OverlayControllerProps {
  lang: AppLang;
  broadcastState: BroadcastState;
  templates: OverlayTemplate[];
  controller: OverlayControllerState;
  networkRunning: boolean;
  networkPort: number;
  networkLanIps: string[];
  networkAllowLan?: boolean;
  networkHostMode?: NetworkHostMode;
  onChangeController: (next: OverlayControllerState) => void;
  onSyncOcrNow: () => void;
  onOpenInDesigner: (templateId: string) => void;
}

type InputFilterCategory =
  | "all"
  | "live"
  | "scoreboard"
  | "scorebug"
  | "lower-third"
  | "timing";

const SPLIT_STORAGE_KEY = "keyscore_controller_split_pct";
const SIDEBAR_STORAGE_KEY = "keyscore_controller_sidebar_px";
const WORKSPACE_ORDER_KEY = "keyscore_controller_workspace_order";
const DEFAULT_SPLIT_PCT = 46;
const MIN_SPLIT_PCT = 24;
const MAX_SPLIT_PCT = 72;
const DEFAULT_SIDEBAR_PX = 310;

function clampSplitPct(pct: number): number {
  return Math.min(MAX_SPLIT_PCT, Math.max(MIN_SPLIT_PCT, pct));
}

export function OverlayController({
  lang,
  broadcastState,
  templates,
  controller,
  networkRunning,
  networkPort,
  networkLanIps,
  networkAllowLan = true,
  networkHostMode = "ip",
  onChangeController,
  onSyncOcrNow,
  onOpenInDesigner,
}: OverlayControllerProps) {
  const t = I18N[lang];
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<InputFilterCategory>("all");
  const [assignTargetSlot, setAssignTargetSlot] = useState<number>(1);
  const [syncFlash, setSyncFlash] = useState(false);

  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );
  const [monitorSplitPct, setMonitorSplitPct] = useState<number>(() => {
    if (typeof window === "undefined") return DEFAULT_SPLIT_PCT;
    const saved = Number(window.localStorage.getItem(SPLIT_STORAGE_KEY));
    return Number.isFinite(saved) && saved > 0
      ? clampSplitPct(saved)
      : DEFAULT_SPLIT_PCT;
  });
  const [sidebarWidthPx, setSidebarWidthPx] = useState<number>(() => {
    if (typeof window === "undefined") return DEFAULT_SIDEBAR_PX;
    const saved = Number(window.localStorage.getItem(SIDEBAR_STORAGE_KEY));
    return Number.isFinite(saved) && saved > 0
      ? clampSidebarWidthPx(saved, 240, 520)
      : DEFAULT_SIDEBAR_PX;
  });
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isDraggingSidebar, setIsDraggingSidebar] = useState(false);

  const [panelOrder, setPanelOrder] = useState<string[]>(() =>
    loadPagePanelOrder("controller")
  );
  const [draggingOuterPanel, setDraggingOuterPanel] = useState<string | null>(null);
  const [dragOverOuterPanel, setDragOverOuterPanel] = useState<string | null>(null);

  const [workspaceOrder, setWorkspaceOrder] = useState<string[]>(() => {
    if (typeof window === "undefined") return ["monitors", "dock"];
    try {
      const raw = window.localStorage.getItem(WORKSPACE_ORDER_KEY);
      if (!raw) return ["monitors", "dock"];
      const parsed = JSON.parse(raw);
      if (
        Array.isArray(parsed) &&
        parsed.includes("monitors") &&
        parsed.includes("dock")
      ) {
        return parsed.slice(0, 2);
      }
    } catch {
      // ignore invalid saved state
    }
    return ["monitors", "dock"];
  });
  const [draggingInnerPanel, setDraggingInnerPanel] = useState<string | null>(null);
  const [dragOverInnerPanel, setDragOverInnerPanel] = useState<string | null>(null);

  const layoutContainerRef = useRef<HTMLDivElement>(null);
  const splitContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      SPLIT_STORAGE_KEY,
      String(Math.round(monitorSplitPct * 10) / 10)
    );
  }, [monitorSplitPct]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarWidthPx));
  }, [sidebarWidthPx]);

  useEffect(() => {
    savePagePanelOrder("controller", panelOrder);
  }, [panelOrder]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(WORKSPACE_ORDER_KEY, JSON.stringify(workspaceOrder));
  }, [workspaceOrder]);

  useEffect(() => {
    if (!isDraggingSplit) return;

    const handlePointerMove = (e: PointerEvent) => {
      const box = splitContainerRef.current?.getBoundingClientRect();
      if (!box || box.height <= 0) return;
      const pct =
        workspaceOrder[0] === "dock"
          ? ((box.bottom - e.clientY) / box.height) * 100
          : ((e.clientY - box.top) / box.height) * 100;
      setMonitorSplitPct(clampSplitPct(pct));
    };

    const handlePointerUp = () => {
      setIsDraggingSplit(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [isDraggingSplit, workspaceOrder]);

  useEffect(() => {
    if (!isDraggingSidebar) return;

    const slotsOnRight = panelOrder[0] !== "slots";
    const handlePointerMove = (e: PointerEvent) => {
      const box = layoutContainerRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0) return;
      const maxAllow = Math.min(520, Math.max(280, box.width - 360));
      const rawWidth = slotsOnRight ? box.right - e.clientX : e.clientX - box.left;
      setSidebarWidthPx(clampSidebarWidthPx(rawWidth, 240, maxAllow));
    };

    const handlePointerUp = () => {
      setIsDraggingSidebar(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [isDraggingSidebar, panelOrder]);

  const activePort = normalizeNetworkPort(networkPort, 1024);
  const activeHost = resolveNetworkHost({
    hostMode: networkHostMode,
    allowLan: networkAllowLan,
    lanIps: networkLanIps,
  });
  const sessionSlug = encodeURIComponent(
    controller.sessionId || broadcastState.sessionId || "live"
  );
  const webOutUrl = `http://${activeHost}:${activePort}/overlay-out?session=${sessionSlug}`;

  const tplById = useMemo(() => {
    const map = new Map<string, OverlayTemplate>();
    for (const tpl of templates) map.set(tpl.id, tpl);
    return map;
  }, [templates]);

  const previewTemplate =
    (controller.previewTemplateId && tplById.get(controller.previewTemplateId)) ||
    templates[0] ||
    null;

  const previewInputNumber = previewTemplate
    ? templates.findIndex((item) => item.id === previewTemplate.id) + 1
    : 0;

  const liveTemplateIds = useMemo(() => {
    const set = new Set<string>();
    for (const slot of controller.slots) {
      if (slot.isLive && slot.templateId) set.add(slot.templateId);
    }
    return set;
  }, [controller.slots]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((item) => {
      if (activeCategory === "live" && !liveTemplateIds.has(item.id)) return false;
      if (activeCategory === "scoreboard" && item.category !== "scoreboard") return false;
      if (activeCategory === "scorebug" && item.category !== "scorebug") return false;
      if (activeCategory === "lower-third" && item.category !== "lower-third") return false;
      if (
        activeCategory === "timing" &&
        item.category !== "timing" &&
        item.category !== "ticker"
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sport.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [templates, searchQuery, activeCategory, liveTemplateIds]);

  const liveSlots = useMemo(
    () => controller.slots.filter((s) => s.templateId && tplById.has(s.templateId)),
    [controller.slots, tplById]
  );
  const activeLiveCount = liveSlots.filter((s) => s.isLive).length;
  const primaryLiveSlot = liveSlots.find((s) => s.isLive) || null;
  const primaryLiveTemplate =
    primaryLiveSlot && primaryLiveSlot.templateId
      ? tplById.get(primaryLiveSlot.templateId) || null
      : null;

  const previewLiveSlot = useMemo(() => {
    if (!previewTemplate) return null;
    const targetSlot = controller.slots.find((s) => s.slotIndex === assignTargetSlot);
    if (targetSlot?.templateId === previewTemplate.id && targetSlot.isLive) {
      return targetSlot;
    }
    return (
      controller.slots.find((s) => s.templateId === previewTemplate.id && s.isLive) ||
      null
    );
  }, [controller.slots, previewTemplate, assignTargetSlot]);

  const isPreviewLive = Boolean(previewLiveSlot);

  const liveContext = useMemo(
    () => buildBindingContext(broadcastState, controller.manualOverrides),
    [broadcastState, controller.manualOverrides]
  );

  const handleCopyWebOut = async (urlToCopy: string) => {
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSelectPreview = (templateId: string, phase: "in" | "out" = "in") => {
    onChangeController({
      ...controller,
      previewTemplateId: templateId,
      previewPhase: phase,
      updatedAt: Date.now(),
    });
  };

  const handleAssignTemplateToSlot = (slotIndex: number, templateId: string | null) => {
    const tpl = templateId ? tplById.get(templateId) : null;
    onChangeController({
      ...controller,
      slots: controller.slots.map((s) =>
        s.slotIndex === slotIndex
          ? {
              ...s,
              templateId,
              label: tpl ? tpl.name : `Overlay ${slotIndex}`,
              lastTriggeredAt: Date.now(),
            }
          : s
      ),
      updatedAt: Date.now(),
    });
  };

  const handleToggleSlotLive = (slotIndex: number) => {
    const targetSlot = controller.slots.find((s) => s.slotIndex === slotIndex);
    if (!targetSlot) return;

    if (!targetSlot.templateId && previewTemplate) {
      onChangeController({
        ...controller,
        slots: controller.slots.map((s) =>
          s.slotIndex === slotIndex
            ? {
                ...s,
                templateId: previewTemplate.id,
                label: previewTemplate.name,
                isLive: true,
                lastTriggeredAt: Date.now(),
              }
            : s
        ),
        updatedAt: Date.now(),
      });
      return;
    }

    const nextLive = !targetSlot.isLive;
    onChangeController({
      ...controller,
      ...(previewTemplate && targetSlot.templateId === previewTemplate.id
        ? { previewPhase: nextLive ? "in" : "out" }
        : {}),
      slots: controller.slots.map((s) =>
        s.slotIndex === slotIndex
          ? { ...s, isLive: nextLive, lastTriggeredAt: Date.now() }
          : s
      ),
      updatedAt: Date.now(),
    });
  };

  const handleToggleTemplateOnSlot = (templateId: string, slotIndex: number) => {
    const tpl = tplById.get(templateId);
    if (!tpl) return;
    const slot = controller.slots.find((s) => s.slotIndex === slotIndex);
    const sameTemplateAlreadyLive = slot?.templateId === templateId && slot.isLive;
    const nextLive = !sameTemplateAlreadyLive;
    onChangeController({
      ...controller,
      ...(previewTemplate?.id === templateId
        ? { previewPhase: nextLive ? "in" : "out" }
        : {}),
      slots: controller.slots.map((s) =>
        s.slotIndex === slotIndex
          ? {
              ...s,
              templateId,
              label: tpl.name,
              isLive: nextLive,
              lastTriggeredAt: Date.now(),
            }
          : s
      ),
      updatedAt: Date.now(),
    });
  };

  const handleSendTemplateToOverlay = (
    tpl: OverlayTemplate,
    forceSlotIndex?: number
  ) => {
    const existingSlot = controller.slots.find((s) => s.templateId === tpl.id);
    const targetIdx =
      forceSlotIndex ?? (existingSlot ? existingSlot.slotIndex : assignTargetSlot);
    onChangeController({
      ...controller,
      previewTemplateId: tpl.id,
      previewPhase: "in",
      slots: controller.slots.map((s) =>
        s.slotIndex === targetIdx
          ? {
              ...s,
              templateId: tpl.id,
              label: tpl.name,
              isLive: true,
              lastTriggeredAt: Date.now(),
            }
          : s
      ),
      updatedAt: Date.now(),
    });
  };

  const handleTogglePreviewOverlay = () => {
    if (!previewTemplate) return;
    if (isPreviewLive) {
      const now = Date.now();
      onChangeController({
        ...controller,
        previewTemplateId: previewTemplate.id,
        previewPhase: "out",
        slots: controller.slots.map((s) =>
          s.templateId === previewTemplate.id && s.isLive
            ? { ...s, isLive: false, lastTriggeredAt: now }
            : s
        ),
        updatedAt: now,
      });
      return;
    }
    handleSendTemplateToOverlay(previewTemplate);
  };

  const handleRestartLiveAnimations = () => {
    const now = Date.now();
    onChangeController({
      ...controller,
      slots: controller.slots.map((s) =>
        s.isLive ? { ...s, lastTriggeredAt: now } : s
      ),
      updatedAt: now,
    });
  };

  const handleAllOut = () => {
    onChangeController({
      ...controller,
      previewPhase: "out",
      slots: controller.slots.map((s) => ({ ...s, isLive: false })),
      updatedAt: Date.now(),
    });
  };

  const triggerSyncNow = () => {
    onSyncOcrNow();
    setSyncFlash(true);
    setTimeout(() => setSyncFlash(false), 1400);
  };

  const handleOuterDrop = (targetId: string) => {
    if (draggingOuterPanel && draggingOuterPanel !== targetId) {
      setPanelOrder((prev) => reorderPanelList(prev, draggingOuterPanel, targetId));
    }
    setDraggingOuterPanel(null);
    setDragOverOuterPanel(null);
  };

  const handleInnerDrop = (targetId: string) => {
    if (draggingInnerPanel && draggingInnerPanel !== targetId) {
      setWorkspaceOrder((prev) => reorderPanelList(prev, draggingInnerPanel, targetId));
    }
    setDraggingInnerPanel(null);
    setDragOverInnerPanel(null);
  };

  const slotsOnRight = panelOrder[0] !== "slots";

  const slotsDragOver =
    dragOverOuterPanel === "slots" &&
    draggingOuterPanel !== null &&
    draggingOuterPanel !== "slots";
  const workspaceDragOver =
    dragOverOuterPanel === "workspace" &&
    draggingOuterPanel !== null &&
    draggingOuterPanel !== "workspace";

  const monitorsDragOver =
    dragOverInnerPanel === "monitors" &&
    draggingInnerPanel !== null &&
    draggingInnerPanel !== "monitors";
  const dockDragOver =
    dragOverInnerPanel === "dock" &&
    draggingInnerPanel !== null &&
    draggingInnerPanel !== "dock";

  const monitorsFirst = workspaceOrder[0] !== "dock";

  return (
    <div
      data-testid="overlay-controller-root"
      className="flex flex-1 flex-col min-h-0 bg-[#0b101b] text-slate-100 select-none overflow-hidden text-[10px]"
    >
      {/* Compact Top Toolbar */}
      <div
        data-testid="controller-webout-bar"
        className="flex shrink-0 flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 border-b border-slate-800/90 bg-[#111927] px-2 py-1"
      >
        <div className="flex flex-wrap items-center gap-1 w-full sm:w-auto sm:flex-1 min-w-0">
          <div className="inline-flex items-center gap-1 rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-200 shrink-0">
            <Radio className="h-2.5 w-2.5 text-sky-400 shrink-0" />
            <span className="hidden sm:inline">Web Out</span>
          </div>

          <input
            type="text"
            readOnly
            aria-label={t.ctrlWebOutUrlLabel}
            data-testid="controller-webout-url-input"
            value={webOutUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-[120px] sm:min-w-[180px] max-w-full sm:max-w-[380px] flex-1 rounded border border-slate-700/80 bg-[#0a0f1a] px-1.5 py-0.5 font-mono text-[10px] text-sky-100 focus:outline-none focus:border-sky-500"
          />

          <button
            type="button"
            data-testid="controller-copy-webout-btn"
            onClick={() => handleCopyWebOut(webOutUrl)}
            className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-[#172235] px-2 py-0.5 text-[10px] font-medium text-slate-100 hover:bg-[#1e2c44] whitespace-nowrap shrink-0"
          >
            {copiedUrl ? (
              <Check className="h-2.5 w-2.5 text-emerald-400" />
            ) : (
              <Copy className="h-2.5 w-2.5 text-sky-400" />
            )}
            <span>{copiedUrl ? t.copied : t.copyUrl}</span>
          </button>

          <a
            href={webOutUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-[#172235] px-2 py-0.5 text-[10px] font-medium text-slate-100 hover:bg-[#1e2c44] whitespace-nowrap shrink-0"
          >
            <ExternalLink className="h-2.5 w-2.5 text-sky-400" />
            <span>Open Web Out</span>
          </a>

          <span
            data-testid="controller-webout-port-badge"
            className={`hidden xl:inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] whitespace-nowrap ${
              networkRunning
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                : "border-slate-700 bg-slate-900 text-slate-400"
            }`}
            title="Local network server host and port from Output Data"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                networkRunning ? "bg-emerald-400" : "bg-slate-500"
              }`}
            />
            LAN :{activePort}
          </span>
        </div>

        {/* Center Live Status Pill + Right Quick Actions */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleRestartLiveAnimations}
            title="Replay IN transition on active overlays"
            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[9.5px] font-semibold tracking-wide transition-colors whitespace-nowrap ${
              activeLiveCount > 0
                ? "border-emerald-400/70 bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                : "border-slate-700/80 bg-[#172235] text-slate-300 hover:bg-[#1e2c44]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                activeLiveCount > 0 ? "bg-slate-950 animate-pulse" : "bg-slate-500"
              }`}
            />
            <span>
              {activeLiveCount > 0 ? `ON AIR · ${activeLiveCount} LIVE` : "WEB OUT STANDBY"}
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-1">
            <select
              aria-label="Target Overlay Slot"
              value={assignTargetSlot}
              onChange={(e) => setAssignTargetSlot(Number(e.target.value))}
              className="rounded border border-slate-700/80 bg-[#151f31] px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-100"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  Target Ovl {n}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={triggerSyncNow}
              className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-[#172235] px-2 py-0.5 text-[10px] font-medium text-slate-100 hover:bg-[#1e2c44] whitespace-nowrap"
            >
              <RefreshCw
                className={`h-2.5 w-2.5 ${syncFlash ? "animate-spin text-sky-300" : "text-sky-400"}`}
              />
              <span>{syncFlash ? "Synced" : "Sync OCR"}</span>
            </button>

            <button
              type="button"
              data-testid="controller-all-out-btn"
              onClick={handleAllOut}
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[9.5px] font-medium whitespace-nowrap ${
                activeLiveCount > 0
                  ? "border-rose-500/60 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30"
                  : "border-slate-700/80 bg-[#172235] text-slate-400 hover:bg-[#1e2c44]"
              }`}
            >
              <PowerOff className="h-2.5 w-2.5" />
              <span>All Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Layout: Full-Height Left Overlay Slots & OCR + Vertical Resizer + Right Dynamic Monitors/Dock Workspace */}
      <div
        ref={layoutContainerRef}
        className="flex flex-1 min-h-0 flex-col lg:flex-row overflow-y-auto lg:overflow-hidden"
      >
        {/* PANEL 1: Full-Height Overlay Slots & OCR Sidebar (Left by default, draggable to Right) */}
        <aside
          data-testid="controller-slots-sidebar"
          data-panel-id="slots"
          style={isDesktop ? { width: `${sidebarWidthPx}px` } : undefined}
          onDragOver={(e) => {
            if (!draggingOuterPanel) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            setDragOverOuterPanel("slots");
          }}
          onDrop={(e) => {
            if (!draggingOuterPanel) return;
            e.preventDefault();
            handleOuterDrop("slots");
          }}
          className={`flex shrink-0 flex-col min-h-[260px] lg:min-h-0 border-b lg:border-b-0 border-slate-800/90 bg-[#0f1726] transition-shadow ${
            slotsOnRight ? "lg:order-3" : "lg:order-1"
          } ${draggingOuterPanel === "slots" ? "opacity-60" : ""} ${
            slotsDragOver ? "ring-2 ring-inset ring-sky-400/80" : ""
          }`}
        >
          <div
            draggable
            data-testid="panel-drag-handle-slots"
            aria-label="Drag handle for Overlay Slots & OCR panel"
            title="Drag to swap Overlay Slots & OCR side (Left / Right)"
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              try {
                e.dataTransfer.setData("text/plain", "slots");
              } catch {
                // ignore synthetic drag events
              }
              setDraggingOuterPanel("slots");
            }}
            onDragEnd={() => {
              setDraggingOuterPanel(null);
              setDragOverOuterPanel(null);
            }}
            className="flex h-6 shrink-0 items-center justify-between border-b border-slate-800/90 bg-[#141e30] px-2 text-[10px] font-medium text-slate-200 cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-1.5">
              <GripVertical className="h-3 w-3 text-sky-400/80 shrink-0" />
              <SlidersHorizontal className="h-3 w-3 text-sky-400 shrink-0" />
              <span>Overlay Slots &amp; OCR</span>
            </div>
            <span className="font-mono text-[9.5px] text-sky-300 tabular-nums">
              {activeLiveCount}/8 LIVE
            </span>
          </div>

          <div className="flex flex-1 min-h-0 flex-col gap-3 overflow-y-auto p-1.5">
            {/* 8 Overlay Channels Deck */}
            <section data-testid="controller-slots-grid" className="space-y-1.5">
              <div className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                <span>Overlay Channels (1 - 8)</span>
                <span className="font-mono text-sky-300/80">
                  Target: OVL {assignTargetSlot}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5">
                {controller.slots.map((slot) => {
                  const tpl = slot.templateId ? tplById.get(slot.templateId) : null;
                  return (
                    <div
                      key={slot.slotIndex}
                      data-testid={`overlay-slot-${slot.slotIndex}`}
                      className={`flex flex-col gap-1 rounded border p-1 transition-colors ${
                        slot.isLive
                          ? "border-emerald-400/70 bg-emerald-950/25"
                          : "border-slate-800 bg-[#151f31]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[9.5px] font-semibold text-slate-100 tabular-nums">
                          OVL {slot.slotIndex}
                        </span>
                        <button
                          type="button"
                          data-testid={`overlay-slot-trigger-${slot.slotIndex}`}
                          disabled={!tpl}
                          onClick={() => handleToggleSlotLive(slot.slotIndex)}
                          className={`rounded px-1.5 py-0.5 font-mono text-[8.5px] font-semibold leading-none transition-colors disabled:opacity-35 ${
                            slot.isLive
                              ? "bg-emerald-400 text-slate-950 hover:bg-emerald-300"
                              : "bg-[#1e2c44] text-slate-200 hover:bg-sky-500 hover:text-slate-950"
                          }`}
                        >
                          {slot.isLive ? "ON AIR" : "IN"}
                        </button>
                      </div>

                      <select
                        aria-label={`Overlay ${slot.slotIndex} Template`}
                        value={slot.templateId || ""}
                        onChange={(e) =>
                          handleAssignTemplateToSlot(
                            slot.slotIndex,
                            e.target.value || null
                          )
                        }
                        className="w-full rounded border border-slate-700/80 bg-[#0b101b] px-1 py-0.5 text-[9.5px] text-slate-200 focus:border-sky-500 focus:outline-none"
                      >
                        <option value="">-- Empty --</option>
                        {templates.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* OCR Live Sync & Manual Override Strip */}
            <section
              data-testid="controller-ocr-sync-panel"
              className="space-y-2 border-t border-slate-800/90 pt-2.5"
            >
              <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                OCR Live Sync &amp; Overrides
              </div>
              <div className="flex items-center justify-between gap-1.5">
                <label className="inline-flex cursor-pointer items-center gap-1 text-[9.5px] font-medium text-slate-200">
                  <input
                    type="checkbox"
                    data-testid="controller-auto-sync-checkbox"
                    checked={controller.autoSyncOcr}
                    onChange={(e) =>
                      onChangeController({
                        ...controller,
                        autoSyncOcr: e.target.checked,
                        updatedAt: Date.now(),
                      })
                    }
                    className="accent-sky-400"
                  />
                  <span>{t.ctrlAutoSyncLabel}</span>
                </label>

                <button
                  type="button"
                  data-testid="controller-sync-now-btn"
                  onClick={triggerSyncNow}
                  className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/20 px-1.5 py-0.5 text-[9.5px] font-medium text-sky-100 hover:bg-sky-500/30"
                >
                  <RefreshCw className={`h-2.5 w-2.5 ${syncFlash ? "animate-spin" : ""}`} />
                  <span>{syncFlash ? "Synced!" : "Sync OCR"}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { key: "homeName", label: "Home" },
                    { key: "awayName", label: "Away" },
                    { key: "homeScore", label: "H Score" },
                    { key: "awayScore", label: "A Score" },
                    { key: "clock", label: "Clock" },
                    { key: "period", label: "Period" },
                  ] as const
                ).map((field) => {
                  const overrideVal = controller.manualOverrides[field.key] || "";
                  return (
                    <div
                      key={field.key}
                      className="flex items-center gap-1 rounded border border-slate-800 bg-[#151f31] px-1 py-0.5"
                    >
                      <span className="shrink-0 text-[9px] font-medium text-slate-400">
                        {field.label}
                      </span>
                      <input
                        type="text"
                        aria-label={field.label}
                        value={overrideVal}
                        placeholder={broadcastState[field.key] || "—"}
                        onChange={(e) =>
                          onChangeController({
                            ...controller,
                            manualOverrides: {
                              ...controller.manualOverrides,
                              [field.key]: e.target.value,
                            },
                            updatedAt: Date.now(),
                          })
                        }
                        className="min-w-0 flex-1 rounded border border-slate-700/80 bg-[#0b101b] px-1 py-0.5 font-mono text-[9.5px] text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </aside>

        {/* DRAGGABLE VERTICAL SEPARATOR between Overlay Slots & OCR Sidebar and Workspace */}
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label="Resize Overlay Slots and OCR sidebar"
          aria-valuemin={240}
          aria-valuemax={520}
          aria-valuenow={sidebarWidthPx}
          data-testid="controller-sidebar-resizer"
          onPointerDown={(e) => {
            if (!isDesktop) return;
            e.preventDefault();
            setIsDraggingSidebar(true);
          }}
          onDoubleClick={() => setSidebarWidthPx(DEFAULT_SIDEBAR_PX)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              setSidebarWidthPx((w) =>
                clampSidebarWidthPx(slotsOnRight ? w + 16 : w - 16, 240, 520)
              );
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              setSidebarWidthPx((w) =>
                clampSidebarWidthPx(slotsOnRight ? w - 16 : w + 16, 240, 520)
              );
            }
          }}
          title="Drag left/right to resize Overlay Slots & OCR (double-click to reset)"
          className={`hidden lg:order-2 lg:flex w-2 shrink-0 cursor-col-resize items-center justify-center border-x border-slate-800/90 transition-colors ${
            isDraggingSidebar
              ? "bg-sky-500/30"
              : "bg-[#0e1523] hover:bg-[#172235]"
          }`}
        >
          <div
            className={`w-0.5 h-14 rounded-full transition-colors ${
              isDraggingSidebar ? "bg-sky-300" : "bg-slate-700"
            }`}
          />
        </div>

        {/* PANEL 2: Dynamic Right Workspace (Monitors Row + Horizontal Resizer + Dock) */}
        <div
          data-testid="controller-workspace-panel"
          data-panel-id="workspace"
          onDragOver={(e) => {
            if (!draggingOuterPanel) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            setDragOverOuterPanel("workspace");
          }}
          onDrop={(e) => {
            if (!draggingOuterPanel) return;
            e.preventDefault();
            handleOuterDrop("workspace");
          }}
          className={`flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden transition-shadow ${
            slotsOnRight ? "lg:order-1" : "lg:order-3"
          } ${draggingOuterPanel === "workspace" ? "opacity-60" : ""} ${
            workspaceDragOver ? "ring-2 ring-inset ring-sky-400/80" : ""
          }`}
        >
          {/* Thin workspace header strip for outer left/right panel swapping */}
          <div
            draggable
            data-testid="panel-drag-handle-workspace"
            aria-label="Drag handle for Monitors and Dock workspace panel"
            title="Drag to swap Monitors & Dock workspace with Overlay Slots sidebar"
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              try {
                e.dataTransfer.setData("text/plain", "workspace");
              } catch {
                // ignore synthetic drag events
              }
              setDraggingOuterPanel("workspace");
            }}
            onDragEnd={() => {
              setDraggingOuterPanel(null);
              setDragOverOuterPanel(null);
            }}
            className="flex h-5 shrink-0 items-center justify-between border-b border-slate-800/80 bg-[#0e1523] px-2 text-[9px] text-slate-400 cursor-grab active:cursor-grabbing"
          >
            <span className="inline-flex items-center gap-1 font-medium uppercase tracking-wider text-slate-300">
              <GripVertical className="h-2.5 w-2.5 text-sky-400/80" />
              <span>Monitors &amp; Dock Workspace</span>
            </span>
            <span className="font-mono text-[9px] text-slate-500">
              Monitors {Math.round(monitorSplitPct)}% · Sidebar {sidebarWidthPx}px
            </span>
          </div>

          <div
            ref={splitContainerRef}
            className="flex flex-1 flex-col min-h-0 overflow-y-auto lg:overflow-hidden"
          >
            {/* SUB-PANEL A: Dynamic Dual Monitors + Center Overlay Transition Deck (No T-Bar) */}
            <div
              data-testid="controller-monitors-pane"
              data-panel-id="monitors"
              style={isDesktop ? { height: `${monitorSplitPct}%` } : undefined}
              onDragOver={(e) => {
                if (!draggingInnerPanel) return;
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = "move";
                setDragOverInnerPanel("monitors");
              }}
              onDrop={(e) => {
                if (!draggingInnerPanel) return;
                e.preventDefault();
                e.stopPropagation();
                handleInnerDrop("monitors");
              }}
              className={`grid shrink-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_148px_minmax(0,1fr)] gap-1.5 bg-[#0b101b] p-1.5 min-h-[175px] transition-shadow ${
                monitorsFirst ? "order-1" : "order-3"
              } ${draggingInnerPanel === "monitors" ? "opacity-60" : ""} ${
                monitorsDragOver ? "ring-2 ring-inset ring-sky-400/80" : ""
              }`}
            >
              {/* LEFT MONITOR: PREVIEW */}
              <section
                data-testid="controller-preview-monitor"
                className="flex flex-col min-h-0 min-w-0 rounded border border-slate-800/90 bg-[#101827]"
              >
                <div className="flex h-5 shrink-0 items-center justify-between gap-1.5 border-b border-slate-800/90 bg-[#141f32] px-1.5 text-[10px] font-medium text-slate-100">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                    <span className="rounded bg-slate-800 px-1 font-mono text-[9px] text-sky-200 tabular-nums">
                      {previewInputNumber > 0 ? previewInputNumber : "—"}
                    </span>
                    <span className="truncate">
                      {previewTemplate ? previewTemplate.name : "Preview Monitor"}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      data-testid="controller-preview-in-btn"
                      onClick={() =>
                        previewTemplate && handleSelectPreview(previewTemplate.id, "in")
                      }
                      className={`rounded px-1 py-0.5 text-[9px] font-semibold leading-none ${
                        controller.previewPhase === "in"
                          ? "bg-sky-400 text-slate-950"
                          : "bg-slate-800 text-slate-400 hover:text-slate-100"
                      }`}
                    >
                      IN
                    </button>
                    <button
                      type="button"
                      data-testid="controller-preview-out-btn"
                      onClick={() =>
                        previewTemplate && handleSelectPreview(previewTemplate.id, "out")
                      }
                      className={`rounded px-1 py-0.5 text-[9px] font-semibold leading-none ${
                        controller.previewPhase === "out"
                          ? "bg-rose-400 text-slate-950"
                          : "bg-slate-800 text-slate-400 hover:text-slate-100"
                      }`}
                    >
                      OUT
                    </button>
                    {previewTemplate && (
                      <button
                        type="button"
                        title="Edit in Designer"
                        onClick={() => onOpenInDesigner(previewTemplate.id)}
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                      >
                        <Palette className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Dynamic Container-Query Stage Bezel */}
                <div
                  className="flex flex-1 min-h-[116px] min-w-0 items-center justify-center bg-[#080d16] p-0.5 overflow-hidden"
                  style={isDesktop ? { containerType: "size" } : undefined}
                >
                  <div
                    data-testid="controller-preview-stage"
                    className="relative shrink-0 overflow-hidden bg-[#0c1320] aspect-video w-full"
                    style={{
                      ...(isDesktop
                        ? {
                            width: "min(100cqw, calc(100cqh * 16 / 9))",
                            height: "min(100cqh, calc(100cqw * 9 / 16))",
                          }
                        : {}),
                      containerType: "inline-size",
                      backgroundImage:
                        "linear-gradient(45deg, #131d2f 25%, transparent 25%), linear-gradient(-45deg, #131d2f 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #131d2f 75%), linear-gradient(-45deg, transparent 75%, #131d2f 75%)",
                      backgroundSize: "16px 16px",
                    }}
                  >
                    {previewTemplate ? (
                      <OverlayStagePreview
                        template={previewTemplate}
                        broadcastState={broadcastState}
                        manualOverrides={controller.manualOverrides}
                        phase={controller.previewPhase}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[10px] text-slate-500">
                        Select an input below to preview
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex h-5 shrink-0 items-center justify-between border-t border-slate-800/90 bg-[#131d2e] px-1.5 text-[9.5px] text-slate-400">
                  <span className="font-medium text-amber-200">
                    PREVIEW · {controller.previewPhase.toUpperCase()}
                  </span>
                  <span className="font-mono text-slate-400 tabular-nums truncate">
                    {previewTemplate
                      ? `${previewTemplate.category} · ${previewTemplate.elements.length}L`
                      : "No source"}
                  </span>
                </div>
              </section>

              {/* CENTER COLUMN: Overlay 1..8 Deck + Center Transition In/Out Button + Digital Clock (T-Bar Removed) */}
              <div className="flex flex-col justify-between gap-1.5 min-h-0 overflow-y-auto rounded border border-slate-800/90 bg-[#111a2b] p-1.5">
                <div className="space-y-1.5">
                  <div
                    draggable
                    data-testid="panel-drag-handle-monitors"
                    aria-label="Drag handle for Monitors row"
                    title="Drag to swap Monitors row with Dock panel"
                    onDragStart={(e) => {
                      e.stopPropagation();
                      e.dataTransfer.effectAllowed = "move";
                      try {
                        e.dataTransfer.setData("text/plain", "monitors");
                      } catch {
                        // ignore synthetic drag events
                      }
                      setDraggingInnerPanel("monitors");
                    }}
                    onDragEnd={() => {
                      setDraggingInnerPanel(null);
                      setDragOverInnerPanel(null);
                    }}
                    className="flex items-center justify-center gap-1 rounded bg-[#162238] py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-wider text-sky-300 cursor-grab active:cursor-grabbing"
                  >
                    <GripVertical className="h-2.5 w-2.5 text-sky-400/80" />
                    <span>Overlay Deck</span>
                  </div>

                  <div
                    data-testid="controller-center-overlay-buttons"
                    className="grid grid-cols-4 lg:grid-cols-2 gap-1"
                  >
                    {controller.slots.map((slot) => {
                      const hasTpl = Boolean(
                        slot.templateId && tplById.has(slot.templateId)
                      );
                      return (
                        <button
                          key={slot.slotIndex}
                          type="button"
                          data-testid={`controller-center-overlay-${slot.slotIndex}`}
                          disabled={!hasTpl && !previewTemplate}
                          onClick={() => handleToggleSlotLive(slot.slotIndex)}
                          title={
                            slot.label
                              ? `Overlay ${slot.slotIndex}: ${slot.label}`
                              : `Assign & toggle Overlay ${slot.slotIndex}`
                          }
                          className={`rounded border py-1 px-1 font-mono text-[9.5px] font-medium whitespace-nowrap transition-colors disabled:opacity-35 ${
                            slot.isLive
                              ? "border-emerald-400 bg-emerald-400 text-slate-950 font-semibold hover:bg-emerald-300"
                              : hasTpl
                                ? "border-sky-500/40 bg-[#18253b] text-sky-100 hover:bg-[#1f304c]"
                                : "border-slate-800 bg-[#141e30] text-slate-400 hover:bg-[#1a2840]"
                          }`}
                        >
                          Ovl {slot.slotIndex}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Center Overlay Button: Transition In when OFF, Transition Out when ON */}
                <button
                  type="button"
                  data-testid="controller-take-live-btn"
                  disabled={!previewTemplate}
                  onClick={handleTogglePreviewOverlay}
                  title={
                    isPreviewLive
                      ? `Transition Out preview template from Overlay ${previewLiveSlot?.slotIndex}`
                      : `Transition In preview template to Overlay ${assignTargetSlot}`
                  }
                  className={`w-full rounded border py-1.5 px-1.5 text-[9.5px] font-semibold transition-colors disabled:opacity-35 whitespace-nowrap ${
                    isPreviewLive
                      ? "border-rose-400/80 bg-rose-500 text-white hover:bg-rose-400"
                      : "border-sky-400/80 bg-sky-400 text-slate-950 hover:bg-sky-300"
                  }`}
                >
                  {isPreviewLive
                    ? `Out · Ovl ${previewLiveSlot?.slotIndex}`
                    : `In · Overlay ${assignTargetSlot}`}
                </button>

                {/* Digital Broadcast Clock & Score Readout Box */}
                <div className="shrink-0 rounded border border-slate-800 bg-[#080d16] px-1 py-1 text-center font-mono">
                  <div className="text-[11px] font-semibold leading-tight tracking-tight text-sky-200 tabular-nums">
                    {liveContext.clock || "00:00"}
                  </div>
                  <div className="text-[8.5px] font-medium text-slate-400 tabular-nums">
                    {liveContext.homeScore || "0"}-{liveContext.awayScore || "0"} · P
                    {liveContext.period || "1"}
                  </div>
                </div>
              </div>

              {/* RIGHT MONITOR: PROGRAM / WEB OUT */}
              <section
                data-testid="controller-program-monitor"
                className="flex flex-col min-h-0 min-w-0 rounded border border-slate-800/90 bg-[#101827]"
              >
                <div className="flex h-5 shrink-0 items-center justify-between gap-1.5 border-b border-slate-800/90 bg-[#141f32] px-1.5 text-[9.5px] font-medium text-slate-100">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        activeLiveCount > 0
                          ? "bg-emerald-400 animate-pulse"
                          : "bg-slate-500"
                      }`}
                    />
                    <span className="truncate">
                      {primaryLiveTemplate
                        ? `Program · ${primaryLiveTemplate.name}`
                        : "Program · Web Out"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 font-mono text-[9px]">
                    <span
                      className={`rounded px-1 py-0.5 leading-none ${
                        activeLiveCount > 0
                          ? "bg-emerald-400 text-slate-950 font-semibold"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {activeLiveCount > 0 ? `ON AIR · ${activeLiveCount}` : "STANDBY"}
                    </span>
                    <a
                      href={webOutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open Transparent Web Out"
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {/* Dynamic Container-Query Stage Bezel */}
                <div
                  className="flex flex-1 min-h-[116px] min-w-0 items-center justify-center bg-[#080d16] p-0.5 overflow-hidden"
                  style={isDesktop ? { containerType: "size" } : undefined}
                >
                  <div
                    data-testid="controller-program-stage"
                    className="relative shrink-0 overflow-hidden bg-[#0c1320] aspect-video w-full"
                    style={{
                      ...(isDesktop
                        ? {
                            width: "min(100cqw, calc(100cqh * 16 / 9))",
                            height: "min(100cqh, calc(100cqw * 9 / 16))",
                          }
                        : {}),
                      containerType: "inline-size",
                      backgroundImage:
                        "linear-gradient(45deg, #131d2f 25%, transparent 25%), linear-gradient(-45deg, #131d2f 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #131d2f 75%), linear-gradient(-45deg, transparent 75%, #131d2f 75%)",
                      backgroundSize: "16px 16px",
                    }}
                  >
                    {liveSlots.map((slot) => {
                      const tpl = slot.templateId ? tplById.get(slot.templateId) : null;
                      if (!tpl) return null;
                      return (
                        <div key={`prog-slot-${slot.slotIndex}`} className="absolute inset-0">
                          <OverlayStagePreview
                            template={tpl}
                            broadcastState={broadcastState}
                            manualOverrides={controller.manualOverrides}
                            phase={slot.isLive ? "in" : "out"}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex h-5 shrink-0 items-center justify-between gap-1.5 border-t border-slate-800/90 bg-[#131d2e] px-1.5 text-[9.5px]">
                  <div className="flex items-center gap-1.5 min-w-0 font-mono text-slate-300 tabular-nums truncate">
                    <span className="truncate">
                      {liveContext.homeName || "HOME"} {liveContext.homeScore || "0"}-
                      {liveContext.awayScore || "0"} {liveContext.awayName || "AWAY"}
                    </span>
                    <span className="text-slate-600">|</span>
                    <span className="text-sky-200">{liveContext.clock || "00:00"}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleRestartLiveAnimations}
                      disabled={activeLiveCount === 0}
                      className="inline-flex items-center gap-0.5 rounded border border-slate-700/80 bg-[#18253b] px-1.5 py-0.5 text-[9px] font-medium text-slate-100 hover:bg-[#20304c] disabled:opacity-35 leading-none"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      <span>Replay</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleTogglePreviewOverlay}
                      disabled={!previewTemplate}
                      title={
                        isPreviewLive
                          ? `Transition Out from Overlay ${previewLiveSlot?.slotIndex}`
                          : `Transition In to Overlay ${assignTargetSlot}`
                      }
                      className={`inline-flex items-center justify-center rounded border px-1.5 py-0.5 disabled:opacity-35 leading-none ${
                        isPreviewLive
                          ? "border-rose-400/70 bg-rose-500 text-white hover:bg-rose-400"
                          : "border-slate-700/80 bg-[#18253b] text-slate-200 hover:bg-sky-400 hover:text-slate-950"
                      }`}
                    >
                      <Play className="h-2.5 w-2.5 fill-current" />
                    </button>
                  </div>
                </div>
              </section>
            </div>

            {/* DRAGGABLE HORIZONTAL SEPARATOR between Monitors and Dock */}
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="horizontal"
              aria-label="Resize monitors and dock"
              aria-valuemin={MIN_SPLIT_PCT}
              aria-valuemax={MAX_SPLIT_PCT}
              aria-valuenow={Math.round(monitorSplitPct)}
              data-testid="controller-split-resizer"
              onPointerDown={(e) => {
                if (!isDesktop) return;
                e.preventDefault();
                setIsDraggingSplit(true);
              }}
              onDoubleClick={() => setMonitorSplitPct(DEFAULT_SPLIT_PCT)}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setMonitorSplitPct((p) => clampSplitPct(p - 2));
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setMonitorSplitPct((p) => clampSplitPct(p + 2));
                }
              }}
              title="Drag up/down to resize Monitors & Dock (double-click to reset)"
              className={`hidden order-2 lg:flex h-2 shrink-0 cursor-row-resize items-center justify-center border-y border-slate-800/90 transition-colors ${
                isDraggingSplit
                  ? "bg-sky-500/30"
                  : "bg-[#0e1523] hover:bg-[#172235]"
              }`}
            >
              <div className="flex items-center gap-2">
                <div
                  className={`h-0.5 w-14 rounded-full transition-colors ${
                    isDraggingSplit ? "bg-sky-300" : "bg-slate-700"
                  }`}
                />
                {isDraggingSplit && (
                  <span className="font-mono text-[9px] font-medium text-sky-200 tabular-nums">
                    {Math.round(monitorSplitPct)}%
                  </span>
                )}
              </div>
            </div>

            {/* SUB-PANEL B: Dynamic Dock Input Cards Grid (All 8 Overlay Buttons in 2x4 Rows) */}
            <div
              data-testid="controller-dock-pane"
              data-panel-id="dock"
              onDragOver={(e) => {
                if (!draggingInnerPanel) return;
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = "move";
                setDragOverInnerPanel("dock");
              }}
              onDrop={(e) => {
                if (!draggingInnerPanel) return;
                e.preventDefault();
                e.stopPropagation();
                handleInnerDrop("dock");
              }}
              className={`flex flex-1 min-h-0 flex-col bg-[#0b101b] p-1.5 overflow-hidden transition-shadow ${
                monitorsFirst ? "order-3" : "order-1"
              } ${draggingInnerPanel === "dock" ? "opacity-60" : ""} ${
                dockDragOver ? "ring-2 ring-inset ring-sky-400/80" : ""
              }`}
            >
              <aside
                data-testid="controller-library-sidebar"
                className="flex flex-1 min-h-0 flex-col rounded border border-slate-800/90 bg-[#101827]"
              >
                {/* Category Filter Tabs Bar + Drag Handle */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-slate-800/90 bg-[#141f32] px-1.5 py-1">
                  <div className="flex flex-wrap items-center gap-1">
                    <span
                      draggable
                      data-testid="panel-drag-handle-dock"
                      aria-label="Drag handle for Dock panel"
                      title="Drag to swap Dock panel with Monitors row"
                      onDragStart={(e) => {
                        e.stopPropagation();
                        e.dataTransfer.effectAllowed = "move";
                        try {
                          e.dataTransfer.setData("text/plain", "dock");
                        } catch {
                          // ignore synthetic drag events
                        }
                        setDraggingInnerPanel("dock");
                      }}
                      onDragEnd={() => {
                        setDraggingInnerPanel(null);
                        setDragOverInnerPanel(null);
                      }}
                      className="inline-flex items-center rounded border border-slate-700/80 bg-[#18253b] px-1 py-0.5 text-sky-400 cursor-grab active:cursor-grabbing"
                    >
                      <GripVertical className="h-2.5 w-2.5" />
                    </span>

                    {(
                      [
                        { id: "all", label: `MAIN (${templates.length})` },
                        { id: "live", label: `LIVE (${liveTemplateIds.size})` },
                        { id: "scoreboard", label: "SCOREBOARD" },
                        { id: "scorebug", label: "SCOREBUG" },
                        { id: "lower-third", label: "LOWER THIRD" },
                        { id: "timing", label: "TIMING" },
                      ] as const
                    ).map((tab) => {
                      const active = activeCategory === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveCategory(tab.id)}
                          className={`rounded border px-1.5 py-0.5 text-[9.5px] font-medium tracking-wide transition-colors ${
                            active
                              ? "border-sky-400 bg-sky-400 text-slate-950 font-semibold"
                              : "border-slate-700/80 bg-[#18253b] text-slate-300 hover:bg-[#20304c] hover:text-white"
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative flex items-center">
                    <Search className="pointer-events-none absolute left-1.5 h-2.5 w-2.5 text-slate-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter..."
                      className="w-28 sm:w-36 rounded border border-slate-700/80 bg-[#0b101b] py-0.5 pl-5 pr-1.5 text-[10px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                {/* Compact Auto-Packing Input Cards Grid */}
                <div className="grid flex-1 min-h-0 grid-cols-[repeat(auto-fill,minmax(154px,1fr))] gap-1.5 overflow-y-auto p-1.5 content-start">
                  {filteredTemplates.map((tpl) => {
                    const inputNum = templates.findIndex((x) => x.id === tpl.id) + 1;
                    const isPreviewing = previewTemplate?.id === tpl.id;
                    const isLiveAnywhere = liveTemplateIds.has(tpl.id);

                    const headerClass = isLiveAnywhere
                      ? "bg-emerald-400 text-slate-950 font-semibold"
                      : isPreviewing
                        ? "bg-sky-500/25 text-sky-100"
                        : "bg-[#162238] text-slate-200";

                    return (
                      <div
                        key={tpl.id}
                        data-testid={`controller-tpl-card-${tpl.id}`}
                        className={`flex flex-col overflow-hidden rounded border bg-[#131d2e] ${
                          isLiveAnywhere
                            ? "border-emerald-400/80"
                            : isPreviewing
                              ? "border-sky-400/70"
                              : "border-slate-800"
                        }`}
                      >
                        {/* Input Header Bar */}
                        <div
                          onClick={() => handleSelectPreview(tpl.id, "in")}
                          className={`flex h-5 cursor-pointer items-center justify-between gap-1 px-1.5 text-[9.5px] font-medium ${headerClass}`}
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="font-mono tabular-nums opacity-75">
                              {inputNum}
                            </span>
                            <span className="truncate">{tpl.name}</span>
                          </div>
                          {(isLiveAnywhere || isPreviewing) && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                                isLiveAnywhere ? "bg-slate-950" : "bg-sky-300"
                              }`}
                            />
                          )}
                        </div>

                        {/* Compact 16:9 Live Thumbnail Stage */}
                        <div
                          onClick={() => handleSelectPreview(tpl.id, "in")}
                          className="relative aspect-video w-full cursor-pointer overflow-hidden bg-[#0b101b]"
                          style={{
                            backgroundImage:
                              "linear-gradient(45deg, #131d2f 25%, transparent 25%), linear-gradient(-45deg, #131d2f 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #131d2f 75%), linear-gradient(-45deg, transparent 75%, #131d2f 75%)",
                            backgroundSize: "12px 12px",
                          }}
                        >
                          <OverlayStagePreview
                            template={tpl}
                            broadcastState={broadcastState}
                            manualOverrides={controller.manualOverrides}
                            phase="in"
                          />
                        </div>

                        {/* Action Row: Preview + Send to Overlay + Designer Edit */}
                        <div className="grid grid-cols-[1fr_1fr_auto] border-t border-slate-800 bg-[#111927] text-[9.5px]">
                          <button
                            type="button"
                            onClick={() => handleSelectPreview(tpl.id, "in")}
                            className="border-r border-slate-800 py-0.5 font-medium text-slate-300 hover:bg-[#1a2740]"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendTemplateToOverlay(tpl)}
                            className="border-r border-slate-800 py-0.5 font-medium text-sky-200 hover:bg-sky-400 hover:text-slate-950"
                          >
                            Overlay {assignTargetSlot}
                          </button>
                          <button
                            type="button"
                            title="Edit in Designer"
                            onClick={() => onOpenInDesigner(tpl.id)}
                            className="px-1.5 py-0.5 text-slate-400 hover:bg-[#1a2740] hover:text-sky-300"
                          >
                            <Palette className="h-2.5 w-2.5" />
                          </button>
                        </div>

                        {/* Bottom 8 Overlay Buttons in 2 Horizontal Rows (Row 1: 1-4, Row 2: 5-8) */}
                        <div
                          data-testid={`controller-card-ovl-grid-${tpl.id}`}
                          className="flex flex-col gap-0.5 border-t border-slate-800 bg-[#0d1421] p-1"
                        >
                          {[
                            [1, 2, 3, 4],
                            [5, 6, 7, 8],
                          ].map((rowSlots, rowIdx) => (
                            <div
                              key={rowIdx}
                              data-testid={`controller-card-ovl-row-${rowIdx + 1}-${tpl.id}`}
                              className="grid grid-cols-4 gap-0.5"
                            >
                              {rowSlots.map((slotNum) => {
                                const slot = controller.slots.find(
                                  (s) => s.slotIndex === slotNum
                                );
                                const isTplLiveHere =
                                  slot?.templateId === tpl.id && slot.isLive;
                                const isTplAssignedHere = slot?.templateId === tpl.id;
                                return (
                                  <button
                                    key={slotNum}
                                    type="button"
                                    data-testid={`controller-card-${tpl.id}-ovl-${slotNum}`}
                                    onClick={() =>
                                      handleToggleTemplateOnSlot(tpl.id, slotNum)
                                    }
                                    title={`Toggle ${tpl.name} on Overlay ${slotNum}`}
                                    className={`rounded py-0.5 font-mono text-[9px] font-medium leading-none transition-colors ${
                                      isTplLiveHere
                                        ? "bg-emerald-400 text-slate-950 font-semibold"
                                        : isTplAssignedHere
                                          ? "bg-sky-500/35 text-sky-100"
                                          : "bg-[#182438] text-slate-300 hover:bg-[#22324d] hover:text-white"
                                    }`}
                                  >
                                    {slotNum}
                                  </button>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {filteredTemplates.length === 0 && (
                    <div className="col-span-full flex flex-col items-center justify-center py-6 text-[10.5px] text-slate-500">
                      <Layers className="mb-1.5 h-5 w-5 text-slate-600" />
                      <span>No inputs match the current filter.</span>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Bottom Broadcast Status Footer */}
      <footer className="flex h-6 shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-800/90 bg-[#0e1523] px-2 text-[9.5px] text-slate-400">
        <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
          <span className="font-medium text-sky-200">1920×1080p Transparent</span>
          <span>·</span>
          <span>{templates.length} Inputs</span>
          <span>·</span>
          <span className={activeLiveCount > 0 ? "text-emerald-300 font-medium" : ""}>
            {activeLiveCount} Overlay{activeLiveCount === 1 ? "" : "s"} Live
          </span>
          <span>·</span>
          <span>OCR Auto-Sync: {controller.autoSyncOcr ? "ON" : "OFF"}</span>
        </div>
        <div className="flex items-center gap-1.5 font-mono tabular-nums">
          <span>Monitors: {Math.round(monitorSplitPct)}%</span>
          <span>·</span>
          <span>LAN: {activeHost}:{activePort}</span>
          <span>·</span>
          <span>Session: {controller.sessionId || "live"}</span>
        </div>
      </footer>
    </div>
  );
}
