import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CANVAS_TRANSFORM, stepTransformValue } from "./canvasTransform";

test("DEFAULT_CANVAS_TRANSFORM includes posX and posY initialized at 0", () => {
  assert.equal(DEFAULT_CANVAS_TRANSFORM.zoom, 1);
  assert.equal(DEFAULT_CANVAS_TRANSFORM.tiltDeg, 0);
  assert.equal(DEFAULT_CANVAS_TRANSFORM.rotateXDeg, 0);
  assert.equal(DEFAULT_CANVAS_TRANSFORM.rotateYDeg, 0);
  assert.equal(DEFAULT_CANVAS_TRANSFORM.posX, 0);
  assert.equal(DEFAULT_CANVAS_TRANSFORM.posY, 0);
});

test("stepTransformValue increments, decrements, rounds cleanly, and clamps to bounds", () => {
  assert.equal(stepTransformValue(1, 0.05, 0.5, 2.5, 2), 1.05);
  assert.equal(stepTransformValue(1.05, -0.05, 0.5, 2.5, 2), 1);
  assert.equal(stepTransformValue(2.5, 0.05, 0.5, 2.5, 2), 2.5);
  assert.equal(stepTransformValue(0.5, -0.05, 0.5, 2.5, 2), 0.5);

  assert.equal(stepTransformValue(0, 1, -50, 50, 0), 1);
  assert.equal(stepTransformValue(0, -1, -50, 50, 0), -1);
  assert.equal(stepTransformValue(50, 1, -50, 50, 0), 50);
  assert.equal(stepTransformValue(-50, -1, -50, 50, 0), -50);
});
