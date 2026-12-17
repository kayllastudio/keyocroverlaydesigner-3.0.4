import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBindingContext,
  buildCssClipPath,
  computeElementAnimationValues,
  createDefaultControllerState,
  createOverlayElement,
  createStarterOverlayTemplates,
  getDefaultShapePoints,
  hasCustomPolygonPoints,
  resolveOverlayElementText,
} from "./overlayEngine";
import type { BroadcastState } from "../types";

const MOCK_STATE: BroadcastState = {
  sessionId: "live",
  sport: "basketball",
  homeName: "TIGERS",
  homeCode: "TGR",
  homeColor: "#dc2626",
  awayName: "SHARKS",
  awayCode: "SHK",
  awayColor: "#2563eb",
  homeScore: "92",
  awayScore: "88",
  clock: "02:14",
  shotClock: "11",
  period: "4",
  homeFouls: "4",
  awayFouls: "3",
  roiValues: {
    homeScore: "92",
    awayScore: "88",
    clock: "02:14",
    shotClock: "11",
    period: "4",
    customStat: "77",
  },
  overlayTheme: "broadcast",
  showShotClock: true,
  showFouls: true,
  showPeriod: true,
  updatedAt: 1000,
};

test("resolveOverlayElementText binds standard and custom OCR fields with overrides", () => {
  const ctx = buildBindingContext(MOCK_STATE, { homeScore: "95" });
  const el = createOverlayElement("text", {
    text: "{{homeName}} {{homeScore}} - {{awayScore}} ({{customStat}})",
  });
  assert.equal(resolveOverlayElementText(el, ctx), "TIGERS 95 - 88 (77)");
});

test("editable polygon shape points produce custom CSS clip-path when reshaped", () => {
  const rect = createOverlayElement("rect");
  assert.equal(hasCustomPolygonPoints(rect.points), false);
  const reshaped = {
    ...rect,
    points: [
      { x: 10, y: 0 },
      { x: 100, y: 0 },
      { x: 90, y: 100 },
      { x: 0, y: 100 },
    ],
  };
  assert.equal(hasCustomPolygonPoints(reshaped.points), true);
  assert.equal(
    buildCssClipPath(reshaped),
    "polygon(10% 0%, 100% 0%, 90% 100%, 0% 100%)"
  );
  assert.equal(getDefaultShapePoints("triangle").length, 3);
});

test("computeElementAnimationValues interpolates timeline delay & duration for In and Out", () => {
  const el = createOverlayElement("rect", {
    animIn: {
      transition: "fly",
      delay: 0.5,
      duration: 1.0,
      easing: "linear",
      direction: "left",
      reverse: false,
    },
    animOut: {
      transition: "fade",
      delay: 0.2,
      duration: 0.8,
      easing: "linear",
      direction: "center",
      reverse: false,
    },
  });

  const beforeIn = computeElementAnimationValues(el, "in", 0.25);
  assert.equal(beforeIn.opacity, 0);
  assert.ok(beforeIn.transform.includes("translate3d(-140.00%, 0.00%, 0)"));

  const midIn = computeElementAnimationValues(el, "in", 1.0);
  assert.equal(midIn.opacity, 1);
  assert.ok(midIn.transform.includes("translate3d(-70.00%, 0.00%, 0)"));

  const endIn = computeElementAnimationValues(el, "in", 1.5);
  assert.ok(endIn.transform.includes("translate3d(0.00%, 0.00%, 0)"));

  const midOut = computeElementAnimationValues(el, "out", 0.6);
  assert.ok(Math.abs(midOut.opacity - 0.5) < 0.02);
});

test("starter templates and 8-slot Overlay Controller initialize cleanly", () => {
  const templates = createStarterOverlayTemplates();
  assert.ok(templates.length >= 4);
  const ctrl = createDefaultControllerState(templates, "live");
  assert.equal(ctrl.slots.length, 8);
  assert.equal(ctrl.slots[0].isLive, true);
  assert.equal(ctrl.slots[0].templateId, templates[0].id);
  assert.equal(ctrl.autoSyncOcr, true);
});

test("computeElementAnimationValues supports multi-slot stacking and extended GT transitions", async () => {
  const { computeDraggedAnimationTiming } = await import("./overlayEngine");

  const el = createOverlayElement("rect", { id: "slot-el" });
  const splitRes = computeElementAnimationValues(el, "in", 0.5, {
    storyboard: "TransitionIn",
    slotAnimations: [
      {
        id: "s1",
        elementId: "slot-el",
        storyboard: "TransitionIn",
        slot: 1,
        transition: "split",
        delay: 0,
        duration: 1.0,
        easing: "linear",
        direction: "left",
        reverse: false,
      },
      {
        id: "s2",
        elementId: "slot-el",
        storyboard: "TransitionIn",
        slot: 2,
        transition: "fade",
        delay: 0,
        duration: 1.0,
        easing: "linear",
        direction: "center",
        reverse: false,
      },
    ],
  });
  assert.equal(splitRes.extraClip, "inset(0% 25% 0% 25%)");
  assert.equal(splitRes.opacity, 0.5);

  const clockRes = computeElementAnimationValues(el, "in", 0.3, {
    storyboard: "TransitionIn",
    slotAnimations: [
      {
        id: "s3",
        elementId: "slot-el",
        storyboard: "TransitionIn",
        slot: 1,
        transition: "clock",
        delay: 0,
        duration: 1.0,
        easing: "linear",
        direction: "center",
        reverse: false,
      },
    ],
  });
  assert.ok(clockRes.extraClip?.startsWith("polygon("));

  const moved = computeDraggedAnimationTiming("move", 0.2, 0.5, 0.3);
  assert.deepEqual(moved, { delay: 0.5, duration: 0.5 });

  const resizedLeft = computeDraggedAnimationTiming("resize-left", 0.4, 0.6, -0.2);
  assert.deepEqual(resizedLeft, { delay: 0.2, duration: 0.8 });

  const resizedRight = computeDraggedAnimationTiming("resize-right", 0.4, 0.6, 0.25);
  assert.deepEqual(resizedRight, { delay: 0.4, duration: 0.85 });
});

test("reorderOverlayElements, isTextLikeElementType, credit roll, and MS Word text formatting work cleanly", async () => {
  const {
    formatElementDisplayText,
    isTextLikeElementType,
    reorderOverlayElements,
  } = await import("./overlayEngine");

  assert.equal(isTextLikeElementType("text"), true);
  assert.equal(isTextLikeElementType("ticker"), true);
  assert.equal(isTextLikeElementType("credit"), true);
  assert.equal(isTextLikeElementType("rect"), false);

  const a = createOverlayElement("rect", { id: "el-a", name: "Layer A" });
  const b = createOverlayElement("text", { id: "el-b", name: "Layer B" });
  const c = createOverlayElement("credit", { id: "el-c", name: "Credit Roll" });
  assert.equal(c.tickerDirection, "up");
  assert.ok((c.text || "").includes("\n"));

  const movedDown = reorderOverlayElements([a, b, c], 0, 2);
  assert.deepEqual(movedDown.map((e) => e.id), ["el-b", "el-c", "el-a"]);

  const movedUp = reorderOverlayElements(movedDown, 2, 0);
  assert.deepEqual(movedUp.map((e) => e.id), ["el-a", "el-b", "el-c"]);

  const { renameOverlayElement } = await import("./overlayEngine");
  const renamed = renameOverlayElement(movedUp, "el-a", "  Main Score Box  ");
  assert.equal(renamed[0].name, "Main Score Box");
  assert.equal(renameOverlayElement(renamed, "el-a", "   ")[0].name, "Main Score Box");

  const ctx = buildBindingContext(MOCK_STATE);
  const formatted = createOverlayElement("text", {
    text: "line one\n{{homeName}} win",
    listStyle: "number",
    textTransform: "capitalize",
  });
  assert.equal(formatElementDisplayText(formatted, ctx), "1. Line One\n2. TIGERS Win");
});

test("normalizeRotationDeg and crop clip-path helpers clamp and wrap cleanly", async () => {
  const {
    buildElementCropClipPath,
    hasElementCrop,
    normalizeElementCrop,
    normalizeRotationDeg,
  } = await import("./overlayEngine");

  assert.equal(normalizeRotationDeg(0), 0);
  assert.equal(normalizeRotationDeg(270), -90);
  assert.equal(normalizeRotationDeg(-270), 90);
  assert.equal(normalizeRotationDeg(375), 15);

  assert.equal(hasElementCrop(undefined), false);
  assert.equal(buildElementCropClipPath({ top: 0, right: 0, bottom: 0, left: 0 }), undefined);

  const clamped = normalizeElementCrop({ top: 12.34, right: 99, bottom: -5, left: 10 });
  assert.deepEqual(clamped, { top: 12.3, right: 45, bottom: 0, left: 10 });
  assert.equal(hasElementCrop(clamped), true);
  assert.equal(buildElementCropClipPath(clamped), "inset(12.3% 45% 0% 10%)");
});

test("Format, Effects, Styles, and Arrange pure helpers work accurately", async () => {
  const {
    alignElementOnStage,
    applyStylePresetToElement,
    buildStaticTransformCss,
    cropBoundsToEdges,
    cropEdgesToBounds,
    dockElementOnStage,
    reorderElementStep,
    resolveAnchorTransformOrigin,
  } = await import("./overlayEngine");

  assert.equal(resolveAnchorTransformOrigin("TopLeft"), "0% 0%");
  assert.equal(resolveAnchorTransformOrigin("BottomRight"), "100% 100%");
  assert.equal(resolveAnchorTransformOrigin(undefined), "50% 50%");

  const bounds = cropEdgesToBounds({ left: 10, top: 5, right: 15, bottom: 20 });
  assert.deepEqual(bounds, { x0: 10, y0: 5, x1: 85, y1: 80 });
  const edges = cropBoundsToEdges(bounds);
  assert.deepEqual(edges, { left: 10, top: 5, right: 15, bottom: 20 });

  const box = createOverlayElement("rect", { id: "box-1", x: 10, y: 10, w: 20, h: 10 });
  assert.deepEqual(alignElementOnStage(box, "center"), { x: 40 });
  assert.deepEqual(alignElementOnStage(box, "bottom"), { y: 90 });
  assert.deepEqual(dockElementOnStage(box, "fill"), { x: 0, y: 0, w: 100, h: 100 });
  assert.deepEqual(dockElementOnStage(box, "right"), { x: 80, y: 0, h: 100 });

  const elA = createOverlayElement("rect", { id: "a" });
  const elB = createOverlayElement("rect", { id: "b" });
  const elC = createOverlayElement("rect", { id: "c" });
  assert.deepEqual(reorderElementStep([elA, elB, elC], "a", "forward").map((e) => e.id), ["b", "a", "c"]);
  assert.deepEqual(reorderElementStep([elA, elB, elC], "a", "front").map((e) => e.id), ["b", "c", "a"]);
  assert.deepEqual(reorderElementStep([elA, elB, elC], "c", "back").map((e) => e.id), ["c", "a", "b"]);

  const styled = applyStylePresetToElement(box, "basic-cobalt-sheen");
  assert.equal(styled.strokeWidth, 2);
  assert.equal(styled.borderRadius, 2);

  const txEl = createOverlayElement("rect", {
    rotateX: 15,
    rotateY: -10,
    rotation: 20,
    skewX: 5,
    skewY: -3,
    flipH: true,
    flipV: false,
  });
  const tf = buildStaticTransformCss(txEl);
  assert.ok(tf.includes("perspective(900px)"));
  assert.ok(tf.includes("rotateX(15.0deg)"));
  assert.ok(tf.includes("rotateY(-10.0deg)"));
  assert.ok(tf.includes("skew(5.0deg, -3.0deg)"));
  assert.ok(tf.includes("scale(-1, 1)"));

  const { DESIGNER_STYLE_PRESETS, parseImportedTemplateJson } = await import("./overlayEngine");
  assert.equal(DESIGNER_STYLE_PRESETS.filter((p) => p.category === "Basic").length, 8);
  assert.equal(DESIGNER_STYLE_PRESETS.filter((p) => p.category === "Studio Monochrome").length, 8);

  const validTpl = parseImportedTemplateJson(
    JSON.stringify({ name: "My Bug", sport: "basketball", elements: [box] })
  );
  assert.ok(validTpl);
  assert.equal(validTpl?.name, "My Bug");
  assert.equal(validTpl?.elements.length, 1);
  assert.equal(parseImportedTemplateJson("{bad-json"), null);
  assert.equal(parseImportedTemplateJson(JSON.stringify({ name: "Missing elements" })), null);
});



