import type { CSSProperties } from "react";
import type {
  BroadcastState,
  OverlayElement,
  OverlayKeyframe,
  OverlayStoryboardAnimation,
  OverlayTemplate,
  StoryboardType,
} from "../types";
import {
  buildBindingContext,
  buildCssClipPath,
  buildElementCropClipPath,
  buildPolygonSvgPoints,
  computeElementAnimationValues,
  formatElementDisplayText,
  getDefaultShapePoints,
  getElementStoryboardAnimations,
  hasCustomPolygonPoints,
  isTextLikeElementType,
  resolveAnchorTransformOrigin,
  resolveBorderRadiusCss,
  resolveMaskImageCss,
  resolveReflectionCss,
  resolveShadowFilterAndBox,
} from "../lib/overlayEngine";
import {
  evaluateKeyframesForElement,
  type KeyframedPose,
} from "../lib/keyframeEngine";

interface OverlayStageProps {
  template: OverlayTemplate;
  broadcastState: BroadcastState;
  manualOverrides?: Record<string, string>;
  phase?: "in" | "out";
  storyboard?: StoryboardType;
  timelineTimeSec?: number | null;
  interactive?: boolean;
  selectedElementId?: string | null;
  activeTool?: string;
  onElementPointerDown?: (e: React.PointerEvent, el: OverlayElement) => void;
}

export function OverlayElementRenderer({
  el,
  context,
  phase = "in",
  storyboard,
  slotAnimations,
  keyframes,
  poseOverride,
  timelineTimeSec = null,
  interactive = false,
  selected = false,
  onPointerDown,
}: {
  el: OverlayElement;
  context: Record<string, string>;
  phase?: "in" | "out";
  storyboard?: StoryboardType;
  slotAnimations?: OverlayStoryboardAnimation[];
  keyframes?: OverlayKeyframe[];
  poseOverride?: KeyframedPose | null;
  timelineTimeSec?: number | null;
  interactive?: boolean;
  selected?: boolean;
  onPointerDown?: (e: React.PointerEvent, el: OverlayElement) => void;
}) {
  const effectiveStoryboard: StoryboardType =
    storyboard || (phase === "in" ? "TransitionIn" : "TransitionOut");

  const evaluatedKf =
    typeof timelineTimeSec === "number"
      ? evaluateKeyframesForElement(el.id, keyframes, effectiveStoryboard, timelineTimeSec)
      : null;

  const activePose: KeyframedPose = poseOverride ||
    evaluatedKf || {
      x: el.x,
      y: el.y,
      w: el.w,
      h: el.h,
      rotation: el.rotation || 0,
      opacity: el.opacity,
    };

  const anim = computeElementAnimationValues(el, phase, timelineTimeSec, {
    storyboard: effectiveStoryboard,
    slotAnimations,
    poseOverride: {
      rotation: activePose.rotation,
      opacity: activePose.opacity,
    },
  });
  const isText = isTextLikeElementType(el.type);
  const points =
    el.points && el.points.length >= 3
      ? el.points
      : el.type === "triangle" || el.type === "wedge"
        ? getDefaultShapePoints(el.type)
        : undefined;
  const isCustomPoly =
    !isText &&
    el.type !== "image" &&
    el.type !== "circle" &&
    (el.type === "triangle" ||
      el.type === "wedge" ||
      el.type === "polygon" ||
      hasCustomPolygonPoints(points));
  const clipPath = isCustomPoly ? buildCssClipPath(el) : undefined;
  const cropClipPath = buildElementCropClipPath(el.crop);
  const hasBackdrop =
    !isText ||
    Boolean(el.fillGradient) ||
    (Boolean(el.fillColor) && el.fillColor !== "transparent") ||
    (el.strokeWidth > 0 && Boolean(el.strokeColor) && el.strokeColor !== "transparent");

  const { boxShadow, filterParts: shadowFilters } = resolveShadowFilterAndBox(el);
  const extraEffectsFilter = [...shadowFilters];
  if ((el.glowBlur || 0) > 0 && el.glowColor && isCustomPoly) {
    extraEffectsFilter.push(`drop-shadow(0 0 ${el.glowBlur}px ${el.glowColor})`);
  }

  const transformParts: string[] = [];
  if ((el.rotateX || 0) !== 0 || (el.rotateY || 0) !== 0) {
    transformParts.push("perspective(900px)");
    if ((el.rotateX || 0) !== 0) transformParts.push(`rotateX(${(el.rotateX || 0).toFixed(1)}deg)`);
    if ((el.rotateY || 0) !== 0) transformParts.push(`rotateY(${(el.rotateY || 0).toFixed(1)}deg)`);
  }
  if (anim.transform) {
    transformParts.push(anim.transform);
  }
  if ((el.skewX || 0) !== 0 || (el.skewY || 0) !== 0) {
    transformParts.push(`skew(${(el.skewX || 0).toFixed(1)}deg, ${(el.skewY || 0).toFixed(1)}deg)`);
  }
  if (el.flipH || el.flipV) {
    transformParts.push(`scale(${el.flipH ? -1 : 1}, ${el.flipV ? -1 : 1})`);
  }

  const maskImg = resolveMaskImageCss(el);
  const reflectionCss = resolveReflectionCss(el.reflection);
  const effectiveClip =
    cropClipPath ||
    (el.maskType === "circle"
      ? "circle(50% at 50% 50%)"
      : el.maskType === "rounded"
        ? "inset(0% round 16px)"
        : undefined);
  const strokeBorderStyle = el.strokeStyle || "solid";
  const resolvedRadius =
    el.strokeCorners === "sharp" && (el.radiusX == null && el.radiusY == null && !el.borderRadius)
      ? "0px"
      : resolveBorderRadiusCss(el);

  const bInsets = el.boundingInsets || { left: 0, right: 0, top: 0, bottom: 0 };
  const boundingStyle: CSSProperties =
    el.boundingMode === "clip"
      ? {
          overflow: "hidden",
          padding: `${bInsets.top}px ${bInsets.right}px ${bInsets.bottom}px ${bInsets.left}px`,
        }
      : el.boundingMode === "pad"
        ? {
            padding: `${bInsets.top}px ${bInsets.right}px ${bInsets.bottom}px ${bInsets.left}px`,
          }
        : {};

  const wrapperStyle: CSSProperties = {
    position: "absolute",
    left: `${activePose.x}%`,
    top: `${activePose.y}%`,
    width: `${activePose.w}%`,
    height: `${activePose.h}%`,
    zIndex: typeof el.zOffset === "number" && el.zOffset !== 0 ? 10 + Math.round(el.zOffset) : undefined,
    opacity: el.visible ? anim.opacity : 0,
    transform: transformParts.join(" "),
    transformOrigin: resolveAnchorTransformOrigin(el.anchor),
    mixBlendMode:
      el.compositingMode && el.compositingMode !== "normal"
        ? el.compositingMode
        : undefined,
    transition: anim.transition,
    clipPath: anim.extraClip,
    filter: extraEffectsFilter.length > 0 ? extraEffectsFilter.join(" ") : undefined,
    WebkitBoxReflect: reflectionCss,
    pointerEvents: interactive && el.visible ? "auto" : "none",
    cursor: interactive ? (el.locked ? "not-allowed" : "move") : "default",
    userSelect: "none",
  } as CSSProperties;

  const formattedText = isText ? formatElementDisplayText(el, context) : "";

  const geometryOverlayGradient =
    el.geometry === "bevel"
      ? "linear-gradient(135deg, rgba(255,255,255,0.2) 0%, transparent 45%, rgba(0,0,0,0.3) 100%)"
      : el.geometry === "cylinder"
        ? "linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 45%, rgba(0,0,0,0.36) 100%)"
        : undefined;

  return (
    <div
      style={wrapperStyle}
      data-overlay-el-id={el.id}
      onPointerDown={
        interactive && onPointerDown
          ? (e) => onPointerDown(e, el)
          : undefined
      }
      className={
        selected && interactive
          ? "ring-1 ring-white/90 ring-offset-1 ring-offset-black/40"
          : ""
      }
    >
      <div
        className="relative h-full w-full"
        data-overlay-crop-id={el.id}
        style={{
          ...boundingStyle,
          clipPath: effectiveClip,
          maskImage: maskImg,
          WebkitMaskImage: maskImg,
        }}
      >
      {hasBackdrop && el.type !== "image" && (
        <>
          <div
            style={{
              position: isText ? "absolute" : "relative",
              inset: isText ? 0 : undefined,
              width: "100%",
              height: "100%",
              background: el.fillGradient || el.fillColor || "transparent",
              backgroundImage: geometryOverlayGradient
                ? el.fillGradient
                  ? `${geometryOverlayGradient}, ${el.fillGradient}`
                  : geometryOverlayGradient
                : el.fillGradient || undefined,
              borderRadius: isCustomPoly ? undefined : resolvedRadius,
              clipPath,
              boxShadow,
              border:
                !isCustomPoly &&
                el.strokeWidth > 0 &&
                el.strokeColor &&
                el.strokeColor !== "transparent"
                  ? `${el.strokeWidth}px ${strokeBorderStyle} ${el.strokeColor}`
                  : undefined,
            }}
          />
          {isCustomPoly &&
            points &&
            el.strokeWidth > 0 &&
            el.strokeColor &&
            el.strokeColor !== "transparent" && (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              >
                <polygon
                  points={buildPolygonSvgPoints(points)}
                  fill="none"
                  stroke={el.strokeColor}
                  strokeWidth={el.strokeWidth}
                  strokeLinejoin={el.strokeCorners === "sharp" ? "miter" : "round"}
                  strokeDasharray={
                    strokeBorderStyle === "dashed"
                      ? "6 4"
                      : strokeBorderStyle === "dotted"
                        ? "2 3"
                        : undefined
                  }
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            )}
        </>
      )}

      {el.type === "image" && (
        <div
          className="flex h-full w-full items-center justify-center overflow-hidden"
          style={{
            borderRadius: resolvedRadius,
            boxShadow,
            border:
              el.strokeWidth > 0 && el.strokeColor && el.strokeColor !== "transparent"
                ? `${el.strokeWidth}px ${strokeBorderStyle} ${el.strokeColor}`
                : undefined,
          }}
        >
          {el.imageUrl ? (
            <img
              src={el.imageUrl}
              alt={el.name}
              referrerPolicy="no-referrer"
              className="h-full w-full"
              style={{
                objectFit: el.imageSizeMode || "contain",
              }}
              draggable={false}
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center border border-dashed border-zinc-500/70 bg-zinc-900/70 text-center text-zinc-200"
              style={{ fontSize: "calc(16 * 100cqw / 1920)" }}
            >
              <span className="font-medium opacity-85">LOGO / IMAGE</span>
            </div>
          )}
        </div>
      )}

      {isText && (
        <div
          dir={el.rtl ? "rtl" : "ltr"}
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems:
              el.verticalAlign === "top"
                ? "flex-start"
                : el.verticalAlign === "bottom"
                  ? "flex-end"
                  : "center",
            justifyContent:
              el.textAlign === "left" || el.textAlign === "justify"
                ? "flex-start"
                : el.textAlign === "right"
                  ? "flex-end"
                  : "center",
            textAlign: el.textAlign || "center",
            fontFamily:
              el.fontFamily || "'Barlow Condensed', system-ui, sans-serif",
            fontSize: `calc(${el.fontSize || 34} * 100cqw / 1920)`,
            fontWeight:
              el.fontWeight === "black"
                ? 900
                : el.fontWeight === "bold"
                  ? 700
                  : 400,
            fontStyle: el.fontStyle || "normal",
            textDecoration: el.textDecoration || "none",
            color: el.textColor || "#ffffff",
            WebkitTextStroke:
              (el.textOutlineWidth || 0) > 0
                ? `${el.textOutlineWidth}px ${el.textOutlineColor || "#000000"}`
                : undefined,
            letterSpacing:
              typeof el.letterSpacing === "number"
                ? `${el.letterSpacing}em`
                : undefined,
            fontVariantNumeric: "tabular-nums",
            lineHeight: el.lineHeight ?? 1.1,
            padding: `${el.textPadding ?? 4}px`,
            paddingLeft:
              typeof el.textIndent === "number" && el.textIndent > 0
                ? `${el.textIndent + (el.textPadding ?? 4)}px`
                : `${el.textPadding ?? 4}px`,
            overflow: "hidden",
            textShadow:
              (el.shadowBlur || 0) > 0
                ? `0 2px ${el.shadowBlur}px ${el.shadowColor || "rgba(0,0,0,0.55)"}`
                : undefined,
          }}
        >
          {el.type === "ticker" ? (
            <div
              data-testid={`ticker-marquee-${el.id}`}
              className="w-full overflow-hidden whitespace-nowrap"
            >
              <div
                className="keyscore-ticker-track items-center"
                style={{
                  animationName:
                    el.tickerDirection === "right"
                      ? "keyscore-ticker-right"
                      : "keyscore-ticker-left",
                  animationDuration: `${Math.max(3, el.tickerSpeed ?? 12)}s`,
                  animationTimingFunction: "linear",
                  animationIterationCount: "infinite",
                  backgroundColor: el.textBgColor || undefined,
                }}
              >
                <span className="inline-block min-w-full shrink-0 pr-10">
                  {formattedText}
                </span>
                <span
                  className="inline-block min-w-full shrink-0 pr-10"
                  aria-hidden="true"
                >
                  {formattedText}
                </span>
              </div>
            </div>
          ) : el.type === "credit" ? (
            <div
              data-testid={`credit-roll-${el.id}`}
              className="relative h-full w-full overflow-hidden"
            >
              <div
                className="keyscore-credit-track w-full px-2"
                style={{
                  whiteSpace: "pre-wrap",
                  animationName: "keyscore-credit-roll",
                  animationDuration: `${Math.max(4, el.tickerSpeed ?? 14)}s`,
                  animationTimingFunction: "linear",
                  animationIterationCount: "infinite",
                  backgroundColor: el.textBgColor || undefined,
                }}
              >
                {formattedText}
              </div>
            </div>
          ) : (
            <span
              className="block w-full px-1"
              style={{
                whiteSpace: el.wordWrap ? "pre-wrap" : "nowrap",
                overflow: "hidden",
                textOverflow: el.wordWrap ? undefined : "ellipsis",
                backgroundColor: el.textBgColor || undefined,
              }}
            >
              {formattedText}
            </span>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

export function OverlayStagePreview({
  template,
  broadcastState,
  manualOverrides,
  phase = "in",
  storyboard,
  timelineTimeSec = null,
}: OverlayStageProps) {
  const ctx = buildBindingContext(broadcastState, manualOverrides);
  const activeSb: StoryboardType =
    storyboard || (phase === "in" ? "TransitionIn" : "TransitionOut");
  return (
    <div
      className="relative w-full aspect-video overflow-hidden"
      style={{ containerType: "inline-size" }}
    >
      {template.elements.map((el) => (
        <OverlayElementRenderer
          key={el.id}
          el={el}
          context={ctx}
          phase={phase}
          storyboard={activeSb}
          slotAnimations={getElementStoryboardAnimations(template, el, activeSb)}
          keyframes={template.keyframes}
          timelineTimeSec={timelineTimeSec}
        />
      ))}
    </div>
  );
}
