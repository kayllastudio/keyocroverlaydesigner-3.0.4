import test from "node:test";
import assert from "node:assert/strict";
import { AUTO_ANIMATION_PRESETS, generateAutoAnimationsForTemplate } from "./autoAnimator";
import { createStarterOverlayTemplates } from "./overlayEngine";

test("generateAutoAnimationsForTemplate cycles through all 8 presets and staggers TransitionIn/Out", () => {
  const templates = createStarterOverlayTemplates();
  const tpl = templates[0];

  for (let i = 0; i < AUTO_ANIMATION_PRESETS.length; i += 1) {
    const res = generateAutoAnimationsForTemplate(tpl, i);
    assert.equal(res.preset.index, i);
    assert.equal(res.preset.name, AUTO_ANIMATION_PRESETS[i].name);
    assert.equal(res.animations.length, tpl.elements.length * 2);

    const ins = res.animations.filter((a) => a.storyboard === "TransitionIn");
    const outs = res.animations.filter((a) => a.storyboard === "TransitionOut");
    assert.equal(ins.length, tpl.elements.length);
    assert.equal(outs.length, tpl.elements.length);

    // Every element gets matching elementSpecs
    for (const el of tpl.elements) {
      assert.ok(res.elementSpecs[el.id]);
      assert.ok(res.elementSpecs[el.id].animIn.duration > 0);
      assert.ok(res.elementSpecs[el.id].animOut.duration > 0);
    }
  }
});

test("generateAutoAnimationsForTemplate wraps negative/large preset index cleanly", () => {
  const tpl = createStarterOverlayTemplates()[0];
  const res = generateAutoAnimationsForTemplate(tpl, AUTO_ANIMATION_PRESETS.length + 2);
  assert.equal(res.preset.index, 2);
  assert.equal(res.preset.name, AUTO_ANIMATION_PRESETS[2].name);
});
