import type {
  AnimationEasingType,
  OverlayKeyframe,
  StoryboardType,
} from "../types";
import { applyEasingProgress, nextAnimId } from "./overlayEngine";

export interface KeyframedPose {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number;
}

export interface DraftKeyframePose extends KeyframedPose {
  storyboard: StoryboardType;
  time: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function roundTime(t: number): number {
  return Math.max(0, Number(t.toFixed(2)));
}

/**
 * Evaluates interpolated keyframe pose (x, y, w, h, rotation, opacity)
 * for an element at `timeSec` on the given `storyboard`.
 * Returns null if the element has no keyframes on that storyboard.
 */
export function evaluateKeyframesForElement(
  elementId: string,
  keyframes: OverlayKeyframe[] | undefined,
  storyboard: StoryboardType,
  timeSec: number
): KeyframedPose | null {
  if (!keyframes || keyframes.length === 0) return null;
  const kfs = keyframes
    .filter((k) => k.storyboard === storyboard && k.elementId === elementId)
    .sort((a, b) => a.time - b.time);

  if (kfs.length === 0) return null;

  if (timeSec <= kfs[0].time) {
    const k = kfs[0];
    return {
      x: k.x,
      y: k.y,
      w: k.w,
      h: k.h,
      rotation: k.rotation,
      opacity: k.opacity,
    };
  }

  const last = kfs[kfs.length - 1];
  if (timeSec >= last.time) {
    return {
      x: last.x,
      y: last.y,
      w: last.w,
      h: last.h,
      rotation: last.rotation,
      opacity: last.opacity,
    };
  }

  for (let i = 0; i < kfs.length - 1; i += 1) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (timeSec >= a.time && timeSec <= b.time) {
      const span = Math.max(0.0001, b.time - a.time);
      const rawT = Math.max(0, Math.min(1, (timeSec - a.time) / span));
      const easing: AnimationEasingType = b.easing || a.easing || "cubic-in-out";
      const t = applyEasingProgress(rawT, easing);
      return {
        x: Number(lerp(a.x, b.x, t).toFixed(2)),
        y: Number(lerp(a.y, b.y, t).toFixed(2)),
        w: Number(lerp(a.w, b.w, t).toFixed(2)),
        h: Number(lerp(a.h, b.h, t).toFixed(2)),
        rotation: Number(lerp(a.rotation, b.rotation, t).toFixed(2)),
        opacity: Number(Math.max(0, Math.min(1, lerp(a.opacity, b.opacity, t))).toFixed(3)),
      };
    }
  }

  return null;
}

/**
 * Finds an existing keyframe for the same element & storyboard within thresholdSec (default 0.045s).
 */
export function findKeyframeNearTime(
  keyframes: OverlayKeyframe[] | undefined,
  storyboard: StoryboardType,
  elementId: string,
  timeSec: number,
  thresholdSec = 0.045
): OverlayKeyframe | undefined {
  if (!keyframes) return undefined;
  return keyframes.find(
    (k) =>
      k.storyboard === storyboard &&
      k.elementId === elementId &&
      Math.abs(k.time - timeSec) <= thresholdSec
  );
}

/**
 * Inserts or updates a keyframe at `time` (snapping within 0.045s to replace existing keyframe)
 * and keeps keyframes sorted ascending by time.
 */
export function upsertKeyframeAtTime(
  keyframes: OverlayKeyframe[] | undefined,
  candidate: Omit<OverlayKeyframe, "id"> & { id?: string }
): OverlayKeyframe[] {
  const list = [...(keyframes || [])];
  const t = roundTime(candidate.time);
  const existingIdx = list.findIndex(
    (k) =>
      k.storyboard === candidate.storyboard &&
      k.elementId === candidate.elementId &&
      Math.abs(k.time - t) <= 0.045
  );
  if (existingIdx >= 0) {
    const prev = list[existingIdx];
    list[existingIdx] = {
      ...prev,
      ...candidate,
      id: prev.id,
      time: t,
    };
  } else {
    list.push({
      ...candidate,
      id: candidate.id || nextAnimId("kf"),
      time: t,
    });
  }
  return list.sort((a, b) => a.time - b.time);
}

export function moveKeyframeTime(
  keyframes: OverlayKeyframe[] | undefined,
  keyframeId: string,
  nextTimeSec: number
): OverlayKeyframe[] {
  const t = roundTime(nextTimeSec);
  return (keyframes || [])
    .map((k) => (k.id === keyframeId ? { ...k, time: t } : k))
    .sort((a, b) => a.time - b.time);
}

export function updateKeyframeEasing(
  keyframes: OverlayKeyframe[] | undefined,
  keyframeId: string,
  easing: AnimationEasingType
): OverlayKeyframe[] {
  return (keyframes || []).map((k) => (k.id === keyframeId ? { ...k, easing } : k));
}

export function deleteKeyframeById(
  keyframes: OverlayKeyframe[] | undefined,
  keyframeId: string
): OverlayKeyframe[] {
  return (keyframes || []).filter((k) => k.id !== keyframeId);
}

export function getKeyframesMaxTime(
  keyframes: OverlayKeyframe[] | undefined,
  storyboard: StoryboardType
): number {
  if (!keyframes || keyframes.length === 0) return 0;
  const relevant = keyframes.filter((k) => k.storyboard === storyboard);
  if (relevant.length === 0) return 0;
  return Math.max(...relevant.map((k) => k.time));
}
