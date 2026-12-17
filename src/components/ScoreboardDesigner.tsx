import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  Bold,
  BringToFront,
  Brush,
  CaseSensitive,
  ChevronDown,
  ChevronUp,
  Circle,
  ClipboardPaste,
  Copy,
  Crop,
  Diamond,
  Eraser,
  Eye,
  EyeOff,
  FileDown,
  FilePlus,
  FileUp,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  GripVertical,
  Group,
  Hand,
  Hexagon,
  Highlighter,
  Image as ImageIcon,
  Indent,
  Italic,
  Layers,
  List,
  ListOrdered,
  Lock,
  Maximize2,
  MousePointer2,
  PaintBucket,
  Pause,
  Pencil,
  PenTool,
  Pipette,
  Play,
  Plus,
  Redo2,
  Repeat,
  RotateCcw,
  RotateCw,
  Save,
  Scaling,
  Scissors,
  ScrollText,
  Search,
  Send,
  SendToBack,
  Shapes,
  Sparkles,
  Spline,
  Square,
  Star,
  Strikethrough,
  Trash2,
  Triangle,
  Type,
  Underline,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  WrapText,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  AnimationDirection,
  AnimationEasingType,
  AnimationTransitionType,
  AppLang,
  BroadcastState,
  CenterAxis,
  DesignerTool,
  OverlayAnimationSpec,
  OverlayElement,
  OverlayElementType,
  OverlayStoryboardAnimation,
  OverlayTemplate,
  ShapePoint,
  SportType,
  StoryboardType,
} from "../types";
import { I18N } from "../lib/i18n";
import {
  ANIMATION_EASINGS,
  ANIMATION_GALLERY_CATALOG,
  ANIMATION_TRANSITIONS,
  DESIGNER_STYLE_PRESETS,
  alignElementOnStage,
  applyStylePresetToElement,
  buildBindingContext,
  createOverlayElement,
  cropBoundsToEdges,
  cropEdgesToBounds,
  dockElementOnStage,
  getDefaultShapePoints,
  getElementStoryboardAnimations,
  getTemplateTimelineLength,
  isShapeEditableType,
  isTextLikeElementType,
  nextAnimId,
  normalizeElementCrop,
  normalizeRotationDeg,
  parseImportedTemplateJson,
  renameOverlayElement,
  reorderElementStep,
  reorderOverlayElements,
} from "../lib/overlayEngine";
import {
  deleteKeyframeById,
  evaluateKeyframesForElement,
  moveKeyframeTime,
  updateKeyframeEasing,
  upsertKeyframeAtTime,
  type DraftKeyframePose,
  type KeyframedPose,
} from "../lib/keyframeEngine";
import { generateAutoAnimationsForTemplate } from "../lib/autoAnimator";
import {
  loadPagePanelOrder,
  reorderPanelList,
  savePagePanelOrder,
} from "../lib/panelLayout";
import { OverlayElementRenderer } from "./OverlayElementView";
import { DesignerAnimationPopup } from "./DesignerAnimationPopup";
import { DesignerTimelineDock } from "./DesignerTimelineDock";
import { DesignerColorModal } from "./DesignerColorModal";
import { DesignerGradientModal } from "./DesignerGradientModal";

type RibbonTab = "home" | "styles" | "format" | "effects" | "animations" | "data";

interface ScoreboardDesignerProps {
  lang: AppLang;
  sport: SportType;
  broadcastState: BroadcastState;
  templates: OverlayTemplate[];
  activeTemplateId: string;
  onSelectTemplate: (id: string) => void;
  onSaveTemplate: (template: OverlayTemplate) => void;
  onSaveAsTemplate: (template: OverlayTemplate, newName: string) => OverlayTemplate;
  onDeleteTemplate: (id: string) => void;
  onSendToController: (templateId: string) => void;
}

const DIRECTION_GRID: { id: AnimationDirection; icon: typeof ArrowUp; title: string }[] = [
  { id: "top-left", icon: ArrowUpLeft, title: "Top Left" },
  { id: "top", icon: ArrowUp, title: "Top" },
  { id: "top-right", icon: ArrowUpRight, title: "Top Right" },
  { id: "left", icon: ArrowLeft, title: "Left" },
  { id: "center", icon: Circle, title: "Center" },
  { id: "right", icon: ArrowRight, title: "Right" },
  { id: "bottom-left", icon: ArrowDownLeft, title: "Bottom Left" },
  { id: "bottom", icon: ArrowDown, title: "Bottom" },
  { id: "bottom-right", icon: ArrowDownRight, title: "Bottom Right" },
];

const OCR_BINDING_TOKENS = [
  { key: "homeScore", label: "Home Score" },
  { key: "awayScore", label: "Away Score" },
  { key: "clock", label: "Game Clock" },
  { key: "shotClock", label: "Shot Clock" },
  { key: "period", label: "Period" },
  { key: "homeName", label: "Home Name" },
  { key: "awayName", label: "Away Name" },
  { key: "homeCode", label: "Home Code" },
  { key: "awayCode", label: "Away Code" },
  { key: "homeFouls", label: "Home Fouls" },
  { key: "awayFouls", label: "Away Fouls" },
];

const HEXAGON_POINTS: ShapePoint[] = [
  { x: 25, y: 0 },
  { x: 75, y: 0 },
  { x: 100, y: 50 },
  { x: 75, y: 100 },
  { x: 25, y: 100 },
  { x: 0, y: 50 },
];

const STAR_POINTS: ShapePoint[] = [
  { x: 50, y: 0 },
  { x: 61, y: 35 },
  { x: 98, y: 35 },
  { x: 68, y: 57 },
  { x: 79, y: 92 },
  { x: 50, y: 70 },
  { x: 21, y: 92 },
  { x: 32, y: 57 },
  { x: 2, y: 35 },
  { x: 39, y: 35 },
];

const WEDGE_SKEW_POINTS: ShapePoint[] = [
  { x: 8, y: 0 },
  { x: 100, y: 0 },
  { x: 92, y: 100 },
  { x: 0, y: 100 },
];

function TickerToolIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className}>
      <rect x="2" y="6" width="20" height="12" rx="1.5" />
      <path d="M5 12h7" strokeLinecap="round" />
      <path d="M14.5 9.5L17 12l-2.5 2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 9.5L20 12l-2 2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DropShadowToolIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <rect x="8" y="8" width="12" height="12" rx="1" fill="currentColor" fillOpacity="0.28" strokeDasharray="2 2" />
      <rect x="4" y="4" width="12" height="12" rx="1" fill="none" />
    </svg>
  );
}

function TransparencyToolIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <rect x="4" y="4" width="16" height="16" rx="1.5" />
      <rect x="5" y="5" width="4.5" height="4.5" fill="currentColor" stroke="none" />
      <rect x="14" y="5" width="4.5" height="4.5" fill="currentColor" stroke="none" fillOpacity="0.45" />
      <rect x="9.5" y="9.5" width="4.5" height="4.5" fill="currentColor" stroke="none" fillOpacity="0.7" />
      <rect x="5" y="14" width="4.5" height="4.5" fill="currentColor" stroke="none" fillOpacity="0.55" />
      <rect x="14" y="14" width="4.5" height="4.5" fill="currentColor" stroke="none" fillOpacity="0.2" />
    </svg>
  );
}

const FONT_FAMILY_OPTIONS: { label: string; value: string }[] = [
  { label: "Barlow Condensed", value: "'Barlow Condensed', 'Oswald', system-ui, sans-serif" },
  { label: "Plus Jakarta Sans", value: "'Plus Jakarta Sans', system-ui, sans-serif" },
  { label: "Oswald", value: "Oswald, sans-serif" },
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Segoe UI", value: "'Segoe UI', Tahoma, sans-serif" },
  { label: "Calibri", value: "Calibri, 'Trebuchet MS', sans-serif" },
  { label: "Georgia (Serif)", value: "Georgia, serif" },
  { label: "Times New Roman", value: "'Times New Roman', Times, serif" },
  { label: "Verdana", value: "Verdana, Geneva, sans-serif" },
  { label: "Impact", value: "Impact, Charcoal, sans-serif" },
  { label: "JetBrains Mono", value: "'JetBrains Mono', monospace" },
  { label: "Courier New", value: "'Courier New', monospace" },
];

const TOOL_HINTS: Record<DesignerTool, string> = {
  pick: "Pick Tool: Click to select, drag to move, or use green corner handles to resize.",
  shape: "Shape Tool: Drag blue polygon nodes to reshape corners, or click + Add Vertex.",
  crop: "Crop Tool: Drag a rectangle across the canvas to crop/trim the selected layer bounds.",
  zoom: "Zoom Tool: Click canvas to zoom in (+15%), Shift/Alt+Click to zoom out (-15%).",
  pan: "Pan Tool: Drag anywhere on the canvas viewport to pan around when zoomed in.",
  pen: "Freehand / Pen Line Tool: Drag from point A to B on canvas to draw a vector line or angled bar.",
  brush: "Artistic Media / Stroke Tool: Click an element to apply stroke & glow, or drag to draw an accent bar.",
  rect: "Rectangle Tool: Click & drag on canvas to draw a custom rectangle, or click once to insert.",
  circle: "Ellipse Tool: Click & drag on canvas to draw a circle/ellipse, or click once to insert.",
  triangle: "Triangle Tool: Click & drag on canvas to draw a triangle.",
  wedge: "Skew Wedge Tool: Click & drag on canvas to draw an angled broadcast banner.",
  polygon: "Polygon Tool: Click & drag on canvas to draw a 6-sided polygon.",
  star: "Star Tool: Click & drag on canvas to draw a 5-point star badge.",
  text: "Text Tool: Click or drag on canvas to place text, then format with Word-style tools.",
  ticker: "Ticker Tool: Click or drag across canvas to place a running horizontal broadcast ticker.",
  credit: "Credit Roll Text Tool: Click or drag across canvas to add rolling vertical end credits.",
  image: "Image / Logo Tool: Click canvas to insert a logo frame, or upload PNG/JPG directly.",
  shadow: "Drop Shadow Tool: Click or drag across any layer to adjust broadcast drop shadow depth.",
  transparency: "Transparency Tool: Click or drag across any layer to adjust opacity interactively.",
  eyedropper: "Color Eyedropper Tool: Click any layer to sample its color into the Fill swatch.",
  fill: "Interactive Fill (Paintbucket): Click any layer to apply the sampled swatch color.",
};

export function ScoreboardDesigner({
  lang,
  sport,
  broadcastState,
  templates,
  activeTemplateId,
  onSelectTemplate,
  onSaveTemplate,
  onSaveAsTemplate,
  onDeleteTemplate,
  onSendToController,
}: ScoreboardDesignerProps) {
  const t = I18N[lang];
  const baseTemplate = useMemo(
    () => templates.find((item) => item.id === activeTemplateId) || templates[0],
    [templates, activeTemplateId]
  );

  const [draft, setDraft] = useState<OverlayTemplate>(() =>
    structuredClone(baseTemplate)
  );
  const [undoStack, setUndoStack] = useState<OverlayTemplate[]>([]);
  const [redoStack, setRedoStack] = useState<OverlayTemplate[]>([]);

  useEffect(() => {
    if (baseTemplate) {
      setDraft(structuredClone(baseTemplate));
      setUndoStack([]);
      setRedoStack([]);
      setSelectedId(baseTemplate.elements[0]?.id || null);
      setTimelinePlaying(false);
      setTimelineTime(null);
      setDraftKeyframePoses({});
      setActiveAutoPresetName(null);
      setShowAnimPopup(false);
    }
  }, [baseTemplate?.id]);

  const [ribbonTab, setRibbonTab] = useState<RibbonTab>("home");
  const [activeTool, setActiveTool] = useState<DesignerTool>("pick");
  const [selectedId, setSelectedId] = useState<string | null>(
    baseTemplate?.elements[0]?.id || null
  );
  const [clipboardEl, setClipboardEl] = useState<OverlayElement | null>(null);
  const [styleCategory, setStyleCategory] = useState<"Basic" | "Studio Monochrome">("Basic");
  const [styleScrollOffset, setStyleScrollOffset] = useState(0);
  const [arrangeMenu, setArrangeMenu] = useState<"align" | "dock" | "forward" | "backward" | null>(null);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [ribbonPopover, setRibbonPopover] = useState<"fill" | "stroke" | "undo" | null>(null);
  const [rotateMenuOpen, setRotateMenuOpen] = useState(false);
  const [colorModalState, setColorModalState] = useState<{
    open: boolean;
    target: "fill" | "stroke" | "swatch";
    initialColor: string;
  }>({ open: false, target: "fill", initialColor: "#27272a" });
  const [gradientModalOpen, setGradientModalOpen] = useState(false);
  const [designerPanelOrder, setDesignerPanelOrder] = useState<string[]>(() =>
    loadPagePanelOrder("designer")
  );
  const [draggingPanelId, setDraggingPanelId] = useState<string | null>(null);
  const [dragOverPanelId, setDragOverPanelId] = useState<string | null>(null);
  const [formatUnit, setFormatUnit] = useState<"%" | "px">("%");
  const [showSafeAreas, setShowSafeAreas] = useState(true);
  const [snapGrid, setSnapGrid] = useState(true);
  const [canvasZoom, setCanvasZoom] = useState(100);

  // Storyboard / Timeline / Keyframe / Animation Popup state
  const [activeStoryboard, setActiveStoryboard] = useState<StoryboardType>("TransitionIn");
  const [activeSlot, setActiveSlot] = useState<1 | 2 | 3>(1);
  const [livePhase, setLivePhase] = useState<"in" | "out">("in");
  const [timelineTime, setTimelineTime] = useState<number | null>(null);
  const [timelinePlaying, setTimelinePlaying] = useState(false);
  const [timelineLoop, setTimelineLoop] = useState(false);
  const [timelineCollapsed, setTimelineCollapsed] = useState(false);
  const [timelineFloating, setTimelineFloating] = useState(false);
  const [timelineDockedHeight, setTimelineDockedHeight] = useState(172);
  const [showAnimPopup, setShowAnimPopup] = useState(false);
  const [autoAnimateStep, setAutoAnimateStep] = useState(0);
  const [activeAutoPresetName, setActiveAutoPresetName] = useState<string | null>(null);
  const [draftKeyframePoses, setDraftKeyframePoses] = useState<Record<string, DraftKeyframePose>>({});

  // Save As & Gemini AI Designer modals/bars
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState("");
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // CorelDRAW Toolbox states
  const [flyoutMenu, setFlyoutMenu] = useState<{
    group: string;
    top: number;
    left: number;
  } | null>(null);
  const [sampledColor, setSampledColor] = useState<string>("#27272a");
  const [toolNotice, setToolNotice] = useState<string | null>(null);
  const [marqueeBox, setMarqueeBox] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
    kind: "draw" | "crop" | "zoom" | "line";
    x1?: number;
    y1?: number;
    x2?: number;
    y2?: number;
  } | null>(null);
  const [polyGroupTool, setPolyGroupTool] = useState<"polygon" | "triangle" | "wedge" | "star">("polygon");
  const [zoomGroupTool, setZoomGroupTool] = useState<"zoom" | "pan">("zoom");
  const [penGroupTool, setPenGroupTool] = useState<"pen" | "brush">("pen");
  const [colorGroupTool, setColorGroupTool] = useState<"eyedropper" | "fill">("eyedropper");

  // Layers column resize + drag reorder + rename states
  const [layersWidthPx, setLayersWidthPx] = useState(256);
  const [draggedLayerIdx, setDraggedLayerIdx] = useState<number | null>(null);
  const [dragOverLayerIdx, setDragOverLayerIdx] = useState<number | null>(null);
  const [renamingElementId, setRenamingElementId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasViewportRef = useRef<HTMLDivElement>(null);
  const imageUploadInputRef = useRef<HTMLInputElement>(null);
  const templateImportInputRef = useRef<HTMLInputElement>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const selectedEl = useMemo(
    () => draft.elements.find((e) => e.id === selectedId) || null,
    [draft.elements, selectedId]
  );

  const startRenameElement = (el: OverlayElement) => {
    setRenamingElementId(el.id);
    setRenameValue(el.name);
  };

  const commitRenameElement = () => {
    if (!renamingElementId) return;
    const nextEls = renameOverlayElement(
      draftRef.current.elements,
      renamingElementId,
      renameValue
    );
    if (nextEls !== draftRef.current.elements) {
      commitDraft({ ...draftRef.current, elements: nextEls });
    }
    setRenamingElementId(null);
  };

  const selectElement = (
    elId: string | null,
    _autoFormatText = true,
    _overrideEl?: OverlayElement
  ) => {
    setSelectedId((prev) => {
      if (prev !== elId) setRotateMenuOpen(false);
      return elId;
    });
    setArrangeMenu(null);
  };

  useEffect(() => {
    if (!rotateMenuOpen) return;
    const handleOutside = (ev: PointerEvent) => {
      const targetEl = ev.target as HTMLElement | null;
      if (!targetEl) return;
      if (
        targetEl.closest('[data-testid="canvas-rotate-menu"]') ||
        targetEl.closest('[data-testid="canvas-rotate-handle"]') ||
        targetEl.closest('[data-testid="toolbar-rotate-menu-btn"]')
      ) {
        return;
      }
      setRotateMenuOpen(false);
    };
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setRotateMenuOpen(false);
    };
    window.addEventListener("pointerdown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("pointerdown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [rotateMenuOpen]);

  const handleDesignerPanelDrop = (targetPanelId: string) => {
    if (!draggingPanelId || draggingPanelId === targetPanelId) {
      setDraggingPanelId(null);
      setDragOverPanelId(null);
      return;
    }
    const next = reorderPanelList(designerPanelOrder, draggingPanelId, targetPanelId);
    setDesignerPanelOrder(next);
    savePagePanelOrder("designer", next);
    setDraggingPanelId(null);
    setDragOverPanelId(null);
  };

  const startLayersResizerDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = layersWidthPx;
    const layersIdx = designerPanelOrder.indexOf("layers");
    const canvasIdx = designerPanelOrder.indexOf("canvas");
    const growRight = layersIdx < canvasIdx;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      setLayersWidthPx(
        Math.max(200, Math.min(480, Math.round(growRight ? startW + dx : startW - dx)))
      );
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const timelineMaxSec = useMemo(
    () => getTemplateTimelineLength(draft, activeStoryboard),
    [draft, activeStoryboard]
  );
  const bindingContext = useMemo(
    () => buildBindingContext(broadcastState),
    [broadcastState]
  );

  const commitDraft = (next: OverlayTemplate, recordUndo = true) => {
    if (recordUndo) {
      setUndoStack((prev) => [...prev.slice(-24), structuredClone(draftRef.current)]);
      setRedoStack([]);
    }
    setDraft({ ...next, updatedAt: Date.now() });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, structuredClone(draft)]);
    setDraft(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, structuredClone(draft)]);
    setDraft(next);
  };

  const resolveElementPose = (el: OverlayElement): KeyframedPose => {
    const t = timelineTime ?? 0;
    const draftPose = draftKeyframePoses[el.id];
    if (
      timelineTime !== null &&
      draftPose &&
      draftPose.storyboard === activeStoryboard &&
      Math.abs(draftPose.time - t) <= 0.045
    ) {
      return {
        x: draftPose.x,
        y: draftPose.y,
        w: draftPose.w,
        h: draftPose.h,
        rotation: draftPose.rotation,
        opacity: draftPose.opacity,
      };
    }
    if (timelineTime !== null) {
      const evaluated = evaluateKeyframesForElement(
        el.id,
        draft.keyframes,
        activeStoryboard,
        timelineTime
      );
      if (evaluated) return evaluated;
    }
    return {
      x: el.x,
      y: el.y,
      w: el.w,
      h: el.h,
      rotation: el.rotation || 0,
      opacity: el.opacity,
    };
  };

  const updateSelectedElement = (
    patch: Partial<OverlayElement>,
    recordUndo = true
  ) => {
    if (!selectedId) return;
    const currEl = draft.elements.find((e) => e.id === selectedId);
    if (
      currEl &&
      timelineTime !== null &&
      (patch.x !== undefined ||
        patch.y !== undefined ||
        patch.w !== undefined ||
        patch.h !== undefined ||
        patch.rotation !== undefined ||
        patch.opacity !== undefined)
    ) {
      const basePose = resolveElementPose(currEl);
      setDraftKeyframePoses((prev) => ({
        ...prev,
        [currEl.id]: {
          storyboard: activeStoryboard,
          time: timelineTime,
          x: patch.x ?? basePose.x,
          y: patch.y ?? basePose.y,
          w: patch.w ?? basePose.w,
          h: patch.h ?? basePose.h,
          rotation: patch.rotation ?? basePose.rotation,
          opacity: patch.opacity ?? basePose.opacity,
        },
      }));
      return;
    }
    const nextEls = draft.elements.map((el) =>
      el.id === selectedId ? { ...el, ...patch } : el
    );
    commitDraft({ ...draft, elements: nextEls }, recordUndo);
  };

  const upsertSlotAnimation = (
    elementId: string,
    storyboard: StoryboardType,
    slot: 1 | 2 | 3,
    patch: Partial<OverlayStoryboardAnimation>,
    recordUndo = true
  ) => {
    const curr = draftRef.current;
    const existingList = curr.animations || [];
    const el = curr.elements.find((item) => item.id === elementId);
    if (!el) return;

    const effectiveForEl = getElementStoryboardAnimations(curr, el, storyboard);
    const existingInSlot = effectiveForEl.find((a) => a.slot === slot);

    const baseAnim: OverlayStoryboardAnimation = existingInSlot || {
      id: nextAnimId("anim"),
      elementId,
      storyboard,
      slot,
      transition: "reveal",
      delay: 0,
      duration: 0.45,
      easing: "cubic-out",
      direction: "bottom",
      reverse: false,
    };

    const merged: OverlayStoryboardAnimation = {
      ...baseAnim,
      ...patch,
      elementId,
      storyboard,
      slot,
    };

    // Ensure all existing effective slot 1 animations for this element/storyboard are materialized if needed
    const filtered = existingList.filter(
      (a) => !(a.elementId === elementId && a.storyboard === storyboard && a.slot === slot)
    );
    const nextAnimations = [...filtered, merged];

    // Sync slot 1 back into el.animIn / el.animOut for backwards compatibility
    let nextElements = curr.elements;
    if (slot === 1 && (storyboard === "TransitionIn" || storyboard === "TransitionOut")) {
      const specKey = storyboard === "TransitionIn" ? "animIn" : "animOut";
      const syncedSpec: OverlayAnimationSpec = {
        transition: merged.transition,
        delay: merged.delay,
        duration: merged.duration,
        easing: merged.easing,
        direction: merged.direction,
        centerAxis: merged.centerAxis,
        distance: merged.distance,
        reverse: merged.reverse,
      };
      nextElements = curr.elements.map((item) =>
        item.id === elementId ? { ...item, [specKey]: syncedSpec } : item
      );
    }

    commitDraft({ ...curr, elements: nextElements, animations: nextAnimations }, recordUndo);
  };

  const deleteSlotAnimation = (
    elementId: string,
    storyboard: StoryboardType,
    slot: 1 | 2 | 3
  ) => {
    const curr = draftRef.current;
    const nextAnimations = (curr.animations || []).filter(
      (a) => !(a.elementId === elementId && a.storyboard === storyboard && a.slot === slot)
    );
    let nextElements = curr.elements;
    if (slot === 1 && (storyboard === "TransitionIn" || storyboard === "TransitionOut")) {
      const specKey = storyboard === "TransitionIn" ? "animIn" : "animOut";
      nextElements = curr.elements.map((item) =>
        item.id === elementId
          ? { ...item, [specKey]: { ...item[specKey], transition: "none" } }
          : item
      );
    }
    commitDraft({ ...curr, elements: nextElements, animations: nextAnimations });
  };

  const updateSelectedAnim = (patch: Partial<OverlayAnimationSpec>) => {
    if (!selectedEl) return;
    upsertSlotAnimation(selectedEl.id, activeStoryboard, activeSlot, patch);
  };

  const handleAddKeyframeForSelected = () => {
    if (!selectedEl) return;
    const targetTime = timelineTime ?? 0;
    const pose = resolveElementPose(selectedEl);
    const nextKeyframes = upsertKeyframeAtTime(draft.keyframes, {
      storyboard: activeStoryboard,
      elementId: selectedEl.id,
      time: targetTime,
      x: pose.x,
      y: pose.y,
      w: pose.w,
      h: pose.h,
      rotation: pose.rotation,
      opacity: pose.opacity,
      easing: "cubic-in-out",
    });
    commitDraft({ ...draft, keyframes: nextKeyframes });
    setDraftKeyframePoses((prev) => {
      if (!prev[selectedEl.id]) return prev;
      const copy = { ...prev };
      delete copy[selectedEl.id];
      return copy;
    });
    setTimelineCollapsed(false);
    if (timelineTime === null) {
      setTimelineTime(targetTime);
    }
  };

  const handleMoveKeyframeTime = (keyframeId: string, nextTimeSec: number) => {
    setDraft((prev) => ({
      ...prev,
      keyframes: moveKeyframeTime(prev.keyframes, keyframeId, nextTimeSec),
      updatedAt: Date.now(),
    }));
  };

  const handleUpdateKeyframeEasing = (keyframeId: string, easing: AnimationEasingType) => {
    commitDraft({
      ...draft,
      keyframes: updateKeyframeEasing(draft.keyframes, keyframeId, easing),
    });
  };

  const handleDeleteKeyframe = (keyframeId: string) => {
    commitDraft({
      ...draft,
      keyframes: deleteKeyframeById(draft.keyframes, keyframeId),
    });
  };

  const handleAutoAnimate = () => {
    const result = generateAutoAnimationsForTemplate(draft, autoAnimateStep);
    if (result.animations.length === 0) return;
    const preservedOtherStoryboards = (draft.animations || []).filter(
      (a) => a.storyboard !== "TransitionIn" && a.storyboard !== "TransitionOut"
    );
    const nextElements = draft.elements.map((el) => {
      const pair = result.elementSpecs[el.id];
      return pair ? { ...el, animIn: pair.animIn, animOut: pair.animOut } : el;
    });
    commitDraft({
      ...draft,
      elements: nextElements,
      animations: [...preservedOtherStoryboards, ...result.animations],
    });
    setAutoAnimateStep((s) => s + 1);
    setActiveAutoPresetName(result.preset.name);
    setTimelineCollapsed(false);
    setActiveStoryboard("TransitionIn");
    setLivePhase("in");
    setTimelineTime(0);
    setTimelinePlaying(true);
  };

  // Timeline playback loop
  useEffect(() => {
    if (!timelinePlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setTimelineTime((prev) => {
        const cur = typeof prev === "number" ? prev : 0;
        const next = cur + dt;
        if (next >= timelineMaxSec) {
          if (timelineLoop) return 0;
          setTimelinePlaying(false);
          return timelineMaxSec;
        }
        return Number(next.toFixed(3));
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [timelinePlaying, timelineMaxSec, timelineLoop]);

  const handleStoryboardChange = (sb: StoryboardType) => {
    setActiveStoryboard(sb);
    setDraftKeyframePoses({});
    setLivePhase(sb === "TransitionOut" || sb === "DataChangeOut" ? "out" : "in");
  };

  const handlePlayStoryboard = (sb?: StoryboardType) => {
    const targetSb = sb || activeStoryboard;
    setActiveStoryboard(targetSb);
    setDraftKeyframePoses({});
    setLivePhase(targetSb === "TransitionOut" || targetSb === "DataChangeOut" ? "out" : "in");
    setTimelineTime(0);
    setTimelinePlaying(true);
  };

  const handleToggleInOutPreview = () => {
    setTimelinePlaying(false);
    setTimelineTime(null);
    setDraftKeyframePoses({});
    setLivePhase((prev) => (prev === "in" ? "out" : "in"));
  };

  const showTempToolNotice = (msg: string) => {
    setToolNotice(msg);
    setTimeout(() => setToolNotice((prev) => (prev === msg ? null : prev)), 2200);
  };

  const createToolElement = (
    tool: DesignerTool,
    bounds?: { x: number; y: number; w?: number; h?: number; rotation?: number }
  ): OverlayElement => {
    const offset = (draft.elements.length % 4) * 2.5;
    const bx = bounds?.x ?? 34 + offset;
    const by = bounds?.y ?? 34 + offset;

    if (tool === "polygon") {
      return createOverlayElement("polygon", {
        name: "Polygon",
        x: bx,
        y: by,
        w: bounds?.w ?? 16,
        h: bounds?.h ?? 26,
        fillColor: sampledColor,
        points: HEXAGON_POINTS.map((p) => ({ ...p })),
      });
    }
    if (tool === "star") {
      return createOverlayElement("polygon", {
        name: "Star Badge",
        x: bx,
        y: by,
        w: bounds?.w ?? 14,
        h: bounds?.h ?? 24,
        fillColor: sampledColor,
        points: STAR_POINTS.map((p) => ({ ...p })),
      });
    }
    if (tool === "wedge") {
      return createOverlayElement("polygon", {
        name: "Skew Wedge",
        x: bx,
        y: by,
        w: bounds?.w ?? 26,
        h: bounds?.h ?? 11,
        fillColor: sampledColor,
        points: WEDGE_SKEW_POINTS.map((p) => ({ ...p })),
      });
    }
    if (tool === "pen" || tool === "brush") {
      return createOverlayElement("rect", {
        name: tool === "brush" ? "Accent Brush Bar" : "Vector Line",
        x: bx,
        y: by,
        w: bounds?.w ?? 26,
        h: bounds?.h ?? (tool === "brush" ? 2.4 : 0.7),
        rotation: bounds?.rotation ?? 0,
        borderRadius: tool === "brush" ? 4 : 0,
        fillColor: sampledColor,
        strokeWidth: tool === "brush" ? 1 : 0,
        strokeColor: "#38bdf8",
        glowBlur: tool === "brush" ? 10 : 0,
        glowColor: sampledColor,
      });
    }
    if (tool === "ticker") {
      return createOverlayElement("ticker", {
        name: "Broadcast Ticker",
        x: bounds?.x ?? 8,
        y: bounds?.y ?? 88,
        w: bounds?.w ?? 84,
        h: bounds?.h ?? 6,
        fillColor: "#0f172a",
        textColor: "#f8fafc",
        fontSize: 22,
        tickerSpeed: 12,
        tickerDirection: "left",
      });
    }
    if (tool === "credit") {
      return createOverlayElement("credit", {
        name: "Credit Roll",
        x: bounds?.x ?? 24,
        y: bounds?.y ?? 16,
        w: bounds?.w ?? 52,
        h: bounds?.h ?? 64,
        fillColor: "rgba(15,23,42,0.82)",
        textColor: "#f8fafc",
        fontSize: 28,
        lineHeight: 1.45,
        textAlign: "center",
        wordWrap: true,
        tickerSpeed: 14,
        tickerDirection: "up",
      });
    }
    const typeMap: Partial<Record<DesignerTool, OverlayElementType>> = {
      rect: "rect",
      circle: "circle",
      triangle: "triangle",
      text: "text",
      image: "image",
    };
    const elType = typeMap[tool] || "rect";
    return createOverlayElement(elType, {
      x: bx,
      y: by,
      ...(bounds?.w !== undefined ? { w: bounds.w } : {}),
      ...(bounds?.h !== undefined ? { h: bounds.h } : {}),
      ...(elType !== "text" && elType !== "image" ? { fillColor: sampledColor } : {}),
    });
  };

  const openFlyoutGroup = flyoutMenu?.group ?? null;

  const toggleToolFlyout = (group: string, anchorEl: HTMLElement) => {
    if (flyoutMenu?.group === group) {
      setFlyoutMenu(null);
      return;
    }
    const rect = anchorEl.getBoundingClientRect();
    setFlyoutMenu({
      group,
      top: Math.max(8, Math.min(window.innerHeight - 170, Math.round(rect.top))),
      left: Math.round(rect.right + 6),
    });
  };

  const handleSelectTool = (tool: DesignerTool) => {
    setFlyoutMenu(null);
    if (tool === "polygon" || tool === "triangle" || tool === "wedge" || tool === "star") {
      setPolyGroupTool(tool);
    } else if (tool === "zoom" || tool === "pan") {
      setZoomGroupTool(tool);
    } else if (tool === "pen" || tool === "brush") {
      setPenGroupTool(tool);
    } else if (tool === "eyedropper" || tool === "fill") {
      setColorGroupTool(tool);
    }
    setActiveTool(tool);
  };

  const handleQuickInsertActiveTool = () => {
    const newEl = createToolElement(activeTool);
    commitDraft({ ...draft, elements: [...draft.elements, newEl] });
    selectElement(newEl.id, true, newEl);
    if (activeTool !== "text" && activeTool !== "ticker" && activeTool !== "credit") {
      setActiveTool("pick");
    }
  };

  const handleCanvasStagePointerDown = (e: React.PointerEvent) => {
    setTimelinePlaying(false);
    setFlyoutMenu(null);

    if (activeTool === "pick" || activeTool === "shape") {
      return;
    }

    const stageRect = stageRef.current?.getBoundingClientRect();
    if (!stageRect) return;

    if (activeTool === "pan") {
      const vp = canvasViewportRef.current;
      if (!vp) return;
      const sx = e.clientX;
      const sy = e.clientY;
      const origL = vp.scrollLeft;
      const origT = vp.scrollTop;
      const onMove = (ev: PointerEvent) => {
        vp.scrollLeft = origL - (ev.clientX - sx);
        vp.scrollTop = origT - (ev.clientY - sy);
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      return;
    }

    const toPct = (clientX: number, clientY: number) => ({
      x: Math.max(0, Math.min(100, ((clientX - stageRect.left) / stageRect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - stageRect.top) / stageRect.height) * 100)),
    });

    const p0 = toPct(e.clientX, e.clientY);

    if (activeTool === "zoom") {
      const isZoomOut = e.altKey || e.shiftKey;
      let moved = false;
      const onMove = (ev: PointerEvent) => {
        const p1 = toPct(ev.clientX, ev.clientY);
        if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 2) {
          moved = true;
          setMarqueeBox({
            x: Math.min(p0.x, p1.x),
            y: Math.min(p0.y, p1.y),
            w: Math.abs(p1.x - p0.x),
            h: Math.abs(p1.y - p0.y),
            kind: "zoom",
          });
        }
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        setMarqueeBox(null);
        if (moved) {
          setCanvasZoom((z) => Math.min(200, Math.max(125, z + 25)));
        } else {
          setCanvasZoom((z) =>
            isZoomOut ? Math.max(40, z - 15) : Math.min(200, z + 15)
          );
        }
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      return;
    }

    // Crop Tool OR Draw Shape/Line/Text/Ticker/Image Tools
    const isLine = activeTool === "pen";
    const isCrop = activeTool === "crop";
    let finalBox = { x: p0.x, y: p0.y, w: 0, h: 0, x1: p0.x, y1: p0.y, x2: p0.x, y2: p0.y };
    let dragged = false;

    const onMove = (ev: PointerEvent) => {
      const p1 = toPct(ev.clientX, ev.clientY);
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      if (dist > 1.4) {
        dragged = true;
      }
      finalBox = {
        x: Math.min(p0.x, p1.x),
        y: Math.min(p0.y, p1.y),
        w: Math.abs(p1.x - p0.x),
        h: Math.abs(p1.y - p0.y),
        x1: p0.x,
        y1: p0.y,
        x2: p1.x,
        y2: p1.y,
      };
      if (dragged) {
        setMarqueeBox({
          ...finalBox,
          kind: isCrop ? "crop" : isLine ? "line" : "draw",
        });
      }
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setMarqueeBox(null);

      const snap = (v: number) => (snapGrid ? Math.round(v * 2) / 2 : Math.round(v * 10) / 10);

      if (isCrop) {
        if (dragged && finalBox.w > 2 && finalBox.h > 2) {
          const target =
            selectedEl ||
            draftRef.current.elements.find(
              (el) =>
                p0.x >= el.x &&
                p0.x <= el.x + el.w &&
                p0.y >= el.y &&
                p0.y <= el.y + el.h
            );
          if (target) {
            setSelectedId(target.id);
            const leftInset = ((finalBox.x - target.x) / Math.max(1, target.w)) * 100;
            const topInset = ((finalBox.y - target.y) / Math.max(1, target.h)) * 100;
            const rightInset =
              ((target.x + target.w - (finalBox.x + finalBox.w)) / Math.max(1, target.w)) * 100;
            const bottomInset =
              ((target.y + target.h - (finalBox.y + finalBox.h)) / Math.max(1, target.h)) * 100;
            const nextCrop = normalizeElementCrop({
              top: topInset,
              right: rightInset,
              bottom: bottomInset,
              left: leftInset,
            });
            const nextEls = draftRef.current.elements.map((el) =>
              el.id === target.id ? { ...el, crop: nextCrop } : el
            );
            commitDraft({ ...draftRef.current, elements: nextEls });
            showTempToolNotice(
              `Cropped "${target.name}" (T:${nextCrop.top}% R:${nextCrop.right}% B:${nextCrop.bottom}% L:${nextCrop.left}%)`
            );
          } else {
            showTempToolNotice("Select a layer first, then drag Crop marquee");
          }
        }
        return;
      }

      if (
        activeTool === "rect" ||
        activeTool === "circle" ||
        activeTool === "triangle" ||
        activeTool === "wedge" ||
        activeTool === "polygon" ||
        activeTool === "star" ||
        activeTool === "pen" ||
        activeTool === "brush" ||
        activeTool === "text" ||
        activeTool === "ticker" ||
        activeTool === "credit" ||
        activeTool === "image"
      ) {
        let newEl: OverlayElement;
        if (isLine && dragged) {
          const dxPx = ((finalBox.x2 - finalBox.x1) / 100) * stageRect.width;
          const dyPx = ((finalBox.y2 - finalBox.y1) / 100) * stageRect.height;
          const lenPct = (Math.hypot(dxPx, dyPx) / stageRect.width) * 100;
          const angleDeg = (Math.atan2(dyPx, dxPx) * 180) / Math.PI;
          const midX = (finalBox.x1 + finalBox.x2) / 2;
          const midY = (finalBox.y1 + finalBox.y2) / 2;
          newEl = createToolElement("pen", {
            x: snap(Math.max(0, midX - lenPct / 2)),
            y: snap(Math.max(0, midY - 0.35)),
            w: snap(Math.max(4, lenPct)),
            h: 0.7,
            rotation: Math.round(angleDeg),
          });
        } else if (dragged && finalBox.w > 2 && finalBox.h > 1.5) {
          newEl = createToolElement(activeTool, {
            x: snap(finalBox.x),
            y: snap(finalBox.y),
            w: snap(finalBox.w),
            h: snap(finalBox.h),
          });
        } else {
          const def = createToolElement(activeTool);
          newEl = createToolElement(activeTool, {
            x: snap(Math.max(2, Math.min(96 - def.w, p0.x - def.w / 2))),
            y: snap(Math.max(2, Math.min(96 - def.h, p0.y - def.h / 2))),
          });
        }

        commitDraft({ ...draftRef.current, elements: [...draftRef.current.elements, newEl] });
        selectElement(newEl.id, true, newEl);
        if (activeTool !== "text" && activeTool !== "ticker" && activeTool !== "credit") {
          setActiveTool("pick");
        }
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleElementPointerDown = (e: React.PointerEvent, item: OverlayElement) => {
    if (activeTool === "crop" || activeTool === "zoom" || activeTool === "pan") {
      handleCanvasStagePointerDown(e);
      return;
    }

    if (activeTool === "eyedropper") {
      e.stopPropagation();
      e.preventDefault();
      selectElement(item.id, false, item);
      const col = isTextLikeElementType(item.type)
        ? item.textColor || "#ffffff"
        : item.fillColor && item.fillColor.startsWith("#")
          ? item.fillColor
          : "#0b5fb8";
      setSampledColor(col);
      setColorGroupTool("fill");
      setActiveTool("fill");
      showTempToolNotice(`Sampled ${col} — click any layer to fill`);
      return;
    }

    if (activeTool === "fill") {
      e.stopPropagation();
      e.preventDefault();
      selectElement(item.id, false, item);
      const nextEls = draftRef.current.elements.map((el) => {
        if (el.id !== item.id) return el;
        return isTextLikeElementType(el.type)
          ? { ...el, textColor: sampledColor }
          : { ...el, fillColor: sampledColor, fillGradient: undefined };
      });
      commitDraft({ ...draftRef.current, elements: nextEls });
      showTempToolNotice(`Applied ${sampledColor} to "${item.name}"`);
      return;
    }

    if (activeTool === "brush") {
      e.stopPropagation();
      e.preventDefault();
      selectElement(item.id, false, item);
      const nextEls = draftRef.current.elements.map((el) =>
        el.id === item.id
          ? {
              ...el,
              strokeWidth: Math.max(2, el.strokeWidth || 0),
              strokeColor: sampledColor,
              glowBlur: 12,
              glowColor: sampledColor,
            }
          : el
      );
      commitDraft({ ...draftRef.current, elements: nextEls });
      showTempToolNotice(`Applied stroke & glow to "${item.name}"`);
      return;
    }

    if (activeTool === "shadow" || activeTool === "transparency") {
      e.stopPropagation();
      e.preventDefault();
      setSelectedId(item.id);
      if (item.locked) return;
      const startX = e.clientX;
      const baseSnapshot = structuredClone(draftRef.current);
      const origShadow = item.shadowBlur ?? 0;
      const origOpacity = item.opacity ?? 1;
      let dragged = false;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        if (Math.abs(dx) > 4) dragged = true;
        if (!dragged) return;
        setDraft((curr) => ({
          ...curr,
          elements: curr.elements.map((el) => {
            if (el.id !== item.id) return el;
            if (activeTool === "shadow") {
              const nextBlur = Math.max(0, Math.min(40, Math.round(origShadow + dx * 0.25)));
              return { ...el, shadowBlur: nextBlur, shadowColor: "rgba(0,0,0,0.65)" };
            }
            const nextOpacity = Math.max(
              0.1,
              Math.min(1, Number((origOpacity + dx * 0.004).toFixed(2)))
            );
            return { ...el, opacity: nextOpacity };
          }),
          updatedAt: Date.now(),
        }));
      };

      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (!dragged) {
          const nextEls = draftRef.current.elements.map((el) => {
            if (el.id !== item.id) return el;
            if (activeTool === "shadow") {
              return {
                ...el,
                shadowBlur: (el.shadowBlur ?? 0) > 0 ? 0 : 18,
                shadowColor: "rgba(0,0,0,0.65)",
              };
            }
            const nextOp = el.opacity > 0.85 ? 0.65 : el.opacity > 0.45 ? 0.35 : 1;
            return { ...el, opacity: nextOp };
          });
          commitDraft({ ...draftRef.current, elements: nextEls });
        } else {
          setUndoStack((prev) => [...prev.slice(-24), baseSnapshot]);
          setRedoStack([]);
        }
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      return;
    }

    startElementInteraction(e, item, { kind: "move" });
  };

  // Dragging, resizing, rotating, and Shape Node editing on canvas
  const startElementInteraction = (
    e: React.PointerEvent,
    el: OverlayElement,
    mode:
      | { kind: "move" }
      | { kind: "resize"; corner: "nw" | "ne" | "sw" | "se" }
      | { kind: "rotate" }
      | { kind: "node"; pointIndex: number }
  ) => {
    e.stopPropagation();
    e.preventDefault();
    selectElement(el.id, true, el);
    if (el.locked) return;
    const stageRect = stageRef.current?.getBoundingClientRect();
    if (!stageRect) return;

    const startX = e.clientX;
    const startY = e.clientY;
    let movedDistancePx = 0;
    const origEl = structuredClone(el);
    const origPose = resolveElementPose(el);
    const baseSnapshot = structuredClone(draft);
    const isScrubPoseMode = timelineTime !== null;
    const scrubTime = timelineTime ?? 0;

    const centerPxX =
      stageRect.left + ((origPose.x + origPose.w / 2) / 100) * stageRect.width;
    const centerPxY =
      stageRect.top + ((origPose.y + origPose.h / 2) / 100) * stageRect.height;
    const startAngleRad = Math.atan2(startY - centerPxY, startX - centerPxX);

    const onMove = (ev: PointerEvent) => {
      movedDistancePx = Math.max(
        movedDistancePx,
        Math.hypot(ev.clientX - startX, ev.clientY - startY)
      );
      const dxPct = ((ev.clientX - startX) / stageRect.width) * 100;
      const dyPct = ((ev.clientY - startY) / stageRect.height) * 100;
      const snapVal = (v: number) =>
        snapGrid ? Math.round(v * 2) / 2 : Math.round(v * 10) / 10;

      if (mode.kind === "rotate") {
        if (movedDistancePx <= 3) return;
        const curRad = Math.atan2(ev.clientY - centerPxY, ev.clientX - centerPxX);
        const deltaDeg = ((curRad - startAngleRad) * 180) / Math.PI;
        let nextDeg = origPose.rotation + deltaDeg;
        if (ev.shiftKey) {
          nextDeg = Math.round(nextDeg / 15) * 15;
        }
        const normalizedDeg = normalizeRotationDeg(nextDeg);
        if (isScrubPoseMode) {
          setDraftKeyframePoses((prev) => ({
            ...prev,
            [origEl.id]: {
              storyboard: activeStoryboard,
              time: scrubTime,
              x: origPose.x,
              y: origPose.y,
              w: origPose.w,
              h: origPose.h,
              rotation: normalizedDeg,
              opacity: origPose.opacity,
            },
          }));
          return;
        }
        setDraft((curr) => ({
          ...curr,
          elements: curr.elements.map((item) =>
            item.id === origEl.id ? { ...item, rotation: normalizedDeg } : item
          ),
          updatedAt: Date.now(),
        }));
        return;
      }

      if (isScrubPoseMode && (mode.kind === "move" || mode.kind === "resize")) {
        if (mode.kind === "move") {
          setDraftKeyframePoses((prev) => ({
            ...prev,
            [origEl.id]: {
              storyboard: activeStoryboard,
              time: scrubTime,
              x: Math.max(-10, Math.min(98, snapVal(origPose.x + dxPct))),
              y: Math.max(-10, Math.min(98, snapVal(origPose.y + dyPct))),
              w: origPose.w,
              h: origPose.h,
              rotation: origPose.rotation,
              opacity: origPose.opacity,
            },
          }));
          return;
        }
        let nx = origPose.x;
        let ny = origPose.y;
        let nw = origPose.w;
        let nh = origPose.h;
        if (mode.corner.includes("e")) nw = Math.max(2, origPose.w + dxPct);
        if (mode.corner.includes("s")) nh = Math.max(2, origPose.h + dyPct);
        if (mode.corner.includes("w")) {
          const delta = Math.min(dxPct, origPose.w - 2);
          nx = origPose.x + delta;
          nw = origPose.w - delta;
        }
        if (mode.corner.includes("n")) {
          const delta = Math.min(dyPct, origPose.h - 2);
          ny = origPose.y + delta;
          nh = origPose.h - delta;
        }
        setDraftKeyframePoses((prev) => ({
          ...prev,
          [origEl.id]: {
            storyboard: activeStoryboard,
            time: scrubTime,
            x: snapVal(nx),
            y: snapVal(ny),
            w: snapVal(nw),
            h: snapVal(nh),
            rotation: origPose.rotation,
            opacity: origPose.opacity,
          },
        }));
        return;
      }

      setDraft((curr) => {
        const nextEls = curr.elements.map((item) => {
          if (item.id !== origEl.id) return item;
          if (mode.kind === "move") {
            return {
              ...item,
              x: Math.max(-10, Math.min(98, snapVal(origEl.x + dxPct))),
              y: Math.max(-10, Math.min(98, snapVal(origEl.y + dyPct))),
            };
          }
          if (mode.kind === "resize") {
            let nx = origEl.x;
            let ny = origEl.y;
            let nw = origEl.w;
            let nh = origEl.h;
            if (mode.corner.includes("e")) nw = Math.max(2, origEl.w + dxPct);
            if (mode.corner.includes("s")) nh = Math.max(2, origEl.h + dyPct);
            if (mode.corner.includes("w")) {
              const delta = Math.min(dxPct, origEl.w - 2);
              nx = origEl.x + delta;
              nw = origEl.w - delta;
            }
            if (mode.corner.includes("n")) {
              const delta = Math.min(dyPct, origEl.h - 2);
              ny = origEl.y + delta;
              nh = origEl.h - delta;
            }
            return {
              ...item,
              x: snapVal(nx),
              y: snapVal(ny),
              w: snapVal(nw),
              h: snapVal(nh),
            };
          }
          const pts: ShapePoint[] =
            origEl.points && origEl.points.length >= 3
              ? origEl.points.map((p) => ({ ...p }))
              : getDefaultShapePoints(origEl.type);
          const localDx = (dxPct / Math.max(1, origEl.w)) * 100;
          const localDy = (dyPct / Math.max(1, origEl.h)) * 100;
          const target = pts[mode.pointIndex];
          if (target) {
            pts[mode.pointIndex] = {
              x: Math.max(-30, Math.min(130, Math.round((target.x + localDx) * 10) / 10)),
              y: Math.max(-30, Math.min(130, Math.round((target.y + localDy) * 10) / 10)),
            };
          }
          return {
            ...item,
            type: item.type === "rect" ? "polygon" : item.type,
            points: pts,
          };
        });
        return { ...curr, elements: nextEls, updatedAt: Date.now() };
      });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (mode.kind === "rotate" && movedDistancePx <= 3) {
        setRotateMenuOpen((prev) => !prev);
        return;
      }
      if (!isScrubPoseMode && movedDistancePx > 2) {
        setUndoStack((prev) => [...prev.slice(-24), baseSnapshot]);
        setRedoStack([]);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleDragSlotAnimationTiming = (
    elementId: string,
    animId: string,
    slot: 1 | 2 | 3,
    delay: number,
    duration: number
  ) => {
    upsertSlotAnimation(elementId, activeStoryboard, slot, { id: animId, delay, duration }, false);
  };

  const handleSave = () => {
    onSaveTemplate(draft);
    setSaveNotice(t.designerSavedMsg);
    setTimeout(() => setSaveNotice(null), 2600);
  };

  const handleConfirmSaveAs = () => {
    const clean = saveAsName.trim();
    if (!clean) return;
    const created = onSaveAsTemplate(draft, clean);
    setDraft(structuredClone(created));
    setSaveAsOpen(false);
    setSaveAsName("");
    setSaveNotice(`${t.designerSavedMsg}: ${created.name}`);
    setTimeout(() => setSaveNotice(null), 2600);
  };

  const handleCreateBlankTemplate = () => {
    const blank: OverlayTemplate = {
      id: `tpl-${Date.now().toString(36)}`,
      name: "Custom Scoreboard",
      sport,
      category: "Custom",
      width: 1920,
      height: 1080,
      elements: [
        createOverlayElement("rect", {
          name: "Base Banner",
          x: 25,
          y: 82,
          w: 50,
          h: 11,
        }),
        createOverlayElement("text", {
          name: "Score Text",
          x: 27,
          y: 83.5,
          w: 46,
          h: 8,
          text: "{{homeName}} {{homeScore}} - {{awayScore}} {{awayName}} | {{clock}}",
          fontSize: 32,
        }),
      ],
      updatedAt: Date.now(),
    };
    const created = onSaveAsTemplate(blank, blank.name);
    setDraft(structuredClone(created));
    setSelectedId(created.elements[0]?.id || null);
    setFileMenuOpen(false);
  };

  const handleExportTemplateJson = () => {
    const json = JSON.stringify(draft, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(draft.name || "overlay-template").replace(/[^a-z0-9_-]+/gi, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFileMenuOpen(false);
    setSaveNotice(`Exported ${draft.name}.json`);
    setTimeout(() => setSaveNotice(null), 2600);
  };

  const handleRunGeminiDesigner = async (
    mode: "generate-template" | "choreograph-animations"
  ) => {
    setAiBusy(true);
    setAiError(null);
    try {
      const res = await fetch("/api/overlay/ai-design", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          prompt: aiPrompt,
          sport,
          elements: draft.elements.map((e) => ({
            id: e.id,
            name: e.name,
            type: e.type,
            groupName: e.groupName,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAiError(data.error || "Gemini AI request failed.");
        return;
      }
      if (mode === "generate-template" && data.template) {
        const created = onSaveAsTemplate(data.template, data.template.name);
        setDraft(structuredClone(created));
        setSelectedId(created.elements[0]?.id || null);
        setAiPanelOpen(false);
        setSaveNotice(`AI generated: ${created.name}`);
        setTimeout(() => setSaveNotice(null), 3000);
      } else if (mode === "choreograph-animations" && Array.isArray(data.animations)) {
        const map = new Map<string, { animIn: OverlayAnimationSpec; animOut: OverlayAnimationSpec }>();
        for (const row of data.animations) {
          if (row?.id) map.set(row.id, { animIn: row.animIn, animOut: row.animOut });
        }
        commitDraft({
          ...draft,
          elements: draft.elements.map((el) => {
            const patch = map.get(el.id);
            return patch
              ? {
                  ...el,
                  animIn: { ...el.animIn, ...patch.animIn },
                  animOut: { ...el.animOut, ...patch.animOut },
                }
              : el;
          }),
        });
        setAiPanelOpen(false);
        handlePlayStoryboard("TransitionIn");
      }
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : "Network error.");
    } finally {
      setAiBusy(false);
    }
  };

  const selectedSlotAnims = selectedEl
    ? getElementStoryboardAnimations(draft, selectedEl, activeStoryboard)
    : [];
  const currentAnimSpec =
    selectedSlotAnims.find((a) => a.slot === activeSlot) || null;

  return (
    <div
      data-testid="scoreboard-designer-root"
      className="flex flex-col border-t border-zinc-800 bg-[#0b0b0e] text-zinc-200 font-normal text-[10.5px] lg:h-[calc(100vh-44px)] lg:overflow-hidden"
    >
      {/* Top Designer Ribbon */}
      <div className="border-b border-zinc-800 bg-[#121216]">
        {/* Menu / Ribbon Tab Strip */}
        <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-2.5 py-0.5">
          <div className="flex flex-wrap items-center gap-0.5">
            {/* Hidden JSON template import input */}
            <input
              ref={templateImportInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                file.text().then((raw) => {
                  const imported = parseImportedTemplateJson(raw);
                  if (!imported) {
                    setSaveNotice("Invalid JSON template");
                    setTimeout(() => setSaveNotice(null), 2600);
                    return;
                  }
                  const created = onSaveAsTemplate(imported, imported.name);
                  setDraft(structuredClone(created));
                  setSelectedId(created.elements[0]?.id || null);
                  setSaveNotice(`Imported: ${created.name}`);
                  setTimeout(() => setSaveNotice(null), 2600);
                });
                e.target.value = "";
              }}
            />

            {/* File Menu Tab (aligned with attached reference ribbon screenshots) */}
            <div className="relative">
              <button
                type="button"
                data-testid="designer-ribbon-file"
                onClick={() => {
                  setFileMenuOpen((v) => !v);
                  setArrangeMenu(null);
                  setRibbonPopover(null);
                }}
                className={`rounded-t border px-2.5 py-1 text-[10px] font-medium transition-colors whitespace-nowrap ${
                  fileMenuOpen
                    ? "border-zinc-500 bg-zinc-200 text-zinc-950"
                    : "border-zinc-700 bg-[#23232b] text-zinc-100 hover:bg-[#2c2c36]"
                }`}
              >
                File
              </button>
              {fileMenuOpen && (
                <div
                  data-testid="designer-file-menu"
                  className="absolute left-0 top-full z-40 mt-0.5 w-44 rounded border border-zinc-700 bg-[#16161b] py-1 shadow-xl text-[10px] text-zinc-200"
                >
                  <button
                    type="button"
                    onClick={handleCreateBlankTemplate}
                    className="flex w-full items-center gap-2 px-2.5 py-1 text-left hover:bg-[#23232c]"
                  >
                    <FilePlus className="h-3 w-3 text-zinc-400" />
                    <span>New Blank Template</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleSave();
                      setFileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-2.5 py-1 text-left hover:bg-[#23232c]"
                  >
                    <Save className="h-3 w-3 text-zinc-400" />
                    <span>{t.designerSave}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSaveAsName(`${draft.name} Copy`);
                      setSaveAsOpen(true);
                      setFileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-2.5 py-1 text-left hover:bg-[#23232c]"
                  >
                    <Copy className="h-3 w-3 text-zinc-400" />
                    <span>{t.designerSaveAs}...</span>
                  </button>
                  <div className="my-1 border-t border-zinc-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setFileMenuOpen(false);
                      templateImportInputRef.current?.click();
                    }}
                    className="flex w-full items-center gap-2 px-2.5 py-1 text-left hover:bg-[#23232c]"
                  >
                    <FileUp className="h-3 w-3 text-zinc-400" />
                    <span>Import JSON...</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportTemplateJson}
                    className="flex w-full items-center gap-2 px-2.5 py-1 text-left hover:bg-[#23232c]"
                  >
                    <FileDown className="h-3 w-3 text-zinc-400" />
                    <span>Export JSON</span>
                  </button>
                  {templates.length > 1 && (
                    <>
                      <div className="my-1 border-t border-zinc-800" />
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTemplate(draft.id);
                          setFileMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-1 text-left text-zinc-400 hover:bg-[#23232c] hover:text-zinc-100"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete Template</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {(
              [
                { id: "home", label: "Home" },
                { id: "styles", label: "Styles" },
                { id: "format", label: "Format" },
                { id: "effects", label: "Effects" },
                { id: "animations", label: "Animations" },
                { id: "data", label: "Data" },
              ] as { id: RibbonTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`designer-ribbon-${tab.id}`}
                onClick={() => {
                  setRibbonTab(tab.id);
                  setFileMenuOpen(false);
                  setArrangeMenu(null);
                  setRibbonPopover(null);
                }}
                className={`rounded-t px-2.5 py-1 text-[10px] font-medium transition-colors whitespace-nowrap ${
                  ribbonTab === tab.id
                    ? "bg-zinc-100 text-zinc-950"
                    : "text-zinc-400 hover:bg-[#1c1c23] hover:text-zinc-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Template Picker + Save / Save As / Gemini AI / Send to Controller */}
          <div className="flex flex-wrap items-center gap-1">
            <select
              aria-label="Active Overlay Template"
              data-testid="designer-template-select"
              value={draft.id}
              onChange={(e) => onSelectTemplate(e.target.value)}
              className="rounded border border-zinc-800 bg-[#0c0c0f] px-2 py-0.5 text-[10.5px] text-zinc-200 max-w-[190px]"
            >
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              data-testid="designer-save-btn"
              onClick={handleSave}
              className="inline-flex items-center gap-1 rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-950 hover:bg-white whitespace-nowrap"
            >
              <Save className="h-3 w-3" />
              <span>{t.designerSave}</span>
            </button>

            <button
              type="button"
              data-testid="designer-save-as-btn"
              onClick={() => {
                setSaveAsName(`${draft.name} Copy`);
                setSaveAsOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#18181e] px-2 py-0.5 text-[10px] text-zinc-200 hover:bg-[#22222a] whitespace-nowrap"
            >
              <Copy className="h-3 w-3" />
              <span>{t.designerSaveAs}</span>
            </button>

            <button
              type="button"
              data-testid="designer-send-controller-btn"
              onClick={() => {
                onSaveTemplate(draft);
                onSendToController(draft.id);
              }}
              className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-[#1e1e25] px-2 py-0.5 text-[10px] font-medium text-zinc-100 hover:bg-[#282832] whitespace-nowrap"
            >
              <Send className="h-3 w-3" />
              <span>{t.designerSendController}</span>
            </button>

            <button
              type="button"
              data-testid="designer-ai-toggle-btn"
              onClick={() => setAiPanelOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#18181e] px-2 py-0.5 text-[10px] text-zinc-300 hover:bg-[#22222a] whitespace-nowrap"
            >
              <Sparkles className="h-3 w-3" />
              <span>{t.designerGeminiBtn}</span>
            </button>

            {saveNotice && (
              <span className="text-[10px] text-zinc-300 px-1.5">
                {saveNotice}
              </span>
            )}
          </div>
        </div>

        {/* Save As Bar */}
        {saveAsOpen && (
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 bg-[#16161b] px-2.5 py-1.5 text-[10.5px]">
            <span className="font-medium text-zinc-300">{t.designerSaveAs}:</span>
            <input
              type="text"
              data-testid="designer-save-as-input"
              value={saveAsName}
              onChange={(e) => setSaveAsName(e.target.value)}
              placeholder="New template name..."
              className="w-52 rounded border border-zinc-700 bg-[#0c0c0f] px-2 py-0.5 text-[10.5px] text-zinc-100"
            />
            <button
              type="button"
              data-testid="designer-save-as-confirm"
              onClick={handleConfirmSaveAs}
              className="rounded bg-zinc-100 px-2.5 py-0.5 text-[10px] font-medium text-zinc-950 hover:bg-white"
            >
              Confirm Save As
            </button>
            <button
              type="button"
              onClick={() => setSaveAsOpen(false)}
              className="rounded border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-300"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Gemini AI Overlay & Animation Designer Drawer */}
        {aiPanelOpen && (
          <div
            data-testid="designer-ai-panel"
            className="flex flex-wrap items-center gap-2 border-b border-zinc-800 bg-[#16161b] px-2.5 py-1.5 text-[10.5px]"
          >
            <Sparkles className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
            <input
              type="text"
              data-testid="designer-ai-prompt"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder={t.designerGeminiPlaceholder}
              className="min-w-[240px] flex-1 rounded border border-zinc-700 bg-[#0c0c0f] px-2.5 py-1 text-[10.5px] text-zinc-100"
            />
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => handleRunGeminiDesigner("generate-template")}
              className="rounded bg-zinc-100 px-2.5 py-1 text-[10px] font-medium text-zinc-950 hover:bg-white disabled:opacity-50 whitespace-nowrap"
            >
              {aiBusy ? "Generating..." : t.designerAiGenerateLayout}
            </button>
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => handleRunGeminiDesigner("choreograph-animations")}
              className="rounded border border-zinc-700 bg-[#1e1e25] px-2.5 py-1 text-[10px] text-zinc-200 hover:bg-[#272730] disabled:opacity-50 whitespace-nowrap"
            >
              {aiBusy ? "Working..." : t.designerAiChoreograph}
            </button>
            {aiError && (
              <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-200">
                {aiError}
              </span>
            )}
          </div>
        )}

        {/* Active Ribbon Controls Row */}
        <div className="relative flex flex-nowrap items-stretch gap-2 px-2.5 py-1 text-[9.5px] min-h-[70px] overflow-x-auto bg-[#141418]">
          {ribbonTab === "animations" && (
            <>
              {/* Storyboard Playback + Auto Animate + Keyframe */}
              <div className="flex items-center gap-1.5 border-r border-zinc-800 pr-2.5 shrink-0">
                <button
                  type="button"
                  data-testid="designer-play-btn"
                  onClick={() => handlePlayStoryboard(activeStoryboard)}
                  className="flex flex-col items-center justify-center rounded border border-zinc-800 bg-[#18181e] px-2 py-1 text-zinc-200 hover:bg-[#23232c]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span className="text-[9px] font-normal mt-0.5">Play</span>
                </button>
                <button
                  type="button"
                  data-testid="designer-inout-preview-btn"
                  onClick={handleToggleInOutPreview}
                  className={`flex flex-col items-center justify-center rounded border px-2 py-1 whitespace-nowrap ${
                    livePhase === "in"
                      ? "border-zinc-500 bg-[#23232c] text-zinc-100"
                      : "border-zinc-800 bg-[#18181e] text-zinc-400"
                  }`}
                >
                  <Repeat className="h-3.5 w-3.5" />
                  <span className="text-[9px] font-normal mt-0.5">
                    {livePhase === "in" ? "Phase IN" : "Phase OUT"}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="ribbon-auto-animate-btn"
                  onClick={handleAutoAnimate}
                  className="flex flex-col items-center justify-center rounded border border-zinc-800 bg-[#18181e] px-2 py-1 text-zinc-200 hover:bg-[#23232c]"
                  title={activeAutoPresetName ? `Active: ${activeAutoPresetName}` : "Auto Animate"}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span className="text-[9px] font-normal mt-0.5">Auto</span>
                </button>
                <button
                  type="button"
                  data-testid="ribbon-add-keyframe-btn"
                  disabled={!selectedEl}
                  onClick={handleAddKeyframeForSelected}
                  className="flex flex-col items-center justify-center rounded border border-zinc-800 bg-[#18181e] px-2 py-1 text-zinc-200 hover:bg-[#23232c] disabled:opacity-35 whitespace-nowrap"
                >
                  <Diamond className="h-3.5 w-3.5" />
                  <span className="text-[9px] font-normal mt-0.5">+ KF</span>
                </button>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9px] text-zinc-500">Storyboard</span>
                  <select
                    aria-label="Animation Mode"
                    data-testid="designer-anim-mode-select"
                    value={activeStoryboard}
                    onChange={(e) => handleStoryboardChange(e.target.value as StoryboardType)}
                    className="rounded border border-zinc-800 bg-[#0c0c0f] px-1.5 py-0.5 text-[9.5px] text-zinc-200 font-normal"
                  >
                    <option value="TransitionIn">TransitionIn</option>
                    <option value="TransitionOut">TransitionOut</option>
                    <option value="DataChangeIn">DataChangeIn</option>
                    <option value="DataChangeOut">DataChangeOut</option>
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9px] text-zinc-500">Slot</span>
                  <div className="flex items-center gap-0.5">
                    {([1, 2, 3] as const).map((slotNum) => {
                      const has = selectedSlotAnims.some((a) => a.slot === slotNum && a.transition !== "none");
                      return (
                        <button
                          key={slotNum}
                          type="button"
                          onClick={() => setActiveSlot(slotNum)}
                          className={`w-5 h-5 rounded font-mono text-[9.5px] font-normal border ${
                            activeSlot === slotNum
                              ? "bg-zinc-100 border-zinc-100 text-zinc-950 font-medium"
                              : has
                                ? "bg-[#23232c] border-zinc-600 text-zinc-100"
                                : "border-zinc-800 bg-[#18181e] text-zinc-400"
                          }`}
                        >
                          {slotNum}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setShowAnimPopup((v) => !v)}
                      title="Open Floating Animations Menu"
                      className={`ml-0.5 rounded border px-1.5 py-0.5 text-[9.5px] font-normal ${
                        showAnimPopup
                          ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                          : "border-zinc-800 bg-[#18181e] text-zinc-300 hover:bg-[#23232c]"
                      }`}
                    >
                      More
                    </button>
                  </div>
                </div>
              </div>

              {/* Transitions Gallery + Full 39 GT Effects Select */}
              <div className="border-r border-zinc-800 pr-2.5 shrink-0">
                <div className="flex items-center justify-between gap-2 text-[9px] text-zinc-400 mb-0.5">
                  <span className="truncate max-w-[160px]">
                    Effects ({selectedEl ? selectedEl.name : "Layer"} · S{activeSlot})
                  </span>
                  <select
                    aria-label="All Transition Effects"
                    disabled={!selectedEl}
                    value={currentAnimSpec?.transition || "none"}
                    onChange={(e) => {
                      const val = e.target.value as AnimationTransitionType;
                      if (val === "none" && selectedEl) {
                        deleteSlotAnimation(selectedEl.id, activeStoryboard, activeSlot);
                      } else {
                        updateSelectedAnim({ transition: val });
                      }
                    }}
                    className="rounded border border-zinc-800 bg-[#0c0c0f] px-1.5 py-0.5 text-[9.5px] text-zinc-200"
                  >
                    {ANIMATION_TRANSITIONS.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-6 gap-0.5">
                  {ANIMATION_GALLERY_CATALOG.map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      disabled={!selectedEl}
                      onClick={() => {
                        if (tr.id === "none" && selectedEl) {
                          deleteSlotAnimation(selectedEl.id, activeStoryboard, activeSlot);
                        } else {
                          updateSelectedAnim({ transition: tr.id });
                        }
                      }}
                      className={`rounded border px-1.5 py-0.5 text-[9.5px] font-normal transition-colors whitespace-nowrap ${
                        (currentAnimSpec?.transition || "none") === tr.id
                          ? "bg-zinc-100 border-zinc-100 text-zinc-950 font-medium"
                          : "border-zinc-800 bg-[#18181e] text-zinc-300 hover:bg-[#23232c] disabled:opacity-35"
                      }`}
                    >
                      {tr.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Timing: Delay, Duration, Style, Reverse */}
              <div className="flex items-center gap-1.5 border-r border-zinc-800 pr-2.5 shrink-0">
                <div className="grid grid-cols-2 gap-x-1.5 gap-y-1">
                  <label className="flex items-center gap-1 text-[9.5px]">
                    <span className="text-zinc-400">Delay</span>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="10"
                      disabled={!selectedEl}
                      value={currentAnimSpec?.delay ?? 0}
                      onChange={(e) =>
                        updateSelectedAnim({
                          delay: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-12 rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0.5 font-mono tabular-nums text-[9.5px] text-zinc-200"
                    />
                  </label>
                  <label className="flex items-center gap-1 text-[9.5px]">
                    <span className="text-zinc-400">Dur</span>
                    <input
                      type="number"
                      step="0.05"
                      min="0.05"
                      max="10"
                      disabled={!selectedEl}
                      value={currentAnimSpec?.duration ?? 0.45}
                      onChange={(e) =>
                        updateSelectedAnim({
                          duration: Math.max(0.05, Number(e.target.value) || 0.45),
                        })
                      }
                      className="w-12 rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0.5 font-mono tabular-nums text-[9.5px] text-zinc-200"
                    />
                  </label>
                  <label className="col-span-2 flex items-center gap-1 text-[9.5px]">
                    <span className="text-zinc-400">Style</span>
                    <select
                      disabled={!selectedEl}
                      value={currentAnimSpec?.easing || "cubic-out"}
                      onChange={(e) =>
                        updateSelectedAnim({
                          easing: e.target.value as AnimationEasingType,
                        })
                      }
                      className="flex-1 rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0.5 text-[9.5px] text-zinc-200"
                    >
                      {ANIMATION_EASINGS.map((ease) => (
                        <option key={ease.id} value={ease.id}>
                          {ease.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="inline-flex items-center gap-1 text-[9.5px] text-zinc-300 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    disabled={!selectedEl}
                    checked={Boolean(currentAnimSpec?.reverse)}
                    onChange={(e) =>
                      updateSelectedAnim({ reverse: e.target.checked })
                    }
                    className="accent-zinc-300"
                  />
                  <span>Rev</span>
                </label>
              </div>

              {/* 9-way Direction Grid + Center Axis */}
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="grid grid-cols-3 gap-0.5">
                  {DIRECTION_GRID.map((dir) => {
                    const Icon = dir.icon;
                    const active = (currentAnimSpec?.direction || "bottom") === dir.id;
                    return (
                      <button
                        key={dir.id}
                        type="button"
                        title={`Direction: ${dir.title}`}
                        disabled={!selectedEl}
                        onClick={() => updateSelectedAnim({ direction: dir.id })}
                        className={`flex h-5 w-5 items-center justify-center rounded border ${
                          active
                            ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                            : "border-zinc-800 bg-[#18181e] text-zinc-400 hover:bg-[#23232c]"
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                      </button>
                    );
                  })}
                </div>
                {(currentAnimSpec?.direction || "bottom") === "center" && (
                  <div className="flex flex-col gap-0.5">
                    {(["X", "Y", "XY"] as CenterAxis[]).map((ax) => (
                      <button
                        key={ax}
                        type="button"
                        disabled={!selectedEl}
                        onClick={() => updateSelectedAnim({ centerAxis: ax })}
                        className={`rounded px-1 py-0 text-[9px] font-mono border leading-4 ${
                          (currentAnimSpec?.centerAxis || "XY") === ax
                            ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                            : "border-zinc-800 bg-[#18181e] text-zinc-400"
                        }`}
                      >
                        {ax}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {ribbonTab === "home" && (
            <div data-testid="ribbon-home-panel" className="flex flex-nowrap items-stretch gap-2 w-full">
              {/* Group 1: Undo / Redo */}
              <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                <div className="flex items-center gap-1 pt-0.5">
                  <div className="flex flex-col items-center">
                    <button
                      type="button"
                      title="Undo"
                      onClick={handleUndo}
                      disabled={undoStack.length === 0}
                      className="flex flex-col items-center justify-center rounded border border-zinc-800 bg-[#18181e] px-2 py-1 hover:bg-[#23232c] disabled:opacity-35"
                    >
                      <Undo2 className="h-3.5 w-3.5 text-zinc-200" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRibbonPopover((p) => (p === "undo" ? null : "undo"))}
                      className="text-[8.5px] text-zinc-400 hover:text-zinc-200 leading-tight mt-0.5"
                      title="Undo History Options"
                    >
                      ▾
                    </button>
                  </div>
                  <div className="flex flex-col items-center">
                    <button
                      type="button"
                      title="Redo"
                      onClick={handleRedo}
                      disabled={redoStack.length === 0}
                      className="flex flex-col items-center justify-center rounded border border-zinc-800 bg-[#18181e] px-2 py-1 hover:bg-[#23232c] disabled:opacity-35"
                    >
                      <Redo2 className="h-3.5 w-3.5 text-zinc-200" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRibbonPopover((p) => (p === "undo" ? null : "undo"))}
                      className="text-[8.5px] text-zinc-400 hover:text-zinc-200 leading-tight mt-0.5"
                      title="Redo Options"
                    >
                      ▾
                    </button>
                  </div>
                </div>
                <span className="text-center text-[9px] text-zinc-500">Undo</span>
              </div>

              {/* Group 2: Clipboard (Cut, Copy, Paste) */}
              <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                <div className="flex items-center gap-1 pt-0.5">
                  <button
                    type="button"
                    data-testid="home-cut-btn"
                    disabled={!selectedEl}
                    onClick={() => {
                      if (!selectedEl) return;
                      setClipboardEl(structuredClone(selectedEl));
                      const next = draft.elements.filter((e) => e.id !== selectedEl.id);
                      commitDraft({ ...draft, elements: next });
                      setSelectedId(next[0]?.id || null);
                    }}
                    className="flex flex-col items-center justify-center rounded border border-zinc-800 bg-[#18181e] px-2 py-1 hover:bg-[#23232c] disabled:opacity-35"
                  >
                    <Scissors className="h-3.5 w-3.5 text-zinc-200" />
                    <span className="text-[9px] text-zinc-400 mt-0.5">Cut</span>
                  </button>
                  <button
                    type="button"
                    data-testid="home-copy-btn"
                    disabled={!selectedEl}
                    onClick={() => {
                      if (!selectedEl) return;
                      setClipboardEl(structuredClone(selectedEl));
                      showTempToolNotice(`Copied "${selectedEl.name}"`);
                    }}
                    className="flex flex-col items-center justify-center rounded border border-zinc-800 bg-[#18181e] px-2 py-1 hover:bg-[#23232c] disabled:opacity-35"
                  >
                    <Copy className="h-3.5 w-3.5 text-zinc-200" />
                    <span className="text-[9px] text-zinc-400 mt-0.5">Copy</span>
                  </button>
                  <button
                    type="button"
                    data-testid="home-paste-btn"
                    disabled={!clipboardEl}
                    onClick={() => {
                      if (!clipboardEl) return;
                      const pasted: OverlayElement = {
                        ...structuredClone(clipboardEl),
                        id: `el-${Date.now().toString(36)}`,
                        name: `${clipboardEl.name} Copy`,
                        x: Math.min(92, clipboardEl.x + 2),
                        y: Math.min(92, clipboardEl.y + 2),
                      };
                      commitDraft({ ...draft, elements: [...draft.elements, pasted] });
                      setSelectedId(pasted.id);
                    }}
                    className="flex flex-col items-center justify-center rounded border border-zinc-800 bg-[#18181e] px-2 py-1 hover:bg-[#23232c] disabled:opacity-35"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5 text-zinc-200" />
                    <span className="text-[9px] text-zinc-400 mt-0.5">Paste</span>
                  </button>
                </div>
                <span className="text-center text-[9px] text-zinc-500">Clipboard</span>
              </div>

              {/* Group 3: Font (matching screenshot Font block + inline text editor) */}
              <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                {(() => {
                  const isTextEl = Boolean(selectedEl && isTextLikeElementType(selectedEl.type));
                  return (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1">
                        <select
                          aria-label="Font Family"
                          data-testid="format-font-family"
                          disabled={!isTextEl}
                          value={selectedEl?.fontFamily || FONT_FAMILY_OPTIONS[3].value}
                          onChange={(e) => updateSelectedElement({ fontFamily: e.target.value })}
                          className="w-[104px] rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0.5 text-[9.5px] text-zinc-200 disabled:opacity-40"
                        >
                          {FONT_FAMILY_OPTIONS.map((f) => (
                            <option key={f.label} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Font Weight"
                          disabled={!isTextEl}
                          value={selectedEl?.fontWeight || "normal"}
                          onChange={(e) =>
                            updateSelectedElement({
                              fontWeight: e.target.value as OverlayElement["fontWeight"],
                            })
                          }
                          className="w-[66px] rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0.5 text-[9.5px] text-zinc-200 disabled:opacity-40"
                        >
                          <option value="normal">Regular</option>
                          <option value="bold">Bold</option>
                          <option value="black">Black</option>
                        </select>
                        <input
                          type="number"
                          aria-label="Font Size"
                          data-testid="format-font-size"
                          disabled={!isTextEl}
                          min={8}
                          max={160}
                          value={selectedEl?.fontSize ?? 34}
                          onChange={(e) =>
                            updateSelectedElement({ fontSize: Math.max(8, Number(e.target.value) || 34) })
                          }
                          className="w-[40px] rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0.5 text-center font-mono text-[9.5px] text-zinc-200 tabular-nums disabled:opacity-40"
                        />
                        <button
                          type="button"
                          title="Increase Font Size"
                          data-testid="format-font-grow"
                          disabled={!isTextEl}
                          onClick={() =>
                            selectedEl &&
                            updateSelectedElement({ fontSize: Math.min(160, (selectedEl.fontSize ?? 34) + 2) })
                          }
                          className="rounded border border-zinc-800 bg-[#18181e] px-1 py-0.5 text-[9px] text-zinc-200 hover:bg-[#23232c] disabled:opacity-40"
                        >
                          A+
                        </button>
                        <button
                          type="button"
                          title="Decrease Font Size"
                          data-testid="format-font-shrink"
                          disabled={!isTextEl}
                          onClick={() =>
                            selectedEl &&
                            updateSelectedElement({ fontSize: Math.max(8, (selectedEl.fontSize ?? 34) - 2) })
                          }
                          className="rounded border border-zinc-800 bg-[#18181e] px-1 py-0.5 text-[9px] text-zinc-200 hover:bg-[#23232c] disabled:opacity-40"
                        >
                          A-
                        </button>
                        {isTextEl && (
                          <input
                            type="text"
                            aria-label="Text Content"
                            data-testid="format-text-input"
                            value={selectedEl?.text ?? ""}
                            onChange={(e) => updateSelectedElement({ text: e.target.value })}
                            placeholder="Text..."
                            className="w-24 rounded border border-zinc-800 bg-[#0c0c0f] px-1.5 py-0.5 text-[9.5px] text-zinc-100"
                          />
                        )}
                      </div>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          title="Bold"
                          data-testid="format-bold-btn"
                          disabled={!isTextEl}
                          onClick={() =>
                            selectedEl &&
                            updateSelectedElement({
                              fontWeight:
                                selectedEl.fontWeight === "bold" || selectedEl.fontWeight === "black"
                                  ? "normal"
                                  : "bold",
                            })
                          }
                          className={`rounded border p-1 disabled:opacity-40 ${
                            isTextEl && (selectedEl?.fontWeight === "bold" || selectedEl?.fontWeight === "black")
                              ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                              : "border-zinc-800 bg-[#18181e] text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          <Bold className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Italic"
                          data-testid="format-italic-btn"
                          disabled={!isTextEl}
                          onClick={() =>
                            selectedEl &&
                            updateSelectedElement({
                              fontStyle: selectedEl.fontStyle === "italic" ? "normal" : "italic",
                            })
                          }
                          className={`rounded border p-1 disabled:opacity-40 ${
                            isTextEl && selectedEl?.fontStyle === "italic"
                              ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                              : "border-zinc-800 bg-[#18181e] text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          <Italic className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Underline"
                          data-testid="format-underline-btn"
                          disabled={!isTextEl}
                          onClick={() => {
                            if (!selectedEl) return;
                            const cur = selectedEl.textDecoration || "none";
                            const hasU = cur.includes("underline");
                            const hasS = cur.includes("line-through");
                            const next =
                              !hasU && hasS
                                ? "underline line-through"
                                : !hasU
                                  ? "underline"
                                  : hasS
                                    ? "line-through"
                                    : "none";
                            updateSelectedElement({ textDecoration: next });
                          }}
                          className={`rounded border p-1 disabled:opacity-40 ${
                            isTextEl && selectedEl?.textDecoration?.includes("underline")
                              ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                              : "border-zinc-800 bg-[#18181e] text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          <Underline className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Strikethrough"
                          data-testid="format-strike-btn"
                          disabled={!isTextEl}
                          onClick={() => {
                            if (!selectedEl) return;
                            const cur = selectedEl.textDecoration || "none";
                            const hasU = cur.includes("underline");
                            const hasS = cur.includes("line-through");
                            const next =
                              hasU && !hasS
                                ? "underline line-through"
                                : !hasS
                                  ? "line-through"
                                  : hasU
                                    ? "underline"
                                    : "none";
                            updateSelectedElement({ textDecoration: next });
                          }}
                          className={`rounded border p-1 disabled:opacity-40 ${
                            isTextEl && selectedEl?.textDecoration?.includes("line-through")
                              ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                              : "border-zinc-800 bg-[#18181e] text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          <Strikethrough className="h-3 w-3" />
                        </button>

                        <div className="inline-flex items-center gap-0.5 rounded border border-zinc-800 bg-[#0c0c0f] px-1">
                          <CaseSensitive className="h-3 w-3 text-zinc-400" />
                          <select
                            aria-label="Text Case"
                            data-testid="format-text-case"
                            disabled={!isTextEl}
                            value={selectedEl?.textTransform || "none"}
                            onChange={(e) =>
                              updateSelectedElement({
                                textTransform: e.target.value as OverlayElement["textTransform"],
                              })
                            }
                            className="bg-transparent py-0.5 text-[9.5px] text-zinc-200 focus:outline-none disabled:opacity-40"
                          >
                            <option value="none">Aa</option>
                            <option value="uppercase">UPPER</option>
                            <option value="lowercase">lower</option>
                            <option value="capitalize">Title</option>
                          </select>
                        </div>

                        <button
                          type="button"
                          title="Right-to-Left Text Direction"
                          data-testid="home-rtl-btn"
                          disabled={!isTextEl}
                          onClick={() =>
                            selectedEl && updateSelectedElement({ rtl: !selectedEl.rtl })
                          }
                          className={`rounded border px-1 py-0.5 font-mono text-[9px] disabled:opacity-40 ${
                            isTextEl && selectedEl?.rtl
                              ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                              : "border-zinc-800 bg-[#18181e] text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          RTL
                        </button>

                        <label className="inline-flex items-center gap-0.5 pl-0.5" title="Text Color">
                          <span className="text-[10px] text-zinc-300 border-b border-zinc-500 leading-none">
                            A
                          </span>
                          <input
                            type="color"
                            aria-label="Font Color"
                            data-testid="format-text-color"
                            disabled={!isTextEl}
                            value={selectedEl?.textColor || "#ffffff"}
                            onChange={(e) => updateSelectedElement({ textColor: e.target.value })}
                            className="h-5 w-6 rounded border border-zinc-800 bg-transparent cursor-pointer disabled:opacity-40"
                          />
                        </label>
                        <label className="inline-flex items-center gap-0.5" title="Text Highlight">
                          <Highlighter className="h-3 w-3 text-zinc-400" />
                          <input
                            type="color"
                            aria-label="Text Highlight Color"
                            data-testid="format-highlight-color"
                            disabled={!isTextEl}
                            value={selectedEl?.textBgColor || "#27272a"}
                            onChange={(e) => updateSelectedElement({ textBgColor: e.target.value })}
                            className="h-5 w-6 rounded border border-zinc-800 bg-transparent cursor-pointer disabled:opacity-40"
                          />
                        </label>
                        <button
                          type="button"
                          title="Clear Text Formatting"
                          data-testid="format-clear-btn"
                          disabled={!isTextEl}
                          onClick={() =>
                            updateSelectedElement({
                              fontWeight: "normal",
                              fontStyle: "normal",
                              textDecoration: "none",
                              textTransform: "none",
                              textBgColor: undefined,
                              textOutlineWidth: 0,
                              listStyle: "none",
                              rtl: false,
                            })
                          }
                          className="rounded border border-zinc-800 bg-[#18181e] p-1 text-zinc-400 hover:text-zinc-200 disabled:opacity-40"
                        >
                          <Eraser className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })()}
                <span className="text-center text-[9px] text-zinc-500">Font</span>
              </div>

              {/* Group 4: Text (Alignment, Vertical Align, Wrap, Indent, Tracking, Line Height, List) */}
              <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                {(() => {
                  const isTextEl = Boolean(selectedEl && isTextLikeElementType(selectedEl.type));
                  return (
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-0.5">
                        {(
                          [
                            { id: "left", icon: AlignLeft, label: "Align Left" },
                            { id: "center", icon: AlignCenter, label: "Align Center" },
                            { id: "right", icon: AlignRight, label: "Align Right" },
                            { id: "justify", icon: AlignJustify, label: "Justify" },
                          ] as const
                        ).map((al) => {
                          const Icon = al.icon;
                          return (
                            <button
                              key={al.id}
                              type="button"
                              title={al.label}
                              data-testid={`format-align-${al.id}`}
                              disabled={!isTextEl}
                              onClick={() => updateSelectedElement({ textAlign: al.id })}
                              className={`rounded border p-1 disabled:opacity-40 ${
                                isTextEl && selectedEl?.textAlign === al.id
                                  ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                                  : "border-zinc-800 bg-[#18181e] text-zinc-400 hover:text-zinc-200"
                              }`}
                            >
                              <Icon className="h-3 w-3" />
                            </button>
                          );
                        })}

                        <div className="h-4 w-px bg-zinc-800 mx-0.5" />

                        {(["top", "middle", "bottom"] as const).map((va) => (
                          <button
                            key={va}
                            type="button"
                            title={`Vertical Align ${va}`}
                            data-testid={`format-valign-${va}`}
                            disabled={!isTextEl}
                            onClick={() => updateSelectedElement({ verticalAlign: va })}
                            className={`rounded border px-1.5 py-0.5 text-[9.5px] uppercase disabled:opacity-40 ${
                              isTextEl && (selectedEl?.verticalAlign || "middle") === va
                                ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                                : "border-zinc-800 bg-[#18181e] text-zinc-400 hover:text-zinc-200"
                            }`}
                          >
                            {va[0]}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          title="Word Wrap"
                          data-testid="format-wrap-btn"
                          disabled={!isTextEl}
                          onClick={() =>
                            selectedEl && updateSelectedElement({ wordWrap: !(selectedEl.wordWrap ?? true) })
                          }
                          className={`rounded border p-1 disabled:opacity-40 ${
                            isTextEl && selectedEl?.wordWrap !== false
                              ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                              : "border-zinc-800 bg-[#18181e] text-zinc-400"
                          }`}
                        >
                          <WrapText className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Auto-Fit Text Size to Box"
                          data-testid="format-autofit-btn"
                          disabled={!isTextEl}
                          onClick={() => {
                            if (!selectedEl) return;
                            const estPx = Math.max(12, Math.min(96, Math.round(selectedEl.h * 5.8)));
                            updateSelectedElement({ fontSize: estPx, wordWrap: true });
                          }}
                          className="rounded border border-zinc-800 bg-[#18181e] p-1 text-zinc-300 hover:bg-[#23232c] disabled:opacity-40"
                        >
                          <Scaling className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Cycle Padding / Indent"
                          disabled={!isTextEl}
                          onClick={() =>
                            selectedEl &&
                            updateSelectedElement({
                              textPadding: ((selectedEl.textPadding ?? 0) + 4) % 20,
                            })
                          }
                          className="rounded border border-zinc-800 bg-[#18181e] p-1 text-zinc-300 hover:bg-[#23232c] disabled:opacity-40"
                        >
                          <Indent className="h-3 w-3" />
                        </button>
                        <label className="inline-flex items-center gap-0.5 rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0.5" title="Letter Spacing (AV)">
                          <span className="text-[9px] text-zinc-500">AV</span>
                          <input
                            type="number"
                            aria-label="Letter Spacing"
                            data-testid="format-letter-spacing"
                            disabled={!isTextEl}
                            step={0.02}
                            min={-0.1}
                            max={0.6}
                            value={selectedEl?.letterSpacing ?? 0.02}
                            onChange={(e) =>
                              updateSelectedElement({ letterSpacing: Number(e.target.value) || 0 })
                            }
                            className="w-[38px] bg-transparent text-center font-mono text-[9.5px] text-zinc-200 focus:outline-none disabled:opacity-40"
                          />
                        </label>
                        <select
                          aria-label="Line Spacing"
                          data-testid="format-line-height"
                          disabled={!isTextEl}
                          value={selectedEl?.lineHeight ?? 1.1}
                          onChange={(e) =>
                            updateSelectedElement({ lineHeight: Number(e.target.value) || 1.1 })
                          }
                          className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0.5 font-mono text-[9.5px] text-zinc-200 disabled:opacity-40"
                        >
                          <option value={1}>1.0</option>
                          <option value={1.1}>1.1</option>
                          <option value={1.25}>1.25</option>
                          <option value={1.5}>1.5</option>
                          <option value={2}>2.0</option>
                        </select>
                        <button
                          type="button"
                          title="Bullets List"
                          data-testid="format-list-bullet"
                          disabled={!isTextEl}
                          onClick={() =>
                            selectedEl &&
                            updateSelectedElement({
                              listStyle: selectedEl.listStyle === "bullet" ? "none" : "bullet",
                            })
                          }
                          className={`rounded border p-1 disabled:opacity-40 ${
                            isTextEl && selectedEl?.listStyle === "bullet"
                              ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                              : "border-zinc-800 bg-[#18181e] text-zinc-400"
                          }`}
                        >
                          <List className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Numbered List"
                          data-testid="format-list-number"
                          disabled={!isTextEl}
                          onClick={() =>
                            selectedEl &&
                            updateSelectedElement({
                              listStyle: selectedEl.listStyle === "number" ? "none" : "number",
                            })
                          }
                          className={`rounded border p-1 disabled:opacity-40 ${
                            isTextEl && selectedEl?.listStyle === "number"
                              ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                              : "border-zinc-800 bg-[#18181e] text-zinc-400"
                          }`}
                        >
                          <ListOrdered className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })()}
                <span className="text-center text-[9px] text-zinc-500">Text</span>
              </div>

              {/* Group 5: Fill */}
              <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                <div className="flex flex-col items-center gap-0.5 pt-0.5">
                  <button
                    type="button"
                    aria-label="Fill Color"
                    data-testid="home-fill-color"
                    disabled={!selectedEl}
                    onClick={() => {
                      setRibbonPopover((p) => (p === "fill" ? null : "fill"));
                      setArrangeMenu(null);
                    }}
                    className="flex flex-col items-center cursor-pointer disabled:opacity-35"
                    title="Layer Fill Color (Solid Color / Gradient)"
                  >
                    <div className="grid grid-cols-2 h-6 w-6 overflow-hidden rounded border border-slate-600 p-0.5 bg-[#121a2a]">
                      <span className="bg-sky-300/70 rounded-tl-xs" />
                      <span className="bg-slate-400 rounded-tr-xs" />
                      <span className="bg-slate-600 rounded-bl-xs" />
                      <span
                        className="rounded-br-xs"
                        style={{
                          background:
                            selectedEl?.fillGradient || selectedEl?.fillColor || "#27272a",
                        }}
                      />
                    </div>
                  </button>
                  <button
                    type="button"
                    data-testid="home-fill-menu-btn"
                    disabled={!selectedEl}
                    onClick={() => {
                      setRibbonPopover((p) => (p === "fill" ? null : "fill"));
                      setArrangeMenu(null);
                    }}
                    className={`rounded px-1 text-[8.5px] disabled:opacity-35 ${
                      ribbonPopover === "fill"
                        ? "bg-sky-400 text-slate-950 font-semibold"
                        : "text-zinc-300 hover:text-white"
                    }`}
                    title="Solid Color & Gradient Options"
                  >
                    Color ▾
                  </button>
                </div>
                <span className="text-center text-[9px] text-zinc-500">Fill</span>
              </div>

              {/* Group 6: Stroke */}
              <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  <div className="grid grid-cols-[auto_74px] items-center gap-x-1.5 gap-y-0.5 text-[9.5px]">
                    <span className="text-zinc-400">Thickness</span>
                    <input
                      type="number"
                      aria-label="Stroke Thickness"
                      data-testid="home-stroke-width"
                      min={0}
                      max={16}
                      disabled={!selectedEl}
                      value={selectedEl?.strokeWidth ?? 0}
                      onChange={(e) =>
                        updateSelectedElement({ strokeWidth: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 disabled:opacity-40"
                    />
                    <span className="text-zinc-400">Style</span>
                    <select
                      aria-label="Stroke Style"
                      data-testid="home-stroke-style"
                      disabled={!selectedEl}
                      value={selectedEl?.strokeStyle || "solid"}
                      onChange={(e) =>
                        updateSelectedElement({
                          strokeStyle: e.target.value as OverlayElement["strokeStyle"],
                        })
                      }
                      className="w-full rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 text-[9.5px] text-zinc-200 disabled:opacity-40"
                    >
                      <option value="solid">Solid</option>
                      <option value="dashed">Dashed</option>
                      <option value="dotted">Dotted</option>
                      <option value="double">Double</option>
                    </select>
                    <span className="text-zinc-400">Corners</span>
                    <select
                      aria-label="Stroke Corners"
                      data-testid="home-stroke-corners"
                      disabled={!selectedEl}
                      value={selectedEl?.strokeCorners || "rounded"}
                      onChange={(e) =>
                        updateSelectedElement({
                          strokeCorners: e.target.value as OverlayElement["strokeCorners"],
                        })
                      }
                      className="w-full rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 text-[9.5px] text-zinc-200 disabled:opacity-40"
                    >
                      <option value="rounded">Rounded</option>
                      <option value="sharp">Sharp</option>
                    </select>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    <label className="cursor-pointer" title="Pick Stroke Color">
                      <div className="flex h-6 w-6 items-center justify-center rounded border border-zinc-700 bg-[#18181e] p-1">
                        <div
                          className="h-full w-full rounded-xs border-2"
                          style={{ borderColor: selectedEl?.strokeColor || "#a1a1aa" }}
                        />
                      </div>
                      <input
                        type="color"
                        aria-label="Stroke Color"
                        data-testid="home-stroke-color"
                        disabled={!selectedEl}
                        value={
                          selectedEl?.strokeColor && selectedEl.strokeColor.startsWith("#")
                            ? selectedEl.strokeColor
                            : "#a1a1aa"
                        }
                        onChange={(e) => updateSelectedElement({ strokeColor: e.target.value })}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={!selectedEl}
                      onClick={() => {
                        setRibbonPopover((p) => (p === "stroke" ? null : "stroke"));
                        setArrangeMenu(null);
                      }}
                      className={`rounded px-1 text-[8.5px] disabled:opacity-35 ${
                        ribbonPopover === "stroke"
                          ? "bg-zinc-200 text-zinc-950"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                      title="Stroke Swatch Options"
                    >
                      Color ▾
                    </button>
                  </div>
                </div>
                <span className="text-center text-[9px] text-zinc-500">Stroke</span>
              </div>

              {/* Group 7: Image */}
              <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    data-testid="home-image-browse-btn"
                    onClick={() => imageUploadInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#18181e] px-2 py-0.5 text-[9.5px] text-zinc-200 hover:bg-[#23232c]"
                  >
                    <Upload className="h-3 w-3 text-zinc-400" />
                    <span>Browse</span>
                  </button>
                  <label className="flex items-center gap-1 text-[9.5px] text-zinc-400">
                    <span>Size Mode</span>
                    <select
                      aria-label="Image Size Mode"
                      data-testid="home-image-size-mode"
                      disabled={!selectedEl || selectedEl.type !== "image"}
                      value={selectedEl?.imageSizeMode || "contain"}
                      onChange={(e) =>
                        updateSelectedElement({
                          imageSizeMode: e.target.value as OverlayElement["imageSizeMode"],
                        })
                      }
                      className="w-[68px] rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 text-[9.5px] text-zinc-200 disabled:opacity-40"
                    >
                      <option value="contain">Contain</option>
                      <option value="cover">Cover</option>
                      <option value="fill">Fill</option>
                      <option value="none">None</option>
                    </select>
                  </label>
                </div>
                <span className="text-center text-[9px] text-zinc-500">Image</span>
              </div>

              {/* Group 8: Arrange (Bring Forward, Send Backward, Align, Dock, Create Group Layer) */}
              <div className="relative flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                <div className="flex items-center gap-1 pt-0.5">
                  <div className="flex flex-col items-center">
                    <button
                      type="button"
                      data-testid="home-bring-forward-btn"
                      disabled={!selectedEl}
                      onClick={() => {
                        if (!selectedEl) return;
                        commitDraft({
                          ...draft,
                          elements: reorderElementStep(draft.elements, selectedEl.id, "forward"),
                        });
                      }}
                      className="flex flex-col items-center justify-center rounded border border-zinc-800 bg-[#18181e] px-1.5 py-0.5 hover:bg-[#23232c] disabled:opacity-35 whitespace-nowrap"
                      title="Bring Forward"
                    >
                      <BringToFront className="h-3.5 w-3.5 text-zinc-200" />
                    </button>
                    <button
                      type="button"
                      disabled={!selectedEl}
                      onClick={() => {
                        setArrangeMenu((m) => (m === "forward" ? null : "forward"));
                        setRibbonPopover(null);
                      }}
                      className="text-[8.5px] text-zinc-400 hover:text-zinc-200 leading-tight mt-0.5 disabled:opacity-35"
                    >
                      Bring Forward ▾
                    </button>
                  </div>
                  <div className="flex flex-col items-center">
                    <button
                      type="button"
                      data-testid="home-send-backward-btn"
                      disabled={!selectedEl}
                      onClick={() => {
                        if (!selectedEl) return;
                        commitDraft({
                          ...draft,
                          elements: reorderElementStep(draft.elements, selectedEl.id, "backward"),
                        });
                      }}
                      className="flex flex-col items-center justify-center rounded border border-zinc-800 bg-[#18181e] px-1.5 py-0.5 hover:bg-[#23232c] disabled:opacity-35 whitespace-nowrap"
                      title="Send Backward"
                    >
                      <SendToBack className="h-3.5 w-3.5 text-zinc-200" />
                    </button>
                    <button
                      type="button"
                      disabled={!selectedEl}
                      onClick={() => {
                        setArrangeMenu((m) => (m === "backward" ? null : "backward"));
                        setRibbonPopover(null);
                      }}
                      className="text-[8.5px] text-zinc-400 hover:text-zinc-200 leading-tight mt-0.5 disabled:opacity-35"
                    >
                      Send Backward ▾
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid="home-align-menu-btn"
                    disabled={!selectedEl}
                    onClick={() => {
                      setArrangeMenu((m) => (m === "align" ? null : "align"));
                      setRibbonPopover(null);
                    }}
                    className={`flex flex-col items-center justify-center rounded border px-1.5 py-0.5 disabled:opacity-35 whitespace-nowrap ${
                      arrangeMenu === "align"
                        ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                        : "border-zinc-800 bg-[#18181e] text-zinc-300 hover:bg-[#23232c]"
                    }`}
                  >
                    <AlignCenter className="h-3.5 w-3.5" />
                    <span className="text-[8.5px] leading-tight mt-0.5">Align ▾</span>
                  </button>
                  <button
                    type="button"
                    data-testid="home-dock-menu-btn"
                    disabled={!selectedEl}
                    onClick={() => {
                      setArrangeMenu((m) => (m === "dock" ? null : "dock"));
                      setRibbonPopover(null);
                    }}
                    className={`flex flex-col items-center justify-center rounded border px-1.5 py-0.5 disabled:opacity-35 whitespace-nowrap ${
                      arrangeMenu === "dock"
                        ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                        : "border-zinc-800 bg-[#18181e] text-zinc-300 hover:bg-[#23232c]"
                    }`}
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="text-[8.5px] leading-tight mt-0.5">Dock ▾</span>
                  </button>
                  <button
                    type="button"
                    data-testid="home-create-group-btn"
                    disabled={!selectedEl}
                    onClick={() => {
                      if (!selectedEl) return;
                      updateSelectedElement({
                        groupName: selectedEl.groupName ? undefined : "Group 1",
                      });
                    }}
                    className={`flex flex-col items-center justify-center rounded border px-1.5 py-0.5 disabled:opacity-35 text-center ${
                      selectedEl?.groupName
                        ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                        : "border-zinc-800 bg-[#18181e] text-zinc-300 hover:bg-[#23232c]"
                    }`}
                  >
                    <Group className="h-3.5 w-3.5" />
                    <span className="text-[8px] leading-[1.05] mt-0.5">Create<br />Group Layer</span>
                  </button>
                </div>
                <span className="text-center text-[9px] text-zinc-500">Arrange</span>
              </div>

              {/* Group 9: Layer & Template Quick Actions */}
              <div className="flex flex-col justify-between shrink-0">
                <div className="flex items-center gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={handleCreateBlankTemplate}
                    className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#18181e] px-1.5 py-1 text-[9.5px] text-zinc-300 hover:bg-[#23232c] whitespace-nowrap"
                    title="New Blank Canvas"
                  >
                    <FolderOpen className="h-3 w-3" /> New
                  </button>
                  {selectedEl && (
                    <>
                      <input
                        type="text"
                        aria-label="Selected Element Name"
                        data-testid="home-layer-name-input"
                        value={selectedEl.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val.trim()) {
                            updateSelectedElement({ name: val }, false);
                          } else {
                            setDraft((curr) => ({
                              ...curr,
                              elements: curr.elements.map((x) =>
                                x.id === selectedEl.id ? { ...x, name: val } : x
                              ),
                            }));
                          }
                        }}
                        onBlur={() => {
                          if (!selectedEl.name.trim()) {
                            updateSelectedElement({ name: "Layer" }, false);
                          }
                        }}
                        className="w-24 rounded border border-zinc-800 bg-[#0c0c0f] px-1.5 py-1 text-[9.5px] text-zinc-200 focus:outline-none focus:border-zinc-600"
                        placeholder="Layer name"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const dup = {
                            ...structuredClone(selectedEl),
                            id: `el-${Date.now().toString(36)}`,
                            name: `${selectedEl.name} Copy`,
                            x: Math.min(92, selectedEl.x + 2),
                            y: Math.min(92, selectedEl.y + 2),
                          };
                          commitDraft({ ...draft, elements: [...draft.elements, dup] });
                          setSelectedId(dup.id);
                        }}
                        title="Duplicate Selected Layer"
                        className="rounded border border-zinc-800 bg-[#18181e] p-1 text-zinc-300 hover:bg-[#23232c]"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = draft.elements.filter((e) => e.id !== selectedEl.id);
                          commitDraft({ ...draft, elements: next });
                          setSelectedId(next[0]?.id || null);
                        }}
                        title="Delete Selected Layer"
                        className="rounded border border-zinc-800 bg-[#18181e] p-1 text-zinc-400 hover:bg-[#23232c] hover:text-zinc-200"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </>
                  )}
                  {templates.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteTemplate(draft.id)}
                      className="rounded border border-zinc-800 bg-[#18181e] px-1.5 py-1 text-[9.5px] text-zinc-400 hover:bg-[#23232c] whitespace-nowrap"
                    >
                      Del Tpl
                    </button>
                  )}
                </div>
                <span className="text-center text-[9px] text-zinc-500">Layer</span>
              </div>
            </div>
          )}

          {ribbonTab === "styles" && (() => {
            const presetsForCategory = DESIGNER_STYLE_PRESETS.filter(
              (p) => p.category === styleCategory
            );
            const visiblePresets = presetsForCategory.slice(
              styleScrollOffset,
              styleScrollOffset + 8
            );
            return (
              <div data-testid="ribbon-styles-panel" className="flex flex-nowrap items-center gap-2.5 w-full">
                {/* Left Style Category Picker */}
                <div className="flex flex-col items-center justify-center gap-1 border-r border-zinc-800 pr-2.5 shrink-0">
                  <div className="flex h-7 w-7 items-center justify-center rounded border border-zinc-700 bg-[#1b1b22] text-zinc-200">
                    <Shapes className="h-4 w-4" />
                  </div>
                  <select
                    aria-label="Style Category"
                    data-testid="styles-category-select"
                    value={styleCategory}
                    onChange={(e) => {
                      setStyleCategory(e.target.value as "Basic" | "Studio Monochrome");
                      setStyleScrollOffset(0);
                    }}
                    className="rounded border border-zinc-800 bg-[#0c0c0f] px-1.5 py-0.5 text-[10px] text-zinc-200"
                  >
                    <option value="Basic">Basic</option>
                    <option value="Studio Monochrome">Monochrome</option>
                  </select>
                </div>

                {/* Visual Style Preset Gallery Box */}
                <div className="flex items-center rounded border border-zinc-800 bg-[#0e0e12] p-1 gap-1.5 shrink-0">
                  <div className="flex items-center gap-1.5">
                    {visiblePresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`style-preset-${preset.id}`}
                        disabled={!selectedEl}
                        title={preset.label}
                        onClick={() => {
                          if (!selectedEl) return;
                          updateSelectedElement(applyStylePresetToElement(selectedEl, preset.id));
                        }}
                        className="group relative flex h-12 w-12 items-center justify-center rounded border border-zinc-800/80 bg-[#15151a] p-1 hover:border-zinc-400 disabled:opacity-40 transition-colors"
                      >
                        <div
                          className="h-9 w-9 transition-transform group-hover:scale-105"
                          style={{
                            background: preset.fillGradient || preset.fillColor,
                            border:
                              preset.strokeWidth > 0
                                ? `${Math.min(2, preset.strokeWidth)}px solid ${preset.strokeColor}`
                                : undefined,
                            borderRadius:
                              preset.previewKind === "circle"
                                ? "999px"
                                : preset.previewKind === "rounded"
                                  ? "8px"
                                  : preset.previewKind === "sheen"
                                    ? "3px"
                                    : "0px",
                            clipPath:
                              preset.previewKind === "wedge"
                                ? "polygon(100% 0, 100% 100%, 0 100%)"
                                : undefined,
                          }}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col border-l border-zinc-800 pl-1 gap-0.5">
                    <button
                      type="button"
                      aria-label="Scroll Styles Up"
                      onClick={() => setStyleScrollOffset((o) => Math.max(0, o - 1))}
                      disabled={styleScrollOffset === 0}
                      className="rounded border border-zinc-800 bg-[#18181e] p-0.5 text-zinc-400 hover:text-zinc-200 disabled:opacity-30"
                    >
                      <ChevronUp className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Scroll Styles Down"
                      onClick={() =>
                        setStyleScrollOffset((o) =>
                          Math.min(Math.max(0, presetsForCategory.length - 8), o + 1)
                        )
                      }
                      disabled={styleScrollOffset >= Math.max(0, presetsForCategory.length - 8)}
                      className="rounded border border-zinc-800 bg-[#18181e] p-0.5 text-zinc-400 hover:text-zinc-200 disabled:opacity-30"
                    >
                      <ChevronDown className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Reset Style Gallery"
                      onClick={() => setStyleScrollOffset(0)}
                      className="rounded border border-zinc-800 bg-[#18181e] p-0.5 text-zinc-400 hover:text-zinc-200"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>

                {/* Compact Shape Reshape Helpers when editing vector/rect shapes */}
                {selectedEl && isShapeEditableType(selectedEl.type) && (
                  <div className="flex items-center gap-1 border-l border-zinc-800 pl-2 shrink-0">
                    <span className="text-[9.5px] text-zinc-500">Reshape</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedElement({
                          type: "polygon",
                          points: [
                            { x: 6, y: 0 },
                            { x: 100, y: 0 },
                            { x: 94, y: 100 },
                            { x: 0, y: 100 },
                          ],
                        })
                      }
                      className="rounded border border-zinc-800 bg-[#18181e] px-1.5 py-0.5 text-[9.5px] text-zinc-300 hover:bg-[#23232c]"
                    >
                      Skew
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedElement({
                          type: "polygon",
                          points: [
                            { x: 8, y: 0 },
                            { x: 92, y: 0 },
                            { x: 100, y: 50 },
                            { x: 92, y: 100 },
                            { x: 8, y: 100 },
                            { x: 0, y: 50 },
                          ],
                        })
                      }
                      className="rounded border border-zinc-800 bg-[#18181e] px-1.5 py-0.5 text-[9.5px] text-zinc-300 hover:bg-[#23232c]"
                    >
                      Hex
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedElement({
                          type: "rect",
                          points: getDefaultShapePoints("rect"),
                        })
                      }
                      className="rounded border border-zinc-800 bg-[#18181e] px-1.5 py-0.5 text-[9.5px] text-zinc-300 hover:bg-[#23232c]"
                    >
                      Rect
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {ribbonTab === "format" && (
            !selectedEl ? (
              <div className="flex items-center text-[10.5px] text-zinc-500">
                Select any layer on the canvas or in Layers to edit Format properties.
              </div>
            ) : (() => {
              const pose = resolveElementPose(selectedEl);
              const insets = selectedEl.boundingInsets || { left: 0, right: 0, top: 0, bottom: 0 };
              return (
                <div data-testid="ribbon-format-panel" className="flex flex-nowrap items-stretch gap-2 w-full">
                  {/* Location: X, Y, Z */}
                  <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                    <div className="grid grid-cols-[12px_48px] items-center gap-x-1 gap-y-0.5">
                      <span className="text-[9.5px] text-zinc-400">X</span>
                      <input
                        type="number"
                        aria-label="Location X"
                        data-testid="format-pos-x"
                        step={formatUnit === "px" ? 1 : 0.5}
                        min={formatUnit === "px" ? -960 : -50}
                        max={formatUnit === "px" ? 1920 : 100}
                        value={
                          formatUnit === "px"
                            ? Math.round((pose.x / 100) * 1920)
                            : Number(pose.x.toFixed(1))
                        }
                        onChange={(e) => {
                          const raw = Number(e.target.value) || 0;
                          updateSelectedElement({
                            x: formatUnit === "px" ? (raw / 1920) * 100 : raw,
                          });
                        }}
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                      />
                      <span className="text-[9.5px] text-zinc-400">Y</span>
                      <input
                        type="number"
                        aria-label="Location Y"
                        data-testid="format-pos-y"
                        step={formatUnit === "px" ? 1 : 0.5}
                        min={formatUnit === "px" ? -540 : -50}
                        max={formatUnit === "px" ? 1080 : 100}
                        value={
                          formatUnit === "px"
                            ? Math.round((pose.y / 100) * 1080)
                            : Number(pose.y.toFixed(1))
                        }
                        onChange={(e) => {
                          const raw = Number(e.target.value) || 0;
                          updateSelectedElement({
                            y: formatUnit === "px" ? (raw / 1080) * 100 : raw,
                          });
                        }}
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                      />
                      <span className="text-[9.5px] text-zinc-400">Z</span>
                      <input
                        type="number"
                        aria-label="Location Z"
                        data-testid="format-pos-z"
                        step={1}
                        value={selectedEl.zOffset ?? 0}
                        onChange={(e) => updateSelectedElement({ zOffset: Number(e.target.value) || 0 })}
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                      />
                    </div>
                    <div className="flex items-center justify-center gap-1">
                      <span className="text-[9px] text-zinc-500">Location</span>
                      <button
                        type="button"
                        data-testid="format-unit-toggle"
                        onClick={() => setFormatUnit((u) => (u === "%" ? "px" : "%"))}
                        className="rounded border border-zinc-700 bg-[#18181e] px-1 font-mono text-[8px] text-zinc-300 hover:text-white"
                        title="Toggle between stage % and 1920×1080 px"
                      >
                        {formatUnit}
                      </button>
                    </div>
                  </div>

                  {/* Rotate: X, Y, Z */}
                  <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                    <div className="grid grid-cols-[12px_48px] items-center gap-x-1 gap-y-0.5">
                      <span className="text-[9.5px] text-zinc-400">X</span>
                      <input
                        type="number"
                        aria-label="Rotate X"
                        data-testid="format-rotate-x"
                        min={-180}
                        max={180}
                        value={selectedEl.rotateX ?? 0}
                        onChange={(e) =>
                          updateSelectedElement({ rotateX: normalizeRotationDeg(Number(e.target.value) || 0) })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                      />
                      <span className="text-[9.5px] text-zinc-400">Y</span>
                      <input
                        type="number"
                        aria-label="Rotate Y"
                        data-testid="format-rotate-y"
                        min={-180}
                        max={180}
                        value={selectedEl.rotateY ?? 0}
                        onChange={(e) =>
                          updateSelectedElement({ rotateY: normalizeRotationDeg(Number(e.target.value) || 0) })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                      />
                      <span className="text-[9.5px] text-zinc-400">Z</span>
                      <input
                        type="number"
                        aria-label="Rotation Angle Degrees"
                        data-testid="format-rotation-input"
                        min={-180}
                        max={180}
                        value={Number(pose.rotation.toFixed(1))}
                        onChange={(e) =>
                          updateSelectedElement({ rotation: normalizeRotationDeg(Number(e.target.value) || 0) })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                      />
                    </div>
                    <span className="text-center text-[9px] text-zinc-500">Rotate</span>
                  </div>

                  {/* Dimensions: Width, Height, Depth */}
                  <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                    <div className="grid grid-cols-[34px_48px] items-center gap-x-1 gap-y-0.5">
                      <span className="text-[9.5px] text-zinc-400">Width</span>
                      <input
                        type="number"
                        aria-label="Width"
                        data-testid="format-size-w"
                        step={formatUnit === "px" ? 2 : 0.5}
                        min={formatUnit === "px" ? 16 : 1}
                        max={formatUnit === "px" ? 1920 : 100}
                        value={
                          formatUnit === "px"
                            ? Math.round((pose.w / 100) * 1920)
                            : Number(pose.w.toFixed(1))
                        }
                        onChange={(e) => {
                          const raw = Number(e.target.value) || 1;
                          const pct = formatUnit === "px" ? (raw / 1920) * 100 : raw;
                          updateSelectedElement({ w: Math.max(1, Math.min(100, pct)) });
                        }}
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                      />
                      <span className="text-[9.5px] text-zinc-400">Height</span>
                      <input
                        type="number"
                        aria-label="Height"
                        data-testid="format-size-h"
                        step={formatUnit === "px" ? 2 : 0.5}
                        min={formatUnit === "px" ? 10 : 1}
                        max={formatUnit === "px" ? 1080 : 100}
                        value={
                          formatUnit === "px"
                            ? Math.round((pose.h / 100) * 1080)
                            : Number(pose.h.toFixed(1))
                        }
                        onChange={(e) => {
                          const raw = Number(e.target.value) || 1;
                          const pct = formatUnit === "px" ? (raw / 1080) * 100 : raw;
                          updateSelectedElement({ h: Math.max(1, Math.min(100, pct)) });
                        }}
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                      />
                      <span className="text-[9.5px] text-zinc-400">Depth</span>
                      <input
                        type="number"
                        aria-label="Depth"
                        data-testid="format-depth"
                        min={0}
                        max={40}
                        value={selectedEl.depth ?? 0}
                        onChange={(e) =>
                          updateSelectedElement({ depth: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                      />
                    </div>
                    <span className="text-center text-[9px] text-zinc-500">Dimensions</span>
                  </div>

                  {/* Radius: X, Y + Reset */}
                  <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                    <div className="flex flex-col gap-0.5">
                      <div className="grid grid-cols-[12px_42px] items-center gap-x-1 gap-y-0.5">
                        <span className="text-[9.5px] text-zinc-400">X</span>
                        <input
                          type="number"
                          aria-label="Radius X"
                          data-testid="format-radius-x"
                          min={0}
                          max={200}
                          value={selectedEl.radiusX ?? selectedEl.borderRadius ?? 0}
                          onChange={(e) => {
                            const rx = Math.max(0, Number(e.target.value) || 0);
                            const ry = selectedEl.radiusY ?? selectedEl.borderRadius ?? 0;
                            updateSelectedElement({
                              radiusX: rx,
                              borderRadius: Math.round((rx + ry) / 2),
                            });
                          }}
                          className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                        />
                        <span className="text-[9.5px] text-zinc-400">Y</span>
                        <input
                          type="number"
                          aria-label="Radius Y"
                          data-testid="format-radius-y"
                          min={0}
                          max={200}
                          value={selectedEl.radiusY ?? selectedEl.borderRadius ?? 0}
                          onChange={(e) => {
                            const ry = Math.max(0, Number(e.target.value) || 0);
                            const rx = selectedEl.radiusX ?? selectedEl.borderRadius ?? 0;
                            updateSelectedElement({
                              radiusY: ry,
                              borderRadius: Math.round((rx + ry) / 2),
                            });
                          }}
                          className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        title="Reset Radius"
                        onClick={() => updateSelectedElement({ radiusX: 0, radiusY: 0, borderRadius: 0 })}
                        className="self-start rounded p-0.5 text-zinc-400 hover:bg-[#1e1e25] hover:text-zinc-200"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-center text-[9px] text-zinc-500">Radius</span>
                  </div>

                  {/* Geometry */}
                  <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                    <div className="flex flex-col items-center gap-0.5 pt-0.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded border border-zinc-700 bg-[#1b1b22] text-zinc-300">
                        <Shapes className="h-3.5 w-3.5" />
                      </div>
                      <select
                        aria-label="Geometry"
                        data-testid="format-geometry"
                        value={selectedEl.geometry || "plane"}
                        onChange={(e) =>
                          updateSelectedElement({
                            geometry: e.target.value as OverlayElement["geometry"],
                          })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 text-[9.5px] text-zinc-200"
                      >
                        <option value="plane">Plane</option>
                        <option value="bevel">Bevel</option>
                        <option value="cylinder">Cylinder</option>
                        <option value="pill">Pill</option>
                      </select>
                    </div>
                    <span className="text-center text-[9px] text-zinc-500">Geometry</span>
                  </div>

                  {/* Bounding */}
                  <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                    <div className="flex items-center gap-2">
                      <div className="flex flex-col items-center gap-0.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded border border-zinc-700 bg-[#1b1b22] text-zinc-300">
                          <Square className="h-3.5 w-3.5" />
                        </div>
                        <select
                          aria-label="Bounding Mode"
                          data-testid="format-bounding-mode"
                          value={selectedEl.boundingMode || "none"}
                          onChange={(e) =>
                            updateSelectedElement({
                              boundingMode: e.target.value as OverlayElement["boundingMode"],
                            })
                          }
                          className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 text-[9.5px] text-zinc-200"
                        >
                          <option value="none">None</option>
                          <option value="clip">Clip</option>
                          <option value="pad">Pad</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-[26px_40px_36px_40px] items-center gap-x-1.5 gap-y-1 text-[9.5px]">
                        <span className="text-zinc-400">Left</span>
                        <input
                          type="number"
                          aria-label="Bounding Left"
                          value={insets.left}
                          onChange={(e) =>
                            updateSelectedElement({
                              boundingInsets: { ...insets, left: Number(e.target.value) || 0 },
                            })
                          }
                          className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200"
                        />
                        <span className="text-zinc-400">Top</span>
                        <input
                          type="number"
                          aria-label="Bounding Top"
                          value={insets.top}
                          onChange={(e) =>
                            updateSelectedElement({
                              boundingInsets: { ...insets, top: Number(e.target.value) || 0 },
                            })
                          }
                          className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200"
                        />
                        <span className="text-zinc-400">Right</span>
                        <input
                          type="number"
                          aria-label="Bounding Right"
                          value={insets.right}
                          onChange={(e) =>
                            updateSelectedElement({
                              boundingInsets: { ...insets, right: Number(e.target.value) || 0 },
                            })
                          }
                          className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200"
                        />
                        <span className="text-zinc-400">Bottom</span>
                        <input
                          type="number"
                          aria-label="Bounding Bottom"
                          value={insets.bottom}
                          onChange={(e) =>
                            updateSelectedElement({
                              boundingInsets: { ...insets, bottom: Number(e.target.value) || 0 },
                            })
                          }
                          className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200"
                        />
                      </div>
                    </div>
                    <span className="text-center text-[9px] text-zinc-500">Bounding</span>
                  </div>

                  {/* Advanced: Compositing Mode */}
                  <div className="flex flex-col justify-between border-r border-zinc-800 pr-2 shrink-0">
                    <div className="flex items-center gap-1.5 pt-2">
                      <span className="text-[9.5px] text-zinc-400 whitespace-nowrap">Compositing Mode</span>
                      <select
                        aria-label="Compositing Mode"
                        data-testid="format-compositing-mode"
                        value={selectedEl.compositingMode || "normal"}
                        onChange={(e) =>
                          updateSelectedElement({
                            compositingMode: e.target.value as OverlayElement["compositingMode"],
                          })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1.5 py-0.5 text-[9.5px] text-zinc-200"
                      >
                        <option value="normal">Blend</option>
                        <option value="multiply">Multiply</option>
                        <option value="screen">Screen</option>
                        <option value="overlay">Overlay</option>
                        <option value="darken">Darken</option>
                        <option value="lighten">Lighten</option>
                        <option value="color-dodge">Dodge</option>
                      </select>
                    </div>
                    <span className="text-center text-[9px] text-zinc-500">Advanced</span>
                  </div>

                  {/* Anchor */}
                  <div className="flex flex-col justify-between shrink-0">
                    <div className="flex items-center pt-2">
                      <select
                        aria-label="Transform Anchor"
                        data-testid="format-anchor"
                        value={selectedEl.anchor || "TopLeft"}
                        onChange={(e) =>
                          updateSelectedElement({
                            anchor: e.target.value as OverlayElement["anchor"],
                          })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-2 py-0.5 text-[9.5px] text-zinc-200"
                      >
                        <option value="TopLeft">TopLeft</option>
                        <option value="TopCenter">TopCenter</option>
                        <option value="TopRight">TopRight</option>
                        <option value="MiddleLeft">MiddleLeft</option>
                        <option value="Center">Center</option>
                        <option value="MiddleRight">MiddleRight</option>
                        <option value="BottomLeft">BottomLeft</option>
                        <option value="BottomCenter">BottomCenter</option>
                        <option value="BottomRight">BottomRight</option>
                      </select>
                    </div>
                    <span className="text-center text-[9px] text-zinc-500">Anchor</span>
                  </div>
                </div>
              );
            })()
          )}

          {ribbonTab === "effects" && (() => {
            const poseOpacityPct = selectedEl ? Math.round(resolveElementPose(selectedEl).opacity * 100) : 100;
            const cropBounds = cropEdgesToBounds(selectedEl?.crop);
            return (
              <div data-testid="ribbon-effects-panel" className="flex flex-nowrap items-stretch gap-2.5 w-full">
                {/* Opacity */}
                <div className="flex flex-col justify-between border-r border-zinc-800 pr-2.5 shrink-0">
                  <div className="flex items-center gap-1.5 pt-2">
                    <input
                      type="range"
                      aria-label="Opacity Slider"
                      data-testid="effects-opacity-slider"
                      min={0}
                      max={100}
                      disabled={!selectedEl}
                      value={poseOpacityPct}
                      onChange={(e) =>
                        updateSelectedElement({ opacity: Math.max(0, Math.min(1, Number(e.target.value) / 100)) }, false)
                      }
                      className="w-20 accent-zinc-300"
                    />
                    <input
                      type="number"
                      aria-label="Opacity Percent"
                      data-testid="effects-opacity-input"
                      min={0}
                      max={100}
                      disabled={!selectedEl}
                      value={poseOpacityPct}
                      onChange={(e) =>
                        updateSelectedElement({ opacity: Math.max(0, Math.min(1, (Number(e.target.value) || 0) / 100)) })
                      }
                      className="w-[42px] rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 text-center font-mono text-[9.5px] text-zinc-200 tabular-nums disabled:opacity-40"
                    />
                  </div>
                  <span className="text-center text-[9px] text-zinc-500">Opacity</span>
                </div>

                {/* Shadow */}
                <div className="flex flex-col justify-between border-r border-zinc-800 pr-2.5 shrink-0">
                  <div className="flex flex-col items-center gap-0.5 pt-0.5">
                    <div className="flex h-6 w-6 items-center justify-center rounded border border-zinc-700 bg-[#1b1b22] text-zinc-300">
                      <DropShadowToolIcon className="h-3.5 w-3.5" />
                    </div>
                    <select
                      aria-label="Shadow Preset"
                      data-testid="effects-shadow-preset"
                      disabled={!selectedEl}
                      value={selectedEl?.shadowPreset || "none"}
                      onChange={(e) =>
                        updateSelectedElement({
                          shadowPreset: e.target.value as OverlayElement["shadowPreset"],
                        })
                      }
                      className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 text-[9.5px] text-zinc-200 disabled:opacity-40"
                    >
                      <option value="none">None</option>
                      <option value="soft">Soft</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                      <option value="glow">Glow</option>
                    </select>
                  </div>
                  <span className="text-center text-[9px] text-zinc-500">Shadow</span>
                </div>

                {/* Reflection */}
                <div className="flex flex-col justify-between border-r border-zinc-800 pr-2.5 shrink-0">
                  <div className="flex flex-col items-center gap-0.5 pt-0.5">
                    <div className="flex h-6 w-6 flex-col overflow-hidden rounded border border-zinc-700 bg-[#1b1b22]">
                      <div className="h-1/2 w-full bg-zinc-400" />
                      <div className="h-1/2 w-full bg-gradient-to-b from-zinc-600/60 to-transparent" />
                    </div>
                    <select
                      aria-label="Reflection Preset"
                      data-testid="effects-reflection"
                      disabled={!selectedEl}
                      value={selectedEl?.reflection || "none"}
                      onChange={(e) =>
                        updateSelectedElement({
                          reflection: e.target.value as OverlayElement["reflection"],
                        })
                      }
                      className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 text-[9.5px] text-zinc-200 disabled:opacity-40"
                    >
                      <option value="none">None</option>
                      <option value="subtle">Subtle</option>
                      <option value="medium">Medium</option>
                      <option value="strong">Strong</option>
                    </select>
                  </div>
                  <span className="text-center text-[9px] text-zinc-500">Reflection</span>
                </div>

                {/* Skew: X, Y + Reset */}
                <div className="flex flex-col justify-between border-r border-zinc-800 pr-2.5 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <div className="grid grid-cols-[10px_70px_38px] items-center gap-x-1 gap-y-1">
                      <span className="text-[9.5px] text-zinc-400">X</span>
                      <input
                        type="range"
                        aria-label="Skew X Slider"
                        min={-45}
                        max={45}
                        disabled={!selectedEl}
                        value={selectedEl?.skewX ?? 0}
                        onChange={(e) => updateSelectedElement({ skewX: Number(e.target.value) }, false)}
                        className="w-full accent-zinc-300"
                      />
                      <input
                        type="number"
                        aria-label="Skew X"
                        data-testid="effects-skew-x"
                        min={-45}
                        max={45}
                        disabled={!selectedEl}
                        value={selectedEl?.skewX ?? 0}
                        onChange={(e) => updateSelectedElement({ skewX: Number(e.target.value) || 0 })}
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 disabled:opacity-40"
                      />
                      <span className="text-[9.5px] text-zinc-400">Y</span>
                      <input
                        type="range"
                        aria-label="Skew Y Slider"
                        min={-45}
                        max={45}
                        disabled={!selectedEl}
                        value={selectedEl?.skewY ?? 0}
                        onChange={(e) => updateSelectedElement({ skewY: Number(e.target.value) }, false)}
                        className="w-full accent-zinc-300"
                      />
                      <input
                        type="number"
                        aria-label="Skew Y"
                        data-testid="effects-skew-y"
                        min={-45}
                        max={45}
                        disabled={!selectedEl}
                        value={selectedEl?.skewY ?? 0}
                        onChange={(e) => updateSelectedElement({ skewY: Number(e.target.value) || 0 })}
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 disabled:opacity-40"
                      />
                    </div>
                    <button
                      type="button"
                      title="Reset Skew"
                      disabled={!selectedEl}
                      onClick={() => updateSelectedElement({ skewX: 0, skewY: 0 })}
                      className="rounded p-0.5 text-zinc-400 hover:bg-[#1e1e25] hover:text-zinc-200 disabled:opacity-35"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                  <span className="text-center text-[9px] text-zinc-500">Skew</span>
                </div>

                {/* Texture Flip */}
                <div className="flex flex-col justify-between border-r border-zinc-800 pr-2.5 shrink-0">
                  <div className="flex flex-col justify-center gap-1 pt-1 text-[9.5px] text-zinc-300">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="effects-flip-v"
                        disabled={!selectedEl}
                        checked={Boolean(selectedEl?.flipV)}
                        onChange={(e) => updateSelectedElement({ flipV: e.target.checked })}
                        className="accent-zinc-300"
                      />
                      <span>Vertical</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="effects-flip-h"
                        disabled={!selectedEl}
                        checked={Boolean(selectedEl?.flipH)}
                        onChange={(e) => updateSelectedElement({ flipH: e.target.checked })}
                        className="accent-zinc-300"
                      />
                      <span>Horizontal</span>
                    </label>
                  </div>
                  <span className="text-center text-[9px] text-zinc-500">Texture Flip</span>
                </div>

                {/* Mask */}
                <div className="flex flex-col justify-between border-r border-zinc-800 pr-2.5 shrink-0">
                  <div className="flex flex-col items-center gap-0.5 pt-0.5">
                    <div className="flex h-6 w-6 items-center justify-center rounded border border-zinc-700 bg-[#1b1b22] text-zinc-300">
                      <Crop className="h-3.5 w-3.5" />
                    </div>
                    <select
                      aria-label="Mask Type"
                      data-testid="effects-mask-type"
                      disabled={!selectedEl}
                      value={selectedEl?.maskType || "none"}
                      onChange={(e) =>
                        updateSelectedElement({
                          maskType: e.target.value as OverlayElement["maskType"],
                        })
                      }
                      className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 text-[9.5px] text-zinc-200 disabled:opacity-40"
                    >
                      <option value="none">None</option>
                      <option value="circle">Circle</option>
                      <option value="rounded">Rounded</option>
                      <option value="vignette">Vignette</option>
                      <option value="fade-top">Fade Top</option>
                      <option value="fade-bottom">Fade Bottom</option>
                      <option value="fade-left">Fade Left</option>
                      <option value="fade-right">Fade Right</option>
                    </select>
                  </div>
                  <span className="text-center text-[9px] text-zinc-500">Mask</span>
                </div>

                {/* Crop: X0, Y0, X1, Y1, Feather */}
                <div className="flex flex-col justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <div className="grid grid-cols-[16px_58px_42px_16px_58px_42px] items-center gap-x-1 gap-y-1">
                      <span className="text-[9.5px] text-zinc-400">X0</span>
                      <input
                        type="range"
                        aria-label="Crop X0 Slider"
                        min={0}
                        max={45}
                        disabled={!selectedEl}
                        value={cropBounds.x0}
                        onChange={(e) =>
                          updateSelectedElement(
                            { crop: cropBoundsToEdges({ ...cropBounds, x0: Number(e.target.value) }) },
                            false
                          )
                        }
                        className="w-full accent-zinc-300"
                      />
                      <input
                        type="number"
                        aria-label="Crop X0"
                        data-testid="effects-crop-x0"
                        min={0}
                        max={45}
                        disabled={!selectedEl}
                        value={cropBounds.x0}
                        onChange={(e) =>
                          updateSelectedElement({
                            crop: cropBoundsToEdges({ ...cropBounds, x0: Number(e.target.value) || 0 }),
                          })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 disabled:opacity-40"
                      />

                      <span className="text-[9.5px] text-zinc-400">X1</span>
                      <input
                        type="range"
                        aria-label="Crop X1 Slider"
                        min={55}
                        max={100}
                        disabled={!selectedEl}
                        value={cropBounds.x1}
                        onChange={(e) =>
                          updateSelectedElement(
                            { crop: cropBoundsToEdges({ ...cropBounds, x1: Number(e.target.value) }) },
                            false
                          )
                        }
                        className="w-full accent-zinc-300"
                      />
                      <input
                        type="number"
                        aria-label="Crop X1"
                        data-testid="effects-crop-x1"
                        min={55}
                        max={100}
                        disabled={!selectedEl}
                        value={cropBounds.x1}
                        onChange={(e) =>
                          updateSelectedElement({
                            crop: cropBoundsToEdges({ ...cropBounds, x1: Number(e.target.value) || 100 }),
                          })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 disabled:opacity-40"
                      />

                      <span className="text-[9.5px] text-zinc-400">Y0</span>
                      <input
                        type="range"
                        aria-label="Crop Y0 Slider"
                        min={0}
                        max={45}
                        disabled={!selectedEl}
                        value={cropBounds.y0}
                        onChange={(e) =>
                          updateSelectedElement(
                            { crop: cropBoundsToEdges({ ...cropBounds, y0: Number(e.target.value) }) },
                            false
                          )
                        }
                        className="w-full accent-zinc-300"
                      />
                      <input
                        type="number"
                        aria-label="Crop Y0"
                        data-testid="effects-crop-y0"
                        min={0}
                        max={45}
                        disabled={!selectedEl}
                        value={cropBounds.y0}
                        onChange={(e) =>
                          updateSelectedElement({
                            crop: cropBoundsToEdges({ ...cropBounds, y0: Number(e.target.value) || 0 }),
                          })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 disabled:opacity-40"
                      />

                      <span className="text-[9.5px] text-zinc-400">Y1</span>
                      <input
                        type="range"
                        aria-label="Crop Y1 Slider"
                        min={55}
                        max={100}
                        disabled={!selectedEl}
                        value={cropBounds.y1}
                        onChange={(e) =>
                          updateSelectedElement(
                            { crop: cropBoundsToEdges({ ...cropBounds, y1: Number(e.target.value) }) },
                            false
                          )
                        }
                        className="w-full accent-zinc-300"
                      />
                      <input
                        type="number"
                        aria-label="Crop Y1"
                        data-testid="effects-crop-y1"
                        min={55}
                        max={100}
                        disabled={!selectedEl}
                        value={cropBounds.y1}
                        onChange={(e) =>
                          updateSelectedElement({
                            crop: cropBoundsToEdges({ ...cropBounds, y1: Number(e.target.value) || 100 }),
                          })
                        }
                        className="rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 disabled:opacity-40"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[9.5px] text-zinc-400">Feather</span>
                      <input
                        type="range"
                        aria-label="Crop Feather Slider"
                        min={0}
                        max={30}
                        disabled={!selectedEl}
                        value={selectedEl?.cropFeather ?? 0}
                        onChange={(e) =>
                          updateSelectedElement({ cropFeather: Number(e.target.value) }, false)
                        }
                        className="w-16 accent-zinc-300"
                      />
                      <input
                        type="number"
                        aria-label="Crop Feather"
                        data-testid="effects-crop-feather"
                        min={0}
                        max={30}
                        disabled={!selectedEl}
                        value={selectedEl?.cropFeather ?? 0}
                        onChange={(e) =>
                          updateSelectedElement({ cropFeather: Number(e.target.value) || 0 })
                        }
                        className="w-10 rounded border border-zinc-800 bg-[#0c0c0f] px-1 py-0 font-mono text-[9.5px] text-zinc-200 disabled:opacity-40"
                      />
                      <button
                        type="button"
                        title="Reset Crop & Feather"
                        data-testid="format-crop-reset"
                        disabled={!selectedEl}
                        onClick={() =>
                          updateSelectedElement({
                            crop: { top: 0, right: 0, bottom: 0, left: 0 },
                            cropFeather: 0,
                          })
                        }
                        className="rounded p-0.5 text-zinc-400 hover:bg-[#1e1e25] hover:text-zinc-200 disabled:opacity-35"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        data-testid="format-activate-crop-tool"
                        onClick={() => handleSelectTool("crop")}
                        className={`rounded border px-1.5 py-0.5 text-[9.5px] ${
                          activeTool === "crop"
                            ? "border-zinc-200 bg-zinc-100 text-zinc-950"
                            : "border-zinc-800 bg-[#18181e] text-zinc-300 hover:bg-[#23232c]"
                        }`}
                      >
                        Drag Crop
                      </button>
                    </div>
                  </div>
                  <span className="text-center text-[9px] text-zinc-500">Crop</span>
                </div>
              </div>
            );
          })()}

          {ribbonTab === "data" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="designer-test-datachangein-btn"
                onClick={() => handlePlayStoryboard("DataChangeIn")}
                className="inline-flex items-center gap-1 rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-950 hover:bg-white"
              >
                <Play className="h-2.5 w-2.5 fill-current" />
                <span>Test DataChangeIn</span>
              </button>
              <button
                type="button"
                data-testid="designer-test-datachangeout-btn"
                onClick={() => handlePlayStoryboard("DataChangeOut")}
                className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-[#18181e] px-2 py-0.5 text-[10px] text-zinc-200 hover:bg-[#23232c]"
              >
                <Play className="h-2.5 w-2.5 fill-current" />
                <span>Test DataChangeOut</span>
              </button>
              <span className="text-zinc-500 ml-1">Bind OCR:</span>
              {OCR_BINDING_TOKENS.map((tok) => (
                <button
                  key={tok.key}
                  type="button"
                  disabled={!selectedEl}
                  onClick={() =>
                    updateSelectedElement({
                      bindingKey: tok.key,
                      text: `{{${tok.key}}}`,
                    })
                  }
                  className={`rounded border px-1.5 py-0.5 text-[9.5px] font-mono transition-colors ${
                    selectedEl?.bindingKey === tok.key
                      ? "bg-zinc-100 border-zinc-100 text-zinc-950 font-medium"
                      : "border-zinc-800 bg-[#18181e] text-zinc-300 hover:bg-[#23232c]"
                  }`}
                >
                  {`{{${tok.key}}}`} ({bindingContext[tok.key] || "—"})
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Arrange & Swatch Popover Menus (rendered outside overflow-x-auto ribbon row so never clipped) */}
        {arrangeMenu && selectedEl && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-zinc-800 bg-[#18181e] px-2.5 py-1 text-[9.5px]">
            {arrangeMenu === "forward" && (
              <>
                <span className="text-zinc-400">Order:</span>
                <button
                  type="button"
                  onClick={() => {
                    commitDraft({
                      ...draft,
                      elements: reorderElementStep(draft.elements, selectedEl.id, "forward"),
                    });
                    setArrangeMenu(null);
                  }}
                  className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950"
                >
                  Bring Forward
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitDraft({
                      ...draft,
                      elements: reorderElementStep(draft.elements, selectedEl.id, "front"),
                    });
                    setArrangeMenu(null);
                  }}
                  className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950"
                >
                  Bring to Front
                </button>
              </>
            )}
            {arrangeMenu === "backward" && (
              <>
                <span className="text-zinc-400">Order:</span>
                <button
                  type="button"
                  onClick={() => {
                    commitDraft({
                      ...draft,
                      elements: reorderElementStep(draft.elements, selectedEl.id, "backward"),
                    });
                    setArrangeMenu(null);
                  }}
                  className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950"
                >
                  Send Backward
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitDraft({
                      ...draft,
                      elements: reorderElementStep(draft.elements, selectedEl.id, "back"),
                    });
                    setArrangeMenu(null);
                  }}
                  className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950"
                >
                  Send to Back
                </button>
              </>
            )}
            {arrangeMenu === "align" && (
              <>
                <span className="text-zinc-400">Align to Stage:</span>
                {(["left", "center", "right", "top", "middle", "bottom"] as const).map((al) => (
                  <button
                    key={al}
                    type="button"
                    data-testid={`arrange-align-${al}`}
                    onClick={() => {
                      updateSelectedElement(alignElementOnStage(selectedEl, al));
                      setArrangeMenu(null);
                    }}
                    className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 capitalize text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950"
                  >
                    {al}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    commitDraft({
                      ...draft,
                      elements: reorderElementStep(draft.elements, selectedEl.id, "front"),
                    });
                    setArrangeMenu(null);
                  }}
                  className="ml-2 rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950"
                >
                  To Front
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitDraft({
                      ...draft,
                      elements: reorderElementStep(draft.elements, selectedEl.id, "back"),
                    });
                    setArrangeMenu(null);
                  }}
                  className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950"
                >
                  To Back
                </button>
              </>
            )}
            {arrangeMenu === "dock" && (
              <>
                <span className="text-zinc-400">Dock to Stage:</span>
                {(["left", "top", "right", "bottom", "fill"] as const).map((dk) => (
                  <button
                    key={dk}
                    type="button"
                    data-testid={`arrange-dock-${dk}`}
                    onClick={() => {
                      updateSelectedElement(dockElementOnStage(selectedEl, dk));
                      setArrangeMenu(null);
                    }}
                    className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 capitalize text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950"
                  >
                    {dk}
                  </button>
                ))}
              </>
            )}
          </div>
        )}

        {ribbonPopover && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-zinc-800 bg-[#18181e] px-2.5 py-1 text-[9.5px]">
            {ribbonPopover === "undo" && (
              <>
                <span className="text-zinc-400">History:</span>
                <button
                  type="button"
                  disabled={undoStack.length === 0}
                  onClick={() => {
                    handleUndo();
                    setRibbonPopover(null);
                  }}
                  className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950 disabled:opacity-35"
                >
                  Undo ({undoStack.length})
                </button>
                <button
                  type="button"
                  disabled={redoStack.length === 0}
                  onClick={() => {
                    handleRedo();
                    setRibbonPopover(null);
                  }}
                  className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950 disabled:opacity-35"
                >
                  Redo ({redoStack.length})
                </button>
                {baseTemplate && (
                  <button
                    type="button"
                    onClick={() => {
                      commitDraft(structuredClone(baseTemplate));
                      setRibbonPopover(null);
                    }}
                    className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 text-zinc-300 hover:bg-zinc-100 hover:text-zinc-950"
                  >
                    Reset to Saved Template
                  </button>
                )}
              </>
            )}
            {ribbonPopover === "fill" && selectedEl && (
              <>
                <span className="text-slate-300 font-medium">Fill Mode:</span>
                <button
                  type="button"
                  data-testid="fill-option-solid"
                  onClick={() => {
                    setRibbonPopover(null);
                    setColorModalState({
                      open: true,
                      target: "fill",
                      initialColor:
                        selectedEl.fillColor && selectedEl.fillColor !== "transparent"
                          ? selectedEl.fillColor
                          : "#FF0000",
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded border border-sky-500/60 bg-sky-500/15 px-2.5 py-0.5 font-semibold text-sky-200 hover:bg-sky-500/25"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-xs border border-white/40"
                    style={{
                      backgroundColor:
                        selectedEl.fillColor && selectedEl.fillColor !== "transparent"
                          ? selectedEl.fillColor
                          : "#ef4444",
                    }}
                  />
                  <span>Solid Color...</span>
                </button>
                <button
                  type="button"
                  data-testid="fill-option-gradient"
                  onClick={() => {
                    setRibbonPopover(null);
                    setGradientModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded border border-indigo-400/60 bg-indigo-500/15 px-2.5 py-0.5 font-semibold text-indigo-200 hover:bg-indigo-500/25"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-xs border border-white/40"
                    style={{
                      background:
                        selectedEl.fillGradient ||
                        "linear-gradient(90deg, #ff0000 0%, #000000 100%)",
                    }}
                  />
                  <span>Gradient...</span>
                </button>
                <button
                  type="button"
                  data-testid="fill-option-transparent"
                  onClick={() => {
                    updateSelectedElement({ fillColor: "transparent", fillGradient: undefined });
                    setRibbonPopover(null);
                  }}
                  className="rounded border border-slate-600 bg-[#101622] px-2 py-0.5 text-zinc-200 hover:bg-slate-700"
                >
                  Transparent
                </button>
                <span className="h-3.5 w-px bg-slate-700 mx-0.5" />
                {[
                  { label: "Obsidian", color: "#141418", grad: "linear-gradient(180deg, #27272a 0%, #09090b 100%)" },
                  { label: "Cobalt", color: "#0ea5e9", grad: "linear-gradient(180deg, #38bdf8 0%, #0369a1 100%)" },
                  { label: "Crimson", color: "#dc2626", grad: "linear-gradient(180deg, #ef4444 0%, #7f1d1d 100%)" },
                  { label: "Frost", color: "#e4e4e7", grad: "linear-gradient(180deg, #ffffff 0%, #cbd5e1 100%)" },
                ].map((sw) => (
                  <button
                    key={sw.label}
                    type="button"
                    onClick={() => {
                      updateSelectedElement({ fillColor: sw.color, fillGradient: sw.grad });
                      setRibbonPopover(null);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#101622] px-2 py-0.5 text-zinc-200 hover:border-sky-400/60"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-xs border border-slate-500"
                      style={{ background: sw.grad || sw.color }}
                    />
                    <span>{sw.label}</span>
                  </button>
                ))}
              </>
            )}
            {ribbonPopover === "stroke" && selectedEl && (
              <>
                <span className="text-zinc-400">Stroke Presets:</span>
                <button
                  type="button"
                  onClick={() => {
                    updateSelectedElement({ strokeColor: "transparent", strokeWidth: 0 });
                    setRibbonPopover(null);
                  }}
                  className="rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 text-zinc-200 hover:bg-zinc-100 hover:text-zinc-950"
                >
                  No Stroke
                </button>
                {["#ffffff", "#a1a1aa", "#52525b", "#18181b"].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      updateSelectedElement({
                        strokeColor: hex,
                        strokeWidth: Math.max(1, selectedEl.strokeWidth || 1),
                      });
                      setRibbonPopover(null);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-[#101014] px-2 py-0.5 font-mono text-zinc-200 hover:border-zinc-400"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-xs border border-zinc-500"
                      style={{ backgroundColor: hex }}
                    />
                    <span>{hex}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* Main Studio Workspace: CorelDRAW Left Toolbox + Checkerboard Stage + Right Layers */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row">
        {/* Hidden file input for Image / Logo Tool */}
        <input
          ref={imageUploadInputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result !== "string") return;
              if (selectedEl?.type === "image") {
                updateSelectedElement({ imageUrl: reader.result });
              } else {
                const imgEl = createOverlayElement("image", {
                  x: 42,
                  y: 40,
                  w: 12,
                  h: 18,
                  imageUrl: reader.result,
                });
                commitDraft({ ...draftRef.current, elements: [...draftRef.current.elements, imgEl] });
                setSelectedId(imgEl.id);
              }
              setActiveTool("pick");
            };
            reader.readAsDataURL(file);
            e.target.value = "";
          }}
        />

        {/* Scrollable Left Toolbox + Ticker + Credit Roll */}
        <div
          data-testid="designer-tool-rail"
          data-panel-id="toolbox"
          style={{ order: designerPanelOrder.indexOf("toolbox") * 2 }}
          onDragOver={(e) => {
            if (!draggingPanelId) return;
            e.preventDefault();
            setDragOverPanelId("toolbox");
          }}
          onDrop={(e) => {
            e.preventDefault();
            handleDesignerPanelDrop("toolbox");
          }}
          onScroll={() => setFlyoutMenu(null)}
          className={`relative flex lg:flex-col items-center gap-0.5 border-b lg:border-b-0 lg:border-r border-zinc-800 bg-[#131317] px-1 py-1.5 overflow-x-auto lg:overflow-x-hidden lg:overflow-y-auto overscroll-contain min-h-0 max-h-full shrink-0 lg:w-[46px] ${
            dragOverPanelId === "toolbox" && draggingPanelId !== "toolbox"
              ? "ring-2 ring-sky-400/80"
              : ""
          }`}
        >
          <div
            draggable
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              setDraggingPanelId("toolbox");
            }}
            onDragEnd={() => {
              setDraggingPanelId(null);
              setDragOverPanelId(null);
            }}
            data-testid="panel-drag-handle-toolbox"
            title="Drag to reposition Toolbox panel"
            aria-label="Drag handle for Toolbox panel"
            className="hidden lg:flex w-full items-center justify-center py-0.5 mb-0.5 text-sky-400/75 hover:text-sky-300 cursor-grab active:cursor-grabbing shrink-0 border-b border-zinc-800/80"
          >
            <GripVertical className="h-3 w-3" />
          </div>
          {/* Group 1: Selection, Reshape, Crop, Zoom/Pan */}
          {(
            [
              {
                group: "pick",
                activeId: "pick" as DesignerTool,
                isActive: activeTool === "pick",
                icon: MousePointer2,
                label: "Pick Tool (Select / Move / Resize)",
              },
              {
                group: "shape",
                activeId: "shape" as DesignerTool,
                isActive: activeTool === "shape",
                icon: Spline,
                label: "Shape Tool (Reshape Polygon Nodes)",
              },
              {
                group: "crop",
                activeId: "crop" as DesignerTool,
                isActive: activeTool === "crop",
                icon: Crop,
                label: "Crop Tool (Drag Marquee to Crop Layer)",
              },
              {
                group: "zoom-pan",
                activeId: zoomGroupTool,
                isActive: activeTool === "zoom" || activeTool === "pan",
                icon: zoomGroupTool === "pan" ? Hand : Search,
                label:
                  zoomGroupTool === "pan"
                    ? "Pan Tool (Drag Viewport)"
                    : "Zoom Tool (Click +Zoom / Alt+Click -Zoom)",
                flyout: [
                  { id: "zoom" as DesignerTool, icon: Search, label: "Zoom Tool" },
                  { id: "pan" as DesignerTool, icon: Hand, label: "Pan Hand Tool" },
                ],
              },
            ] as const
          ).map((entry) => {
            const Icon = entry.icon;
            const hasFlyout = "flyout" in entry && entry.flyout;
            return (
              <div key={entry.group} className="relative shrink-0">
                <button
                  type="button"
                  title={entry.label}
                  aria-label={entry.label}
                  data-testid={`designer-tool-${entry.activeId}`}
                  onClick={() => handleSelectTool(entry.activeId)}
                  className={`relative flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                    entry.isActive
                      ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                      : "border-transparent text-zinc-400 hover:bg-[#1e1e26] hover:text-zinc-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
                {hasFlyout && (
                  <button
                    type="button"
                    aria-label={`${entry.label} sub-tools`}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      toggleToolFlyout(entry.group, ev.currentTarget);
                    }}
                    className="absolute bottom-0 right-0 flex h-2.5 w-2.5 items-end justify-end p-[1px] text-zinc-500 hover:text-zinc-100"
                  >
                    <span className="block h-0 w-0 border-l-[4px] border-t-[4px] border-l-transparent border-t-transparent border-r-[4px] border-b-[4px] border-r-current border-b-current" />
                  </button>
                )}
              </div>
            );
          })}

          <div className="h-5 w-px lg:h-px lg:w-6 bg-zinc-800 my-0.5 shrink-0" />

          {/* Group 2: Vector Drawing & Shapes */}
          {(
            [
              {
                group: "pen-brush",
                activeId: penGroupTool,
                isActive: activeTool === "pen" || activeTool === "brush",
                icon: penGroupTool === "brush" ? Brush : PenTool,
                label:
                  penGroupTool === "brush"
                    ? "Artistic Media / Stroke Tool"
                    : "Freehand / Pen Vector Line Tool",
                flyout: [
                  { id: "pen" as DesignerTool, icon: PenTool, label: "Freehand / Pen Line" },
                  { id: "brush" as DesignerTool, icon: Brush, label: "Artistic Stroke & Glow" },
                ],
              },
              {
                group: "rect",
                activeId: "rect" as DesignerTool,
                isActive: activeTool === "rect",
                icon: Square,
                label: "Rectangle Tool (Drag on Canvas)",
              },
              {
                group: "circle",
                activeId: "circle" as DesignerTool,
                isActive: activeTool === "circle",
                icon: Circle,
                label: "Ellipse / Circle Tool (Drag on Canvas)",
              },
              {
                group: "poly-shapes",
                activeId: polyGroupTool,
                isActive:
                  activeTool === "polygon" ||
                  activeTool === "triangle" ||
                  activeTool === "wedge" ||
                  activeTool === "star",
                icon:
                  polyGroupTool === "triangle"
                    ? Triangle
                    : polyGroupTool === "wedge"
                      ? Shapes
                      : polyGroupTool === "star"
                        ? Star
                        : Hexagon,
                label: "Polygon / Triangle / Skew Wedge / Star",
              },
            ] as const
          ).map((entry) => {
            const Icon = entry.icon;
            const hasFlyout =
              entry.group === "pen-brush" || entry.group === "poly-shapes";
            return (
              <div key={entry.group} className="relative shrink-0">
                <button
                  type="button"
                  title={entry.label}
                  aria-label={entry.label}
                  data-testid={`designer-tool-${entry.activeId}`}
                  onClick={() => handleSelectTool(entry.activeId)}
                  className={`relative flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                    entry.isActive
                      ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                      : "border-transparent text-zinc-400 hover:bg-[#1e1e26] hover:text-zinc-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
                {hasFlyout && (
                  <button
                    type="button"
                    aria-label={`${entry.label} sub-tools`}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      toggleToolFlyout(entry.group, ev.currentTarget);
                    }}
                    className="absolute bottom-0 right-0 flex h-2.5 w-2.5 items-end justify-end p-[1px] text-zinc-500 hover:text-zinc-100"
                  >
                    <span className="block h-0 w-0 border-l-[4px] border-t-[4px] border-l-transparent border-t-transparent border-r-[4px] border-b-[4px] border-r-current border-b-current" />
                  </button>
                )}
              </div>
            );
          })}

          <div className="h-5 w-px lg:h-px lg:w-6 bg-zinc-800 my-0.5 shrink-0" />

          {/* Group 3: Text, Ticker, Credit Roll, Image */}
          <button
            type="button"
            title="Text Tool (Click Canvas to Add Text)"
            aria-label="Text Tool"
            data-testid="designer-tool-text"
            onClick={() => handleSelectTool("text")}
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors shrink-0 ${
              activeTool === "text"
                ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                : "border-transparent text-zinc-400 hover:bg-[#1e1e26] hover:text-zinc-100"
            }`}
          >
            <Type className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Ticker Tool (Add Running Horizontal Scoreboard Ticker)"
            aria-label="Ticker Tool"
            data-testid="designer-tool-ticker"
            onClick={() => handleSelectTool("ticker")}
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors shrink-0 ${
              activeTool === "ticker"
                ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                : "border-transparent text-zinc-400 hover:bg-[#1e1e26] hover:text-zinc-100"
            }`}
          >
            <TickerToolIcon className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Credit Roll Text Tool (Add Vertical Scrolling End Credits)"
            aria-label="Credit Roll Text Tool"
            data-testid="designer-tool-credit"
            onClick={() => handleSelectTool("credit")}
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors shrink-0 ${
              activeTool === "credit"
                ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                : "border-transparent text-zinc-400 hover:bg-[#1e1e26] hover:text-zinc-100"
            }`}
          >
            <ScrollText className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Image / Logo Tool (Click Canvas to Add Logo)"
            aria-label="Image Tool"
            data-testid="designer-tool-image"
            onClick={() => handleSelectTool("image")}
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors shrink-0 ${
              activeTool === "image"
                ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                : "border-transparent text-zinc-400 hover:bg-[#1e1e26] hover:text-zinc-100"
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
          </button>

          <div className="h-5 w-px lg:h-px lg:w-6 bg-zinc-800 my-0.5 shrink-0" />

          {/* Group 4: Effects & Color Tools */}
          <button
            type="button"
            title="Drop Shadow Tool (Click or Drag Layer)"
            aria-label="Drop Shadow Tool"
            data-testid="designer-tool-shadow"
            onClick={() => handleSelectTool("shadow")}
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors shrink-0 ${
              activeTool === "shadow"
                ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                : "border-transparent text-zinc-400 hover:bg-[#1e1e26] hover:text-zinc-100"
            }`}
          >
            <DropShadowToolIcon className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Transparency Tool (Click or Drag Layer Opacity)"
            aria-label="Transparency Tool"
            data-testid="designer-tool-transparency"
            onClick={() => handleSelectTool("transparency")}
            className={`flex h-7 w-7 items-center justify-center rounded border transition-colors shrink-0 ${
              activeTool === "transparency"
                ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                : "border-transparent text-zinc-400 hover:bg-[#1e1e26] hover:text-zinc-100"
            }`}
          >
            <TransparencyToolIcon className="h-3.5 w-3.5" />
          </button>

          <div className="relative shrink-0">
            <button
              type="button"
              title={
                colorGroupTool === "fill"
                  ? "Interactive Fill (Click Layer to Apply Swatch Color)"
                  : "Color Eyedropper (Click Layer to Sample Color)"
              }
              aria-label="Color Eyedropper / Fill Tool"
              data-testid={`designer-tool-${colorGroupTool}`}
              onClick={() => handleSelectTool(colorGroupTool)}
              className={`relative flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                activeTool === "eyedropper" || activeTool === "fill"
                  ? "bg-zinc-100 border-zinc-100 text-zinc-950"
                  : "border-transparent text-zinc-400 hover:bg-[#1e1e26] hover:text-zinc-100"
              }`}
            >
              {colorGroupTool === "fill" ? (
                <PaintBucket className="h-3.5 w-3.5" />
              ) : (
                <Pipette className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              aria-label="Color tools sub-menu"
              onClick={(ev) => {
                ev.stopPropagation();
                toggleToolFlyout("color-fill", ev.currentTarget);
              }}
              className="absolute bottom-0 right-0 flex h-2.5 w-2.5 items-end justify-end p-[1px] text-zinc-500 hover:text-zinc-100"
            >
              <span className="block h-0 w-0 border-l-[4px] border-t-[4px] border-l-transparent border-t-transparent border-r-[4px] border-b-[4px] border-r-current border-b-current" />
            </button>
          </div>

          {/* Active Fill Swatch Chip */}
          <button
            type="button"
            data-testid="toolbox-swatch-btn"
            onClick={() =>
              setColorModalState({
                open: true,
                target: "swatch",
                initialColor: sampledColor,
              })
            }
            title={`Active Swatch Color (${sampledColor}) — click to open Color Editor`}
            aria-label="Active Swatch Color Editor"
            className="mt-auto cursor-pointer rounded border border-zinc-700 p-0.5 hover:border-sky-400 shrink-0"
          >
            <div
              className="h-4.5 w-4.5 rounded-xs border border-black/40"
              style={{ backgroundColor: sampledColor }}
            />
          </button>

          {/* Fixed-positioned Flyout Submenu (unclipped during vertical scroll) */}
          {flyoutMenu && (
            <div
              style={{ top: flyoutMenu.top, left: flyoutMenu.left }}
              className="fixed z-50 flex flex-col gap-0.5 rounded border border-zinc-700 bg-[#16161b] p-1 shadow-xl min-w-[152px]"
            >
              {flyoutMenu.group === "zoom-pan" &&
                [
                  { id: "zoom" as DesignerTool, icon: Search, label: "Zoom Tool" },
                  { id: "pan" as DesignerTool, icon: Hand, label: "Pan Hand Tool" },
                ].map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      data-testid={`designer-tool-${sub.id}`}
                      onClick={() => handleSelectTool(sub.id)}
                      className={`flex items-center gap-2 rounded px-2 py-1 text-left text-[10px] whitespace-nowrap ${
                        activeTool === sub.id
                          ? "bg-zinc-100 text-zinc-950 font-medium"
                          : "text-zinc-200 hover:bg-[#23232c]"
                      }`}
                    >
                      <SubIcon className="h-3 w-3 shrink-0" />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              {flyoutMenu.group === "pen-brush" &&
                [
                  { id: "pen" as DesignerTool, icon: PenTool, label: "Freehand / Pen Line" },
                  { id: "brush" as DesignerTool, icon: Brush, label: "Artistic Stroke & Glow" },
                ].map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      data-testid={`designer-tool-${sub.id}`}
                      onClick={() => handleSelectTool(sub.id)}
                      className={`flex items-center gap-2 rounded px-2 py-1 text-left text-[10px] whitespace-nowrap ${
                        activeTool === sub.id
                          ? "bg-zinc-100 text-zinc-950 font-medium"
                          : "text-zinc-200 hover:bg-[#23232c]"
                      }`}
                    >
                      <SubIcon className="h-3 w-3 shrink-0" />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              {flyoutMenu.group === "poly-shapes" &&
                [
                  { id: "polygon" as DesignerTool, icon: Hexagon, label: "Polygon (Hexagon)" },
                  { id: "triangle" as DesignerTool, icon: Triangle, label: "Triangle" },
                  { id: "wedge" as DesignerTool, icon: Shapes, label: "Skew Wedge" },
                  { id: "star" as DesignerTool, icon: Star, label: "Star Badge" },
                ].map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      data-testid={`designer-tool-${sub.id}`}
                      onClick={() => handleSelectTool(sub.id)}
                      className={`flex items-center gap-2 rounded px-2 py-1 text-left text-[10px] whitespace-nowrap ${
                        activeTool === sub.id
                          ? "bg-zinc-100 text-zinc-950 font-medium"
                          : "text-zinc-200 hover:bg-[#23232c]"
                      }`}
                    >
                      <SubIcon className="h-3 w-3 shrink-0" />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              {flyoutMenu.group === "color-fill" &&
                [
                  { id: "eyedropper" as DesignerTool, icon: Pipette, label: "Color Eyedropper" },
                  { id: "fill" as DesignerTool, icon: PaintBucket, label: "Paintbucket Fill" },
                ].map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      data-testid={`designer-tool-${sub.id}`}
                      onClick={() => handleSelectTool(sub.id)}
                      className={`flex items-center gap-2 rounded px-2 py-1 text-left text-[10px] whitespace-nowrap ${
                        activeTool === sub.id
                          ? "bg-zinc-100 text-zinc-950 font-medium"
                          : "text-zinc-200 hover:bg-[#23232c]"
                      }`}
                    >
                      <SubIcon className="h-3 w-3 shrink-0" />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
            </div>
          )}
        </div>

        {/* Center Checkerboard 1920x1080 Canvas */}
        <div
          data-testid="designer-canvas-panel"
          data-panel-id="canvas"
          style={{ order: designerPanelOrder.indexOf("canvas") * 2 }}
          onDragOver={(e) => {
            if (!draggingPanelId) return;
            e.preventDefault();
            setDragOverPanelId("canvas");
          }}
          onDrop={(e) => {
            e.preventDefault();
            handleDesignerPanelDrop("canvas");
          }}
          className={`flex flex-1 flex-col min-w-0 bg-[#0d121d] ${
            dragOverPanelId === "canvas" && draggingPanelId !== "canvas"
              ? "ring-2 ring-sky-400/80"
              : ""
          }`}
        >
          {/* Active Tool Hint & Contextual Quick Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-[#121826] px-2.5 py-1 text-[10px] text-zinc-400">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  setDraggingPanelId("canvas");
                }}
                onDragEnd={() => {
                  setDraggingPanelId(null);
                  setDragOverPanelId(null);
                }}
                data-testid="panel-drag-handle-canvas"
                title="Drag to reposition Canvas panel"
                className="inline-flex items-center text-sky-400/75 hover:text-sky-300 cursor-grab active:cursor-grabbing shrink-0"
              >
                <GripVertical className="h-3 w-3" />
              </span>
              <span className="truncate font-normal text-zinc-300">
                {toolNotice || TOOL_HINTS[activeTool]}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {selectedEl && selectedEl.visible && !selectedEl.locked && (
                <button
                  type="button"
                  data-testid="toolbar-rotate-menu-btn"
                  onClick={() => setRotateMenuOpen((v) => !v)}
                  title="Toggle Rotate Controls Pop-Up"
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[9.5px] font-medium transition-colors ${
                    rotateMenuOpen
                      ? "border-sky-400 bg-sky-500/20 text-sky-200"
                      : "border-zinc-700 bg-[#182133] text-zinc-200 hover:bg-slate-700"
                  }`}
                >
                  <RotateCw className="h-2.5 w-2.5" />
                  <span>Rotate</span>
                </button>
              )}
              {(activeTool === "rect" ||
                activeTool === "circle" ||
                activeTool === "triangle" ||
                activeTool === "wedge" ||
                activeTool === "polygon" ||
                activeTool === "star" ||
                activeTool === "pen" ||
                activeTool === "brush" ||
                activeTool === "text" ||
                activeTool === "ticker" ||
                activeTool === "credit" ||
                activeTool === "image") && (
                <button
                  type="button"
                  data-testid="designer-quick-insert-btn"
                  onClick={handleQuickInsertActiveTool}
                  className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-[#1c1c23] px-2 py-0.5 text-[9.5px] font-medium text-zinc-100 hover:bg-[#25252e]"
                >
                  <Plus className="h-2.5 w-2.5" />
                  <span>Quick Insert {activeTool}</span>
                </button>
              )}

              {activeTool === "image" && (
                <button
                  type="button"
                  onClick={() => imageUploadInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-[#1c1c23] px-2 py-0.5 text-[9.5px] font-medium text-zinc-100 hover:bg-[#25252e]"
                >
                  <Upload className="h-2.5 w-2.5" />
                  <span>Upload Image</span>
                </button>
              )}

              {(activeTool === "text" || activeTool === "ticker" || activeTool === "credit") &&
                selectedEl &&
                isTextLikeElementType(selectedEl.type) && (
                  <input
                    type="text"
                    aria-label="Quick edit text, ticker, or credits"
                    value={selectedEl.text ?? ""}
                    onChange={(e) => updateSelectedElement({ text: e.target.value })}
                    placeholder="Edit text or ticker..."
                    className="w-48 rounded border border-zinc-700 bg-[#0c0c0f] px-2 py-0.5 text-[10px] text-zinc-100"
                  />
                )}

              {selectedEl && isShapeEditableType(selectedEl.type) && activeTool === "shape" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const pts =
                        selectedEl.points && selectedEl.points.length >= 3
                          ? [...selectedEl.points]
                          : getDefaultShapePoints(selectedEl.type);
                      const p0 = pts[0];
                      const p1 = pts[1];
                      pts.splice(1, 0, {
                        x: Math.round(((p0.x + p1.x) / 2) * 10) / 10,
                        y: Math.round(((p0.y + p1.y) / 2) * 10) / 10,
                      });
                      updateSelectedElement({ type: "polygon", points: pts });
                    }}
                    className="rounded border border-zinc-700 bg-[#1c1c23] px-2 py-0.5 text-[9.5px] text-zinc-100 hover:bg-[#25252e]"
                  >
                    + Add Vertex
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedElement({
                        type: "rect",
                        points: getDefaultShapePoints("rect"),
                      })
                    }
                    className="rounded border border-zinc-700 px-2 py-0.5 text-[9.5px] hover:bg-[#25252e]"
                  >
                    Reset Shape
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Checkerboard Viewport */}
          <div
            ref={canvasViewportRef}
            className="relative flex flex-1 min-h-0 items-center justify-center overflow-auto p-2"
          >
            <div
              className="flex h-full w-full items-center justify-center"
              style={canvasZoom === 100 ? { containerType: "size" } : undefined}
            >
              <div
                ref={stageRef}
                data-testid="designer-canvas-stage"
                className="relative aspect-video shrink-0 border border-zinc-800 shadow-2xl overflow-hidden"
                style={{
                  width:
                    canvasZoom === 100
                      ? "min(960px, 100cqw, calc(100cqh * 16 / 9))"
                      : `${canvasZoom}%`,
                  containerType: "inline-size",
                  cursor:
                    activeTool === "pan"
                      ? "grab"
                      : activeTool === "zoom"
                        ? "zoom-in"
                        : activeTool === "text"
                          ? "text"
                          : activeTool === "pick" || activeTool === "shape"
                            ? "default"
                            : "crosshair",
                  backgroundImage:
                    "linear-gradient(45deg, #1c1c21 25%, transparent 25%), linear-gradient(-45deg, #1c1c21 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1c1c21 75%), linear-gradient(-45deg, transparent 75%, #1c1c21 75%)",
                  backgroundSize: "24px 24px",
                  backgroundPosition: "0 0, 0 12px, 12px -12px, -12px 0",
                  backgroundColor: "#141418",
                }}
                onPointerDown={handleCanvasStagePointerDown}
              >
                {/* Title & Action Safe Areas */}
                {showSafeAreas && (
                  <>
                    <div className="pointer-events-none absolute inset-[5%] border border-white/20" />
                    <div className="pointer-events-none absolute inset-[10%] border border-dashed border-white/10" />
                  </>
                )}

                {/* Elements */}
                {draft.elements.map((el) => (
                  <OverlayElementRenderer
                    key={el.id}
                    el={el}
                    context={bindingContext}
                    phase={livePhase}
                    storyboard={activeStoryboard}
                    slotAnimations={getElementStoryboardAnimations(draft, el, activeStoryboard)}
                    keyframes={draft.keyframes}
                    poseOverride={timelineTime !== null ? resolveElementPose(el) : undefined}
                    timelineTimeSec={timelineTime}
                    interactive
                    selected={selectedId === el.id}
                    onPointerDown={handleElementPointerDown}
                  />
                ))}

                {/* Interactive Rubberband Marquee / Crop / Line Overlay */}
                {marqueeBox && marqueeBox.kind !== "line" && (
                  <div
                    className={`pointer-events-none absolute border-2 ${
                      marqueeBox.kind === "crop"
                        ? "border-zinc-200 bg-zinc-200/15 border-dashed"
                        : marqueeBox.kind === "zoom"
                          ? "border-zinc-300 bg-zinc-300/15 border-dashed"
                          : "border-white bg-white/10"
                    }`}
                    style={{
                      left: `${marqueeBox.x}%`,
                      top: `${marqueeBox.y}%`,
                      width: `${marqueeBox.w}%`,
                      height: `${marqueeBox.h}%`,
                    }}
                  />
                )}
                {marqueeBox &&
                  marqueeBox.kind === "line" &&
                  marqueeBox.x1 !== undefined &&
                  marqueeBox.y1 !== undefined &&
                  marqueeBox.x2 !== undefined &&
                  marqueeBox.y2 !== undefined && (
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                    >
                      <line
                        x1={marqueeBox.x1}
                        y1={marqueeBox.y1}
                        x2={marqueeBox.x2}
                        y2={marqueeBox.y2}
                        stroke={sampledColor}
                        strokeWidth="1.2"
                        strokeDasharray="2 1"
                      />
                    </svg>
                  )}

              {/* Selection Handles, Rotate Handle & Floating Manual Rotate Menu */}
              {selectedEl && selectedEl.visible && !selectedEl.locked && (() => {
                const handlePose =
                  timelineTime !== null
                    ? resolveElementPose(selectedEl)
                    : {
                        x: selectedEl.x,
                        y: selectedEl.y,
                        w: selectedEl.w,
                        h: selectedEl.h,
                        rotation: selectedEl.rotation,
                        opacity: selectedEl.opacity,
                      };
                const menuBelow = handlePose.y < 14;
                return (
                <div
                  className="pointer-events-none absolute"
                  style={{
                    left: `${handlePose.x}%`,
                    top: `${handlePose.y}%`,
                    width: `${handlePose.w}%`,
                    height: `${handlePose.h}%`,
                  }}
                >
                  {/* Auto-hidden Manual Rotate Menu Bar (only visible when user clicks rotate icon/handle) */}
                  {rotateMenuOpen && (
                  <div
                    data-testid="canvas-rotate-menu"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      top: menuBelow ? "calc(100% + 10px)" : undefined,
                      bottom: menuBelow ? undefined : "calc(100% + 26px)",
                      left: "50%",
                      transform: "translateX(-50%)",
                    }}
                    className="pointer-events-auto absolute z-30 flex items-center gap-0.5 rounded border border-sky-500/50 bg-[#0d1422]/95 px-1.5 py-0.5 text-[10px] font-light text-zinc-100 shadow-lg backdrop-blur-sm whitespace-nowrap"
                  >
                    <RotateCw className="h-3 w-3 text-zinc-400 mr-0.5 shrink-0" />
                    <button
                      type="button"
                      title="Rotate -90°"
                      data-testid="canvas-rotate-minus90"
                      onClick={() =>
                        updateSelectedElement({
                          rotation: normalizeRotationDeg(handlePose.rotation - 90),
                        })
                      }
                      className="rounded px-1 py-0.5 hover:bg-zinc-800"
                    >
                      -90°
                    </button>
                    <button
                      type="button"
                      title="Rotate -15°"
                      data-testid="canvas-rotate-minus15"
                      onClick={() =>
                        updateSelectedElement({
                          rotation: normalizeRotationDeg(handlePose.rotation - 15),
                        })
                      }
                      className="rounded px-1 py-0.5 hover:bg-zinc-800"
                    >
                      -15°
                    </button>
                    <input
                      type="number"
                      aria-label="Manual rotation angle"
                      data-testid="canvas-rotate-input"
                      min={-180}
                      max={180}
                      step={1}
                      value={Number(handlePose.rotation.toFixed(1))}
                      onChange={(e) =>
                        updateSelectedElement({
                          rotation: normalizeRotationDeg(Number(e.target.value) || 0),
                        })
                      }
                      className="w-11 rounded border border-zinc-700 bg-zinc-900 px-1 py-0 text-center font-mono text-[10px] text-zinc-100 focus:outline-none"
                    />
                    <span className="text-zinc-400">°</span>
                    <button
                      type="button"
                      title="Rotate +15°"
                      data-testid="canvas-rotate-plus15"
                      onClick={() =>
                        updateSelectedElement({
                          rotation: normalizeRotationDeg(handlePose.rotation + 15),
                        })
                      }
                      className="rounded px-1 py-0.5 hover:bg-zinc-800"
                    >
                      +15°
                    </button>
                    <button
                      type="button"
                      title="Rotate +90°"
                      data-testid="canvas-rotate-plus90"
                      onClick={() =>
                        updateSelectedElement({
                          rotation: normalizeRotationDeg(handlePose.rotation + 90),
                        })
                      }
                      className="rounded px-1 py-0.5 hover:bg-zinc-800"
                    >
                      +90°
                    </button>
                    <button
                      type="button"
                      title="Reset 0°"
                      data-testid="canvas-rotate-reset"
                      onClick={() => updateSelectedElement({ rotation: 0 })}
                      className="rounded border border-zinc-700 px-1 py-0 text-[9px] text-zinc-300 hover:bg-zinc-800 ml-0.5"
                    >
                      0°
                    </button>
                  </div>
                  )}

                  {/* Rotated Selection Box Handles */}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      transform: `rotate(${handlePose.rotation}deg)`,
                      transformOrigin: "center center",
                    }}
                  >
                    {/* Top-center manual rotate knob */}
                    <div className="pointer-events-none absolute -top-4 left-1/2 h-4 w-px -translate-x-1/2 bg-white/80" />
                    <button
                      type="button"
                      aria-label="Rotate handle"
                      data-testid="canvas-rotate-handle"
                      title="Drag to rotate manually (Hold Shift for 15° snap)"
                      onPointerDown={(e) =>
                        startElementInteraction(e, selectedEl, { kind: "rotate" })
                      }
                      className="pointer-events-auto absolute -top-6 left-1/2 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full border border-zinc-900 bg-white text-zinc-900 shadow cursor-grab active:cursor-grabbing"
                    >
                      <RotateCw className="h-2.5 w-2.5" />
                    </button>

                    {activeTool === "pick" &&
                      (["nw", "ne", "sw", "se"] as const).map((corner) => (
                        <button
                          key={corner}
                          type="button"
                          aria-label={`Resize ${corner}`}
                          onPointerDown={(e) =>
                            startElementInteraction(e, selectedEl, {
                              kind: "resize",
                              corner,
                            })
                          }
                          className="pointer-events-auto absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-zinc-950 bg-white shadow"
                          style={{
                            left: corner.includes("e") ? "100%" : "0%",
                            top: corner.includes("s") ? "100%" : "0%",
                            cursor:
                              corner === "nw" || corner === "se"
                                ? "nwse-resize"
                                : "nesw-resize",
                          }}
                        />
                      ))}

                    {activeTool === "shape" &&
                      isShapeEditableType(selectedEl.type) &&
                      (selectedEl.points && selectedEl.points.length >= 3
                        ? selectedEl.points
                        : getDefaultShapePoints(selectedEl.type)
                      ).map((pt, idx) => (
                        <button
                          key={`node-${idx}`}
                          type="button"
                          data-testid={`shape-node-${idx}`}
                          aria-label={`Vertex node ${idx + 1}`}
                          onPointerDown={(e) =>
                            startElementInteraction(e, selectedEl, {
                              kind: "node",
                              pointIndex: idx,
                            })
                          }
                          className="pointer-events-auto absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-zinc-950 bg-zinc-200 shadow hover:scale-125 cursor-grab"
                          style={{
                            left: `${pt.x}%`,
                            top: `${pt.y}%`,
                          }}
                        />
                      ))}
                  </div>
                </div>
                );
              })()}
            </div>
            </div>
          </div>

          {/* Canvas Status Footer (HD1080, Safe Areas, Snap, Zoom) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 bg-[#131317] px-2.5 py-1 text-[9.5px] text-zinc-400">
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span>HD1080 · 1920×1080</span>
              {selectedEl && (() => {
                const statusPose = resolveElementPose(selectedEl);
                return (
                  <span>
                    X:{statusPose.x.toFixed(1)}% Y:{statusPose.y.toFixed(1)}% W:
                    {statusPose.w.toFixed(1)}% H:{statusPose.h.toFixed(1)}% R:
                    {statusPose.rotation.toFixed(0)}°
                  </span>
                );
              })()}
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSafeAreas}
                  onChange={(e) => setShowSafeAreas(e.target.checked)}
                  className="accent-zinc-300"
                />
                <span>Safe Areas</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={snapGrid}
                  onChange={(e) => setSnapGrid(e.target.checked)}
                  className="accent-zinc-300"
                />
                <span>Snap</span>
              </label>
              <button
                type="button"
                aria-label="Zoom Out Canvas"
                onClick={() => setCanvasZoom((z) => Math.max(50, z - 10))}
                className="rounded border border-zinc-800 bg-[#18181e] p-1 text-zinc-300 hover:bg-[#23232c]"
              >
                <ZoomOut className="h-3 w-3" />
              </button>
              <span className="font-mono w-9 text-center">{canvasZoom}%</span>
              <button
                type="button"
                aria-label="Zoom In Canvas"
                onClick={() => setCanvasZoom((z) => Math.min(130, z + 10))}
                className="rounded border border-zinc-800 bg-[#18181e] p-1 text-zinc-300 hover:bg-[#23232c]"
              >
                <ZoomIn className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setCanvasZoom(100)}
                className="rounded border border-zinc-800 bg-[#18181e] px-1.5 py-0.5 text-zinc-300 hover:bg-[#23232c]"
              >
                Fit
              </button>
            </div>
          </div>
        </div>

        {/* Draggable Vertical Splitter Between Canvas & Layers Column */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Layers Panel"
          data-testid="designer-layers-resizer"
          onPointerDown={startLayersResizerDrag}
          style={{
            order:
              Math.min(
                designerPanelOrder.indexOf("layers"),
                designerPanelOrder.indexOf("canvas")
              ) *
                2 +
              1,
          }}
          className="hidden lg:flex w-1 cursor-col-resize items-center justify-center bg-slate-800 hover:bg-sky-500/50 transition-colors shrink-0 select-none"
          title="Drag to resize Layers column"
        >
          <div className="h-8 w-0.5 rounded bg-slate-500" />
        </div>

        {/* Right Layers Tree Panel (Resizable Width + Drag Reorder + Row Delete) */}
        <aside
          data-testid="designer-layers-panel"
          data-panel-id="layers"
          onDragOver={(e) => {
            if (!draggingPanelId) return;
            e.preventDefault();
            setDragOverPanelId("layers");
          }}
          onDrop={(e) => {
            e.preventDefault();
            handleDesignerPanelDrop("layers");
          }}
          style={{
            ["--layers-w" as string]: `${layersWidthPx}px`,
            order: designerPanelOrder.indexOf("layers") * 2,
          }}
          className={`w-full lg:w-[var(--layers-w)] border-t lg:border-t-0 lg:border-l border-zinc-800 bg-[#101622] flex flex-col shrink-0 ${
            dragOverPanelId === "layers" && draggingPanelId !== "layers"
              ? "ring-2 ring-sky-400/80"
              : ""
          }`}
        >
          <div className="flex items-center justify-between border-b border-zinc-800 px-2.5 py-1.5 bg-[#141c2c]">
            <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-zinc-200">
              <span
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  setDraggingPanelId("layers");
                }}
                onDragEnd={() => {
                  setDraggingPanelId(null);
                  setDragOverPanelId(null);
                }}
                data-testid="panel-drag-handle-layers"
                title="Drag to reposition Layers panel"
                className="inline-flex items-center text-sky-400/75 hover:text-sky-300 cursor-grab active:cursor-grabbing"
              >
                <GripVertical className="h-3 w-3" />
              </span>
              <Layers className="h-3 w-3 text-sky-400/80" />
              <span>Layers ({draft.elements.length})</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Add Rectangle Layer"
                onClick={() => {
                  const newEl = createToolElement("rect");
                  commitDraft({ ...draft, elements: [...draft.elements, newEl] });
                  selectElement(newEl.id, false, newEl);
                }}
                className="rounded border border-zinc-800 bg-[#18181e] p-1 text-zinc-300 hover:bg-[#23232c]"
              >
                <Plus className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Remove Selected Layer"
                disabled={!selectedEl}
                onClick={() => {
                  if (!selectedEl) return;
                  const next = draft.elements.filter((e) => e.id !== selectedEl.id);
                  commitDraft({ ...draft, elements: next });
                  setSelectedId(next[0]?.id || null);
                }}
                className="rounded border border-zinc-800 bg-[#18181e] p-1 text-zinc-300 hover:bg-[#23232c] disabled:opacity-35"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/70 max-h-[340px] lg:max-h-[420px]">
            {draft.elements.map((el, idx) => {
              const isSel = el.id === selectedId;
              const isRenaming = renamingElementId === el.id;
              const isDropTarget = dragOverLayerIdx === idx && draggedLayerIdx !== idx;
              return (
                <div
                  key={el.id}
                  draggable={!isRenaming}
                  data-testid={`layer-row-${el.id}`}
                  onDragStart={(ev) => {
                    if (isRenaming) return;
                    setDraggedLayerIdx(idx);
                    ev.dataTransfer.effectAllowed = "move";
                    ev.dataTransfer.setData("text/plain", String(idx));
                  }}
                  onDragOver={(ev) => {
                    ev.preventDefault();
                    if (dragOverLayerIdx !== idx) {
                      setDragOverLayerIdx(idx);
                    }
                  }}
                  onDrop={(ev) => {
                    ev.preventDefault();
                    const rawIdx = ev.dataTransfer.getData("text/plain");
                    const fromIdx = draggedLayerIdx ?? (rawIdx !== "" ? Number(rawIdx) : -1);
                    if (fromIdx >= 0 && fromIdx !== idx) {
                      commitDraft({
                        ...draft,
                        elements: reorderOverlayElements(draft.elements, fromIdx, idx),
                      });
                    }
                    setDraggedLayerIdx(null);
                    setDragOverLayerIdx(null);
                  }}
                  onDragEnd={() => {
                    setDraggedLayerIdx(null);
                    setDragOverLayerIdx(null);
                  }}
                  onClick={() => selectElement(el.id, true, el)}
                  className={`group flex items-center justify-between gap-1 px-2 py-1 text-[9.5px] cursor-pointer transition-colors ${
                    isDropTarget ? "border-t-2 border-t-zinc-400" : ""
                  } ${
                    isSel
                      ? "bg-[#25252e] text-zinc-100 font-medium border-l-2 border-l-zinc-200"
                      : "text-zinc-400 hover:bg-[#191920] hover:text-zinc-200"
                  }`}
                >
                  <div className="flex items-center gap-1 min-w-0 flex-1">
                    <span
                      data-testid={`layer-drag-handle-${el.id}`}
                      title="Drag to reorder layer"
                      className="cursor-grab active:cursor-grabbing opacity-60 hover:opacity-100 shrink-0"
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </span>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        commitDraft({
                          ...draft,
                          elements: draft.elements.map((x) =>
                            x.id === el.id ? { ...x, visible: !x.visible } : x
                          ),
                        });
                      }}
                      className="opacity-80 hover:opacity-100 shrink-0"
                      aria-label={`Toggle ${el.name} visibility`}
                    >
                      {el.visible ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 opacity-50" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        commitDraft({
                          ...draft,
                          elements: draft.elements.map((x) =>
                            x.id === el.id ? { ...x, locked: !x.locked } : x
                          ),
                        });
                      }}
                      className="opacity-70 hover:opacity-100 shrink-0"
                      aria-label={`Lock ${el.name}`}
                    >
                      {el.locked ? (
                        <Lock className="h-3 w-3 opacity-90" />
                      ) : (
                        <Unlock className="h-3 w-3" />
                      )}
                    </button>
                    {isRenaming ? (
                      <input
                        type="text"
                        autoFocus
                        aria-label={`Rename ${el.name} input`}
                        data-testid={`layer-rename-input-${el.id}`}
                        value={renameValue}
                        onClick={(ev) => ev.stopPropagation()}
                        onPointerDown={(ev) => ev.stopPropagation()}
                        onChange={(ev) => setRenameValue(ev.target.value)}
                        onBlur={commitRenameElement}
                        onKeyDown={(ev) => {
                          if (ev.key === "Enter") {
                            ev.preventDefault();
                            commitRenameElement();
                          } else if (ev.key === "Escape") {
                            ev.preventDefault();
                            setRenamingElementId(null);
                          }
                        }}
                        className="w-full min-w-0 rounded border border-zinc-400 bg-zinc-950 px-1.5 py-0.5 text-xs text-white focus:outline-none"
                      />
                    ) : (
                      <span
                        onDoubleClick={(ev) => {
                          ev.stopPropagation();
                          startRenameElement(el);
                        }}
                        title="Double-click or click pencil icon to rename"
                        className="truncate font-normal"
                      >
                        {el.name}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <span className="font-mono text-[9px] opacity-65 mr-0.5">
                      {el.type}
                    </span>
                    <button
                      type="button"
                      title={`Rename ${el.name}`}
                      aria-label={`Rename ${el.name}`}
                      data-testid={`layer-rename-btn-${el.id}`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        startRenameElement(el);
                      }}
                      className="rounded p-0.5 opacity-75 hover:opacity-100 hover:bg-black/20"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Move Layer Up"
                      aria-label={`Move ${el.name} up`}
                      data-testid={`layer-move-up-${el.id}`}
                      disabled={idx === 0}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        commitDraft({
                          ...draft,
                          elements: reorderOverlayElements(draft.elements, idx, idx - 1),
                        });
                      }}
                      className="rounded p-0.5 opacity-75 hover:opacity-100 hover:bg-black/20 disabled:opacity-25"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Move Layer Down"
                      aria-label={`Move ${el.name} down`}
                      data-testid={`layer-move-down-${el.id}`}
                      disabled={idx === draft.elements.length - 1}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        commitDraft({
                          ...draft,
                          elements: reorderOverlayElements(draft.elements, idx, idx + 1),
                        });
                      }}
                      className="rounded p-0.5 opacity-75 hover:opacity-100 hover:bg-black/20 disabled:opacity-25"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title={`Delete ${el.name}`}
                      aria-label={`Delete ${el.name}`}
                      data-testid={`layer-delete-btn-${el.id}`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        const next = draft.elements.filter((x) => x.id !== el.id);
                        commitDraft({ ...draft, elements: next });
                        if (selectedId === el.id) {
                          setSelectedId(next[0]?.id || null);
                        }
                      }}
                      className="rounded p-0.5 opacity-75 hover:opacity-100 hover:bg-black/20"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {/* KeyGTovDes-style Interactive Timeline & Keyframe Dock */}
      <DesignerTimelineDock
        template={draft}
        activeStoryboard={activeStoryboard}
        selectedElementId={selectedId}
        currentTimeSec={timelineTime}
        isPlaying={timelinePlaying}
        loop={timelineLoop}
        collapsed={timelineCollapsed}
        isFloating={timelineFloating}
        dockedHeightPx={timelineDockedHeight}
        showAnimPopup={showAnimPopup}
        activeAutoPresetName={activeAutoPresetName}
        draftKeyframePoses={draftKeyframePoses}
        onToggleCollapse={() => setTimelineCollapsed((c) => !c)}
        onToggleFloating={() => setTimelineFloating((f) => !f)}
        onDockedHeightChange={setTimelineDockedHeight}
        onToggleAnimPopup={() => setShowAnimPopup((v) => !v)}
        onOpenAnimPopupForElement={(elId) => {
          selectElement(elId, false);
          setShowAnimPopup(true);
        }}
        onStoryboardChange={handleStoryboardChange}
        onTimeChange={(t) => {
          setTimelinePlaying(false);
          setTimelineTime(t);
          setDraftKeyframePoses({});
        }}
        onTogglePlay={() => {
          if (timelinePlaying) {
            setTimelinePlaying(false);
          } else {
            setDraftKeyframePoses({});
            setLivePhase(
              activeStoryboard === "TransitionOut" || activeStoryboard === "DataChangeOut"
                ? "out"
                : "in"
            );
            if (timelineTime === null || timelineTime >= timelineMaxSec - 0.02) {
              setTimelineTime(0);
            }
            setTimelinePlaying(true);
          }
        }}
        onResetTime={() => {
          setTimelinePlaying(false);
          setDraftKeyframePoses({});
          setTimelineTime(0);
        }}
        onToggleLoop={() => setTimelineLoop((v) => !v)}
        onFpsChange={(fps) => commitDraft({ ...draft, fps })}
        onAddKeyframeForSelected={handleAddKeyframeForSelected}
        onMoveKeyframeTime={handleMoveKeyframeTime}
        onUpdateKeyframeEasing={handleUpdateKeyframeEasing}
        onDeleteKeyframe={handleDeleteKeyframe}
        onAddSlotAnimation={(elId) => {
          selectElement(elId, false);
          const targetEl = draft.elements.find((e) => e.id === elId);
          if (targetEl) {
            const existing = getElementStoryboardAnimations(draft, targetEl, activeStoryboard);
            if (existing.length === 0) {
              upsertSlotAnimation(elId, activeStoryboard, 1, {
                transition: "reveal",
                delay: 0,
                duration: 0.45,
              });
            }
          }
          setShowAnimPopup(true);
        }}
        onDragSlotAnimationTiming={handleDragSlotAnimationTiming}
        onSelectElement={(elId) => selectElement(elId, true)}
        onAutoAnimate={handleAutoAnimate}
      />

      {showAnimPopup && (
        <DesignerAnimationPopup
          template={draft}
          activeStoryboard={activeStoryboard}
          selectedElement={selectedEl}
          onClose={() => setShowAnimPopup(false)}
          onStoryboardChange={handleStoryboardChange}
          onUpsertSlotAnimation={upsertSlotAnimation}
          onDeleteSlotAnimation={deleteSlotAnimation}
        />
      )}

      <DesignerColorModal
        open={colorModalState.open}
        initialColor={colorModalState.initialColor}
        title="Color"
        onApply={(nextColor) => {
          if (colorModalState.target === "swatch") {
            setSampledColor(nextColor);
          } else if (colorModalState.target === "stroke") {
            updateSelectedElement({
              strokeColor: nextColor,
              strokeWidth: Math.max(1, selectedEl?.strokeWidth || 1),
            });
          } else {
            updateSelectedElement({
              fillColor: nextColor,
              fillGradient: undefined,
            });
          }
        }}
        onClose={() => setColorModalState((prev) => ({ ...prev, open: false }))}
      />

      <DesignerGradientModal
        open={gradientModalOpen}
        initialGradient={selectedEl?.fillGradient}
        onApply={(gradCss) => {
          updateSelectedElement({
            fillGradient: gradCss,
          });
        }}
        onClose={() => setGradientModalOpen(false)}
      />
    </div>
  );
}
