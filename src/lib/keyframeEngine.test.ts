import test from "node:test";
import assert from "node:assert/strict";
import {
  deleteKeyframeById,
  evaluateKeyframesForElement,
  findKeyframeNearTime,
  getKeyframesMaxTime,
  moveKeyframeTime,
  updateKeyframeEasing,
  upsertKeyframeAtTime,
} from "./keyframeEngine";
import type { OverlayKeyframe } from "../types";

test("upsertKeyframeAtTime inserts sorted keyframes and snaps near-duplicate times", () => {
  let kfs: OverlayKeyframe[] = [];
  kfs = upsertKeyframeAtTime(kfs, {
    storyboard: "TransitionIn",
    elementId: "el-1",
    time: 1.0,
    x: 50,
    y: 50,
    w: 20,
    h: 10,
    rotation: 90,
    opacity: 1,
    easing: "linear",
  });
  kfs = upsertKeyframeAtTime(kfs, {
    storyboard: "TransitionIn",
    elementId: "el-1",
    time: 0.0,
    x: 10,
    y: 20,
    w: 10,
    h: 10,
    rotation: 0,
    opacity: 0,
    easing: "linear",
  });
  assert.equal(kfs.length, 2);
  assert.equal(kfs[0].time, 0);
  assert.equal(kfs[1].time, 1);

  // Snap update within 0.045s replaces existing keyframe rather than duplicating
  kfs = upsertKeyframeAtTime(kfs, {
    storyboard: "TransitionIn",
    elementId: "el-1",
    time: 1.02,
    x: 70,
    y: 60,
    w: 20,
    h: 10,
    rotation: 180,
    opacity: 1,
    easing: "linear",
  });
  assert.equal(kfs.length, 2);
  assert.equal(kfs[1].x, 70);
  assert.equal(kfs[1].rotation, 180);
});

test("evaluateKeyframesForElement interpolates pose smoothly with easing and clamps opacity", () => {
  let kfs: OverlayKeyframe[] = [];
  kfs = upsertKeyframeAtTime(kfs, {
    storyboard: "TransitionIn",
    elementId: "el-box",
    time: 0.0,
    x: 10,
    y: 20,
    w: 20,
    h: 10,
    rotation: 0,
    opacity: 0,
    easing: "linear",
  });
  kfs = upsertKeyframeAtTime(kfs, {
    storyboard: "TransitionIn",
    elementId: "el-box",
    time: 2.0,
    x: 50,
    y: 60,
    w: 40,
    h: 30,
    rotation: 180,
    opacity: 1,
    easing: "linear",
  });

  const before = evaluateKeyframesForElement("el-box", kfs, "TransitionIn", -0.5);
  assert.deepEqual(before, { x: 10, y: 20, w: 20, h: 10, rotation: 0, opacity: 0 });

  const mid = evaluateKeyframesForElement("el-box", kfs, "TransitionIn", 1.0);
  assert.deepEqual(mid, { x: 30, y: 40, w: 30, h: 20, rotation: 90, opacity: 0.5 });

  const after = evaluateKeyframesForElement("el-box", kfs, "TransitionIn", 3.0);
  assert.deepEqual(after, { x: 50, y: 60, w: 40, h: 30, rotation: 180, opacity: 1 });

  assert.equal(evaluateKeyframesForElement("el-box", kfs, "TransitionOut", 1.0), null);
});

test("moveKeyframeTime, updateKeyframeEasing, findKeyframeNearTime, getKeyframesMaxTime, and deleteKeyframeById work", () => {
  let kfs: OverlayKeyframe[] = upsertKeyframeAtTime([], {
    id: "kf-a",
    storyboard: "DataChangeIn",
    elementId: "el-txt",
    time: 0.5,
    x: 10,
    y: 10,
    w: 20,
    h: 5,
    rotation: 0,
    opacity: 1,
  });
  assert.ok(findKeyframeNearTime(kfs, "DataChangeIn", "el-txt", 0.52));
  assert.equal(getKeyframesMaxTime(kfs, "DataChangeIn"), 0.5);

  kfs = moveKeyframeTime(kfs, "kf-a", 1.25);
  assert.equal(kfs[0].time, 1.25);
  assert.equal(getKeyframesMaxTime(kfs, "DataChangeIn"), 1.25);

  kfs = updateKeyframeEasing(kfs, "kf-a", "bounce-out");
  assert.equal(kfs[0].easing, "bounce-out");

  kfs = deleteKeyframeById(kfs, "kf-a");
  assert.equal(kfs.length, 0);
});
