export type AppLang =
  | "en"
  | "de"
  | "es"
  | "fr"
  | "zh"
  | "ko"
  | "pt"
  | "ru"
  | "id"
  | "th"
  | "ar"
  | "tr"
  | "vi";

export type AppSkin = "default" | "3d" | "light_gray" | "custom";

export interface CustomSkinColors {
  bg: string;
  surface: string;
  accent: string;
}

export type SportType =
  | "basketball"
  | "futsal"
  | "volleyball"
  | "badminton"
  | "baseball"
  | "cricket"
  | "hockey"
  | "judo"
  | "boxing"
  | "race"
  | "run_race"
  | "swimming"
  | "cycling"
  | "rowing"
  | "horse_racing";

export type OcrFieldKey = string;

export const STANDARD_FIELD_KEYS = [
  "homeScore",
  "awayScore",
  "clock",
  "shotClock",
  "period",
  "homeFouls",
  "awayFouls",
] as const;

export type ClockTimeFormat =
  | "none"
  | "auto"
  | "s.f"
  | "s.ff"
  | "ss.f"
  | "ss.ff"
  | "mm:ss"
  | "mm:ss.ff"
  | "mm:ss:ff"
  | "hh:mm:ss"
  | "hh:mm:ss.ff";

export type ChannelIsolation =
  | "luminance"
  | "red"
  | "amber"
  | "green"
  | "inverted";

export type OcrEngineMode = "local" | "gemini" | "hybrid";

export type OverlayTheme = "arena" | "broadcast" | "compact";

export type InputSourceType = "simulator" | "camera" | "media";

export interface AppLicenseInfo {
  editionName: string;
  appVersion: string;
  status:
    | "trial"
    | "licensed"
    | "full"
    | "expired"
    | "activation_required"
    | "clock_tampered"
    | "tampered";
  planLabel: string;
  daysLeft: number | null;
  expiresAt: number | null;
  machineId: string | null;
  isDesktop: boolean;
}

export interface RoiBox {
  id: OcrFieldKey;
  label: string;
  labelId: string;
  enabled: boolean;
  /** Normalized 0..100 percentage of source frame */
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  channel: ChannelIsolation;
  threshold: number;
  autoThreshold: boolean;
  dilate: number;
  allowColon: boolean;
  allowDecimal: boolean;
  timeFormat?: ClockTimeFormat;
  autoTimeFormat?: boolean;
  locked?: boolean;
}

export interface RoiReadResult {
  id: OcrFieldKey;
  rawText: string;
  cleanText: string;
  confidence: number;
  previewDataUrl: string;
  digitCount: number;
  source: "local" | "gemini" | "manual";
  detectedTimeFormat?: ClockTimeFormat;
  updatedAt: number;
}

export interface BroadcastState {
  sessionId: string;
  sport: SportType;
  homeName: string;
  homeCode: string;
  homeColor: string;
  awayName: string;
  awayCode: string;
  awayColor: string;
  homeScore: string;
  awayScore: string;
  clock: string;
  shotClock: string;
  period: string;
  homeFouls: string;
  awayFouls: string;
  /** Ordered map of active ROI output keys -> values (follows ROI add/delete/rename) */
  roiValues: Record<string, string>;
  overlayTheme: OverlayTheme;
  showShotClock: boolean;
  showFouls: boolean;
  showPeriod: boolean;
  updatedAt: number;
}

export interface OcrLogEntry {
  id: string;
  timestamp: number;
  field: OcrFieldKey;
  previous: string;
  next: string;
  confidence: number;
  engine: "local" | "gemini" | "manual";
}

export interface CanvasTransform {
  zoom: number;
  tiltDeg: number;
  rotateXDeg: number;
  rotateYDeg: number;
  posX: number;
  posY: number;
}

export interface CameraAdjustments {
  cropLeft: number;
  cropRight: number;
  cropTop: number;
  cropBottom: number;
  blackLevel: number;
  whiteLevel: number;
  brightness: number;
  invert: boolean;
}

export interface VenueProfile {
  id: string;
  name: string;
  sport: SportType;
  rois: RoiBox[];
  customRoiNames: Partial<Record<OcrFieldKey, string>>;
  canvasTransform: CanvasTransform;
  cameraAdjustments: CameraAdjustments;
  updatedAt: number;
}

export type DesignerTool =
  | "pick"
  | "shape"
  | "crop"
  | "zoom"
  | "pan"
  | "pen"
  | "brush"
  | "rect"
  | "circle"
  | "triangle"
  | "wedge"
  | "polygon"
  | "star"
  | "text"
  | "ticker"
  | "credit"
  | "image"
  | "shadow"
  | "transparency"
  | "eyedropper"
  | "fill";

export type OverlayElementType =
  | "rect"
  | "circle"
  | "triangle"
  | "wedge"
  | "polygon"
  | "text"
  | "ticker"
  | "credit"
  | "image";

export type StoryboardType =
  | "TransitionIn"
  | "TransitionOut"
  | "DataChangeIn"
  | "DataChangeOut";

export type AnimationTransitionType =
  | "none"
  | "fade"
  | "fly"
  | "bounce"
  | "zoom"
  | "zoomFade"
  | "reveal"
  | "rotate"
  | "scroll"
  | "expand"
  | "hidden"
  | "imageSequence"
  | "cut"
  | "flash"
  | "dissolve"
  | "wipe"
  | "push"
  | "split"
  | "uncover"
  | "cover"
  | "shape"
  | "blinds"
  | "clock"
  | "ripple"
  | "flip"
  | "cube"
  | "doors"
  | "box"
  | "curtains"
  | "pageCurl"
  | "vortex"
  | "comb"
  | "switch"
  | "pan"
  | "orbit"
  | "conveyor"
  | "flyThrough"
  | "window"
  | "ferrisWheel";

export type AnimationDirection =
  | "top-left"
  | "top"
  | "top-right"
  | "left"
  | "center"
  | "right"
  | "bottom-left"
  | "bottom"
  | "bottom-right";

export type CenterAxis = "X" | "Y" | "XY";

export type AnimationEasingType =
  | "cubic-out"
  | "cubic-in"
  | "cubic-in-out"
  | "linear"
  | "back-out"
  | "bounce-out"
  | "elastic-out"
  | "ease-in-out";

export interface ShapePoint {
  /** Normalized 0..100 within element bounding box */
  x: number;
  y: number;
}

export interface OverlayElementCrop {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface OverlayAnimationSpec {
  transition: AnimationTransitionType;
  delay: number;
  duration: number;
  easing: AnimationEasingType;
  direction: AnimationDirection;
  centerAxis?: CenterAxis;
  distance?: number;
  reverse: boolean;
}

export interface OverlayStoryboardAnimation {
  id: string;
  elementId: string;
  storyboard: StoryboardType;
  slot: 1 | 2 | 3;
  transition: AnimationTransitionType;
  delay: number;
  duration: number;
  easing: AnimationEasingType;
  direction: AnimationDirection;
  centerAxis?: CenterAxis;
  distance?: number;
  reverse: boolean;
}

export interface OverlayKeyframe {
  id: string;
  storyboard: StoryboardType;
  elementId: string;
  time: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number;
  easing?: AnimationEasingType;
}

export interface OverlayElement {
  id: string;
  name: string;
  type: OverlayElementType;
  groupName?: string;
  /** Canvas normalized percentage coordinates (0..100 on 1920x1080 stage) */
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  /** Fill & Border */
  fillColor: string;
  fillGradient?: string;
  strokeColor: string;
  strokeWidth: number;
  strokeStyle?: "solid" | "dashed" | "dotted" | "double";
  strokeCorners?: "rounded" | "sharp";
  borderRadius: number;
  radiusX?: number;
  radiusY?: number;
  /** 3D Format & Layout */
  zOffset?: number;
  rotateX?: number;
  rotateY?: number;
  depth?: number;
  geometry?: "plane" | "bevel" | "cylinder" | "pill";
  boundingMode?: "none" | "clip" | "pad";
  boundingInsets?: { left: number; right: number; top: number; bottom: number };
  compositingMode?: "normal" | "multiply" | "screen" | "overlay" | "darken" | "lighten" | "color-dodge";
  anchor?:
    | "TopLeft"
    | "TopCenter"
    | "TopRight"
    | "MiddleLeft"
    | "Center"
    | "MiddleRight"
    | "BottomLeft"
    | "BottomCenter"
    | "BottomRight";
  /** Edge crop percentages (0..45) */
  crop?: OverlayElementCrop;
  cropFeather?: number;
  /** Custom editable polygon vertices (0..100 inside element box) */
  points?: ShapePoint[];
  /** Text / Data Binding & Rich Formatting */
  text?: string;
  bindingKey?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: "normal" | "bold" | "black";
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline" | "line-through" | "underline line-through";
  textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  textAlign?: "left" | "center" | "right" | "justify";
  verticalAlign?: "top" | "middle" | "bottom";
  rtl?: boolean;
  textColor?: string;
  textBgColor?: string;
  textOutlineWidth?: number;
  textOutlineColor?: string;
  letterSpacing?: number;
  lineHeight?: number;
  textIndent?: number;
  textPadding?: number;
  wordWrap?: boolean;
  listStyle?: "none" | "bullet" | "number";
  /** Ticker & Credit Roll Motion */
  tickerSpeed?: number;
  tickerDirection?: "left" | "right" | "up";
  /** Image source & sizing */
  imageUrl?: string;
  imageSizeMode?: "contain" | "cover" | "fill" | "none";
  /** Effects */
  shadowPreset?: "none" | "soft" | "medium" | "hard" | "glow";
  shadowBlur?: number;
  shadowColor?: string;
  glowColor?: string;
  glowBlur?: number;
  reflection?: "none" | "subtle" | "medium" | "strong";
  skewX?: number;
  skewY?: number;
  flipH?: boolean;
  flipV?: boolean;
  maskType?:
    | "none"
    | "circle"
    | "rounded"
    | "vignette"
    | "fade-top"
    | "fade-bottom"
    | "fade-left"
    | "fade-right";
  /** Animations */
  animIn: OverlayAnimationSpec;
  animOut: OverlayAnimationSpec;
}

export interface OverlayTemplate {
  id: string;
  name: string;
  sport: SportType | "general";
  category: string;
  width: number;
  height: number;
  fps?: number;
  elements: OverlayElement[];
  animations?: OverlayStoryboardAnimation[];
  keyframes?: OverlayKeyframe[];
  updatedAt: number;
}

export interface OverlaySlotState {
  slotIndex: number; // 1..8
  label: string;
  templateId: string | null;
  isLive: boolean;
  lastTriggeredAt: number;
}

export interface OverlayControllerState {
  sessionId: string;
  previewTemplateId: string | null;
  previewPhase: "in" | "out";
  autoSyncOcr: boolean;
  manualOverrides: Record<string, string>;
  slots: OverlaySlotState[];
  updatedAt: number;
}

