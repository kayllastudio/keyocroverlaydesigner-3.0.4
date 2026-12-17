import { ChevronDown, ChevronUp, Pause, Play, Repeat, RotateCcw, Upload } from "lucide-react";
import type { AppLang, CameraAdjustments, CanvasTransform, InputSourceType } from "../types";
import { I18N } from "../lib/i18n";
import { MEDIA_FILE_ACCEPT } from "../lib/mediaUtils";
import { stepTransformValue } from "../lib/canvasTransform";

interface CameraTransformBarProps {
  lang: AppLang;
  sourceType: InputSourceType;
  canvasTransform: CanvasTransform;
  onChangeTransform: (updater: (prev: CanvasTransform) => CanvasTransform) => void;
  onResetTransform: () => void;
  cameraAdjustments: CameraAdjustments;
  onChangeAdjustments: (updater: (prev: CameraAdjustments) => CameraAdjustments) => void;
  onResetAdjustments: () => void;
  mediaKind: "none" | "image" | "video";
  mediaName: string | null;
  mediaPlaying: boolean;
  mediaLoop: boolean;
  mediaProgress: number;
  mediaDuration: number;
  onToggleMediaPlay: () => void;
  onToggleMediaLoop: () => void;
  onSeekMedia: (timeSec: number) => void;
  onUploadMediaFile: (file: File) => void;
}

interface CompactTransformControlProps {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  decimals: number;
  onChange: (next: number) => void;
}

function CompactTransformControl({
  label,
  valueText,
  value,
  min,
  max,
  step,
  decimals,
  onChange,
}: CompactTransformControlProps) {
  return (
    <div className="skin-subpanel flex flex-col gap-1 rounded-md border border-zinc-300/80 dark:border-zinc-800/90 px-2 py-1.5">
      <div className="flex items-center justify-between gap-1">
        <span className="truncate text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
          {label}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <span className="font-mono text-[10px] font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {valueText}
          </span>
          <div className="flex flex-col leading-none">
            <button
              type="button"
              aria-label={`Increase ${label}`}
              disabled={value >= max}
              onClick={() => onChange(stepTransformValue(value, step, min, max, decimals))}
              className="flex h-3 w-4 items-center justify-center rounded-t border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-700 hover:text-white disabled:opacity-35"
            >
              <ChevronUp className="h-2.5 w-2.5" />
            </button>
            <button
              type="button"
              aria-label={`Decrease ${label}`}
              disabled={value <= min}
              onClick={() => onChange(stepTransformValue(value, -step, min, max, decimals))}
              className="flex h-3 w-4 items-center justify-center rounded-b border border-t-0 border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-700 hover:text-white disabled:opacity-35"
            >
              <ChevronDown className="h-2.5 w-2.5" />
            </button>
          </div>
        </div>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1 w-full cursor-pointer accent-zinc-300"
      />
    </div>
  );
}

export function CameraTransformBar({
  lang,
  sourceType,
  canvasTransform,
  onChangeTransform,
  onResetTransform,
  cameraAdjustments,
  onChangeAdjustments,
  onResetAdjustments,
  mediaKind,
  mediaName,
  mediaPlaying,
  mediaLoop,
  mediaProgress,
  mediaDuration,
  onToggleMediaPlay,
  onToggleMediaLoop,
  onSeekMedia,
  onUploadMediaFile,
}: CameraTransformBarProps) {
  const t = I18N[lang];
  const showAdjustments = sourceType !== "simulator";
  const posX = canvasTransform.posX ?? 0;
  const posY = canvasTransform.posY ?? 0;

  return (
    <>
      {/* Media File Playback Bar */}
      {sourceType === "media" && (
        <div className="skin-panel flex flex-wrap items-center gap-2.5 rounded-lg border border-zinc-300 dark:border-zinc-800 px-3 py-2 text-[10px]">
          <label className="skin-accent-bg inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold hover:opacity-90 transition-colors whitespace-nowrap shrink-0">
            <Upload className="h-3.5 w-3.5" />
            <span>{t.chooseMediaFile}</span>
            <input
              type="file"
              accept={MEDIA_FILE_ACCEPT}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadMediaFile(file);
                e.target.value = "";
              }}
            />
          </label>

          {mediaKind === "none" ? (
            <span className="text-zinc-500 dark:text-zinc-400">
              {t.mediaNoFileHint}
            </span>
          ) : mediaKind === "image" ? (
            <span className="font-mono text-zinc-700 dark:text-zinc-200 truncate">
              {mediaName}
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={onToggleMediaPlay}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2 py-1 font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                {mediaPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{mediaPlaying ? t.pauseVideo : t.playVideo}</span>
              </button>
              <button
                type="button"
                aria-pressed={mediaLoop}
                onClick={onToggleMediaLoop}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium whitespace-nowrap shrink-0 ${
                  mediaLoop
                    ? "border-zinc-400 bg-zinc-700 text-white"
                    : "border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300"
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>{t.loopVideo}</span>
              </button>
              <input
                type="range"
                min={0}
                max={Math.max(0.1, mediaDuration)}
                step={0.05}
                value={Math.min(mediaProgress, mediaDuration || 0)}
                onChange={(e) => onSeekMedia(Number(e.target.value))}
                aria-label="Seek video frame"
                className="min-w-[120px] flex-1 accent-zinc-300"
              />
              <span className="font-mono text-[10.5px] tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                {mediaProgress.toFixed(1)}s / {mediaDuration.toFixed(1)}s
              </span>
            </>
          )}
        </div>
      )}

      {/* Compact Camera Transform Controls (Zoom, Tilt, Rotate X/Y, Position X/Y) — Camera Feed Only */}
      {sourceType === "camera" && (
        <div
          data-testid="camera-transform-bar"
          className="skin-panel space-y-2 rounded-lg border border-zinc-300 dark:border-zinc-800 p-2 sm:p-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[10px]">
            <span className="font-semibold text-zinc-800 dark:text-zinc-100">
              {t.cameraTransformTitle}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="reset-camera-position-btn"
                onClick={() =>
                  onChangeTransform((prev) => ({
                    ...prev,
                    posX: 0,
                    posY: 0,
                  }))
                }
                disabled={posX === 0 && posY === 0}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 text-[10.5px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t.resetCameraPosition}</span>
              </button>
              <button
                type="button"
                data-testid="reset-camera-transform-btn"
                onClick={onResetTransform}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 text-[10.5px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t.resetCameraTransform}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
            <CompactTransformControl
              label={t.zoom}
              valueText={`${canvasTransform.zoom.toFixed(2)}×`}
              value={canvasTransform.zoom}
              min={0.5}
              max={2.5}
              step={0.05}
              decimals={2}
              onChange={(next) =>
                onChangeTransform((prev) => ({ ...prev, zoom: next }))
              }
            />
            <CompactTransformControl
              label={t.tilt}
              valueText={
                canvasTransform.tiltDeg > 0
                  ? `+${canvasTransform.tiltDeg}°`
                  : `${canvasTransform.tiltDeg}°`
              }
              value={canvasTransform.tiltDeg}
              min={-15}
              max={15}
              step={0.5}
              decimals={1}
              onChange={(next) =>
                onChangeTransform((prev) => ({ ...prev, tiltDeg: next }))
              }
            />
            <CompactTransformControl
              label={t.rotateX}
              valueText={
                canvasTransform.rotateXDeg > 0
                  ? `+${canvasTransform.rotateXDeg}°`
                  : `${canvasTransform.rotateXDeg}°`
              }
              value={canvasTransform.rotateXDeg}
              min={-30}
              max={30}
              step={0.5}
              decimals={1}
              onChange={(next) =>
                onChangeTransform((prev) => ({ ...prev, rotateXDeg: next }))
              }
            />
            <CompactTransformControl
              label={t.rotateY}
              valueText={
                canvasTransform.rotateYDeg > 0
                  ? `+${canvasTransform.rotateYDeg}°`
                  : `${canvasTransform.rotateYDeg}°`
              }
              value={canvasTransform.rotateYDeg}
              min={-30}
              max={30}
              step={0.5}
              decimals={1}
              onChange={(next) =>
                onChangeTransform((prev) => ({ ...prev, rotateYDeg: next }))
              }
            />
            <CompactTransformControl
              label={t.posX}
              valueText={posX > 0 ? `+${posX}%` : `${posX}%`}
              value={posX}
              min={-50}
              max={50}
              step={1}
              decimals={0}
              onChange={(next) =>
                onChangeTransform((prev) => ({ ...prev, posX: next }))
              }
            />
            <CompactTransformControl
              label={t.posY}
              valueText={posY > 0 ? `+${posY}%` : `${posY}%`}
              value={posY}
              min={-50}
              max={50}
              step={1}
              decimals={0}
              onChange={(next) =>
                onChangeTransform((prev) => ({ ...prev, posY: next }))
              }
            />
          </div>
        </div>
      )}

      {/* Crop & Image Levels for Camera / Media / Screen Capture */}
      {showAdjustments && (
        <div className="skin-panel space-y-2 rounded-lg border border-zinc-300 dark:border-zinc-800 px-3 py-2 sm:px-3.5 sm:py-2.5 text-[10px] text-zinc-600 dark:text-zinc-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-zinc-800 dark:text-zinc-100">
              {t.cameraAdjustmentsTitle}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={cameraAdjustments.invert}
                onClick={() =>
                  onChangeAdjustments((prev) => ({ ...prev, invert: !prev.invert }))
                }
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  cameraAdjustments.invert
                    ? "border-zinc-400 bg-zinc-700 text-white"
                    : "border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                <span>{t.invert}</span>
                <span className="font-mono text-[10px]">
                  {cameraAdjustments.invert ? "ON" : "OFF"}
                </span>
              </button>
              <button
                type="button"
                onClick={onResetAdjustments}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t.resetCameraAdj}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span>{t.blackLevel}</span>
                <span className="font-mono text-[10.5px] tabular-nums text-zinc-900 dark:text-zinc-100">
                  {cameraAdjustments.blackLevel}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={1}
                value={cameraAdjustments.blackLevel}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChangeAdjustments((prev) => ({
                    ...prev,
                    blackLevel: val,
                    whiteLevel: Math.max(prev.whiteLevel, val + 5),
                  }));
                }}
                className="w-full accent-zinc-300"
              />
            </label>

            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span>{t.whiteLevel}</span>
                <span className="font-mono text-[10.5px] tabular-nums text-zinc-900 dark:text-zinc-100">
                  {cameraAdjustments.whiteLevel}
                </span>
              </div>
              <input
                type="range"
                min={55}
                max={255}
                step={1}
                value={cameraAdjustments.whiteLevel}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChangeAdjustments((prev) => ({
                    ...prev,
                    whiteLevel: val,
                    blackLevel: Math.min(prev.blackLevel, val - 5),
                  }));
                }}
                className="w-full accent-zinc-300"
              />
            </label>

            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span>{t.brightness}</span>
                <span className="font-mono text-[10.5px] tabular-nums text-zinc-900 dark:text-zinc-100">
                  {cameraAdjustments.brightness > 0
                    ? `+${cameraAdjustments.brightness}`
                    : cameraAdjustments.brightness}
                </span>
              </div>
              <input
                type="range"
                min={-100}
                max={100}
                step={1}
                value={cameraAdjustments.brightness}
                onChange={(e) =>
                  onChangeAdjustments((prev) => ({
                    ...prev,
                    brightness: Number(e.target.value),
                  }))
                }
                className="w-full accent-zinc-300"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5 border-t border-zinc-300 pt-2 dark:border-zinc-800 sm:grid-cols-4">
            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span>{t.cropLeft}</span>
                <span className="font-mono text-[10.5px] tabular-nums text-zinc-900 dark:text-zinc-100">
                  {cameraAdjustments.cropLeft}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={45}
                step={1}
                value={cameraAdjustments.cropLeft}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChangeAdjustments((prev) => ({
                    ...prev,
                    cropLeft: Math.min(val, 90 - prev.cropRight),
                  }));
                }}
                className="w-full accent-zinc-300"
              />
            </label>

            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span>{t.cropRight}</span>
                <span className="font-mono text-[10.5px] tabular-nums text-zinc-900 dark:text-zinc-100">
                  {cameraAdjustments.cropRight}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={45}
                step={1}
                value={cameraAdjustments.cropRight}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChangeAdjustments((prev) => ({
                    ...prev,
                    cropRight: Math.min(val, 90 - prev.cropLeft),
                  }));
                }}
                className="w-full accent-zinc-300"
              />
            </label>

            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span>{t.cropTop}</span>
                <span className="font-mono text-[10.5px] tabular-nums text-zinc-900 dark:text-zinc-100">
                  {cameraAdjustments.cropTop}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={45}
                step={1}
                value={cameraAdjustments.cropTop}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChangeAdjustments((prev) => ({
                    ...prev,
                    cropTop: Math.min(val, 90 - prev.cropBottom),
                  }));
                }}
                className="w-full accent-zinc-300"
              />
            </label>

            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span>{t.cropBottom}</span>
                <span className="font-mono text-[10.5px] tabular-nums text-zinc-900 dark:text-zinc-100">
                  {cameraAdjustments.cropBottom}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={45}
                step={1}
                value={cameraAdjustments.cropBottom}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChangeAdjustments((prev) => ({
                    ...prev,
                    cropBottom: Math.min(val, 90 - prev.cropTop),
                  }));
                }}
                className="w-full accent-zinc-300"
              />
            </label>
          </div>
        </div>
      )}
    </>
  );
}
