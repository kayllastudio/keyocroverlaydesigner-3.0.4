import type {
  AnimationDirection,
  AnimationEasingType,
  AnimationTransitionType,
  OverlayAnimationSpec,
  OverlayElement,
  OverlayStoryboardAnimation,
  OverlayTemplate,
} from "../types";
import { nextAnimId } from "./overlayEngine";

export interface AutoAnimationResult {
  preset: {
    index: number;
    name: string;
  };
  animations: OverlayStoryboardAnimation[];
  elementSpecs: Record<string, { animIn: OverlayAnimationSpec; animOut: OverlayAnimationSpec }>;
}

interface PresetStyle {
  name: string;
  bgEffect: AnimationTransitionType;
  bgEasing: AnimationEasingType;
  accentEffect: AnimationTransitionType;
  accentEasing: AnimationEasingType;
  textEffect: AnimationTransitionType;
  textEasing: AnimationEasingType;
  mediaEffect: AnimationTransitionType;
  mediaEasing: AnimationEasingType;
  outEffect: AnimationTransitionType;
  baseDuration: number;
  staggerSec: number;
  directionMode: "spatial" | "left" | "right" | "bottom" | "center";
}

export const AUTO_ANIMATION_PRESETS: PresetStyle[] = [
  {
    name: "Broadcast Sweep",
    bgEffect: "reveal",
    bgEasing: "cubic-out",
    accentEffect: "expand",
    accentEasing: "back-out",
    textEffect: "fly",
    textEasing: "cubic-out",
    mediaEffect: "zoomFade",
    mediaEasing: "cubic-out",
    outEffect: "fade",
    baseDuration: 0.45,
    staggerSec: 0.1,
    directionMode: "spatial",
  },
  {
    name: "Dynamic Bounce",
    bgEffect: "expand",
    bgEasing: "back-out",
    accentEffect: "bounce",
    accentEasing: "bounce-out",
    textEffect: "bounce",
    textEasing: "bounce-out",
    mediaEffect: "zoom",
    mediaEasing: "elastic-out",
    outEffect: "zoomFade",
    baseDuration: 0.55,
    staggerSec: 0.12,
    directionMode: "bottom",
  },
  {
    name: "Editorial Zoom Fade",
    bgEffect: "fade",
    bgEasing: "cubic-in-out",
    accentEffect: "reveal",
    accentEasing: "cubic-out",
    textEffect: "zoomFade",
    textEasing: "cubic-out",
    mediaEffect: "zoomFade",
    mediaEasing: "cubic-in-out",
    outEffect: "fade",
    baseDuration: 0.5,
    staggerSec: 0.11,
    directionMode: "center",
  },
  {
    name: "Kinetic Fly & Spin",
    bgEffect: "fly",
    bgEasing: "back-out",
    accentEffect: "rotate",
    accentEasing: "cubic-out",
    textEffect: "fly",
    textEasing: "cubic-out",
    mediaEffect: "rotate",
    mediaEasing: "back-out",
    outEffect: "fly",
    baseDuration: 0.48,
    staggerSec: 0.09,
    directionMode: "left",
  },
  {
    name: "Studio Scroll Push",
    bgEffect: "scroll",
    bgEasing: "cubic-out",
    accentEffect: "fly",
    accentEasing: "cubic-out",
    textEffect: "reveal",
    textEasing: "cubic-out",
    mediaEffect: "reveal",
    mediaEasing: "cubic-out",
    outEffect: "scroll",
    baseDuration: 0.52,
    staggerSec: 0.1,
    directionMode: "right",
  },
  {
    name: "Frame Sequence Stagger",
    bgEffect: "reveal",
    bgEasing: "cubic-in-out",
    accentEffect: "imageSequence",
    accentEasing: "linear",
    textEffect: "fade",
    textEasing: "cubic-out",
    mediaEffect: "imageSequence",
    mediaEasing: "linear",
    outEffect: "reveal",
    baseDuration: 0.5,
    staggerSec: 0.12,
    directionMode: "spatial",
  },
  {
    name: "Crisp Center Expand",
    bgEffect: "expand",
    bgEasing: "cubic-out",
    accentEffect: "zoom",
    accentEasing: "back-out",
    textEffect: "reveal",
    textEasing: "cubic-out",
    mediaEffect: "zoom",
    mediaEasing: "cubic-out",
    outEffect: "expand",
    baseDuration: 0.42,
    staggerSec: 0.08,
    directionMode: "center",
  },
  {
    name: "Snap Elastic Pop",
    bgEffect: "zoom",
    bgEasing: "elastic-out",
    accentEffect: "bounce",
    accentEasing: "bounce-out",
    textEffect: "zoomFade",
    textEasing: "back-out",
    mediaEffect: "bounce",
    mediaEasing: "bounce-out",
    outEffect: "zoom",
    baseDuration: 0.56,
    staggerSec: 0.11,
    directionMode: "spatial",
  },
];

type ElementRole = "background" | "accent" | "text" | "media";

function classifyElement(el: OverlayElement): ElementRole {
  if (el.type === "text" || el.type === "ticker") {
    return "text";
  }
  if (el.type === "image") {
    return "media";
  }
  const area = Math.max(1, el.w * el.h);
  const isThinBar = el.w <= 2.2 || el.h <= 2.5;
  const isSmallBadge = area < 250 && el.w < 20;
  if (isThinBar || isSmallBadge || el.type === "triangle" || el.type === "wedge") {
    return "accent";
  }
  return "background";
}

function inferSpatialDirection(
  el: OverlayElement,
  mode: PresetStyle["directionMode"]
): AnimationDirection {
  if (mode === "left") return "left";
  if (mode === "right") return "right";
  if (mode === "bottom") return "bottom";
  if (mode === "center") return "center";

  const cx = el.x + el.w / 2;
  const cy = el.y + el.h / 2;
  if (cy >= 68) {
    return cx < 35 ? "left" : cx > 65 ? "right" : "bottom";
  }
  if (cy <= 25) {
    return "top";
  }
  if (cx < 42) return "left";
  if (cx > 58) return "right";
  return "center";
}

function rolePriority(role: ElementRole): number {
  switch (role) {
    case "background":
      return 0;
    case "accent":
      return 1;
    case "media":
      return 2;
    case "text":
      return 3;
  }
}

/**
 * Generates design-aware TransitionIn and TransitionOut animations for all elements
 * in an OverlayTemplate. Repeated calls with incrementing variantIndex produce distinct
 * choreography styles tailored to each element's role and canvas position.
 */
export function generateAutoAnimationsForTemplate(
  template: OverlayTemplate,
  variantIndex = 0
): AutoAnimationResult {
  const safeIdx =
    ((variantIndex % AUTO_ANIMATION_PRESETS.length) + AUTO_ANIMATION_PRESETS.length) %
    AUTO_ANIMATION_PRESETS.length;
  const preset = AUTO_ANIMATION_PRESETS[safeIdx];

  const items = template.elements.map((element) => ({
    element,
    role: classifyElement(element),
  }));

  if (items.length === 0) {
    return {
      preset: { index: safeIdx, name: preset.name },
      animations: [],
      elementSpecs: {},
    };
  }

  const ordered = [...items].sort((a, b) => {
    const pDiff = rolePriority(a.role) - rolePriority(b.role);
    if (pDiff !== 0) return pDiff;
    if (Math.abs(a.element.y - b.element.y) > 2) return a.element.y - b.element.y;
    return a.element.x - b.element.x;
  });

  const animations: OverlayStoryboardAnimation[] = [];
  const elementSpecs: Record<
    string,
    { animIn: OverlayAnimationSpec; animOut: OverlayAnimationSpec }
  > = {};
  const totalCount = ordered.length;

  ordered.forEach(({ element, role }, idx) => {
    let transition: AnimationTransitionType;
    let easing: AnimationEasingType;
    if (role === "background") {
      transition = preset.bgEffect;
      easing = preset.bgEasing;
    } else if (role === "accent") {
      transition = preset.accentEffect;
      easing = preset.accentEasing;
    } else if (role === "media") {
      transition = preset.mediaEffect;
      easing = preset.mediaEasing;
    } else {
      transition = preset.textEffect;
      easing = preset.textEasing;
    }

    const direction = inferSpatialDirection(element, preset.directionMode);
    const delayIn = Number((idx * preset.staggerSec).toFixed(2));
    const durationIn = Number(
      (role === "background"
        ? preset.baseDuration
        : Math.max(0.32, preset.baseDuration - 0.05)
      ).toFixed(2)
    );
    const distance =
      transition === "fly" || transition === "bounce" || transition === "scroll"
        ? Math.round(Math.min(180, Math.max(90, Math.max(element.w, element.h) * 3.5)))
        : undefined;

    const animIn: OverlayAnimationSpec = {
      transition,
      delay: delayIn,
      duration: durationIn,
      easing,
      direction,
      centerAxis: direction === "center" ? "XY" : undefined,
      distance,
      reverse: false,
    };

    animations.push({
      id: nextAnimId("anim"),
      elementId: element.id,
      storyboard: "TransitionIn",
      slot: 1,
      ...animIn,
    });

    const outIdx = totalCount - 1 - idx;
    const delayOut = Number((outIdx * Math.max(0.06, preset.staggerSec * 0.7)).toFixed(2));
    const durationOut = Number(Math.max(0.28, durationIn * 0.8).toFixed(2));

    const animOut: OverlayAnimationSpec = {
      transition: preset.outEffect,
      delay: delayOut,
      duration: durationOut,
      easing: "cubic-in",
      direction,
      centerAxis: direction === "center" ? "XY" : undefined,
      distance,
      reverse: false,
    };

    animations.push({
      id: nextAnimId("anim"),
      elementId: element.id,
      storyboard: "TransitionOut",
      slot: 1,
      ...animOut,
    });

    elementSpecs[element.id] = { animIn, animOut };
  });

  return {
    preset: { index: safeIdx, name: preset.name },
    animations,
    elementSpecs,
  };
}
