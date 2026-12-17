import { useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  Trash2,
  Unlock,
} from "lucide-react";
import {
  STANDARD_FIELD_KEYS,
  type AppLang,
  type BroadcastState,
  type ChannelIsolation,
  type ClockTimeFormat,
  type OcrFieldKey,
  type RoiBox,
  type RoiReadResult,
  type SportType,
} from "../types";
import { I18N } from "../lib/i18n";
import { isRaceSport } from "../lib/presets";

interface StudioSidebarProps {
  lang: AppLang;
  sport: SportType;
  broadcastState: BroadcastState;
  rois: RoiBox[];
  selectedRoiId: OcrFieldKey;
  results: Partial<Record<OcrFieldKey, RoiReadResult>>;
  aiBusy: boolean;
  getRoiDisplayName: (id: OcrFieldKey) => string;
  getOutputKeyForRoi: (id: OcrFieldKey) => string;
  onSelectRoi: (id: OcrFieldKey) => void;
  onUpdateRoi: (id: OcrFieldKey, patch: Partial<RoiBox>) => void;
  onAddCustomRoi: (name: string) => void;
  onRenameRoi: (id: OcrFieldKey, name: string) => void;
  onDeleteRoi: (id: OcrFieldKey) => void;
  onManualOverride: (field: OcrFieldKey, nextVal: string) => void;
  onAdjustNumeric: (field: "homeScore" | "awayScore", delta: number) => void;
  onOpenOutputData: () => void;
  onRunGeminiRead: () => void;
}

export function StudioSidebar({
  lang,
  sport,
  broadcastState,
  rois,
  selectedRoiId,
  results,
  aiBusy,
  getRoiDisplayName,
  getOutputKeyForRoi,
  onSelectRoi,
  onUpdateRoi,
  onAddCustomRoi,
  onRenameRoi,
  onDeleteRoi,
  onManualOverride,
  onAdjustNumeric,
  onOpenOutputData,
  onRunGeminiRead,
}: StudioSidebarProps) {
  const t = I18N[lang];
  const [addingRoiOpen, setAddingRoiOpen] = useState(false);
  const [newRoiNameDraft, setNewRoiNameDraft] = useState("");
  const [editingRoiId, setEditingRoiId] = useState<OcrFieldKey | null>(null);
  const [editingRoiDraft, setEditingRoiDraft] = useState("");
  const [overridingField, setOverridingField] = useState<OcrFieldKey | null>(null);
  const [overrideDraft, setOverrideDraft] = useState("");

  const selectedRoi = rois.find((r) => r.id === selectedRoiId) || rois[0];
  const homeRoi = rois.find((r) => r.id === "homeScore");
  const awayRoi = rois.find((r) => r.id === "awayScore");
  const clockRoi = rois.find((r) => r.id === "clock");

  return (
    <aside className="min-w-0 md:col-span-5 lg:col-span-4 space-y-3 sm:space-y-4">
      {/* Live Extracted Data Strip */}
      <div className="skin-panel rounded-lg border border-zinc-300 dark:border-zinc-800 p-2.5 sm:p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold tracking-wide text-zinc-800 dark:text-zinc-200">
            {t.extractedData}
          </span>
          <button
            type="button"
            onClick={onOpenOutputData}
            className="text-[10px] font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:underline whitespace-nowrap shrink-0"
          >
            {t.openOutputData}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {/* Home Score */}
          <div className="skin-subpanel min-w-0 rounded-md border border-zinc-300 dark:border-zinc-800 p-1.5 sm:p-2 text-center">
            <div className="flex items-center justify-center gap-1">
              <span className="truncate text-[9.5px] font-medium text-zinc-500">
                {getRoiDisplayName("homeScore")}
              </span>
              {homeRoi && (
                <button
                  type="button"
                  aria-label={homeRoi.locked ? t.unlockField : t.lockField}
                  title={homeRoi.locked ? t.unlockField : t.lockField}
                  onClick={() => onUpdateRoi("homeScore", { locked: !homeRoi.locked })}
                  className={`rounded p-0.5 ${
                    homeRoi.locked ? "text-zinc-100 bg-zinc-700" : "text-zinc-500 hover:text-zinc-200"
                  }`}
                >
                  {homeRoi.locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                </button>
              )}
            </div>
            <div
              data-testid="extracted-home-score"
              className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-zinc-900 dark:text-white"
            >
              {broadcastState.homeScore || "0"}
            </div>
            <div className="mt-1 flex justify-center gap-1">
              <button
                type="button"
                aria-label="Decrement home score"
                onClick={() => onAdjustNumeric("homeScore", -1)}
                className="rounded border border-zinc-300 dark:border-zinc-800 px-1.5 text-[9.5px] font-mono hover:bg-zinc-200 dark:hover:bg-zinc-800"
              >
                -
              </button>
              <button
                type="button"
                aria-label="Increment home score"
                onClick={() => onAdjustNumeric("homeScore", 1)}
                className="rounded border border-zinc-300 dark:border-zinc-800 px-1.5 text-[9.5px] font-mono hover:bg-zinc-200 dark:hover:bg-zinc-800"
              >
                +
              </button>
            </div>
          </div>

          {/* Clock */}
          <div className="skin-subpanel min-w-0 rounded-md border border-zinc-300 dark:border-zinc-800 p-1.5 sm:p-2 text-center">
            <div className="flex items-center justify-center gap-1">
              <span className="truncate text-[9.5px] font-medium text-zinc-500">
                {getRoiDisplayName("clock")}
              </span>
              {clockRoi && (
                <button
                  type="button"
                  aria-label={clockRoi.locked ? t.unlockField : t.lockField}
                  title={clockRoi.locked ? t.unlockField : t.lockField}
                  onClick={() => onUpdateRoi("clock", { locked: !clockRoi.locked })}
                  className={`rounded p-0.5 ${
                    clockRoi.locked ? "text-zinc-100 bg-zinc-700" : "text-zinc-500 hover:text-zinc-200"
                  }`}
                >
                  {clockRoi.locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                </button>
              )}
            </div>
            <div
              data-testid="extracted-clock"
              className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-100"
            >
              {broadcastState.clock || "00:00"}
            </div>
            <div className="mt-1 truncate font-mono text-[9.5px] text-zinc-500 tabular-nums">
              {isRaceSport(sport)
                ? `#${broadcastState.shotClock || "--"} · #${broadcastState.period || "--"}`
                : `P${broadcastState.period || "1"} · ${broadcastState.shotClock || "--"}s`}
            </div>
          </div>

          {/* Away Score */}
          <div className="skin-subpanel min-w-0 rounded-md border border-zinc-300 dark:border-zinc-800 p-1.5 sm:p-2 text-center">
            <div className="flex items-center justify-center gap-1">
              <span className="truncate text-[9.5px] font-medium text-zinc-500">
                {getRoiDisplayName("awayScore")}
              </span>
              {awayRoi && (
                <button
                  type="button"
                  aria-label={awayRoi.locked ? t.unlockField : t.lockField}
                  title={awayRoi.locked ? t.unlockField : t.lockField}
                  onClick={() => onUpdateRoi("awayScore", { locked: !awayRoi.locked })}
                  className={`rounded p-0.5 ${
                    awayRoi.locked ? "text-zinc-100 bg-zinc-700" : "text-zinc-500 hover:text-zinc-200"
                  }`}
                >
                  {awayRoi.locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                </button>
              )}
            </div>
            <div
              data-testid="extracted-away-score"
              className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-zinc-900 dark:text-white"
            >
              {broadcastState.awayScore || "0"}
            </div>
            <div className="mt-1 flex justify-center gap-1">
              <button
                type="button"
                aria-label="Decrement away score"
                onClick={() => onAdjustNumeric("awayScore", -1)}
                className="rounded border border-zinc-300 dark:border-zinc-800 px-1.5 text-[9.5px] font-mono hover:bg-zinc-200 dark:hover:bg-zinc-800"
              >
                -
              </button>
              <button
                type="button"
                aria-label="Increment away score"
                onClick={() => onAdjustNumeric("awayScore", 1)}
                className="rounded border border-zinc-300 dark:border-zinc-800 px-1.5 text-[9.5px] font-mono hover:bg-zinc-200 dark:hover:bg-zinc-800"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ROI Regions & Binary Previews */}
      <div className="skin-panel rounded-lg border border-zinc-300 dark:border-zinc-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-300 dark:border-zinc-800 px-3 py-2">
          <span className="text-[10.5px] font-semibold text-zinc-800 dark:text-zinc-100">
            {t.roiRegionsTitle}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAddingRoiOpen((v) => !v);
                setNewRoiNameDraft("");
              }}
              className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <Plus className="h-3 w-3 text-zinc-400" />
              <span>{t.addRoi}</span>
            </button>
            <button
              type="button"
              onClick={onRunGeminiRead}
              disabled={aiBusy}
              className="text-[10px] font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:underline disabled:opacity-50"
            >
              {t.readViaGemini}
            </button>
          </div>
        </div>

        {addingRoiOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newRoiNameDraft.trim()) return;
              onAddCustomRoi(newRoiNameDraft);
              setAddingRoiOpen(false);
              setNewRoiNameDraft("");
            }}
            className="flex items-center gap-2 border-b border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 px-3 py-2"
          >
            <input
              type="text"
              autoFocus
              maxLength={32}
              value={newRoiNameDraft}
              onChange={(e) => setNewRoiNameDraft(e.target.value)}
              placeholder={t.addRoiPlaceholder}
              className="flex-1 min-w-0 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[11px] text-zinc-900 dark:text-white focus:border-zinc-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-zinc-800 dark:bg-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-white dark:text-zinc-950 hover:bg-zinc-700 dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              {t.confirmAddRoi}
            </button>
          </form>
        )}

        <div className="divide-y divide-zinc-300 dark:divide-zinc-800">
          {rois.map((roi) => {
            const res = results[roi.id];
            const isSelected = roi.id === selectedRoiId;
            const isEditing = editingRoiId === roi.id;
            const isOverriding = overridingField === roi.id;
            const displayName = getRoiDisplayName(roi.id);
            const outKey = getOutputKeyForRoi(roi.id);
            const committedVal =
              broadcastState.roiValues?.[outKey] ||
              ((STANDARD_FIELD_KEYS as readonly string[]).includes(roi.id)
                ? String(broadcastState[roi.id as (typeof STANDARD_FIELD_KEYS)[number]] || "")
                : "");

            return (
              <div
                key={roi.id}
                className={`flex items-center justify-between gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 transition-colors ${
                  isSelected
                    ? "bg-zinc-500/12"
                    : "hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <button
                    type="button"
                    aria-label={`Toggle ${displayName}`}
                    onClick={() => onUpdateRoi(roi.id, { enabled: !roi.enabled })}
                    className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0"
                  >
                    {roi.enabled ? (
                      <Eye className="h-3.5 w-3.5 text-zinc-200" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-zinc-600" />
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label={roi.locked ? t.unlockField : t.lockField}
                    title={roi.locked ? t.unlockField : t.lockField}
                    onClick={() => onUpdateRoi(roi.id, { locked: !roi.locked })}
                    className={`shrink-0 ${
                      roi.locked
                        ? "text-zinc-200"
                        : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-200"
                    }`}
                  >
                    {roi.locked ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      <Unlock className="h-3 w-3" />
                    )}
                  </button>

                  <span
                    className="h-2 w-2 rounded-xs shrink-0 opacity-75"
                    style={{ backgroundColor: roi.color }}
                  />

                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          onRenameRoi(roi.id, editingRoiDraft);
                          setEditingRoiId(null);
                        }}
                        className="flex items-center gap-1"
                      >
                        <input
                          type="text"
                          autoFocus
                          maxLength={32}
                          value={editingRoiDraft}
                          onChange={(e) => setEditingRoiDraft(e.target.value)}
                          onBlur={() => {
                            onRenameRoi(roi.id, editingRoiDraft);
                            setEditingRoiId(null);
                          }}
                          className="w-full min-w-0 rounded border border-zinc-400 bg-white dark:bg-zinc-900 px-1.5 py-0.5 text-[11px] font-medium text-zinc-900 dark:text-white focus:outline-none"
                        />
                        <button
                          type="submit"
                          aria-label={`Confirm rename ${displayName}`}
                          className="rounded p-0.5 text-zinc-200 hover:bg-zinc-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectRoi(roi.id)}
                          className="truncate text-left text-[10px] font-medium text-zinc-900 dark:text-zinc-100 hover:text-white"
                        >
                          {displayName}
                        </button>
                        <button
                          type="button"
                          aria-label={`Rename ${displayName}`}
                          onClick={() => {
                            setEditingRoiId(roi.id);
                            setEditingRoiDraft(displayName);
                          }}
                          className="rounded p-0.5 text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0"
                        >
                          <Pencil className="h-2.5 w-2.5" />
                        </button>
                        {rois.length > 1 && (
                          <button
                            type="button"
                            aria-label={`${t.deleteRoi} ${displayName}`}
                            onClick={() => onDeleteRoi(roi.id)}
                            className="rounded p-0.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 shrink-0"
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </div>
                    )}
                    <div className="font-mono text-[9.5px] text-zinc-500 tabular-nums">
                      {res ? `${Math.round(res.confidence * 100)}% · ${res.source}` : "--"}
                      {roi.timeFormat && roi.timeFormat !== "none"
                        ? ` · ${roi.timeFormat}`
                        : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {res?.previewDataUrl ? (
                    <img
                      src={res.previewDataUrl}
                      alt={`${displayName} binary preview`}
                      referrerPolicy="no-referrer"
                      className="h-5 w-11 sm:h-6 sm:w-12 rounded border border-zinc-700 bg-zinc-950 object-contain"
                    />
                  ) : (
                    <div className="h-5 w-11 sm:h-6 sm:w-12 rounded border border-zinc-300 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950" />
                  )}

                  {isOverriding ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onManualOverride(roi.id, overrideDraft);
                        setOverridingField(null);
                      }}
                    >
                      <input
                        type="text"
                        autoFocus
                        maxLength={16}
                        value={overrideDraft}
                        onChange={(e) => setOverrideDraft(e.target.value)}
                        onBlur={() => {
                          onManualOverride(roi.id, overrideDraft);
                          setOverridingField(null);
                        }}
                        className="w-16 rounded border border-zinc-400 bg-white dark:bg-zinc-950 px-1.5 py-0.5 text-right font-mono text-[10px] font-bold text-zinc-900 dark:text-white"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      title={t.editFieldValue}
                      onClick={() => {
                        setOverridingField(roi.id);
                        setOverrideDraft(committedVal || res?.cleanText || "");
                      }}
                      className="min-w-[3.6ch] sm:min-w-[4.5ch] rounded px-1 py-0.5 text-right font-mono text-[10.5px] sm:text-[11px] font-bold tabular-nums text-zinc-900 dark:text-white hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                    >
                      {roi.enabled ? (roi.locked ? committedVal || "--" : res?.cleanText || committedVal || "--") : "OFF"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected ROI Calibration */}
      {selectedRoi && (
        <div className="skin-panel rounded-lg border border-zinc-300 dark:border-zinc-800 p-2.5 sm:p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2 w-2 rounded-xs shrink-0"
                style={{ backgroundColor: selectedRoi.color }}
              />
              <span className="truncate text-[10.5px] font-semibold text-zinc-900 dark:text-zinc-100">
                {t.calibrate} {getRoiDisplayName(selectedRoi.id)}
              </span>
            </div>
            <span className="font-mono text-[9.5px] text-zinc-500 tabular-nums shrink-0">
              {Math.round(selectedRoi.x)}%, {Math.round(selectedRoi.y)}% ·{" "}
              {Math.round(selectedRoi.w)}×{Math.round(selectedRoi.h)}%
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="clock-time-format-select"
                className="block text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400"
              >
                {t.clockFormatLabel}
              </label>
              {results[selectedRoi.id]?.detectedTimeFormat && (
                <span className="font-mono text-[10px] font-semibold text-zinc-300">
                  {t.detectedClockFormatLabel}: {results[selectedRoi.id]?.detectedTimeFormat}
                </span>
              )}
            </div>
            <select
              id="clock-time-format-select"
              data-testid="clock-time-format-select"
              aria-label={t.clockFormatLabel}
              value={selectedRoi.timeFormat || "none"}
              onChange={(e) => {
                const fmt = e.target.value as ClockTimeFormat;
                onUpdateRoi(selectedRoi.id, {
                  timeFormat: fmt,
                  autoTimeFormat:
                    fmt === "auto"
                      ? true
                      : fmt === "none"
                      ? false
                      : selectedRoi.autoTimeFormat ?? true,
                  allowColon: fmt !== "none",
                  allowDecimal: fmt === "auto" || fmt.includes("."),
                });
              }}
              className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-800 dark:text-zinc-200"
            >
              <option value="none">{t.clockFormatNone}</option>
              <option value="auto">{t.clockFormatAuto}</option>
              <option value="s.f">s.f (5.4)</option>
              <option value="s.ff">s.ff (5.42)</option>
              <option value="ss.f">ss.f (14.8)</option>
              <option value="ss.ff">ss.ff (14.85)</option>
              <option value="mm:ss">mm:ss (04:28)</option>
              <option value="mm:ss.ff">mm:ss.ff (01:12.45)</option>
              <option value="mm:ss:ff">mm:ss:ff (02:15:48)</option>
              <option value="hh:mm:ss.ff">hh:mm:ss.ff (01:24:15.32)</option>
              <option value="hh:mm:ss">hh:mm:ss (01:24:15)</option>
            </select>
            {(selectedRoi.timeFormat || "none") !== "none" && (
              <label className="inline-flex items-center gap-1.5 pt-0.5 cursor-pointer text-[10.5px] text-zinc-600 dark:text-zinc-300">
                <input
                  type="checkbox"
                  data-testid="auto-time-format-checkbox"
                  checked={selectedRoi.timeFormat === "auto" || Boolean(selectedRoi.autoTimeFormat)}
                  onChange={(e) =>
                    onUpdateRoi(selectedRoi.id, {
                      autoTimeFormat: e.target.checked,
                      allowColon: true,
                      allowDecimal: true,
                    })
                  }
                  className="h-3 w-3 accent-zinc-400"
                />
                <span>{t.autoClockFormatLabel}</span>
              </label>
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
              {t.ledChannelIsolation}
            </label>
            <select
              value={selectedRoi.channel}
              onChange={(e) =>
                onUpdateRoi(selectedRoi.id, {
                  channel: e.target.value as ChannelIsolation,
                })
              }
              className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 text-[11px] text-zinc-800 dark:text-zinc-200"
            >
              <option value="luminance">Auto Luminance</option>
              <option value="red">Red LED Boost</option>
              <option value="amber">Amber / Yellow LED</option>
              <option value="green">Green LED Boost</option>
              <option value="inverted">Inverted (Dark LCD)</option>
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-medium text-zinc-500 dark:text-zinc-400">
                {t.binarizationThreshold}
              </span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={selectedRoi.autoThreshold}
                  onChange={(e) =>
                    onUpdateRoi(selectedRoi.id, { autoThreshold: e.target.checked })
                  }
                  className="h-3 w-3 accent-zinc-400"
                />
                <span>Auto (Otsu)</span>
              </label>
            </div>
            <input
              type="range"
              min={20}
              max={235}
              disabled={selectedRoi.autoThreshold}
              value={selectedRoi.threshold}
              onChange={(e) =>
                onUpdateRoi(selectedRoi.id, { threshold: Number(e.target.value) })
              }
              className="w-full accent-zinc-300 disabled:opacity-40"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
              {t.bridgeLedDots}
            </span>
            <div className="flex items-center gap-1 rounded-md bg-zinc-200 dark:bg-zinc-800 p-0.5">
              {[0, 1, 2, 3].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdateRoi(selectedRoi.id, { dilate: d })}
                  className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                    selectedRoi.dilate === d
                      ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-sm"
                      : "text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  {d}px
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
