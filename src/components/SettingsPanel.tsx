import { useRef, useState } from "react";
import {
  Box,
  Check,
  Copy,
  Download,
  FolderCheck,
  KeyRound,
  Layers,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  AppLang,
  AppLicenseInfo,
  AppSkin,
  CustomSkinColors,
  VenueProfile,
} from "../types";
import { I18N, LANGUAGE_OPTIONS } from "../lib/i18n";
import { CUSTOM_SKIN_SWATCHES, DEFAULT_CUSTOM_SKIN } from "../lib/skinUtils";
import {
  loadPagePanelOrder,
  reorderPanelList,
  savePagePanelOrder,
} from "../lib/panelLayout";
import { DraggablePanel } from "./DraggablePanel";

interface SettingsPanelProps {
  lang: AppLang;
  onChangeLang: (lang: AppLang) => void;
  darkMode: boolean;
  onToggleDarkMode: (dark: boolean) => void;
  skin: AppSkin;
  onChangeSkin: (skin: AppSkin) => void;
  customSkin: CustomSkinColors;
  onChangeCustomSkin: (colors: CustomSkinColors) => void;
  sessionId: string;
  onChangeSessionId: (id: string) => void;
  stabilityFrames: number;
  onChangeStabilityFrames: (n: number) => void;
  scanHz: 2 | 5 | 10;
  onChangeScanHz: (hz: 2 | 5 | 10) => void;
  profiles: VenueProfile[];
  onSaveProfile: (name: string) => void;
  onLoadProfile: (profileId: string) => void;
  onDeleteProfile: (profileId: string) => void;
  onImportProfiles: (rawJson: string) => number;
  licenseInfo: AppLicenseInfo;
  onOpenActivation?: () => void;
}

export function SettingsPanel({
  lang,
  onChangeLang,
  darkMode,
  onToggleDarkMode,
  skin,
  onChangeSkin,
  customSkin,
  onChangeCustomSkin,
  sessionId,
  onChangeSessionId,
  stabilityFrames,
  onChangeStabilityFrames,
  scanHz,
  onChangeScanHz,
  profiles,
  onSaveProfile,
  onLoadProfile,
  onDeleteProfile,
  onImportProfiles,
  licenseInfo,
  onOpenActivation,
}: SettingsPanelProps) {
  const t = I18N[lang];
  const [profileName, setProfileName] = useState("");
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [panelOrder, setPanelOrder] = useState<string[]>(() =>
    loadPagePanelOrder("settings")
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const handleDropPanel = (targetId: string) => {
    if (!draggingId || draggingId === targetId) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    const next = reorderPanelList(panelOrder, draggingId, targetId);
    setPanelOrder(next);
    savePagePanelOrder("settings", next);
    setDraggingId(null);
    setDragOverId(null);
  };

  const isTrialStatus = licenseInfo.status === "trial";
  const isErrorStatus =
    licenseInfo.status === "expired" ||
    licenseInfo.status === "activation_required" ||
    licenseInfo.status === "clock_tampered" ||
    licenseInfo.status === "tampered";

  const statusLabel =
    licenseInfo.status === "trial"
      ? typeof licenseInfo.daysLeft === "number"
        ? `Trial (${licenseInfo.daysLeft}d)`
        : "Trial"
      : licenseInfo.status === "licensed"
      ? "Licensed"
      : licenseInfo.status === "full"
      ? "Active"
      : licenseInfo.status === "expired"
      ? "Expired"
      : licenseInfo.status === "activation_required"
      ? "Activation Required"
      : "Verification Error";

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = profileName.trim();
    if (!cleaned) return;
    onSaveProfile(cleaned);
    setProfileName("");
    setProfileFeedback(`Saved "${cleaned}"`);
    setTimeout(() => setProfileFeedback(null), 2200);
  };

  const handleExportProfiles = () => {
    const blob = new Blob([JSON.stringify(profiles, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "keyscoreocr-venue-profiles.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const skinChoices: {
    id: AppSkin;
    label: string;
    icon: typeof Layers;
    previewBg: string;
    previewAccent: string;
  }[] = [
    {
      id: "3d",
      label: t.skin3d,
      icon: Box,
      previewBg: "#18181b",
      previewAccent: "#e4e4e7",
    },
    {
      id: "default",
      label: t.skinDefault,
      icon: Layers,
      previewBg: darkMode ? "#0b0b0d" : "#f4f4f5",
      previewAccent: "#a1a1aa",
    },
    {
      id: "light_gray",
      label: t.skinLightGray,
      icon: Sun,
      previewBg: "#e4e4e7",
      previewAccent: "#27272a",
    },
    {
      id: "custom",
      label: t.skinCustom,
      icon: Palette,
      previewBg: customSkin.bg,
      previewAccent: customSkin.accent,
    },
  ];

  return (
    <div
      data-testid="settings-panels-container"
      className="mx-auto max-w-[1160px] flex flex-col gap-3.5 sm:gap-4 p-3 sm:p-5"
    >
      {/* License & Trial Information */}
      <DraggablePanel
        panelId="license"
        title={t.licenseSectionTitle}
        draggingId={draggingId}
        dragOverId={dragOverId}
        onDragStartPanel={setDraggingId}
        onDragOverPanel={setDragOverId}
        onDropPanel={handleDropPanel}
        onDragEndPanel={() => {
          setDraggingId(null);
          setDragOverId(null);
        }}
        style={{ order: panelOrder.indexOf("license") }}
        className="skin-panel rounded-lg border border-zinc-300 dark:border-zinc-800 overflow-hidden"
      >
      <section
        data-testid="settings-license-card"
        className="p-3 sm:p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 shrink-0">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100">
                {t.licenseSectionTitle}
              </h2>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                {t.licenseSectionDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="license-status-badge"
              className={`rounded-md border px-2 py-0.5 text-[9.5px] font-semibold ${
                isErrorStatus
                  ? "border-zinc-500/50 bg-zinc-800 text-zinc-200"
                  : isTrialStatus
                  ? "border-zinc-500/40 bg-zinc-500/15 text-zinc-300"
                  : "border-zinc-400/40 bg-zinc-200/10 text-zinc-200"
              }`}
            >
              {statusLabel}
            </span>
            {onOpenActivation && (
              <button
                type="button"
                onClick={onOpenActivation}
                className="skin-accent-bg inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <KeyRound className="h-3 w-3" />
                <span>{t.activateLicenseBtn}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 border-t border-zinc-300 dark:border-zinc-800 pt-3">
          <div className="skin-subpanel rounded-md border border-zinc-300 dark:border-zinc-800 p-2.5">
            <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {t.licenseAppEdition}
            </div>
            <div
              data-testid="license-edition-name"
              className="mt-0.5 text-xs font-semibold text-zinc-900 dark:text-white"
            >
              {licenseInfo.editionName}
            </div>
          </div>

          <div className="skin-subpanel rounded-md border border-zinc-300 dark:border-zinc-800 p-2.5">
            <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {t.licensePlanLabel}
            </div>
            <div
              data-testid="license-plan-label"
              className="mt-0.5 text-xs font-semibold text-zinc-900 dark:text-white"
            >
              {licenseInfo.planLabel}
            </div>
          </div>

          <div className="skin-subpanel rounded-md border border-zinc-300 dark:border-zinc-800 p-2.5">
            <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {t.licenseDaysLeftLabel}
            </div>
            <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-white">
              {typeof licenseInfo.daysLeft === "number"
                ? `${licenseInfo.daysLeft}d${
                    licenseInfo.expiresAt
                      ? ` · ${new Date(licenseInfo.expiresAt).toLocaleDateString()}`
                      : ""
                  }`
                : licenseInfo.expiresAt
                ? new Date(licenseInfo.expiresAt).toLocaleDateString()
                : t.licenseUnlimited}
            </div>
          </div>

          <div className="skin-subpanel rounded-md border border-zinc-300 dark:border-zinc-800 p-2.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              <span>{t.licenseMachineIdLabel}</span>
              {licenseInfo.machineId && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(licenseInfo.machineId || "").catch(() => {});
                    setCopiedId(true);
                    setTimeout(() => setCopiedId(false), 1600);
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-300 hover:underline"
                >
                  {copiedId ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedId ? t.copied : t.copyMachineId}</span>
                </button>
              )}
            </div>
            <div className="mt-0.5 truncate font-mono text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
              {licenseInfo.machineId || "Web Studio"}
            </div>
          </div>
        </div>
      </section>
      </DraggablePanel>

      <DraggablePanel
        panelId="general"
        title={t.generalSettings}
        draggingId={draggingId}
        dragOverId={dragOverId}
        onDragStartPanel={setDraggingId}
        onDragOverPanel={setDragOverId}
        onDropPanel={handleDropPanel}
        onDragEndPanel={() => {
          setDraggingId(null);
          setDragOverId(null);
        }}
        style={{ order: panelOrder.indexOf("general") }}
        className="skin-panel rounded-lg border border-zinc-300 dark:border-zinc-800 overflow-hidden"
      >
      <section className="p-3 sm:p-4 space-y-3 sm:space-y-4">
        <div>
          <h2 className="text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100">
            {t.generalSettings}
          </h2>
          <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
            {t.generalSettingsDesc}
          </p>
        </div>

        <div className="divide-y divide-zinc-300 dark:divide-zinc-800 border-t border-zinc-300 dark:border-zinc-800">
          {/* Language Dropdown */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <div>
              <label
                htmlFor="interface-language-select"
                className="text-[11px] font-medium text-zinc-900 dark:text-zinc-100"
              >
                {t.interfaceLanguage}
              </label>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                {t.interfaceLanguageDesc}
              </div>
            </div>
            <select
              id="interface-language-select"
              data-testid="language-select"
              aria-label={t.interfaceLanguage}
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as AppLang)}
              className="skin-subpanel min-w-[200px] rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[10px] font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-zinc-400"
            >
              {LANGUAGE_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          {/* Studio Skin Selector */}
          <div className="space-y-2 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
                  {t.skinStyleLabel}
                </div>
                <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  {t.skinStyleDesc}
                </div>
              </div>

              {(skin === "default" || skin === "3d") && (
                <div className="flex items-center gap-1 rounded-md bg-zinc-200 dark:bg-zinc-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => onToggleDarkMode(true)}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      darkMode
                        ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-sm"
                        : "text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    <Moon className="h-3 w-3" />
                    <span>Dark</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleDarkMode(false)}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      !darkMode
                        ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-sm"
                        : "text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    <Sun className="h-3 w-3" />
                    <span>Light</span>
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {skinChoices.map((choice) => {
                const Icon = choice.icon;
                const active = skin === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    data-testid={`skin-option-${choice.id}`}
                    aria-pressed={active}
                    onClick={() => onChangeSkin(choice.id)}
                    className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-[11px] font-medium transition-colors ${
                      active
                        ? "border-zinc-400 bg-zinc-500/15 text-zinc-900 dark:text-white ring-1 ring-zinc-400/40"
                        : "skin-subpanel border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-500"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Icon className="h-3 w-3 shrink-0" />
                      <span className="truncate">{choice.label}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
                      <span
                        className="h-3 w-3 rounded-full border border-zinc-400/50"
                        style={{ backgroundColor: choice.previewBg }}
                      />
                      <span
                        className="h-3 w-3 rounded-full border border-zinc-400/50"
                        style={{ backgroundColor: choice.previewAccent }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            {skin === "custom" && (
              <div
                data-testid="custom-skin-controls"
                className="skin-subpanel rounded-md border border-zinc-300 dark:border-zinc-700 p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                    {t.customColorsLabel}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CUSTOM_SKIN_SWATCHES.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => onChangeCustomSkin(sw.colors)}
                        className="inline-flex items-center gap-1.5 rounded border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 text-[10.5px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/50 dark:hover:bg-zinc-800"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/30"
                          style={{ backgroundColor: sw.colors.bg }}
                        />
                        <span>{sw.label}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => onChangeCustomSkin(DEFAULT_CUSTOM_SKIN)}
                      className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 text-[10.5px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/50 dark:hover:bg-zinc-800"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{t.resetCustomColors}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <label className="flex items-center justify-between gap-3 rounded border border-zinc-300 dark:border-zinc-700 bg-white/80 dark:bg-zinc-900/70 px-2.5 py-1.5 text-[11px]">
                    <span className="font-medium text-zinc-700 dark:text-zinc-200">
                      {t.customBgColor}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400">
                        {customSkin.bg}
                      </span>
                      <input
                        type="color"
                        aria-label={t.customBgColor}
                        value={customSkin.bg}
                        onChange={(e) =>
                          onChangeCustomSkin({ ...customSkin, bg: e.target.value })
                        }
                        className="h-6 w-8 cursor-pointer rounded border border-zinc-300 dark:border-zinc-600 bg-transparent p-0"
                      />
                    </div>
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded border border-zinc-300 dark:border-zinc-700 bg-white/80 dark:bg-zinc-900/70 px-2.5 py-1.5 text-[11px]">
                    <span className="font-medium text-zinc-700 dark:text-zinc-200">
                      {t.customSurfaceColor}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400">
                        {customSkin.surface}
                      </span>
                      <input
                        type="color"
                        aria-label={t.customSurfaceColor}
                        value={customSkin.surface}
                        onChange={(e) =>
                          onChangeCustomSkin({ ...customSkin, surface: e.target.value })
                        }
                        className="h-6 w-8 cursor-pointer rounded border border-zinc-300 dark:border-zinc-600 bg-transparent p-0"
                      />
                    </div>
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded border border-zinc-300 dark:border-zinc-700 bg-white/80 dark:bg-zinc-900/70 px-2.5 py-1.5 text-[11px]">
                    <span className="font-medium text-zinc-700 dark:text-zinc-200">
                      {t.customAccentColor}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400">
                        {customSkin.accent}
                      </span>
                      <input
                        type="color"
                        aria-label={t.customAccentColor}
                        value={customSkin.accent}
                        onChange={(e) =>
                          onChangeCustomSkin({ ...customSkin, accent: e.target.value })
                        }
                        className="h-6 w-8 cursor-pointer rounded border border-zinc-300 dark:border-zinc-600 bg-transparent p-0"
                      />
                    </div>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Scan Rate Frequency */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <div>
              <div className="text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
                {t.scanRateSettingsTitle}
              </div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                {t.scanRateSettingsDesc}
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-md bg-zinc-200 dark:bg-zinc-800 p-0.5">
              {([2, 5, 10] as const).map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => onChangeScanHz(hz)}
                  className={`rounded px-2.5 py-1 font-mono text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    scanHz === hz
                      ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-sm"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  {hz} Hz
                </button>
              ))}
            </div>
          </div>

          {/* Stability Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <div>
              <div className="text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
                {t.stabilityFilter}
              </div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                {t.stabilityFilterDesc}
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-md bg-zinc-200 dark:bg-zinc-800 p-0.5">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onChangeStabilityFrames(n)}
                  className={`rounded px-2.5 py-1 font-mono text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    stabilityFrames === n
                      ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-sm"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  }`}
                >
                  {n}× {t.framesUnit}
                </button>
              ))}
            </div>
          </div>

          {/* Output Session ID */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5">
            <div>
              <div className="text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
                {t.outputSessionId}
              </div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                {t.outputSessionIdDesc}
              </div>
            </div>
            <input
              type="text"
              value={sessionId}
              onChange={(e) =>
                onChangeSessionId(
                  e.target.value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "live"
                )
              }
              className="skin-subpanel w-full sm:w-36 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 font-mono text-[10px] text-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>
      </section>
      </DraggablePanel>

      {/* Venue & Scoreboard ROI Profiles */}
      <DraggablePanel
        panelId="profiles"
        title={t.venueProfilesTitle}
        draggingId={draggingId}
        dragOverId={dragOverId}
        onDragStartPanel={setDraggingId}
        onDragOverPanel={setDragOverId}
        onDropPanel={handleDropPanel}
        onDragEndPanel={() => {
          setDraggingId(null);
          setDragOverId(null);
        }}
        style={{ order: panelOrder.indexOf("profiles") }}
        className="skin-panel rounded-lg border border-zinc-300 dark:border-zinc-800 overflow-hidden"
      >
      <section className="p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100">
              {t.venueProfilesTitle}
            </h2>
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
              {t.venueProfilesDesc}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={profiles.length === 0}
              onClick={handleExportProfiles}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 whitespace-nowrap"
            >
              <Download className="h-3 w-3" />
              <span>{t.exportProfiles}</span>
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <Upload className="h-3 w-3" />
              <span>{t.importProfiles}</span>
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                file.text().then((txt) => {
                  const count = onImportProfiles(txt);
                  setProfileFeedback(
                    count > 0 ? `Imported ${count} profile(s)` : "No valid profiles found"
                  );
                  setTimeout(() => setProfileFeedback(null), 2500);
                });
                e.target.value = "";
              }}
            />
          </div>
        </div>

        <form onSubmit={handleSave} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            maxLength={40}
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            placeholder={t.profileNamePlaceholder}
            className="skin-subpanel min-w-0 flex-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1.5 text-[11px] text-zinc-900 dark:text-zinc-100"
          />
          <button
            type="submit"
            disabled={!profileName.trim()}
            className="skin-accent-bg inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-[11px] font-semibold hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3 w-3" />
            <span>{t.saveProfile}</span>
          </button>
        </form>

        {profileFeedback && (
          <div className="text-[11px] font-medium text-zinc-300">
            {profileFeedback}
          </div>
        )}

        {profiles.length === 0 ? (
          <div className="rounded-md border border-dashed border-zinc-300 dark:border-zinc-800 py-5 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
            {t.noProfilesYet}
          </div>
        ) : (
          <div className="divide-y divide-zinc-300 dark:divide-zinc-800 border-t border-zinc-300 dark:border-zinc-800">
            {profiles.map((prof) => (
              <div
                key={prof.id}
                className="flex flex-wrap items-center justify-between gap-2.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {prof.name}
                  </div>
                  <div className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {prof.sport} · {prof.rois.length} ROIs ·{" "}
                    {new Date(prof.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadProfile(prof.id);
                      setProfileFeedback(`Loaded "${prof.name}"`);
                      setTimeout(() => setProfileFeedback(null), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <FolderCheck className="h-3 w-3 text-zinc-400" />
                    <span>{t.loadProfile}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${prof.name}`}
                    onClick={() => onDeleteProfile(prof.id)}
                    className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      </DraggablePanel>
    </div>
  );
}
