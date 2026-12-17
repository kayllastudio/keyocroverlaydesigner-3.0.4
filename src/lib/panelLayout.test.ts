import test from "node:test";
import assert from "node:assert/strict";
import {
  clampSidebarWidthPx,
  DEFAULT_PAGE_PANELS,
  normalizePanelOrder,
  reorderPanelList,
} from "./panelLayout";

test("reorderPanelList moves panel from source index to target index", () => {
  const start = ["toolbox", "canvas", "layers"];
  assert.deepEqual(reorderPanelList(start, "layers", "toolbox"), ["layers", "toolbox", "canvas"]);
  assert.deepEqual(reorderPanelList(start, "toolbox", "layers"), ["canvas", "layers", "toolbox"]);
  assert.deepEqual(reorderPanelList(start, "missing", "layers"), start);
});

test("normalizePanelOrder reconciles partial or stale arrays with defaults", () => {
  const defaults = DEFAULT_PAGE_PANELS.feeds;
  assert.deepEqual(normalizePanelOrder(["logs", "network"], defaults), [
    "logs",
    "network",
    "integrations",
  ]);
  assert.deepEqual(normalizePanelOrder("bad", defaults), defaults);
});

test("clampSidebarWidthPx keeps left sidebar within bounds", () => {
  assert.equal(clampSidebarWidthPx(120, 240, 560), 240);
  assert.equal(clampSidebarWidthPx(780, 240, 560), 560);
  assert.equal(clampSidebarWidthPx(340, 240, 560), 340);
});
