export function buildOverlayOutHtml(sessionId: string): string {
  const safeSession = sessionId.replace(/[^a-zA-Z0-9_-]/g, "") || "live";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>KeyScore OCR Pro v3.0.0 - Web Out (${safeSession})</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: transparent !important;
    font-family: 'Barlow Condensed', 'Oswald', system-ui, -apple-system, Segoe UI, sans-serif;
  }
  #stage-wrap {
    position: relative;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
  }
  #stage {
    position: absolute;
    left: 0;
    top: 0;
    width: 1920px;
    height: 1080px;
    transform-origin: top left;
    pointer-events: none;
  }
  .slot-layer {
    position: absolute;
    inset: 0;
  }
  .ov-el {
    position: absolute;
    overflow: visible;
    will-change: transform, opacity, clip-path;
  }
  .ov-text {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    line-height: 1.05;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    overflow: hidden;
  }
  .ov-ticker-track {
    display: inline-block;
    white-space: nowrap;
    padding-left: 100%;
    animation: tickerSlide 14s linear infinite;
  }
  @keyframes tickerSlide {
    0% { transform: translateX(0%); }
    100% { transform: translateX(-100%); }
  }
</style>
</head>
<body>
  <div id="stage-wrap">
    <div id="stage"></div>
  </div>
<script>
(function () {
  var sessionId = ${JSON.stringify(safeSession)};
  var stage = document.getElementById("stage");

  function fitStage() {
    var scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    var offsetX = (window.innerWidth - 1920 * scale) / 2;
    var offsetY = (window.innerHeight - 1080 * scale) / 2;
    stage.style.transform = "translate(" + offsetX + "px," + offsetY + "px) scale(" + scale + ")";
  }
  fitStage();
  window.addEventListener("resize", fitStage);

  var currentData = {
    templates: [],
    controller: null,
    state: null
  };

  function applyEasingProgress(t, easing) {
    var clamped = Math.max(0, Math.min(1, t));
    if (easing === "linear") return clamped;
    if (easing === "cubic-in") return Math.pow(clamped, 3);
    if (easing === "cubic-in-out" || easing === "ease-in-out") {
      return clamped < 0.5
        ? 4 * clamped * clamped * clamped
        : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
    }
    if (easing === "bounce-out") {
      var n1 = 7.5625, d1 = 2.75;
      if (clamped < 1 / d1) return n1 * clamped * clamped;
      if (clamped < 2 / d1) { var y1 = clamped - 1.5 / d1; return n1 * y1 * y1 + 0.75; }
      if (clamped < 2.5 / d1) { var y2 = clamped - 2.25 / d1; return n1 * y2 * y2 + 0.9375; }
      var y3 = clamped - 2.625 / d1;
      return n1 * y3 * y3 + 0.984375;
    }
    if (easing === "elastic-out") {
      if (clamped === 0 || clamped === 1) return clamped;
      return Math.pow(2, -10 * clamped) * Math.sin((clamped * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
    }
    if (easing === "back-out") {
      var c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(clamped - 1, 3) + c1 * Math.pow(clamped - 1, 2);
    }
    return 1 - Math.pow(1 - clamped, 3);
  }

  function getDirectionOffset(direction, reverse, distance) {
    var sx = distance != null ? distance : 140;
    var sy = distance != null ? distance : 120;
    var diag = distance != null ? distance : 120;
    var map = {
      "top-left": [-diag, -diag],
      "top": [0, -sy],
      "top-right": [diag, -diag],
      "left": [-sx, 0],
      "center": [0, 0],
      "right": [sx, 0],
      "bottom-left": [-diag, diag],
      "bottom": [0, sy],
      "bottom-right": [diag, diag]
    };
    var d = map[direction || "bottom"] || [0, sy];
    return reverse ? [-d[0], -d[1]] : d;
  }

  function getElementStoryboardAnims(tpl, el, storyboard) {
    var list = (tpl && Array.isArray(tpl.animations))
      ? tpl.animations.filter(function (a) { return a.storyboard === storyboard && a.elementId === el.id; })
          .sort(function (a, b) { return (a.slot || 1) - (b.slot || 1); })
      : [];
    if (list.length > 0) return list;
    if (storyboard === "TransitionIn" || storyboard === "TransitionOut") {
      var spec = storyboard === "TransitionIn" ? el.animIn : el.animOut;
      if (spec && spec.transition && spec.transition !== "none") return [spec];
    }
    return [];
  }

  function evaluateKeyframes(elId, keyframes, storyboard, timeSec) {
    if (!Array.isArray(keyframes) || keyframes.length === 0) return null;
    var list = keyframes.filter(function (k) { return k.elementId === elId && k.storyboard === storyboard; })
      .sort(function (a, b) { return a.time - b.time; });
    if (list.length === 0) return null;
    if (timeSec <= list[0].time) {
      return { x: list[0].x, y: list[0].y, w: list[0].w, h: list[0].h, rotation: list[0].rotation || 0, opacity: list[0].opacity != null ? list[0].opacity : 1 };
    }
    var last = list[list.length - 1];
    if (timeSec >= last.time) {
      return { x: last.x, y: last.y, w: last.w, h: last.h, rotation: last.rotation || 0, opacity: last.opacity != null ? last.opacity : 1 };
    }
    for (var i = 0; i < list.length - 1; i++) {
      var a = list[i], b = list[i + 1];
      if (timeSec >= a.time && timeSec <= b.time) {
        var span = Math.max(0.0001, b.time - a.time);
        var p = applyEasingProgress((timeSec - a.time) / span, b.easing || "cubic-in-out");
        return {
          x: a.x + (b.x - a.x) * p,
          y: a.y + (b.y - a.y) * p,
          w: a.w + (b.w - a.w) * p,
          h: a.h + (b.h - a.h) * p,
          rotation: (a.rotation || 0) + ((b.rotation || 0) - (a.rotation || 0)) * p,
          opacity: (a.opacity != null ? a.opacity : 1) + ((b.opacity != null ? b.opacity : 1) - (a.opacity != null ? a.opacity : 1)) * p
        };
      }
    }
    return null;
  }

  function getStoryboardMaxSec(tpl, el, storyboard) {
    var maxSec = 0.05;
    var anims = getElementStoryboardAnims(tpl, el, storyboard);
    anims.forEach(function (a) {
      if (a && a.transition !== "none") {
        maxSec = Math.max(maxSec, Math.max(0, Number(a.delay || 0)) + Math.max(0.01, Number(a.duration || 0.4)));
      }
    });
    if (tpl && Array.isArray(tpl.keyframes)) {
      tpl.keyframes.forEach(function (k) {
        if (k.elementId === el.id && k.storyboard === storyboard) {
          maxSec = Math.max(maxSec, Math.max(0, Number(k.time || 0)));
        }
      });
    }
    return maxSec;
  }

  function evaluateElementAtTime(tpl, el, storyboard, timeSec) {
    var kf = evaluateKeyframes(el.id, tpl ? tpl.keyframes : null, storyboard, timeSec);
    var px = kf ? kf.x : el.x;
    var py = kf ? kf.y : el.y;
    var pw = kf ? kf.w : el.w;
    var ph = kf ? kf.h : el.h;
    var baseRot = kf ? kf.rotation : (el.rotation || 0);
    var baseOp = el.visible === false ? 0 : (kf ? kf.opacity : (el.opacity != null ? el.opacity : 1));
    var isOut = storyboard === "TransitionOut" || storyboard === "DataChangeOut";
    var specs = getElementStoryboardAnims(tpl, el, storyboard).filter(function (s) { return s && s.transition !== "none"; });

    if (specs.length === 0) {
      return {
        x: px, y: py, w: pw, h: ph,
        opacity: (isOut && storyboard === "TransitionOut") ? 0 : baseOp,
        transform: "rotate(" + baseRot + "deg)",
        clipPath: ""
      };
    }

    var tx = 0, ty = 0, sx = 1, sy = 1, rot = baseRot, op = baseOp, clip = "";
    for (var i = 0; i < specs.length; i++) {
      var spec = specs[i];
      if (spec.transition === "hidden") { op = 0; continue; }
      var delay = Math.max(0, Number(spec.delay || 0));
      var dur = Math.max(0.01, Number(spec.duration || 0.45));
      var rawT = Math.max(0, Math.min(1, (timeSec - delay) / dur));
      var effEase = (spec.transition === "bounce" && spec.easing === "linear") ? "bounce-out" : (spec.easing || "cubic-out");
      var eased = applyEasingProgress(rawT, effEase);
      var vis = isOut ? (1 - eased) : eased;
      if (spec.reverse) vis = 1 - vis;
      var inv = 1 - vis;
      var cVis = Math.max(0, Math.min(1, vis));
      var hiddenPct = ((1 - cVis) * 100).toFixed(2);
      var off = getDirectionOffset(spec.direction, false, spec.distance);
      var tr = spec.transition;

      if (tr === "cut") {
        op *= vis >= 0.5 ? 1 : 0;
      } else if (tr === "fade" || tr === "dissolve") {
        op *= cVis;
      } else if (tr === "flash") {
        op *= (vis < 0.35 ? Math.max(0, vis / 0.35) : 1);
      } else if (tr === "fly" || tr === "scroll" || tr === "push" || tr === "pan" || tr === "conveyor") {
        tx += off[0] * inv; ty += off[1] * inv;
        if ((tr === "fly" || tr === "push") && vis <= 0.02) op = 0;
      } else if (tr === "bounce") {
        var over = (vis > 0 && vis < 1) ? Math.sin(vis * Math.PI * 2.5) * 8 * inv : 0;
        tx += off[0] * inv + over * 0.3;
        ty += off[1] * inv - Math.abs(over);
        op *= Math.max(0, Math.min(1, vis * 1.4));
      } else if (tr === "zoom" || tr === "flyThrough") {
        var ss = tr === "flyThrough" ? 1.65 : 0.2;
        var s = Math.max(0.01, ss + (1 - ss) * vis);
        sx *= s; sy *= s;
        op *= tr === "flyThrough" ? Math.max(0, Math.min(1, vis * 1.15)) : (vis <= 0.01 ? 0 : 1);
      } else if (tr === "zoomFade") {
        var sz = 0.65 + 0.35 * vis;
        sx *= sz; sy *= sz; op *= cVis;
      } else if (tr === "expand" || tr === "box") {
        if (spec.centerAxis === "X") sx *= Math.max(0.02, vis);
        else if (spec.centerAxis === "Y") sy *= Math.max(0.02, vis);
        else if (spec.direction === "left" || spec.direction === "right") sx *= Math.max(0.02, vis);
        else { sx *= Math.max(0.02, vis); sy *= Math.max(0.02, vis); }
        op *= Math.max(0, Math.min(1, vis * 1.6));
      } else if (tr === "flip" || tr === "cube" || tr === "switch") {
        if (spec.direction === "top" || spec.direction === "bottom") sy *= Math.max(0.02, Math.abs(vis));
        else sx *= Math.max(0.02, Math.abs(vis));
        op *= Math.max(0, Math.min(1, vis * 1.1));
      } else if (tr === "rotate" || tr === "vortex" || tr === "orbit" || tr === "ferrisWheel") {
        var spin = tr === "vortex" ? -360 : tr === "ferrisWheel" ? -180 : (spec.reverse ? -90 : 90);
        rot += spin * inv;
        var rs = (tr === "orbit" || tr === "vortex") ? (0.35 + 0.65 * vis) : (0.4 + 0.6 * vis);
        sx *= rs; sy *= rs; op *= cVis;
      } else if (tr === "shape" || tr === "ripple") {
        clip = "circle(" + (cVis * 75).toFixed(2) + "% at 50% 50%)";
      } else if (tr === "split" || tr === "doors" || tr === "curtains" || tr === "window") {
        var halfS = ((1 - cVis) * 50).toFixed(2);
        clip = (spec.direction === "top" || spec.direction === "bottom")
          ? "inset(" + halfS + "% 0% " + halfS + "% 0%)"
          : "inset(0% " + halfS + "% 0% " + halfS + "%)";
        if (vis <= 0.001) op = 0;
      } else if (tr === "clock") {
        if (cVis <= 0.01) op = 0;
        else if (cVis < 0.25) clip = "polygon(50% 50%, 50% 0%, " + ((cVis / 0.25) * 50 + 50).toFixed(1) + "% 0%)";
        else if (cVis < 0.5) clip = "polygon(50% 50%, 50% 0%, 100% 0%, 100% " + (((cVis - 0.25) / 0.25) * 100).toFixed(1) + "%)";
        else if (cVis < 0.75) clip = "polygon(50% 50%, 50% 0%, 100% 0%, 100% 100%, " + (100 - ((cVis - 0.5) / 0.25) * 100).toFixed(1) + "% 100%)";
        else if (cVis < 0.99) clip = "polygon(50% 50%, 50% 0%, 100% 0%, 100% 100%, 0% 100%, 0% " + (100 - ((cVis - 0.75) / 0.25) * 100).toFixed(1) + "%)";
      } else {
        if (vis <= 0.001) op = 0;
        if (spec.direction === "center") {
          var halfC = ((1 - cVis) * 50).toFixed(2);
          clip = spec.centerAxis === "Y" ? "inset(" + halfC + "% 0% " + halfC + "% 0%)"
            : spec.centerAxis === "X" ? "inset(0% " + halfC + "% 0% " + halfC + "%)"
            : "inset(" + halfC + "% " + halfC + "% " + halfC + "% " + halfC + "%)";
        } else if (spec.direction === "top") clip = "inset(0% 0% " + hiddenPct + "% 0%)";
        else if (spec.direction === "bottom") clip = "inset(" + hiddenPct + "% 0% 0% 0%)";
        else if (spec.direction === "right") clip = "inset(0% 0% 0% " + hiddenPct + "%)";
        else if (spec.direction === "top-left") clip = "inset(0% " + hiddenPct + "% " + hiddenPct + "% 0%)";
        else if (spec.direction === "top-right") clip = "inset(0% 0% " + hiddenPct + "% " + hiddenPct + "%)";
        else if (spec.direction === "bottom-left") clip = "inset(" + hiddenPct + "% " + hiddenPct + "% 0% 0%)";
        else if (spec.direction === "bottom-right") clip = "inset(" + hiddenPct + "% 0% 0% " + hiddenPct + "%)";
        else clip = "inset(0% " + hiddenPct + "% 0% 0%)";
      }
    }

    return {
      x: px, y: py, w: pw, h: ph,
      opacity: Math.max(0, Math.min(1, op)),
      transform: "translate3d(" + tx.toFixed(2) + "%," + ty.toFixed(2) + "%,0) scale(" + sx.toFixed(3) + "," + sy.toFixed(3) + ") rotate(" + rot.toFixed(2) + "deg)",
      clipPath: clip
    };
  }

  function resolveAnchorOrigin(anchor) {
    var map = {
      TopLeft: "0% 0%", TopCenter: "50% 0%", TopRight: "100% 0%",
      MiddleLeft: "0% 50%", Center: "50% 50%", MiddleRight: "100% 50%",
      BottomLeft: "0% 100%", BottomCenter: "50% 100%", BottomRight: "100% 100%"
    };
    return map[anchor || "Center"] || "50% 50%";
  }

  function composeNodeTransform(el, baseTf) {
    var parts = [];
    var rx = Number(el.rotateX || 0), ry = Number(el.rotateY || 0);
    if (rx !== 0 || ry !== 0) {
      parts.push("perspective(900px)");
      if (rx !== 0) parts.push("rotateX(" + rx.toFixed(1) + "deg)");
      if (ry !== 0) parts.push("rotateY(" + ry.toFixed(1) + "deg)");
    }
    if (baseTf) parts.push(baseTf);
    var skx = Number(el.skewX || 0), sky = Number(el.skewY || 0);
    if (skx !== 0 || sky !== 0) parts.push("skew(" + skx.toFixed(1) + "deg," + sky.toFixed(1) + "deg)");
    if (el.flipH || el.flipV) parts.push("scale(" + (el.flipH ? -1 : 1) + "," + (el.flipV ? -1 : 1) + ")");
    return parts.join(" ");
  }

  function applyNodeEval(node, ev, model) {
    node.style.transition = "none";
    node.style.left = ev.x + "%";
    node.style.top = ev.y + "%";
    node.style.width = ev.w + "%";
    node.style.height = ev.h + "%";
    node.style.opacity = String(ev.opacity);
    node.style.transform = model ? composeNodeTransform(model, ev.transform) : ev.transform;
    node.style.clipPath = ev.clipPath || "";
  }

  function buildContext(state, overrides) {
    var s = state || {};
    var ctx = Object.assign({
      homeName: s.homeName || "HOME",
      homeCode: s.homeCode || "HME",
      awayName: s.awayName || "AWAY",
      awayCode: s.awayCode || "AWY",
      homeScore: s.homeScore != null ? String(s.homeScore) : "0",
      awayScore: s.awayScore != null ? String(s.awayScore) : "0",
      clock: s.clock || "00:00",
      shotClock: s.shotClock != null ? String(s.shotClock) : "24",
      period: s.period != null ? String(s.period) : "1",
      homeFouls: s.homeFouls != null ? String(s.homeFouls) : "0",
      awayFouls: s.awayFouls != null ? String(s.awayFouls) : "0",
      sport: String(s.sport || "BASKETBALL").toUpperCase()
    }, s.roiValues || {});
    if (overrides) {
      Object.keys(overrides).forEach(function (k) {
        if (overrides[k] != null && String(overrides[k]).trim() !== "") {
          ctx[k] = String(overrides[k]);
        }
      });
    }
    return ctx;
  }

  function resolveText(el, ctx) {
    if (el.bindingKey && Object.prototype.hasOwnProperty.call(ctx, el.bindingKey)) {
      if (!el.text || el.text.indexOf("{{") === -1) return ctx[el.bindingKey] || "";
    }
    var raw = el.text || "";
    return raw.replace(/\\{\\{\\s*([a-zA-Z0-9_-]+)\\s*\\}\\}/g, function (_, k) {
      return Object.prototype.hasOwnProperty.call(ctx, k) ? ctx[k] : "{{" + k + "}}";
    });
  }

  function getShapePoints(el) {
    if (Array.isArray(el.points) && el.points.length >= 3) return el.points;
    if (el.type === "triangle") return [{x:50,y:0},{x:100,y:100},{x:0,y:100}];
    if (el.type === "wedge") return [{x:0,y:0},{x:100,y:100},{x:0,y:100}];
    return null;
  }

  var renderedSlots = {};
  var rafTickerId = 0;

  function ensureTicker() {
    if (rafTickerId) return;
    function step(now) {
      var anyActive = false;
      Object.keys(renderedSlots).forEach(function (idxKey) {
        var entry = renderedSlots[idxKey];
        if (!entry) return;
        entry.nodes.forEach(function (item) {
          if (!item.animRun) return;
          var run = item.animRun;
          var elapsed = (now - run.startMs) / 1000;
          var t = Math.min(elapsed, run.maxSec);
          var ev = evaluateElementAtTime(entry.tpl, item.model, run.storyboard, t);
          applyNodeEval(item.node, ev, item.model);
          if (elapsed < run.maxSec) {
            anyActive = true;
          } else {
            item.animRun = null;
          }
        });
      });
      if (anyActive) {
        rafTickerId = requestAnimationFrame(step);
      } else {
        rafTickerId = 0;
      }
    }
    rafTickerId = requestAnimationFrame(step);
  }

  function buildElementNode(el, ctx) {
    var wrap = document.createElement("div");
    wrap.className = "ov-el";
    wrap.dataset.elId = el.id;
    wrap.style.left = el.x + "%";
    wrap.style.top = el.y + "%";
    wrap.style.width = el.w + "%";
    wrap.style.height = el.h + "%";
    wrap.style.transformOrigin = resolveAnchorOrigin(el.anchor);
    if (el.zOffset) wrap.style.zIndex = String(10 + Math.round(el.zOffset));
    if (el.compositingMode && el.compositingMode !== "normal") wrap.style.mixBlendMode = el.compositingMode;
    if (el.reflection && el.reflection !== "none") {
      var refGrad = el.reflection === "strong" ? "20%, rgba(255,255,255,0.5)" : el.reflection === "medium" ? "40%, rgba(255,255,255,0.34)" : "60%, rgba(255,255,255,0.18)";
      wrap.style.webkitBoxReflect = "below 2px linear-gradient(to bottom, transparent " + refGrad + ")";
    }

    var target = document.createElement("div");
    target.style.cssText = "position:relative;width:100%;height:100%;";
    if (el.boundingMode === "clip") target.style.overflow = "hidden";
    if (el.boundingMode && el.boundingMode !== "none" && el.boundingInsets) {
      var bi = el.boundingInsets;
      target.style.padding = (bi.top||0) + "px " + (bi.right||0) + "px " + (bi.bottom||0) + "px " + (bi.left||0) + "px";
    }
    var hasCrop = el.crop && ((el.crop.top || 0) > 0 || (el.crop.right || 0) > 0 || (el.crop.bottom || 0) > 0 || (el.crop.left || 0) > 0);
    if (hasCrop) {
      target.style.clipPath = "inset(" + (el.crop.top || 0) + "% " + (el.crop.right || 0) + "% " + (el.crop.bottom || 0) + "% " + (el.crop.left || 0) + "%)";
      if ((el.cropFeather || 0) > 0) {
        var f = Math.min(40, Number(el.cropFeather || 0));
        var mCss = "linear-gradient(to right, transparent " + (el.crop.left||0) + "%, black " + ((el.crop.left||0)+f) + "%, black " + (100-(el.crop.right||0)-f) + "%, transparent " + (100-(el.crop.right||0)) + "%), linear-gradient(to bottom, transparent " + (el.crop.top||0) + "%, black " + ((el.crop.top||0)+f) + "%, black " + (100-(el.crop.bottom||0)-f) + "%, transparent " + (100-(el.crop.bottom||0)) + "%)";
        target.style.maskImage = mCss;
        target.style.webkitMaskImage = mCss;
      }
    } else if (el.maskType === "circle") {
      target.style.clipPath = "circle(50% at 50% 50%)";
    } else if (el.maskType === "rounded") {
      target.style.clipPath = "inset(0% round 16px)";
    } else if (el.maskType === "vignette") {
      target.style.maskImage = target.style.webkitMaskImage = "radial-gradient(ellipse at center, black 55%, transparent 100%)";
    } else if (el.maskType === "fade-top") {
      target.style.maskImage = target.style.webkitMaskImage = "linear-gradient(to bottom, transparent 0%, black 35%, black 100%)";
    } else if (el.maskType === "fade-bottom") {
      target.style.maskImage = target.style.webkitMaskImage = "linear-gradient(to top, transparent 0%, black 35%, black 100%)";
    } else if (el.maskType === "fade-left") {
      target.style.maskImage = target.style.webkitMaskImage = "linear-gradient(to right, transparent 0%, black 35%, black 100%)";
    } else if (el.maskType === "fade-right") {
      target.style.maskImage = target.style.webkitMaskImage = "linear-gradient(to left, transparent 0%, black 35%, black 100%)";
    }
    wrap.appendChild(target);

    var isText = el.type === "text" || el.type === "ticker" || el.type === "credit";
    var pts = getShapePoints(el);
    var customPoly = pts && (el.type === "polygon" || el.type === "triangle" || el.type === "wedge" || (pts.length !== 4 || pts.some(function(p, i){ var d=[[0,0],[100,0],[100,100],[0,100]][i]; return Math.abs(p.x-d[0])>0.1 || Math.abs(p.y-d[1])>0.1; })));
    var strokeStyle = el.strokeStyle || "solid";
    var rx = el.radiusX != null ? el.radiusX : (el.borderRadius || 0);
    var ry = el.radiusY != null ? el.radiusY : (el.borderRadius || 0);
    var radCss = (el.type === "circle" || el.geometry === "pill") ? "9999px" : (rx === ry ? rx + "px" : rx + "px / " + ry + "px");

    if (!isText && el.type !== "image") {
      if (customPoly && pts) {
        var clip = "polygon(" + pts.map(function(p){ return p.x + "% " + p.y + "%"; }).join(",") + ")";
        var box = document.createElement("div");
        box.style.width = "100%";
        box.style.height = "100%";
        box.style.background = el.fillGradient || el.fillColor || "#27272a";
        box.style.clipPath = clip;
        target.appendChild(box);
        if (el.strokeWidth > 0 && el.strokeColor && el.strokeColor !== "transparent") {
          var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          svg.setAttribute("viewBox", "0 0 100 100");
          svg.setAttribute("preserveAspectRatio", "none");
          svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible";
          var poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
          poly.setAttribute("points", pts.map(function(p){ return p.x + "," + p.y; }).join(" "));
          poly.setAttribute("fill", "none");
          poly.setAttribute("stroke", el.strokeColor);
          poly.setAttribute("stroke-width", String(el.strokeWidth));
          poly.setAttribute("stroke-linejoin", el.strokeCorners === "sharp" ? "miter" : "round");
          if (strokeStyle === "dashed") poly.setAttribute("stroke-dasharray", "6 4");
          else if (strokeStyle === "dotted") poly.setAttribute("stroke-dasharray", "2 3");
          poly.setAttribute("vector-effect", "non-scaling-stroke");
          svg.appendChild(poly);
          target.appendChild(svg);
        }
      } else {
        target.style.background = el.fillGradient || el.fillColor || "#27272a";
        target.style.borderRadius = radCss;
        if (el.strokeWidth > 0 && el.strokeColor && el.strokeColor !== "transparent") {
          target.style.border = el.strokeWidth + "px " + strokeStyle + " " + el.strokeColor;
        }
      }
      if (el.shadowBlur > 0) {
        wrap.style.filter = "drop-shadow(0 6px " + el.shadowBlur + "px " + (el.shadowColor || "rgba(0,0,0,0.45)") + ")";
      }
    } else if (el.type === "image") {
      if (el.imageUrl) {
        var img = document.createElement("img");
        img.src = el.imageUrl;
        img.style.cssText = "width:100%;height:100%;object-fit:" + (el.imageSizeMode || "contain") + ";border-radius:" + radCss + ";";
        target.appendChild(img);
      }
    } else {
      var textDiv = document.createElement("div");
      textDiv.className = "ov-text";
      if (el.rtl) textDiv.dir = "rtl";
      textDiv.style.fontFamily = el.fontFamily || "system-ui,sans-serif";
      textDiv.style.fontSize = (el.fontSize || 36) + "px";
      textDiv.style.fontWeight = el.fontWeight === "black" ? "900" : el.fontWeight === "bold" ? "700" : "400";
      textDiv.style.fontStyle = el.fontStyle || "normal";
      textDiv.style.textDecoration = el.textDecoration || "none";
      textDiv.style.color = el.textColor || "#ffffff";
      textDiv.style.justifyContent = el.textAlign === "left" ? "flex-start" : el.textAlign === "right" ? "flex-end" : "center";
      textDiv.style.textAlign = el.textAlign || "center";
      if (el.shadowBlur > 0) {
        textDiv.style.textShadow = "0 2px " + el.shadowBlur + "px " + (el.shadowColor || "rgba(0,0,0,0.5)");
      }
      var initTxt = resolveText(el, ctx);
      wrap.dataset.lastText = initTxt;
      if (el.type === "ticker") {
        var span = document.createElement("span");
        span.className = "ov-ticker-track";
        span.textContent = initTxt;
        textDiv.appendChild(span);
      } else {
        textDiv.textContent = initTxt;
      }
      target.appendChild(textDiv);
    }

    return wrap;
  }

  function startStoryboardForEntry(entry, storyboard) {
    var now = performance.now();
    entry.nodes.forEach(function (item) {
      var maxSec = getStoryboardMaxSec(entry.tpl, item.model, storyboard);
      var ev0 = evaluateElementAtTime(entry.tpl, item.model, storyboard, 0);
      applyNodeEval(item.node, ev0, item.model);
      item.animRun = {
        storyboard: storyboard,
        startMs: now,
        maxSec: maxSec
      };
    });
    ensureTicker();
  }

  function syncScene() {
    var ctrl = currentData.controller;
    var templates = currentData.templates || [];
    var ctx = buildContext(currentData.state, ctrl ? ctrl.manualOverrides : null);
    var slots = (ctrl && Array.isArray(ctrl.slots)) ? ctrl.slots : [];

    var tplById = {};
    templates.forEach(function (t) { tplById[t.id] = t; });

    slots.forEach(function (slot) {
      var idx = slot.slotIndex;
      var tpl = slot.templateId ? tplById[slot.templateId] : null;
      var existing = renderedSlots[idx];
      var sig = tpl ? (tpl.id + ":" + tpl.updatedAt) : "none";

      if (!tpl) {
        if (existing && existing.el && existing.el.parentNode) {
          existing.el.parentNode.removeChild(existing.el);
        }
        delete renderedSlots[idx];
        return;
      }

      if (!existing || existing.sig !== sig) {
        if (existing && existing.el && existing.el.parentNode) {
          existing.el.parentNode.removeChild(existing.el);
        }
        var layer = document.createElement("div");
        layer.className = "slot-layer";
        layer.style.zIndex = String(10 + idx);
        var nodes = [];
        tpl.elements.forEach(function (el) {
          var node = buildElementNode(el, ctx);
          var evInit = evaluateElementAtTime(tpl, el, "TransitionIn", 0);
          applyNodeEval(node, evInit, el);
          layer.appendChild(node);
          nodes.push({ model: el, node: node, animRun: null });
        });
        stage.appendChild(layer);
        renderedSlots[idx] = { sig: sig, tpl: tpl, el: layer, nodes: nodes, lastLive: Boolean(slot.isLive) };
        if (slot.isLive) {
          startStoryboardForEntry(renderedSlots[idx], "TransitionIn");
        }
      } else {
        var nextLive = Boolean(slot.isLive);
        var phaseChanged = existing.lastLive !== nextLive;
        var now = performance.now();
        existing.nodes.forEach(function (item) {
          var el = item.model;
          var node = item.node;
          var textChanged = false;
          if (el.type === "text" || el.type === "ticker") {
            var nextTxt = resolveText(el, ctx);
            if (node.dataset.lastText !== nextTxt) {
              textChanged = true;
              node.dataset.lastText = nextTxt;
            }
            if (el.type === "text") {
              var tEl = node.querySelector(".ov-text");
              if (tEl) tEl.textContent = nextTxt;
            } else {
              var trEl = node.querySelector(".ov-ticker-track");
              if (trEl) trEl.textContent = nextTxt;
            }
          }
          if (!phaseChanged && nextLive && textChanged) {
            var hasDcIn = getElementStoryboardAnims(existing.tpl, el, "DataChangeIn").length > 0 ||
              (Array.isArray(existing.tpl.keyframes) && existing.tpl.keyframes.some(function (k) {
                return k.elementId === el.id && k.storyboard === "DataChangeIn";
              }));
            if (hasDcIn) {
              item.animRun = {
                storyboard: "DataChangeIn",
                startMs: now,
                maxSec: getStoryboardMaxSec(existing.tpl, el, "DataChangeIn")
              };
              ensureTicker();
            }
          }
        });
        if (phaseChanged) {
          existing.lastLive = nextLive;
          startStoryboardForEntry(existing, nextLive ? "TransitionIn" : "TransitionOut");
        }
      }
    });
  }

  function applyPayload(data) {
    if (data.templates) currentData.templates = data.templates;
    if (data.controller) currentData.controller = data.controller;
    if (data.state) currentData.state = data.state;
    syncScene();
  }

  fetch("/api/overlay-out/" + encodeURIComponent(sessionId) + "/bootstrap", { cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(applyPayload)
    .catch(function () {});

  var es = new EventSource("/api/overlay-out/" + encodeURIComponent(sessionId) + "/stream");
  es.onmessage = function (ev) {
    try {
      applyPayload(JSON.parse(ev.data));
    } catch (e) {}
  };
})();
</script>
</body>
</html>`;
}

