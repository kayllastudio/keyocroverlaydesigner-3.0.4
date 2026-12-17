import type {
  AnimationDirection,
  AnimationEasingType,
  AnimationTransitionType,
  BroadcastState,
  OverlayAnimationSpec,
  OverlayControllerState,
  OverlayElement,
  OverlayElementCrop,
  OverlayElementType,
  OverlayKeyframe,
  OverlayStoryboardAnimation,
  OverlayTemplate,
  ShapePoint,
  StoryboardType,
} from "../types";

export const DEFAULT_ANIM_IN: OverlayAnimationSpec = {
  transition: "fly",
  delay: 0.15,
  duration: 0.45,
  easing: "cubic-out",
  direction: "bottom",
  reverse: false,
};

export const DEFAULT_ANIM_OUT: OverlayAnimationSpec = {
  transition: "fade",
  delay: 0.0,
  duration: 0.35,
  easing: "cubic-in-out",
  direction: "bottom",
  reverse: false,
};

export type AnimationGlyphType =
  | "none"
  | "fade"
  | "reveal"
  | "wipe"
  | "split"
  | "fly"
  | "zoom"
  | "rotate"
  | "expand"
  | "bounce"
  | "shape"
  | "clock"
  | "blinds"
  | "curtains"
  | "cube"
  | "orbit";

export interface AnimationCatalogItem {
  id: AnimationTransitionType;
  label: string;
  category: "Subtle" | "Exciting" | "Dynamic";
  glyph: AnimationGlyphType;
}

/** 12 primary GT Title Designer gallery effects (with icon glyphs) */
export const ANIMATION_GALLERY_CATALOG: AnimationCatalogItem[] = [
  { id: "none", label: "None", category: "Subtle", glyph: "none" },
  { id: "bounce", label: "Bounce", category: "Exciting", glyph: "bounce" },
  { id: "imageSequence", label: "Image Sequence", category: "Dynamic", glyph: "blinds" },
  { id: "reveal", label: "Reveal", category: "Subtle", glyph: "reveal" },
  { id: "zoomFade", label: "Zoom Fade", category: "Subtle", glyph: "zoom" },
  { id: "expand", label: "Expand", category: "Subtle", glyph: "expand" },
  { id: "fade", label: "Fade", category: "Subtle", glyph: "fade" },
  { id: "fly", label: "Fly", category: "Dynamic", glyph: "fly" },
  { id: "hidden", label: "Hidden", category: "Subtle", glyph: "none" },
  { id: "rotate", label: "Rotate", category: "Exciting", glyph: "rotate" },
  { id: "scroll", label: "Scroll", category: "Dynamic", glyph: "fly" },
  { id: "zoom", label: "Zoom", category: "Exciting", glyph: "zoom" },
];

/** Complete catalog of all 39 GT transition effects */
export const ANIMATION_TRANSITIONS: { id: AnimationTransitionType; label: string }[] = [
  { id: "none", label: "None" },
  { id: "fade", label: "Fade" },
  { id: "fly", label: "Fly" },
  { id: "bounce", label: "Bounce" },
  { id: "zoom", label: "Zoom" },
  { id: "zoomFade", label: "ZoomFade" },
  { id: "reveal", label: "Reveal" },
  { id: "rotate", label: "Rotate" },
  { id: "scroll", label: "Scroll" },
  { id: "expand", label: "Expand" },
  { id: "imageSequence", label: "ImageSequence" },
  { id: "hidden", label: "Hidden" },
  { id: "cut", label: "Cut" },
  { id: "flash", label: "Flash" },
  { id: "dissolve", label: "Dissolve" },
  { id: "wipe", label: "Wipe" },
  { id: "push", label: "Push" },
  { id: "split", label: "Split" },
  { id: "uncover", label: "Uncover" },
  { id: "cover", label: "Cover" },
  { id: "shape", label: "Shape" },
  { id: "blinds", label: "Blinds" },
  { id: "clock", label: "Clock" },
  { id: "ripple", label: "Ripple" },
  { id: "flip", label: "Flip" },
  { id: "cube", label: "Cube" },
  { id: "doors", label: "Doors" },
  { id: "box", label: "Box" },
  { id: "curtains", label: "Curtains" },
  { id: "pageCurl", label: "PageCurl" },
  { id: "vortex", label: "Vortex" },
  { id: "comb", label: "Comb" },
  { id: "switch", label: "Switch" },
  { id: "pan", label: "Pan" },
  { id: "orbit", label: "Orbit" },
  { id: "conveyor", label: "Conveyor" },
  { id: "flyThrough", label: "FlyThrough" },
  { id: "window", label: "Window" },
  { id: "ferrisWheel", label: "FerrisWheel" },
];

export const ANIMATION_EASINGS: { id: AnimationEasingType; label: string; css: string }[] = [
  { id: "linear", label: "Linear", css: "linear" },
  { id: "cubic-out", label: "CubicOut", css: "cubic-bezier(0.16, 1, 0.3, 1)" },
  { id: "cubic-in", label: "CubicIn", css: "cubic-bezier(0.55, 0.055, 0.675, 0.19)" },
  { id: "cubic-in-out", label: "CubicInOut", css: "cubic-bezier(0.65, 0, 0.35, 1)" },
  { id: "bounce-out", label: "Bounce", css: "cubic-bezier(0.34, 1.4, 0.64, 1)" },
  { id: "elastic-out", label: "Elastic", css: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
  { id: "back-out", label: "Overshoot", css: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
  { id: "ease-in-out", label: "EaseInOut", css: "ease-in-out" },
];

export function nextAnimId(prefix = "anim"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getEasingCss(easing: AnimationEasingType): string {
  return ANIMATION_EASINGS.find((e) => e.id === easing)?.css || "cubic-bezier(0.16, 1, 0.3, 1)";
}

export function getDefaultShapePoints(type: OverlayElementType): ShapePoint[] {
  if (type === "triangle") {
    return [
      { x: 50, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
  }
  if (type === "wedge") {
    return [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
  }
  // rect, polygon, etc. start as 4 editable corner nodes so Shape Tool can drag any corner freely
  return [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];
}

export function isShapeEditableType(type: OverlayElementType): boolean {
  return (
    type === "rect" ||
    type === "triangle" ||
    type === "wedge" ||
    type === "polygon"
  );
}

export function hasCustomPolygonPoints(points?: ShapePoint[]): boolean {
  if (!points || points.length < 3) return false;
  if (points.length !== 4) return true;
  const defaults = getDefaultShapePoints("rect");
  return points.some(
    (p, idx) =>
      Math.abs(p.x - defaults[idx].x) > 0.1 || Math.abs(p.y - defaults[idx].y) > 0.1
  );
}

export function buildCssClipPath(el: OverlayElement): string | undefined {
  if (el.type === "circle") return "ellipse(50% 50% at 50% 50%)";
  const pts =
    el.points && el.points.length >= 3
      ? el.points
      : el.type === "triangle" || el.type === "wedge"
        ? getDefaultShapePoints(el.type)
        : null;
  if (!pts) return undefined;
  return `polygon(${pts
    .map((p) => `${Number(p.x.toFixed(2))}% ${Number(p.y.toFixed(2))}%`)
    .join(", ")})`;
}

export function buildPolygonSvgPoints(points: ShapePoint[]): string {
  return points.map((p) => `${Number(p.x.toFixed(2))},${Number(p.y.toFixed(2))}`).join(" ");
}

export function isTextLikeElementType(type: OverlayElementType): boolean {
  return type === "text" || type === "ticker" || type === "credit";
}

export function reorderOverlayElements(
  elements: OverlayElement[],
  fromIndex: number,
  toIndex: number
): OverlayElement[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= elements.length ||
    toIndex >= elements.length ||
    fromIndex === toIndex
  ) {
    return elements;
  }
  const next = [...elements];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function renameOverlayElement(
  elements: OverlayElement[],
  elementId: string,
  nextName: string
): OverlayElement[] {
  const clean = nextName.trim();
  if (!clean) return elements;
  return elements.map((el) =>
    el.id === elementId ? { ...el, name: clean } : el
  );
}

export function normalizeRotationDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let wrapped = ((deg + 180) % 360 + 360) % 360 - 180;
  if (Object.is(wrapped, -0) || wrapped === -180) wrapped = wrapped === -180 ? 180 : 0;
  return Math.round(wrapped * 10) / 10;
}

export function normalizeElementCrop(
  crop?: Partial<OverlayElementCrop> | null
): OverlayElementCrop {
  const clamp = (v: unknown) => {
    const num = typeof v === "number" && Number.isFinite(v) ? v : 0;
    return Math.round(Math.max(0, Math.min(45, num)) * 10) / 10;
  };
  return {
    top: clamp(crop?.top),
    right: clamp(crop?.right),
    bottom: clamp(crop?.bottom),
    left: clamp(crop?.left),
  };
}

export function hasElementCrop(crop?: Partial<OverlayElementCrop> | null): boolean {
  if (!crop) return false;
  const c = normalizeElementCrop(crop);
  return c.top > 0 || c.right > 0 || c.bottom > 0 || c.left > 0;
}

export function buildElementCropClipPath(
  crop?: Partial<OverlayElementCrop> | null
): string | undefined {
  if (!hasElementCrop(crop)) return undefined;
  const c = normalizeElementCrop(crop);
  return `inset(${c.top}% ${c.right}% ${c.bottom}% ${c.left}%)`;
}

export function createOverlayElement(
  type: OverlayElementType,
  overrides: Partial<OverlayElement> = {}
): OverlayElement {
  const id =
    overrides.id ||
    `el-${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const isText = isTextLikeElementType(type);
  const isImage = type === "image";
  const isCredit = type === "credit";
  const isTicker = type === "ticker";
  return {
    ...overrides,
    id,
    name:
      overrides.name ||
      (type === "rect"
        ? "Rectangle"
        : type === "circle"
          ? "Ellipse"
          : type === "triangle"
            ? "Triangle"
            : type === "wedge"
              ? "Skew Wedge"
              : type === "polygon"
                ? "Custom Shape"
                : isTicker
                  ? "Ticker"
                  : isCredit
                    ? "Credit Roll"
                    : type === "image"
                      ? "Image"
                      : "Text"),
    type,
    groupName: overrides.groupName || "Main Block",
    x: overrides.x ?? (isCredit ? 24 : isText ? 36 : 35),
    y: overrides.y ?? (isCredit ? 18 : isText ? 78 : 74),
    w: overrides.w ?? (isCredit ? 52 : isText ? 22 : isImage ? 10 : 28),
    h: overrides.h ?? (isCredit ? 62 : isText ? 8 : isImage ? 14 : 16),
    rotation: overrides.rotation ?? 0,
    opacity: overrides.opacity ?? 1,
    visible: overrides.visible ?? true,
    locked: overrides.locked ?? false,
    fillColor:
      overrides.fillColor ??
      (isTicker
        ? "#18181b"
        : isCredit
          ? "rgba(24,24,27,0.84)"
          : isText
            ? "transparent"
            : isImage
              ? "rgba(24,24,27,0.75)"
              : "#27272a"),
    fillGradient: overrides.fillGradient,
    strokeColor: overrides.strokeColor ?? (isText ? "transparent" : "#71717a"),
    strokeWidth: overrides.strokeWidth ?? (isText ? 0 : 1),
    strokeStyle: overrides.strokeStyle ?? "solid",
    strokeCorners: overrides.strokeCorners ?? "rounded",
    borderRadius: overrides.borderRadius ?? (type === "rect" || isCredit ? 4 : 0),
    points: overrides.points ?? (isShapeEditableType(type) ? getDefaultShapePoints(type) : undefined),
    text:
      overrides.text ??
      (isTicker
        ? "LIVE SCOREBOARD · {{homeName}} {{homeScore}} - {{awayScore}} {{awayName}} · CLOCK {{clock}}"
        : isCredit
          ? "EXECUTIVE PRODUCER\nKeyScore Broadcast Studio\n\nLIVE GRAPHICS DIRECTOR\nSports Production Crew\n\nOFFICIAL SCOREKEEPER\n{{homeName}} vs {{awayName}}\n\nTHANK YOU FOR WATCHING"
          : type === "text"
            ? "TEXT"
            : undefined),
    bindingKey: overrides.bindingKey,
    fontFamily: overrides.fontFamily ?? "'Barlow Condensed', 'Oswald', system-ui, sans-serif",
    fontSize: overrides.fontSize ?? (isTicker ? 22 : isCredit ? 28 : 38),
    fontWeight: overrides.fontWeight ?? "bold",
    fontStyle: overrides.fontStyle ?? "normal",
    textDecoration: overrides.textDecoration ?? "none",
    textTransform: overrides.textTransform ?? "none",
    textAlign: overrides.textAlign ?? "center",
    verticalAlign: overrides.verticalAlign ?? (isCredit ? "top" : "middle"),
    textColor: overrides.textColor ?? "#ffffff",
    textBgColor: overrides.textBgColor,
    textOutlineWidth: overrides.textOutlineWidth ?? 0,
    textOutlineColor: overrides.textOutlineColor ?? "#000000",
    letterSpacing: overrides.letterSpacing ?? 0.02,
    lineHeight: overrides.lineHeight ?? (isCredit ? 1.45 : 1.1),
    textIndent: overrides.textIndent ?? 0,
    textPadding: overrides.textPadding ?? 4,
    wordWrap: overrides.wordWrap ?? (isCredit || type === "text"),
    listStyle: overrides.listStyle ?? "none",
    tickerSpeed: overrides.tickerSpeed ?? (isCredit ? 14 : 12),
    tickerDirection: overrides.tickerDirection ?? (isCredit ? "up" : "left"),
    imageUrl: overrides.imageUrl,
    imageSizeMode: overrides.imageSizeMode ?? "contain",
    shadowBlur: overrides.shadowBlur ?? 12,
    shadowColor: overrides.shadowColor ?? "rgba(0,0,0,0.45)",
    glowColor: overrides.glowColor ?? "#e4e4e7",
    glowBlur: overrides.glowBlur ?? 0,
    animIn: { ...DEFAULT_ANIM_IN, ...(overrides.animIn || {}) },
    animOut: { ...DEFAULT_ANIM_OUT, ...(overrides.animOut || {}) },
  };
}

export function buildBindingContext(
  broadcast: BroadcastState,
  overrides: Record<string, string> = {}
): Record<string, string> {
  const base: Record<string, string> = {
    homeName: broadcast.homeName || "HOME",
    homeCode: broadcast.homeCode || "HME",
    awayName: broadcast.awayName || "AWAY",
    awayCode: broadcast.awayCode || "AWY",
    homeScore: broadcast.homeScore ?? "0",
    awayScore: broadcast.awayScore ?? "0",
    clock: broadcast.clock ?? "00:00",
    shotClock: broadcast.shotClock ?? "24",
    period: broadcast.period ?? "1",
    homeFouls: broadcast.homeFouls ?? "0",
    awayFouls: broadcast.awayFouls ?? "0",
    sport: (broadcast.sport || "basketball").toUpperCase(),
    ...(broadcast.roiValues || {}),
  };
  for (const [k, v] of Object.entries(overrides)) {
    if (typeof v === "string" && v.trim() !== "") {
      base[k] = v;
    }
  }
  return base;
}

export function resolveOverlayElementText(
  el: OverlayElement,
  context: Record<string, string>
): string {
  if (el.bindingKey && Object.prototype.hasOwnProperty.call(context, el.bindingKey)) {
    const template = el.text || "";
    if (!template || !template.includes("{{")) {
      return context[el.bindingKey] ?? "";
    }
  }
  const raw = el.text ?? "";
  return raw.replace(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g, (_m, key: string) => {
    return Object.prototype.hasOwnProperty.call(context, key) ? context[key] : `{{${key}}}`;
  });
}

export function formatElementDisplayText(
  el: OverlayElement,
  context: Record<string, string>
): string {
  let result = resolveOverlayElementText(el, context);
  if (el.listStyle === "bullet") {
    result = result
      .split("\n")
      .map((line) => (line.trim() ? `• ${line}` : line))
      .join("\n");
  } else if (el.listStyle === "number") {
    let idx = 1;
    result = result
      .split("\n")
      .map((line) => (line.trim() ? `${idx++}. ${line}` : line))
      .join("\n");
  }
  if (el.textTransform === "uppercase") {
    result = result.toUpperCase();
  } else if (el.textTransform === "lowercase") {
    result = result.toLowerCase();
  } else if (el.textTransform === "capitalize") {
    result = result.replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return result;
}

function getDirectionOffset(
  direction: AnimationDirection | undefined,
  reverse: boolean,
  distance?: number
): { dx: number; dy: number } {
  const sx = distance ?? 140;
  const sy = distance ?? 120;
  const diag = distance ?? 120;
  const map: Record<AnimationDirection, { dx: number; dy: number }> = {
    "top-left": { dx: -diag, dy: -diag },
    top: { dx: 0, dy: -sy },
    "top-right": { dx: diag, dy: -diag },
    left: { dx: -sx, dy: 0 },
    center: { dx: 0, dy: 0 },
    right: { dx: sx, dy: 0 },
    "bottom-left": { dx: -diag, dy: diag },
    bottom: { dx: 0, dy: sy },
    "bottom-right": { dx: diag, dy: diag },
  };
  const base = map[direction || "bottom"] || { dx: 0, dy: sy };
  return reverse ? { dx: -base.dx, dy: -base.dy } : base;
}

export function applyEasingProgress(t: number, easing: AnimationEasingType): number {
  const clamped = Math.max(0, Math.min(1, t));
  switch (easing) {
    case "linear":
      return clamped;
    case "cubic-in":
      return Math.pow(clamped, 3);
    case "cubic-in-out":
    case "ease-in-out":
      return clamped < 0.5
        ? 4 * clamped * clamped * clamped
        : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
    case "bounce-out": {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (clamped < 1 / d1) return n1 * clamped * clamped;
      if (clamped < 2 / d1) {
        const y = clamped - 1.5 / d1;
        return n1 * y * y + 0.75;
      }
      if (clamped < 2.5 / d1) {
        const y = clamped - 2.25 / d1;
        return n1 * y * y + 0.9375;
      }
      const y = clamped - 2.625 / d1;
      return n1 * y * y + 0.984375;
    }
    case "elastic-out": {
      if (clamped === 0 || clamped === 1) return clamped;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * clamped) * Math.sin((clamped * 10 - 0.75) * c4) + 1;
    }
    case "back-out": {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(clamped - 1, 3) + c1 * Math.pow(clamped - 1, 2);
    }
    case "cubic-out":
    default:
      return 1 - Math.pow(1 - clamped, 3);
  }
}

export function getElementStoryboardAnimations(
  template: OverlayTemplate,
  el: OverlayElement,
  storyboard: StoryboardType
): OverlayStoryboardAnimation[] {
  const fromTemplate = (template.animations || [])
    .filter((a) => a.storyboard === storyboard && a.elementId === el.id)
    .sort((a, b) => a.slot - b.slot);
  if (fromTemplate.length > 0) {
    return fromTemplate;
  }
  if (storyboard === "TransitionIn" || storyboard === "TransitionOut") {
    const spec = storyboard === "TransitionIn" ? el.animIn : el.animOut;
    if (!spec || spec.transition === "none") return [];
    return [
      {
        id: `${el.id}-${storyboard}-s1`,
        elementId: el.id,
        storyboard,
        slot: 1,
        transition: spec.transition,
        delay: spec.delay,
        duration: spec.duration,
        easing: spec.easing,
        direction: spec.direction,
        centerAxis: spec.centerAxis,
        distance: spec.distance,
        reverse: spec.reverse,
      },
    ];
  }
  return [];
}

/**
 * Computes exact transform, opacity, and clip-path for an element either:
 * - by live CSS transition (when `timelineTimeSec` is null/undefined)
 * - or at an exact storyboard scrubber timestamp `timelineTimeSec`
 * Supports multi-slot animation stacking (Slots 1, 2, 3) and all 39 GT transition types.
 */
export function computeElementAnimationValues(
  el: OverlayElement,
  phase: "in" | "out",
  timelineTimeSec?: number | null,
  options?: {
    storyboard?: StoryboardType;
    slotAnimations?: OverlayStoryboardAnimation[];
    poseOverride?: { rotation?: number; opacity?: number };
  }
): {
  opacity: number;
  transform: string;
  transition: string;
  extraClip?: string;
} {
  const baseOpacity = el.visible
    ? (options?.poseOverride?.opacity ?? el.opacity)
    : 0;
  const baseRotation = options?.poseOverride?.rotation ?? (el.rotation || 0);
  const storyboard: StoryboardType =
    options?.storyboard || (phase === "in" ? "TransitionIn" : "TransitionOut");
  const isOut = storyboard === "TransitionOut" || storyboard === "DataChangeOut";

  const specs: OverlayAnimationSpec[] =
    options?.slotAnimations && options.slotAnimations.length > 0
      ? options.slotAnimations
      : [phase === "in" ? el.animIn : el.animOut];

  const activeSpecs = specs.filter((s) => s && s.transition !== "none");
  if (activeSpecs.length === 0) {
    const hidden = phase === "out" && storyboard === "TransitionOut";
    return {
      opacity: hidden ? 0 : baseOpacity,
      transform: `rotate(${baseRotation}deg)`,
      transition: "none",
    };
  }

  // Non-scrubbing live CSS transition mode (uses primary slot)
  if (typeof timelineTimeSec !== "number") {
    const primary = activeSpecs[0];
    if (primary.transition === "hidden") {
      return {
        opacity: 0,
        transform: `rotate(${baseRotation}deg)`,
        transition: "none",
      };
    }
    const progress = phase === "in" ? 1 : 0;
    const inv = 1 - progress;
    const { dx, dy } = getDirectionOffset(primary.direction, primary.reverse, primary.distance);
    let tx = 0;
    let ty = 0;
    let sx = 1;
    let sy = 1;
    let rot = baseRotation;
    let op = phase === "in" ? baseOpacity : 0;
    let extraClip: string | undefined;

    if (phase === "out") {
      switch (primary.transition) {
        case "fly":
        case "scroll":
        case "bounce":
        case "push":
        case "pan":
        case "conveyor":
          tx = dx * inv;
          ty = dy * inv;
          break;
        case "zoom":
        case "zoomFade":
          sx = 0.55;
          sy = 0.55;
          break;
        case "expand":
        case "box":
          sx = primary.centerAxis === "Y" ? 1 : 0.02;
          sy = primary.centerAxis === "X" ? 1 : 0.02;
          break;
        case "rotate":
        case "vortex":
        case "orbit":
        case "ferrisWheel":
          rot = baseRotation + (primary.reverse ? -90 : 90);
          sx = 0.4;
          sy = 0.4;
          break;
        case "reveal":
        case "wipe":
          extraClip = "inset(0 100% 0 0)";
          break;
        case "split":
        case "doors":
        case "curtains":
        case "window":
          extraClip = "inset(0 50% 0 50%)";
          break;
      }
    }

    const easingCss = getEasingCss(primary.easing);
    const dur = Math.max(0.05, primary.duration);
    const del = Math.max(0, primary.delay);
    const transition =
      primary.transition === "cut"
        ? "none"
        : `transform ${dur}s ${easingCss} ${del}s, opacity ${dur}s ${easingCss} ${del}s, clip-path ${dur}s ${easingCss} ${del}s`;

    return {
      opacity: Math.max(0, Math.min(1, op)),
      transform: `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`,
      transition,
      extraClip,
    };
  }

  // Exact storyboard scrubbing / playback across all active slots
  let tx = 0;
  let ty = 0;
  let sx = 1;
  let sy = 1;
  let rot = baseRotation;
  let op = baseOpacity;
  let extraClip: string | undefined;

  for (const spec of activeSpecs) {
    if (spec.transition === "hidden") {
      op = 0;
      continue;
    }

    const delay = Math.max(0, spec.delay);
    const dur = Math.max(0.01, spec.duration);
    const rawT = Math.max(0, Math.min(1, (timelineTimeSec - delay) / dur));
    const effectiveEasing: AnimationEasingType =
      spec.transition === "bounce" && spec.easing === "linear" ? "bounce-out" : spec.easing;
    const eased = applyEasingProgress(rawT, effectiveEasing);
    let visibility = isOut ? 1 - eased : eased;
    if (spec.reverse) {
      visibility = 1 - visibility;
    }

    const inv = 1 - visibility;
    const clampedVis = Math.max(0, Math.min(1, visibility));
    const hiddenPct = Number(((1 - clampedVis) * 100).toFixed(2));
    const { dx, dy } = getDirectionOffset(spec.direction, false, spec.distance);

    switch (spec.transition) {
      case "cut":
        op *= visibility >= 0.5 ? 1 : 0;
        break;
      case "fade":
      case "dissolve":
        op *= clampedVis;
        break;
      case "flash": {
        const pulse = visibility < 0.35 ? Math.max(0, visibility / 0.35) : 1;
        op *= pulse;
        break;
      }
      case "fly":
      case "scroll":
      case "push":
      case "pan":
      case "conveyor":
        tx += dx * inv;
        ty += dy * inv;
        if (spec.transition === "fly" || spec.transition === "push") {
          op *= visibility <= 0.02 ? 0 : 1;
        }
        break;
      case "bounce": {
        const overshoot =
          visibility > 0 && visibility < 1
            ? Math.sin(visibility * Math.PI * 2.5) * 8 * inv
            : 0;
        tx += dx * inv + overshoot * 0.3;
        ty += dy * inv - Math.abs(overshoot);
        op *= Math.max(0, Math.min(1, visibility * 1.4));
        break;
      }
      case "zoom":
      case "flyThrough": {
        const startScale = spec.transition === "flyThrough" ? 1.65 : 0.2;
        const s = startScale + (1 - startScale) * visibility;
        sx *= Math.max(0.01, s);
        sy *= Math.max(0.01, s);
        if (spec.transition === "flyThrough") {
          op *= Math.max(0, Math.min(1, visibility * 1.15));
        } else {
          op *= visibility <= 0.01 ? 0 : 1;
        }
        break;
      }
      case "zoomFade": {
        const s = 0.65 + 0.35 * visibility;
        sx *= s;
        sy *= s;
        op *= clampedVis;
        break;
      }
      case "expand":
      case "box": {
        if (spec.centerAxis === "X") {
          sx *= Math.max(0.02, visibility);
        } else if (spec.centerAxis === "Y") {
          sy *= Math.max(0.02, visibility);
        } else if (spec.direction === "left" || spec.direction === "right") {
          sx *= Math.max(0.02, visibility);
        } else {
          sx *= Math.max(0.02, visibility);
          sy *= Math.max(0.02, visibility);
        }
        op *= Math.max(0, Math.min(1, visibility * 1.6));
        break;
      }
      case "flip":
      case "cube":
      case "switch": {
        if (spec.direction === "top" || spec.direction === "bottom") {
          sy *= Math.max(0.02, Math.abs(visibility));
        } else {
          sx *= Math.max(0.02, Math.abs(visibility));
        }
        op *= Math.max(0, Math.min(1, visibility * 1.1));
        break;
      }
      case "rotate":
      case "vortex":
      case "orbit":
      case "ferrisWheel": {
        const spin =
          spec.transition === "vortex"
            ? -360
            : spec.transition === "ferrisWheel"
              ? -180
              : spec.reverse
                ? -90
                : 90;
        rot += spin * inv;
        if (spec.transition === "orbit" || spec.transition === "vortex") {
          const s = 0.35 + 0.65 * visibility;
          sx *= s;
          sy *= s;
        } else {
          const s = 0.4 + 0.6 * visibility;
          sx *= s;
          sy *= s;
        }
        op *= clampedVis;
        break;
      }
      case "shape":
      case "ripple": {
        const rad = Number((clampedVis * 75).toFixed(2));
        extraClip = `circle(${rad}% at 50% 50%)`;
        break;
      }
      case "split":
      case "doors":
      case "curtains":
      case "window": {
        const half = Number((hiddenPct / 2).toFixed(2));
        if (spec.direction === "top" || spec.direction === "bottom") {
          extraClip = `inset(${half}% 0% ${half}% 0%)`;
        } else {
          extraClip = `inset(0% ${half}% 0% ${half}%)`;
        }
        if (visibility <= 0.001) op = 0;
        break;
      }
      case "clock": {
        const pct = clampedVis;
        if (pct <= 0.01) {
          op = 0;
        } else if (pct < 0.25) {
          const p = (pct / 0.25) * 50 + 50;
          extraClip = `polygon(50% 50%, 50% 0%, ${p.toFixed(1)}% 0%)`;
        } else if (pct < 0.5) {
          const p = ((pct - 0.25) / 0.25) * 100;
          extraClip = `polygon(50% 50%, 50% 0%, 100% 0%, 100% ${p.toFixed(1)}%)`;
        } else if (pct < 0.75) {
          const p = 100 - ((pct - 0.5) / 0.25) * 100;
          extraClip = `polygon(50% 50%, 50% 0%, 100% 0%, 100% 100%, ${p.toFixed(1)}% 100%)`;
        } else if (pct < 0.99) {
          const p = 100 - ((pct - 0.75) / 0.25) * 100;
          extraClip = `polygon(50% 50%, 50% 0%, 100% 0%, 100% 100%, 0% 100%, 0% ${p.toFixed(1)}%)`;
        }
        break;
      }
      case "imageSequence": {
        const totalFrames = 8;
        const stepped = Math.round(clampedVis * totalFrames) / totalFrames;
        if (stepped <= 0.001) {
          op = 0;
        } else {
          op *= stepped;
          const s = 0.85 + 0.15 * stepped;
          sx *= s;
          sy *= s;
          const stepHidden = Number(((1 - stepped) * 100).toFixed(2));
          extraClip = `inset(0% ${stepHidden}% 0% 0%)`;
        }
        break;
      }
      case "blinds":
      case "comb":
      case "reveal":
      case "wipe":
      case "uncover":
      case "cover":
      case "pageCurl":
      default: {
        if (visibility <= 0.001) {
          op = 0;
        }
        if (spec.direction === "center") {
          const half = Number((hiddenPct / 2).toFixed(2));
          if (spec.centerAxis === "Y") {
            extraClip = `inset(${half}% 0% ${half}% 0%)`;
          } else if (spec.centerAxis === "X") {
            extraClip = `inset(0% ${half}% 0% ${half}%)`;
          } else {
            extraClip = `inset(${half}% ${half}% ${half}% ${half}%)`;
          }
        } else if (spec.direction === "top") {
          extraClip = `inset(0% 0% ${hiddenPct}% 0%)`;
        } else if (spec.direction === "bottom") {
          extraClip = `inset(${hiddenPct}% 0% 0% 0%)`;
        } else if (spec.direction === "right") {
          extraClip = `inset(0% 0% 0% ${hiddenPct}%)`;
        } else if (spec.direction === "top-left") {
          extraClip = `inset(0% ${hiddenPct}% ${hiddenPct}% 0%)`;
        } else if (spec.direction === "top-right") {
          extraClip = `inset(0% 0% ${hiddenPct}% ${hiddenPct}%)`;
        } else if (spec.direction === "bottom-left") {
          extraClip = `inset(${hiddenPct}% ${hiddenPct}% 0% 0%)`;
        } else if (spec.direction === "bottom-right") {
          extraClip = `inset(${hiddenPct}% 0% 0% ${hiddenPct}%)`;
        } else {
          extraClip = `inset(0% ${hiddenPct}% 0% 0%)`;
        }
        break;
      }
    }
  }

  return {
    opacity: Math.max(0, Math.min(1, op)),
    transform: `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`,
    transition: "none",
    extraClip,
  };
}

export function getTemplateTimelineLength(
  template: OverlayTemplate,
  storyboard?: StoryboardType
): number {
  let maxSec = 2.0;
  for (const el of template.elements) {
    if (!storyboard || storyboard === "TransitionIn") {
      maxSec = Math.max(maxSec, el.animIn.delay + el.animIn.duration);
    }
    if (!storyboard || storyboard === "TransitionOut") {
      maxSec = Math.max(maxSec, el.animOut.delay + el.animOut.duration);
    }
  }
  for (const anim of template.animations || []) {
    if (!storyboard || anim.storyboard === storyboard) {
      maxSec = Math.max(maxSec, Math.max(0, anim.delay) + Math.max(0.05, anim.duration));
    }
  }
  for (const kf of (template.keyframes || []) as OverlayKeyframe[]) {
    if (!storyboard || kf.storyboard === storyboard) {
      maxSec = Math.max(maxSec, Math.max(0, kf.time));
    }
  }
  return Math.ceil((maxSec + 0.5) * 2) / 2;
}

export function computeDraggedAnimationTiming(
  mode: "move" | "resize-left" | "resize-right",
  origDelay: number,
  origDuration: number,
  deltaSec: number
): { delay: number; duration: number } {
  const snap = (v: number) => Math.max(0, Number(v.toFixed(2)));
  if (mode === "move") {
    return {
      delay: snap(origDelay + deltaSec),
      duration: Math.max(0.05, Number(origDuration.toFixed(2))),
    };
  }
  if (mode === "resize-right") {
    return {
      delay: snap(origDelay),
      duration: Math.max(0.05, Number((origDuration + deltaSec).toFixed(2))),
    };
  }
  // resize-left
  const origEnd = origDelay + origDuration;
  const nextDelay = Math.max(0, Math.min(origEnd - 0.05, origDelay + deltaSec));
  return {
    delay: snap(nextDelay),
    duration: Math.max(0.05, Number((origEnd - nextDelay).toFixed(2))),
  };
}

export interface DesignerStylePreset {
  id: string;
  label: string;
  category: "Basic" | "Studio Monochrome";
  fillColor: string;
  fillGradient?: string;
  strokeColor: string;
  strokeWidth: number;
  borderRadius: number;
  radiusX?: number;
  radiusY?: number;
  previewKind?: "rounded" | "circle" | "square" | "sheen" | "wedge";
  textColor?: string;
}

export const DESIGNER_STYLE_PRESETS: DesignerStylePreset[] = [
  {
    id: "basic-crimson-rounded",
    label: "Crimson Card",
    category: "Basic",
    fillColor: "#b91c1c",
    fillGradient: "linear-gradient(180deg, #dc2626 0%, #7f1d1d 100%)",
    strokeColor: "transparent",
    strokeWidth: 0,
    borderRadius: 12,
    previewKind: "rounded",
  },
  {
    id: "basic-silver-circle",
    label: "Silver Orb",
    category: "Basic",
    fillColor: "#cbd5e1",
    fillGradient: "linear-gradient(180deg, #f8fafc 0%, #94a3b8 100%)",
    strokeColor: "transparent",
    strokeWidth: 0,
    borderRadius: 999,
    previewKind: "circle",
    textColor: "#0f172a",
  },
  {
    id: "basic-indigo-square",
    label: "Indigo Block",
    category: "Basic",
    fillColor: "#2e2a7c",
    fillGradient: "linear-gradient(180deg, #3b3596 0%, #1e1b5c 100%)",
    strokeColor: "transparent",
    strokeWidth: 0,
    borderRadius: 0,
    previewKind: "square",
  },
  {
    id: "basic-cobalt-sheen",
    label: "Cobalt Sheen",
    category: "Basic",
    fillColor: "#0369a1",
    fillGradient: "linear-gradient(135deg, #0284c7 0%, #0369a1 58%, #bae6fd 100%)",
    strokeColor: "#0ea5e9",
    strokeWidth: 2,
    borderRadius: 2,
    previewKind: "sheen",
  },
  {
    id: "basic-sky-wedge",
    label: "Sky Wedge",
    category: "Basic",
    fillColor: "#2563eb",
    fillGradient: "linear-gradient(135deg, transparent 49%, #3b82f6 50%, #1d4ed8 100%)",
    strokeColor: "#1d4ed8",
    strokeWidth: 1,
    borderRadius: 0,
    previewKind: "wedge",
  },
  {
    id: "basic-red-circle",
    label: "Signal Red Circle",
    category: "Basic",
    fillColor: "#ef4444",
    fillGradient: "linear-gradient(180deg, #ff1e1e 0%, #dc2626 100%)",
    strokeColor: "#18181b",
    strokeWidth: 2,
    borderRadius: 999,
    previewKind: "circle",
  },
  {
    id: "basic-teal-square",
    label: "Teal Panel",
    category: "Basic",
    fillColor: "#0f766e",
    fillGradient: "linear-gradient(180deg, #3b9389 0%, #065f46 100%)",
    strokeColor: "transparent",
    strokeWidth: 0,
    borderRadius: 0,
    previewKind: "square",
  },
  {
    id: "basic-royal-rounded",
    label: "Royal Blue Card",
    category: "Basic",
    fillColor: "#1d4ed8",
    fillGradient: "linear-gradient(180deg, #0284c7 0%, #1e40af 100%)",
    strokeColor: "transparent",
    strokeWidth: 0,
    borderRadius: 12,
    previewKind: "rounded",
  },
  {
    id: "studio-obsidian",
    label: "Obsidian Plate",
    category: "Studio Monochrome",
    fillColor: "#18181b",
    fillGradient: "linear-gradient(180deg, #27272a 0%, #09090b 100%)",
    strokeColor: "#52525b",
    strokeWidth: 1,
    borderRadius: 6,
    previewKind: "rounded",
  },
  {
    id: "studio-glass",
    label: "Smoked Glass",
    category: "Studio Monochrome",
    fillColor: "rgba(24,24,27,0.86)",
    fillGradient: "linear-gradient(135deg, rgba(255,255,255,0.14) 0%, rgba(18,18,22,0.92) 100%)",
    strokeColor: "#71717a",
    strokeWidth: 1,
    borderRadius: 6,
    previewKind: "sheen",
  },
  {
    id: "studio-titanium",
    label: "Brushed Titanium",
    category: "Studio Monochrome",
    fillColor: "#3f3f46",
    fillGradient: "linear-gradient(180deg, #71717a 0%, #27272a 100%)",
    strokeColor: "#a1a1aa",
    strokeWidth: 1,
    borderRadius: 4,
    previewKind: "square",
  },
  {
    id: "studio-chalk",
    label: "Chalk Matte",
    category: "Studio Monochrome",
    fillColor: "#f4f4f5",
    fillGradient: "linear-gradient(180deg, #ffffff 0%, #d4d4d8 100%)",
    strokeColor: "#27272a",
    strokeWidth: 1,
    borderRadius: 4,
    previewKind: "square",
    textColor: "#09090b",
  },
  {
    id: "studio-graphite-pill",
    label: "Graphite Pill",
    category: "Studio Monochrome",
    fillColor: "#27272a",
    fillGradient: "linear-gradient(180deg, #3f3f46 0%, #18181b 100%)",
    strokeColor: "#71717a",
    strokeWidth: 1,
    borderRadius: 999,
    previewKind: "circle",
  },
  {
    id: "studio-wire",
    label: "Wireframe Dark",
    category: "Studio Monochrome",
    fillColor: "rgba(9,9,11,0.5)",
    strokeColor: "#a1a1aa",
    strokeWidth: 1,
    borderRadius: 4,
    previewKind: "square",
  },
  {
    id: "studio-slate-sheen",
    label: "Slate Sheen",
    category: "Studio Monochrome",
    fillColor: "#27272a",
    fillGradient: "linear-gradient(135deg, #3f3f46 0%, #18181b 60%, #71717a 100%)",
    strokeColor: "#a1a1aa",
    strokeWidth: 2,
    borderRadius: 2,
    previewKind: "sheen",
  },
  {
    id: "studio-carbon-wedge",
    label: "Carbon Wedge",
    category: "Studio Monochrome",
    fillColor: "#18181b",
    fillGradient: "linear-gradient(135deg, transparent 49%, #3f3f46 50%, #18181b 100%)",
    strokeColor: "#52525b",
    strokeWidth: 1,
    borderRadius: 0,
    previewKind: "wedge",
  },
];

export function applyStylePresetToElement(
  el: OverlayElement,
  presetId: string
): Partial<OverlayElement> {
  const preset = DESIGNER_STYLE_PRESETS.find((p) => p.id === presetId);
  if (!preset) return {};
  const patch: Partial<OverlayElement> = {
    fillColor: preset.fillColor,
    fillGradient: preset.fillGradient,
    strokeColor: preset.strokeColor,
    strokeWidth: preset.strokeWidth,
    borderRadius: preset.borderRadius,
    radiusX: preset.borderRadius >= 999 ? 999 : preset.borderRadius,
    radiusY: preset.borderRadius >= 999 ? 999 : preset.borderRadius,
  };
  if (isTextLikeElementType(el.type) && preset.textColor) {
    patch.textColor = preset.textColor;
  }
  return patch;
}

export function resolveAnchorTransformOrigin(
  anchor?: OverlayElement["anchor"]
): string {
  switch (anchor) {
    case "TopLeft":
      return "0% 0%";
    case "TopCenter":
      return "50% 0%";
    case "TopRight":
      return "100% 0%";
    case "MiddleLeft":
      return "0% 50%";
    case "MiddleRight":
      return "100% 50%";
    case "BottomLeft":
      return "0% 100%";
    case "BottomCenter":
      return "50% 100%";
    case "BottomRight":
      return "100% 100%";
    case "Center":
    default:
      return "50% 50%";
  }
}

export function cropEdgesToBounds(
  crop?: Partial<OverlayElementCrop> | null
): { x0: number; y0: number; x1: number; y1: number } {
  const norm = normalizeElementCrop(crop);
  return {
    x0: norm.left,
    y0: norm.top,
    x1: Math.round((100 - norm.right) * 10) / 10,
    y1: Math.round((100 - norm.bottom) * 10) / 10,
  };
}

export function cropBoundsToEdges(bounds: {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}): OverlayElementCrop {
  return normalizeElementCrop({
    left: bounds.x0,
    top: bounds.y0,
    right: 100 - bounds.x1,
    bottom: 100 - bounds.y1,
  });
}

export function alignElementOnStage(
  el: Pick<OverlayElement, "x" | "y" | "w" | "h">,
  alignment: "left" | "center" | "right" | "top" | "middle" | "bottom"
): Partial<OverlayElement> {
  const round2 = (v: number) => Math.round(v * 100) / 100;
  switch (alignment) {
    case "left":
      return { x: 0 };
    case "center":
      return { x: round2((100 - el.w) / 2) };
    case "right":
      return { x: round2(100 - el.w) };
    case "top":
      return { y: 0 };
    case "middle":
      return { y: round2((100 - el.h) / 2) };
    case "bottom":
      return { y: round2(100 - el.h) };
  }
}

export function dockElementOnStage(
  el: Pick<OverlayElement, "x" | "y" | "w" | "h">,
  dock: "left" | "top" | "right" | "bottom" | "fill"
): Partial<OverlayElement> {
  const round2 = (v: number) => Math.round(v * 100) / 100;
  switch (dock) {
    case "left":
      return { x: 0, y: 0, h: 100 };
    case "right":
      return { x: round2(100 - el.w), y: 0, h: 100 };
    case "top":
      return { x: 0, y: 0, w: 100 };
    case "bottom":
      return { x: 0, y: round2(100 - el.h), w: 100 };
    case "fill":
      return { x: 0, y: 0, w: 100, h: 100 };
  }
}

export function reorderElementStep(
  elements: OverlayElement[],
  elementId: string,
  direction: "forward" | "backward" | "front" | "back"
): OverlayElement[] {
  const idx = elements.findIndex((e) => e.id === elementId);
  if (idx === -1) return elements;
  if (direction === "forward") {
    return reorderOverlayElements(elements, idx, Math.min(elements.length - 1, idx + 1));
  }
  if (direction === "backward") {
    return reorderOverlayElements(elements, idx, Math.max(0, idx - 1));
  }
  if (direction === "front") {
    return reorderOverlayElements(elements, idx, elements.length - 1);
  }
  return reorderOverlayElements(elements, idx, 0);
}

export function buildStaticTransformCss(el: OverlayElement): string {
  const parts: string[] = [];
  const rx = el.rotateX || 0;
  const ry = el.rotateY || 0;
  if (rx !== 0 || ry !== 0) {
    parts.push("perspective(900px)");
    if (rx !== 0) parts.push(`rotateX(${rx.toFixed(1)}deg)`);
    if (ry !== 0) parts.push(`rotateY(${ry.toFixed(1)}deg)`);
  }
  if (el.rotation) {
    parts.push(`rotate(${el.rotation.toFixed(1)}deg)`);
  }
  const skX = el.skewX || 0;
  const skY = el.skewY || 0;
  if (skX !== 0 || skY !== 0) {
    parts.push(`skew(${skX.toFixed(1)}deg, ${skY.toFixed(1)}deg)`);
  }
  const fx = el.flipH ? -1 : 1;
  const fy = el.flipV ? -1 : 1;
  if (fx !== 1 || fy !== 1) {
    parts.push(`scale(${fx}, ${fy})`);
  }
  return parts.join(" ");
}

export function resolveBorderRadiusCss(el: OverlayElement): string {
  if (el.geometry === "pill") return "999px";
  if (el.type === "circle") return "999px";
  const rx = el.radiusX ?? el.borderRadius ?? 0;
  const ry = el.radiusY ?? el.borderRadius ?? 0;
  if (rx === ry) return `${rx}px`;
  return `${rx}px / ${ry}px`;
}

export function resolveShadowFilterAndBox(el: OverlayElement): {
  boxShadow?: string;
  filterParts: string[];
} {
  const shadows: string[] = [];
  const filterParts: string[] = [];
  const preset = el.shadowPreset;
  if (preset === "soft") {
    shadows.push("0 10px 24px rgba(0,0,0,0.45)");
  } else if (preset === "medium") {
    shadows.push("0 14px 28px rgba(0,0,0,0.65)");
  } else if (preset === "hard") {
    shadows.push("6px 8px 0px rgba(0,0,0,0.75)");
  } else if (preset === "glow") {
    shadows.push(`0 0 18px ${el.glowColor || "rgba(255,255,255,0.45)"}`);
  }
  if (el.shadowBlur && el.shadowBlur > 0) {
    shadows.push(`0 6px ${el.shadowBlur}px ${el.shadowColor || "rgba(0,0,0,0.65)"}`);
  }
  if (el.glowBlur && el.glowBlur > 0) {
    shadows.push(`0 0 ${el.glowBlur}px ${el.glowColor || "#e4e4e7"}`);
  }
  if (el.depth && el.depth > 0) {
    const d = Math.min(24, Math.max(1, Math.round(el.depth)));
    shadows.push(`0 ${d}px 0 rgba(0,0,0,0.42)`);
  }
  if (el.shadowBlur && el.shadowBlur > 0 && (el.type === "triangle" || el.type === "wedge" || el.type === "polygon")) {
    filterParts.push(`drop-shadow(0 4px ${el.shadowBlur}px ${el.shadowColor || "rgba(0,0,0,0.65)"})`);
  }
  return {
    boxShadow: shadows.length > 0 ? shadows.join(", ") : undefined,
    filterParts,
  };
}

export function resolveMaskImageCss(el: OverlayElement): string | undefined {
  const feather = el.cropFeather ?? 0;
  const crop = hasElementCrop(el.crop) ? normalizeElementCrop(el.crop) : null;
  if (crop && feather > 0) {
    const f = Math.min(40, Math.max(0, feather));
    const l0 = crop.left;
    const l1 = Math.min(100, crop.left + f);
    const r0 = Math.max(0, 100 - crop.right - f);
    const r1 = 100 - crop.right;
    const t0 = crop.top;
    const t1 = Math.min(100, crop.top + f);
    const b0 = Math.max(0, 100 - crop.bottom - f);
    const b1 = 100 - crop.bottom;
    return `linear-gradient(to right, transparent ${l0}%, black ${l1}%, black ${r0}%, transparent ${r1}%), linear-gradient(to bottom, transparent ${t0}%, black ${t1}%, black ${b0}%, transparent ${b1}%)`;
  }
  switch (el.maskType) {
    case "vignette":
      return "radial-gradient(ellipse at center, black 55%, transparent 100%)";
    case "fade-top":
      return "linear-gradient(to bottom, transparent 0%, black 35%, black 100%)";
    case "fade-bottom":
      return "linear-gradient(to top, transparent 0%, black 35%, black 100%)";
    case "fade-left":
      return "linear-gradient(to right, transparent 0%, black 35%, black 100%)";
    case "fade-right":
      return "linear-gradient(to left, transparent 0%, black 35%, black 100%)";
    default:
      return undefined;
  }
}

export function resolveReflectionCss(
  reflection?: OverlayElement["reflection"]
): string | undefined {
  switch (reflection) {
    case "subtle":
      return "below 2px linear-gradient(to bottom, transparent 60%, rgba(255,255,255,0.18) 100%)";
    case "medium":
      return "below 2px linear-gradient(to bottom, transparent 40%, rgba(255,255,255,0.34) 100%)";
    case "strong":
      return "below 2px linear-gradient(to bottom, transparent 20%, rgba(255,255,255,0.52) 100%)";
    default:
      return undefined;
  }
}


export function createStarterOverlayTemplates(): OverlayTemplate[] {
  const now = Date.now();

  const basketballGT: OverlayTemplate = {
    id: "tpl-basketball-gt",
    name: "Basketball GT Scoreboard",
    sport: "basketball",
    category: "Bottom Center GT",
    width: 1920,
    height: 1080,
    updatedAt: now,
    elements: [
      createOverlayElement("rect", {
        id: "gt-home-bg",
        name: "Home Panel",
        groupName: "Home Block",
        x: 24.5,
        y: 84,
        w: 9.2,
        h: 12.2,
        fillColor: "#0a69bf",
        fillGradient: "linear-gradient(180deg, #0d74d1 0%, #074c91 100%)",
        strokeColor: "#1e3a5f",
        strokeWidth: 1,
        borderRadius: 4,
        animIn: { transition: "fly", delay: 0.15, duration: 0.45, easing: "cubic-out", direction: "left", reverse: false },
        animOut: { transition: "fly", delay: 0.1, duration: 0.35, easing: "cubic-in-out", direction: "left", reverse: false },
      }),
      createOverlayElement("rect", {
        id: "gt-home-hdr",
        name: "Home Header Bar",
        groupName: "Home Block",
        x: 24.5,
        y: 81.2,
        w: 9.2,
        h: 3.4,
        fillColor: "#f8fafc",
        strokeColor: "#cbd5e1",
        strokeWidth: 0,
        borderRadius: 2,
        animIn: { transition: "fly", delay: 0.1, duration: 0.45, easing: "cubic-out", direction: "left", reverse: false },
        animOut: { transition: "fly", delay: 0.1, duration: 0.35, easing: "cubic-in-out", direction: "left", reverse: false },
      }),
      createOverlayElement("text", {
        id: "gt-home-name",
        name: "Home Team Name",
        groupName: "Home Block",
        x: 24.7,
        y: 81.3,
        w: 8.8,
        h: 3.2,
        text: "{{homeName}}",
        bindingKey: "homeName",
        fontSize: 22,
        fontWeight: "black",
        textColor: "#0f172a",
        animIn: { transition: "fade", delay: 0.3, duration: 0.35, easing: "cubic-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0.05, duration: 0.25, easing: "cubic-in-out", direction: "center", reverse: false },
      }),
      createOverlayElement("text", {
        id: "gt-home-score",
        name: "Home Score",
        groupName: "Home Block",
        x: 24.7,
        y: 85.4,
        w: 8.8,
        h: 9.8,
        text: "{{homeScore}}",
        bindingKey: "homeScore",
        fontSize: 64,
        fontWeight: "black",
        textColor: "#ffffff",
        animIn: { transition: "zoomFade", delay: 0.35, duration: 0.35, easing: "back-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0.05, duration: 0.25, easing: "cubic-in-out", direction: "center", reverse: false },
      }),

      // Middle Block
      createOverlayElement("rect", {
        id: "gt-mid-bg",
        name: "Center Clock Base",
        groupName: "Middle Section",
        x: 33.8,
        y: 83.2,
        w: 22.8,
        h: 13.0,
        fillColor: "#090d14",
        fillGradient: "linear-gradient(180deg, #131823 0%, #05070b 100%)",
        strokeColor: "#334155",
        strokeWidth: 1,
        borderRadius: 4,
        animIn: { transition: "fly", delay: 0.0, duration: 0.5, easing: "cubic-out", direction: "bottom", reverse: false },
        animOut: { transition: "fly", delay: 0.2, duration: 0.4, easing: "cubic-in-out", direction: "bottom", reverse: false },
      }),
      createOverlayElement("rect", {
        id: "gt-title-bar",
        name: "Title Banner",
        groupName: "Middle Section",
        x: 33.8,
        y: 78.6,
        w: 22.8,
        h: 4.8,
        fillColor: "#334155",
        fillGradient: "linear-gradient(180deg, #4b5563 0%, #1f2937 100%)",
        strokeColor: "#64748b",
        strokeWidth: 1,
        borderRadius: 3,
        animIn: { transition: "expand", delay: 0.05, duration: 0.45, easing: "cubic-out", direction: "top", reverse: false },
        animOut: { transition: "fade", delay: 0.15, duration: 0.3, easing: "cubic-in-out", direction: "top", reverse: false },
      }),
      createOverlayElement("text", {
        id: "gt-title-text",
        name: "Title Text",
        groupName: "Middle Section",
        x: 34.2,
        y: 79.0,
        w: 22.0,
        h: 4.0,
        text: "THE {{sport}} GAME",
        fontSize: 28,
        fontWeight: "black",
        textColor: "#ffffff",
        animIn: { transition: "fade", delay: 0.2, duration: 0.4, easing: "cubic-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0.1, duration: 0.25, easing: "cubic-in-out", direction: "center", reverse: false },
      }),
      createOverlayElement("text", {
        id: "gt-clock-text",
        name: "Game Clock",
        groupName: "Middle Section",
        x: 38.2,
        y: 85.0,
        w: 14.0,
        h: 8.5,
        text: "{{clock}}",
        bindingKey: "clock",
        fontFamily: "'JetBrains Mono', 'Courier New', monospace",
        fontSize: 58,
        fontWeight: "black",
        textColor: "#22ff66",
        animIn: { transition: "zoomFade", delay: 0.25, duration: 0.4, easing: "cubic-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0.1, duration: 0.25, easing: "cubic-in-out", direction: "center", reverse: false },
      }),
      createOverlayElement("text", {
        id: "gt-period-badge",
        name: "Period & Shot Clock",
        groupName: "Middle Section",
        x: 34.4,
        y: 92.2,
        w: 21.6,
        h: 3.4,
        text: "Q{{period}} · SHOT {{shotClock}}s",
        fontSize: 18,
        fontWeight: "bold",
        textColor: "#94a3b8",
        animIn: { transition: "fade", delay: 0.4, duration: 0.35, easing: "cubic-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0.0, duration: 0.2, easing: "cubic-in-out", direction: "center", reverse: false },
      }),

      // Away Block
      createOverlayElement("rect", {
        id: "gt-away-bg",
        name: "Away Panel",
        groupName: "Away Block",
        x: 56.7,
        y: 84,
        w: 9.2,
        h: 12.2,
        fillColor: "#0a69bf",
        fillGradient: "linear-gradient(180deg, #0d74d1 0%, #074c91 100%)",
        strokeColor: "#1e3a5f",
        strokeWidth: 1,
        borderRadius: 4,
        animIn: { transition: "fly", delay: 0.15, duration: 0.45, easing: "cubic-out", direction: "right", reverse: false },
        animOut: { transition: "fly", delay: 0.1, duration: 0.35, easing: "cubic-in-out", direction: "right", reverse: false },
      }),
      createOverlayElement("rect", {
        id: "gt-away-hdr",
        name: "Away Header Bar",
        groupName: "Away Block",
        x: 56.7,
        y: 81.2,
        w: 9.2,
        h: 3.4,
        fillColor: "#f8fafc",
        strokeColor: "#cbd5e1",
        strokeWidth: 0,
        borderRadius: 2,
        animIn: { transition: "fly", delay: 0.1, duration: 0.45, easing: "cubic-out", direction: "right", reverse: false },
        animOut: { transition: "fly", delay: 0.1, duration: 0.35, easing: "cubic-in-out", direction: "right", reverse: false },
      }),
      createOverlayElement("text", {
        id: "gt-away-name",
        name: "Away Team Name",
        groupName: "Away Block",
        x: 56.9,
        y: 81.3,
        w: 8.8,
        h: 3.2,
        text: "{{awayName}}",
        bindingKey: "awayName",
        fontSize: 22,
        fontWeight: "black",
        textColor: "#0f172a",
        animIn: { transition: "fade", delay: 0.3, duration: 0.35, easing: "cubic-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0.05, duration: 0.25, easing: "cubic-in-out", direction: "center", reverse: false },
      }),
      createOverlayElement("text", {
        id: "gt-away-score",
        name: "Away Score",
        groupName: "Away Block",
        x: 56.9,
        y: 85.4,
        w: 8.8,
        h: 9.8,
        text: "{{awayScore}}",
        bindingKey: "awayScore",
        fontSize: 64,
        fontWeight: "black",
        textColor: "#ffffff",
        animIn: { transition: "zoomFade", delay: 0.35, duration: 0.35, easing: "back-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0.05, duration: 0.25, easing: "cubic-in-out", direction: "center", reverse: false },
      }),
    ],
  };

  const topLeftBug: OverlayTemplate = {
    id: "tpl-broadcast-bug",
    name: "TV Scorebug Top-Left",
    sport: "futsal",
    category: "Top Scorebug",
    width: 1920,
    height: 1080,
    updatedAt: now,
    elements: [
      createOverlayElement("polygon", {
        id: "bug-skew-base",
        name: "Skewed Bug Base",
        groupName: "Scorebug",
        x: 4,
        y: 5,
        w: 36,
        h: 7.5,
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 96, y: 100 },
          { x: 0, y: 100 },
        ],
        fillColor: "#0f172a",
        fillGradient: "linear-gradient(90deg, #0b1120 0%, #1e293b 100%)",
        strokeColor: "#10b981",
        strokeWidth: 2,
        animIn: { transition: "fly", delay: 0, duration: 0.45, easing: "cubic-out", direction: "left", reverse: false },
        animOut: { transition: "fly", delay: 0, duration: 0.35, easing: "cubic-in-out", direction: "left", reverse: false },
      }),
      createOverlayElement("rect", {
        id: "bug-home-badge",
        name: "Home Color Tab",
        groupName: "Scorebug",
        x: 4.3,
        y: 5.5,
        w: 0.7,
        h: 6.5,
        fillColor: "#dc2626",
        strokeWidth: 0,
        animIn: { transition: "expand", delay: 0.1, duration: 0.3, easing: "cubic-out", direction: "top", reverse: false },
        animOut: { transition: "fade", delay: 0, duration: 0.2, easing: "cubic-in-out", direction: "left", reverse: false },
      }),
      createOverlayElement("text", {
        id: "bug-home-txt",
        name: "Home Code + Score",
        groupName: "Scorebug",
        x: 5.5,
        y: 5.8,
        w: 10.5,
        h: 5.8,
        text: "{{homeCode}}  {{homeScore}}",
        fontSize: 30,
        fontWeight: "black",
        textAlign: "left",
        textColor: "#f8fafc",
        animIn: { transition: "fade", delay: 0.2, duration: 0.3, easing: "cubic-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0, duration: 0.2, easing: "cubic-in-out", direction: "center", reverse: false },
      }),
      createOverlayElement("text", {
        id: "bug-away-txt",
        name: "Away Score + Code",
        groupName: "Scorebug",
        x: 16.5,
        y: 5.8,
        w: 10.5,
        h: 5.8,
        text: "{{awayScore}}  {{awayCode}}",
        fontSize: 30,
        fontWeight: "black",
        textAlign: "left",
        textColor: "#38bdf8",
        animIn: { transition: "fade", delay: 0.25, duration: 0.3, easing: "cubic-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0, duration: 0.2, easing: "cubic-in-out", direction: "center", reverse: false },
      }),
      createOverlayElement("text", {
        id: "bug-clock-txt",
        name: "Match Clock",
        groupName: "Scorebug",
        x: 28.0,
        y: 5.8,
        w: 10.0,
        h: 5.8,
        text: "{{clock}}",
        bindingKey: "clock",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 30,
        fontWeight: "bold",
        textColor: "#fde047",
        animIn: { transition: "zoomFade", delay: 0.3, duration: 0.35, easing: "cubic-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0, duration: 0.2, easing: "cubic-in-out", direction: "center", reverse: false },
      }),
    ],
  };

  const raceTimingBar: OverlayTemplate = {
    id: "tpl-race-timing",
    name: "Race Chrono & Split Bar",
    sport: "race",
    category: "Timing Strip",
    width: 1920,
    height: 1080,
    updatedAt: now,
    elements: [
      createOverlayElement("polygon", {
        id: "race-bar-shape",
        name: "Slanted Chrono Bar",
        groupName: "Race Strip",
        x: 68,
        y: 5.5,
        w: 27,
        h: 8.0,
        points: [
          { x: 6, y: 0 },
          { x: 100, y: 0 },
          { x: 94, y: 100 },
          { x: 0, y: 100 },
        ],
        fillColor: "#111827",
        fillGradient: "linear-gradient(135deg, #111827 0%, #1e293b 100%)",
        strokeColor: "#f59e0b",
        strokeWidth: 2,
        animIn: { transition: "fly", delay: 0, duration: 0.4, easing: "cubic-out", direction: "right", reverse: false },
        animOut: { transition: "fly", delay: 0, duration: 0.3, easing: "cubic-in-out", direction: "right", reverse: false },
      }),
      createOverlayElement("text", {
        id: "race-clock-val",
        name: "Official Race Clock",
        groupName: "Race Strip",
        x: 70,
        y: 6.4,
        w: 23,
        h: 6.0,
        text: "{{clock}}",
        bindingKey: "clock",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 42,
        fontWeight: "black",
        textColor: "#fbbf24",
        animIn: { transition: "fade", delay: 0.2, duration: 0.3, easing: "cubic-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0, duration: 0.2, easing: "cubic-in-out", direction: "center", reverse: false },
      }),
    ],
  };

  const tickerBar: OverlayTemplate = {
    id: "tpl-match-ticker",
    name: "Live Match Ticker Strip",
    sport: "general",
    category: "Lower Ticker",
    width: 1920,
    height: 1080,
    updatedAt: now,
    elements: [
      createOverlayElement("rect", {
        id: "ticker-bg",
        name: "Ticker Strip",
        groupName: "Ticker",
        x: 5,
        y: 91,
        w: 90,
        h: 5.5,
        fillColor: "#0f172a",
        fillGradient: "linear-gradient(90deg, #090d16 0%, #1e293b 50%, #090d16 100%)",
        strokeColor: "#10b981",
        strokeWidth: 1,
        borderRadius: 4,
        animIn: { transition: "reveal", delay: 0, duration: 0.5, easing: "cubic-out", direction: "left", reverse: false },
        animOut: { transition: "reveal", delay: 0, duration: 0.35, easing: "cubic-in-out", direction: "right", reverse: false },
      }),
      createOverlayElement("ticker", {
        id: "ticker-txt",
        name: "Scrolling Ticker Text",
        groupName: "Ticker",
        x: 7,
        y: 91.5,
        w: 86,
        h: 4.5,
        text: "LIVE SCORE · {{homeName}} {{homeScore}} - {{awayScore}} {{awayName}} · PERIOD {{period}} · CLOCK {{clock}}",
        fontSize: 24,
        fontWeight: "bold",
        textColor: "#e2e8f0",
        animIn: { transition: "fade", delay: 0.25, duration: 0.35, easing: "cubic-out", direction: "center", reverse: false },
        animOut: { transition: "fade", delay: 0, duration: 0.25, easing: "cubic-in-out", direction: "center", reverse: false },
      }),
    ],
  };

  return [basketballGT, topLeftBug, raceTimingBar, tickerBar];
}

export function createDefaultControllerState(
  templates: OverlayTemplate[],
  sessionId = "live"
): OverlayControllerState {
  const slots = Array.from({ length: 8 }, (_, idx) => {
    const tpl = templates[idx] || null;
    return {
      slotIndex: idx + 1,
      label: tpl ? tpl.name : `Overlay ${idx + 1}`,
      templateId: tpl ? tpl.id : null,
      isLive: idx === 0 && Boolean(tpl),
      lastTriggeredAt: Date.now(),
    };
  });
  return {
    sessionId,
    previewTemplateId: templates[0]?.id || null,
    previewPhase: "in",
    autoSyncOcr: true,
    manualOverrides: {},
    slots,
    updatedAt: Date.now(),
  };
}

export function parseImportedTemplateJson(raw: string): OverlayTemplate | null {
  try {
    const parsed = JSON.parse(raw) as (Partial<OverlayTemplate> & {
      storyboardAnimations?: OverlayTemplate["animations"];
    }) | null;
    if (!parsed || typeof parsed !== "object") return null;
    if (!Array.isArray(parsed.elements)) return null;
    const name =
      typeof parsed.name === "string" && parsed.name.trim()
        ? parsed.name.trim().slice(0, 80)
        : "Imported Overlay";
    const animations = Array.isArray(parsed.animations)
      ? parsed.animations
      : Array.isArray(parsed.storyboardAnimations)
        ? parsed.storyboardAnimations
        : undefined;
    return {
      id: `tpl_${Date.now().toString(36)}`,
      name,
      sport: parsed.sport || "general",
      category: typeof parsed.category === "string" && parsed.category.trim() ? parsed.category : "Custom",
      width: typeof parsed.width === "number" && parsed.width > 0 ? parsed.width : 1920,
      height: typeof parsed.height === "number" && parsed.height > 0 ? parsed.height : 1080,
      fps: typeof parsed.fps === "number" && parsed.fps > 0 ? parsed.fps : 24,
      elements: parsed.elements,
      animations,
      keyframes: Array.isArray(parsed.keyframes) ? parsed.keyframes : undefined,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

