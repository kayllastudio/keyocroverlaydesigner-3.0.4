import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileDown,
  FolderOpen,
  Globe,
  Link2,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Square,
  Trash2,
  Unlink,
} from "lucide-react";
import type { AppLang, BroadcastState, OcrFieldKey, OcrLogEntry, RoiBox } from "../types";
import { I18N } from "../lib/i18n";
import {
  buildLocalOverlayUrl,
  buildNetworkFeedUrl,
  buildOcrLogsCsv,
  buildOutputJson,
  buildOutputTxt,
  buildOutputXml,
  normalizeNetworkPort,
  resolveNetworkHost,
  type NetworkHostMode,
} from "../lib/outputFormatter";
import {
  BROADCAST_INTEGRATIONS,
  buildBroadcastWirePayload,
  getPlatformMeta,
  getPlatformVariant,
  type BroadcastPlatformId,
  type BroadcastTargetOptions,
} from "../lib/broadcastIntegrations";
import {
  loadPagePanelOrder,
  reorderPanelList,
  savePagePanelOrder,
} from "../lib/panelLayout";
import { DraggablePanel } from "./DraggablePanel";

export type ExportFileFormat = "json" | "xml" | "txt";

interface BroadcastTargetView {
  id: string;
  sessionId: string;
  platform: BroadcastPlatformId;
  name: string;
  endpoint: string;
  enabled: boolean;
  options: BroadcastTargetOptions;
  status: "idle" | "connected" | "error";
  sentCount: number;
  lastSentAt: number | null;
  lastError: string | null;
  lastPayloadPreview: string;
}

const TARGETS_STORAGE_KEY = "keyscoreocr_broadcast_targets_v1";
const HOST_MODE_STORAGE_KEY = "keyscoreocr_network_host_mode";

interface NetworkStatusResponse {
  running: boolean;
  port: number;
  allowLan: boolean;
  bindHost: string;
  sessionId: string;
  lanIps: string[];
  error: string | null;
}

interface ObsFeedsPanelProps {
  lang: AppLang;
  state: BroadcastState;
  rois: RoiBox[];
  customRoiNames?: Partial<Record<OcrFieldKey, string>>;
  logs: OcrLogEntry[];
  stabilityFrames: number;
  onClearLogs: () => void;
  outputFormat: ExportFileFormat;
  onChangeOutputFormat: (fmt: ExportFileFormat) => void;
  outputField: string;
  onChangeOutputField: (field: string) => void;
  linkedFileName: string | null;
  linkedTargetType: "file" | "folder" | null;
  canLinkLocalFile: boolean;
  canLinkLocalFolder: boolean;
  onLinkLocalFile: (fmt: ExportFileFormat, field: string) => void;
  onLinkLocalFolder: (fmt: ExportFileFormat, field: string) => void;
  onUnlinkLocalFile: () => void;
  hostMode?: NetworkHostMode;
  onChangeHostMode?: (mode: NetworkHostMode) => void;
  onNetworkStatusChange?: (status: {
    running: boolean;
    port: number;
    allowLan: boolean;
    lanIps: string[];
  }) => void;
}

export function ObsFeedsPanel({
  lang,
  state,
  rois,
  customRoiNames,
  logs,
  stabilityFrames,
  onClearLogs,
  outputFormat,
  onChangeOutputFormat,
  outputField,
  onChangeOutputField,
  linkedFileName,
  linkedTargetType,
  canLinkLocalFile,
  canLinkLocalFolder,
  onLinkLocalFile,
  onLinkLocalFolder,
  onUnlinkLocalFile,
  hostMode: propHostMode,
  onChangeHostMode: propOnChangeHostMode,
  onNetworkStatusChange,
}: ObsFeedsPanelProps) {
  const t = I18N[lang];
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [netStatus, setNetStatus] = useState<NetworkStatusResponse>({
    running: true,
    port: 1024,
    allowLan: true,
    bindHost: "0.0.0.0",
    sessionId: state.sessionId,
    lanIps: [],
    error: null,
  });
  const [portInput, setPortInput] = useState("1024");
  const [netBusy, setNetBusy] = useState(false);
  const [localHostMode, setLocalHostMode] = useState<NetworkHostMode>(() => {
    try {
      const saved = localStorage.getItem(HOST_MODE_STORAGE_KEY);
      return saved === "keyscore.local" ? "keyscore.local" : "ip";
    } catch {
      return "ip";
    }
  });
  const hostMode = propHostMode ?? localHostMode;

  const [panelOrder, setPanelOrder] = useState<string[]>(() =>
    loadPagePanelOrder("feeds")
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
    savePagePanelOrder("feeds", next);
    setDraggingId(null);
    setDragOverId(null);
  };

  const handleChangeHostMode = (mode: NetworkHostMode) => {
    setLocalHostMode(mode);
    propOnChangeHostMode?.(mode);
    try {
      localStorage.setItem(HOST_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  // Broadcast CG & Switcher Integrations state (vMix, OBS Studio + 15 CG/switcher platforms)
  const [selectedPlatform, setSelectedPlatform] = useState<BroadcastPlatformId>("vmix");
  const [selectedVariant, setSelectedVariant] = useState<string>(
    getPlatformMeta("vmix").variants[0].id
  );
  const [endpointInput, setEndpointInput] = useState<string>(
    getPlatformMeta("vmix").variants[0].defaultEndpoint
  );
  const [targetNameInput, setTargetNameInput] = useState<string>("");
  const [classxContent, setClassxContent] = useState<string>("scoreboard");
  const [xpressionWidth, setXpressionWidth] = useState<number>(0);
  const [includeTeamNames, setIncludeTeamNames] = useState<boolean>(false);
  const [sendEverySecond, setSendEverySecond] = useState<boolean>(false);
  const [targets, setTargets] = useState<BroadcastTargetView[]>([]);
  const [targetBusy, setTargetBusy] = useState<boolean>(false);
  const [targetNotice, setTargetNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const availableFieldOptions = useMemo(() => {
    const keys = Object.keys(state.roiValues || {});
    if (keys.length > 0) {
      return keys.map((k) => {
        const roi = rois.find((r) => r.id === k);
        const label =
          customRoiNames?.[k]?.trim() ||
          (roi ? (lang === "id" ? roi.labelId : roi.label) : null) ||
          t.fields[k as keyof typeof t.fields] ||
          k;
        return { key: k, label };
      });
    }
    return rois.map((r) => ({
      key: r.id,
      label: customRoiNames?.[r.id]?.trim() || (lang === "id" ? r.labelId : r.label),
    }));
  }, [state.roiValues, rois, customRoiNames, lang, t.fields]);

  const applyNetStatusUpdate = useCallback(
    (data: NetworkStatusResponse) => {
      setNetStatus(data);
      setPortInput(String(data.port || 1024));
      onNetworkStatusChange?.({
        running: Boolean(data.running),
        port: Number(data.port) || 1024,
        allowLan: Boolean(data.allowLan),
        lanIps: Array.isArray(data.lanIps) ? data.lanIps : [],
      });
    },
    [onNetworkStatusChange]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/network/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: NetworkStatusResponse | null) => {
        if (!active || !data) return;
        applyNetStatusUpdate(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applyNetStatusUpdate]);

  const handleNetworkStart = async () => {
    setNetBusy(true);
    try {
      const parsedPort = Number(portInput);
      const res = await fetch("/api/network/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          port: Number.isFinite(parsedPort) ? parsedPort : 1024,
          allowLan: netStatus.allowLan,
          sessionId: state.sessionId,
        }),
      });
      const data = (await res.json()) as NetworkStatusResponse;
      applyNetStatusUpdate(data);
    } catch {
      setNetStatus((prev) => ({
        ...prev,
        error: "Failed to start network output server.",
      }));
    } finally {
      setNetBusy(false);
    }
  };

  const handleNetworkStop = async () => {
    setNetBusy(true);
    try {
      const res = await fetch("/api/network/stop", { method: "POST" });
      const data = (await res.json()) as NetworkStatusResponse;
      applyNetStatusUpdate(data);
    } catch {
      setNetStatus((prev) => ({
        ...prev,
        error: "Failed to stop network output server.",
      }));
    } finally {
      setNetBusy(false);
    }
  };

  const handleToggleAllowLan = async () => {
    setNetBusy(true);
    try {
      const parsedPort = Number(portInput);
      const res = await fetch("/api/network/allow-lan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allowLan: !netStatus.allowLan,
          port: Number.isFinite(parsedPort) ? parsedPort : netStatus.port,
          sessionId: state.sessionId,
        }),
      });
      const data = (await res.json()) as NetworkStatusResponse;
      applyNetStatusUpdate(data);
    } catch {
      setNetStatus((prev) => ({
        ...prev,
        error: "Failed to update network binding.",
      }));
    } finally {
      setNetBusy(false);
    }
  };

  const persistTargetsLocal = useCallback((list: BroadcastTargetView[]) => {
    try {
      const compact = list.map((item) => ({
        id: item.id,
        sessionId: item.sessionId,
        platform: item.platform,
        name: item.name,
        endpoint: item.endpoint,
        enabled: item.enabled,
        options: item.options,
      }));
      localStorage.setItem(TARGETS_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    const syncOutputs = async () => {
      try {
        const res = await fetch(
          `/api/outputs?sessionId=${encodeURIComponent(state.sessionId)}`
        );
        const data = (res.ok ? await res.json() : null) as {
          targets?: BroadcastTargetView[];
        } | null;
        if (!active) return;
        const serverTargets = data?.targets || [];
        if (serverTargets.length > 0) {
          setTargets(serverTargets);
          persistTargetsLocal(serverTargets);
          return;
        }
        // Rehydrate locally saved targets into server if server restarted cleanly
        const rawSaved = localStorage.getItem(TARGETS_STORAGE_KEY);
        if (!rawSaved) {
          setTargets([]);
          return;
        }
        const savedList = JSON.parse(rawSaved) as Array<{
          id: string;
          sessionId: string;
          platform: BroadcastPlatformId;
          name: string;
          endpoint: string;
          enabled: boolean;
          options: BroadcastTargetOptions;
        }>;
        const filtered = savedList.filter(
          (item) => item.sessionId === state.sessionId
        );
        for (const item of filtered) {
          await fetch("/api/outputs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item),
          }).catch(() => {});
        }
        const refreshed = await fetch(
          `/api/outputs?sessionId=${encodeURIComponent(state.sessionId)}`
        );
        const refreshedData = (refreshed.ok ? await refreshed.json() : null) as {
          targets?: BroadcastTargetView[];
        } | null;
        if (active && refreshedData?.targets) {
          setTargets(refreshedData.targets);
        }
      } catch {
        // ignore network polling error
      }
    };
    void syncOutputs();
    return () => {
      active = false;
    };
  }, [state.sessionId, persistTargetsLocal]);

  const activePlatformMeta = useMemo(
    () => getPlatformMeta(selectedPlatform),
    [selectedPlatform]
  );
  const activePlatformVariant = useMemo(
    () => getPlatformVariant(selectedPlatform, selectedVariant),
    [selectedPlatform, selectedVariant]
  );

  const wirePayload = useMemo(
    () =>
      buildBroadcastWirePayload(selectedPlatform, state, endpointInput, {
        variant: activePlatformVariant.id,
        fileFormat: outputFormat,
        outputField,
        classxContent,
        xpressionWidth,
        includeTeamNames,
        sendEverySecond,
      }),
    [
      selectedPlatform,
      state,
      endpointInput,
      activePlatformVariant.id,
      outputFormat,
      outputField,
      classxContent,
      xpressionWidth,
      includeTeamNames,
      sendEverySecond,
    ]
  );

  const handleSelectPlatform = (id: BroadcastPlatformId) => {
    const meta = getPlatformMeta(id);
    const firstVar = meta.variants[0];
    setSelectedPlatform(id);
    setSelectedVariant(firstVar.id);
    setEndpointInput(firstVar.defaultEndpoint);
    setTargetNameInput("");
    setTargetNotice(null);
  };

  const handleSelectVariant = (variantId: string) => {
    const v = getPlatformVariant(selectedPlatform, variantId);
    setSelectedVariant(v.id);
    setEndpointInput(v.defaultEndpoint);
    setTargetNotice(null);
  };

  const handleAddTarget = async () => {
    setTargetBusy(true);
    setTargetNotice(null);
    try {
      const res = await fetch("/api/outputs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: state.sessionId,
          platform: selectedPlatform,
          name: targetNameInput.trim() || `${activePlatformMeta.name}`,
          endpoint: endpointInput.trim(),
          enabled: true,
          options: {
            variant: activePlatformVariant.id,
            classxContent,
            xpressionWidth,
            includeTeamNames,
            sendEverySecond,
          },
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        targets?: BroadcastTargetView[];
      };
      if (!data.ok) {
        setTargetNotice({
          ok: false,
          text: data.error || "Invalid output configuration.",
        });
        return;
      }
      const nextList = data.targets || [];
      setTargets(nextList);
      persistTargetsLocal(nextList);
      setTargetNameInput("");
      setTargetNotice({
        ok: true,
        text:
          lang === "id"
            ? `${activePlatformMeta.name} ditambahkan dan aktif mengirim pembaruan.`
            : `${activePlatformMeta.name} added and actively streaming updates.`,
      });
    } catch {
      setTargetNotice({
        ok: false,
        text: "Failed to save broadcast target.",
      });
    } finally {
      setTargetBusy(false);
    }
  };

  const handleToggleTarget = async (target: BroadcastTargetView) => {
    setTargetBusy(true);
    try {
      const res = await fetch("/api/outputs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: target.id,
          sessionId: target.sessionId,
          platform: target.platform,
          name: target.name,
          endpoint: target.endpoint,
          enabled: !target.enabled,
          options: target.options,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        targets?: BroadcastTargetView[];
      };
      if (data.ok && data.targets) {
        setTargets(data.targets);
        persistTargetsLocal(data.targets);
      }
    } finally {
      setTargetBusy(false);
    }
  };

  const handleTestTarget = async (target: BroadcastTargetView) => {
    setTargetBusy(true);
    setTargetNotice(null);
    try {
      const res = await fetch(`/api/outputs/${encodeURIComponent(target.id)}/test`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        targets?: BroadcastTargetView[];
      };
      if (data.targets) {
        setTargets(data.targets);
        persistTargetsLocal(data.targets);
      }
      setTargetNotice({
        ok: data.ok,
        text: data.ok
          ? lang === "id"
            ? `Test kirim ke ${target.name} berhasil.`
            : `Test delivery to ${target.name} succeeded.`
          : `${target.name}: ${data.error || "Delivery failed."}`,
      });
    } catch {
      setTargetNotice({
        ok: false,
        text: `Failed to test ${target.name}.`,
      });
    } finally {
      setTargetBusy(false);
    }
  };

  const handleDeleteTarget = async (id: string) => {
    setTargetBusy(true);
    try {
      const res = await fetch(`/api/outputs/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        ok: boolean;
        targets?: BroadcastTargetView[];
      };
      if (data.targets) {
        setTargets(data.targets);
        persistTargetsLocal(data.targets);
      }
    } finally {
      setTargetBusy(false);
    }
  };

  const downloadWirecastTxtFiles = () => {
    const files = wirePayload.multipleTxtFiles || {};
    Object.entries(files).forEach(([fname, val], idx) => {
      setTimeout(() => {
        const blob = new Blob([val], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fname;
        a.click();
        URL.revokeObjectURL(url);
      }, idx * 80);
    });
  };

  const fieldSlug = outputField && outputField !== "all" ? outputField : "all";
  const suggestedFileName =
    outputField && outputField !== "all"
      ? `${outputField}.${outputFormat}`
      : `scoreboard-${state.sessionId}.${outputFormat}`;

  const activeHost = resolveNetworkHost({
    hostMode,
    allowLan: netStatus.allowLan,
    lanIps: netStatus.lanIps,
  });
  const activePort = normalizeNetworkPort(portInput, netStatus.port || 1024);
  const netXmlUrl = buildNetworkFeedUrl({
    host: activeHost,
    port: activePort,
    field: fieldSlug,
    format: "xml",
    sessionId: state.sessionId,
  });
  const netJsonUrl = buildNetworkFeedUrl({
    host: activeHost,
    port: activePort,
    field: fieldSlug,
    format: "json",
    sessionId: state.sessionId,
  });
  const netTxtUrl = buildNetworkFeedUrl({
    host: activeHost,
    port: activePort,
    field: fieldSlug,
    format: "txt",
    sessionId: state.sessionId,
  });
  const networkFeedUrl = buildNetworkFeedUrl({
    host: activeHost,
    port: activePort,
    field: fieldSlug,
    format: outputFormat,
    sessionId: state.sessionId,
  });
  const localOverlayUrl = buildLocalOverlayUrl({
    host: activeHost,
    port: activePort,
    sessionId: state.sessionId,
  });

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard blocked in some embedded contexts
    }
  };

  const downloadFeedFile = (fmt: ExportFileFormat, field: string = outputField) => {
    const content =
      fmt === "json"
        ? buildOutputJson(state, field)
        : fmt === "xml"
        ? buildOutputXml(state, field)
        : buildOutputTxt(state, field);
    const mime =
      fmt === "json"
        ? "application/json;charset=utf-8"
        : fmt === "xml"
        ? "application/xml;charset=utf-8"
        : "text/plain;charset=utf-8";
    const fileName =
      field && field !== "all"
        ? `${field}.${fmt}`
        : `scoreboard-${state.sessionId}.${fmt}`;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadLogsCsv = () => {
    const csv = buildOcrLogsCsv(logs);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ocr-history-${state.sessionId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resolveFieldLabel = (fieldId: string) => {
    const custom = customRoiNames?.[fieldId]?.trim();
    if (custom) return custom;
    const roi = rois.find((r) => r.id === fieldId);
    if (roi) return lang === "id" ? roi.labelId : roi.label;
    return t.fields[fieldId as keyof typeof t.fields] || fieldId;
  };

  const targetDisplayValue = linkedFileName
    ? linkedTargetType === "folder"
      ? `${linkedFileName}/${suggestedFileName}`
      : linkedFileName
    : suggestedFileName;

  return (
    <div
      data-testid="feeds-panels-container"
      className="mx-auto max-w-[1360px] flex flex-col gap-3.5 sm:gap-4 p-3 sm:p-5"
    >
      {/* Row 1: Unified Broadcast CG & Switcher Integrations (vMix, OBS Studio + 15 Platforms) */}
      <DraggablePanel
        panelId="integrations"
        title="Broadcast CG & Switcher Integrations"
        draggingId={draggingId}
        dragOverId={dragOverId}
        onDragStartPanel={setDraggingId}
        onDragOverPanel={setDragOverId}
        onDropPanel={handleDropPanel}
        onDragEndPanel={() => {
          setDraggingId(null);
          setDragOverId(null);
        }}
        style={{ order: panelOrder.indexOf("integrations") }}
        className="skin-panel rounded-lg border border-zinc-300 dark:border-zinc-800 overflow-hidden"
      >
      <section
        data-testid="broadcast-integrations-section"
        className="p-3 sm:p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Radio className="h-3.5 w-3.5 text-zinc-400" />
              <h2 className="text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100">
                {lang === "id"
                  ? "Broadcast CG & Switcher Integrations"
                  : "Broadcast CG & Switcher Integrations"}
              </h2>
              <span className="rounded border border-zinc-400/30 bg-zinc-500/10 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-zinc-600 dark:text-zinc-300">
                vMix · OBS · {BROADCAST_INTEGRATIONS.length - 2} CG / Switcher
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400">
              {lang === "id"
                ? "Pilih vMix, OBS Studio, atau salah satu platform broadcast CG/switcher di bawah untuk ekspor file, feed HTTP, pratinjau paket wire, dan pengiriman data live."
                : "Select vMix, OBS Studio, or any broadcast CG/switcher platform below for file/HTTP feeds, live wire payload preview, and real-time output streaming."}
            </p>
          </div>
        </div>

        {/* 17 Platform Selector Grid */}
        <div
          role="group"
          aria-label={
            lang === "id" ? "Daftar Platform Broadcast" : "Broadcast Platforms"
          }
          className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
        >
          {BROADCAST_INTEGRATIONS.map((platform) => {
            const isSelected = selectedPlatform === platform.id;
            const activeCount = targets.filter(
              (item) => item.platform === platform.id && item.enabled
            ).length;
            return (
              <button
                key={platform.id}
                type="button"
                aria-pressed={isSelected}
                data-testid={`platform-btn-${platform.id}`}
                onClick={() => handleSelectPlatform(platform.id)}
                className={`flex flex-col items-start gap-0.5 rounded-md border px-2 py-1.5 text-left transition-colors ${
                  isSelected
                    ? "border-zinc-400 bg-zinc-500/20 text-zinc-900 dark:text-white"
                    : "border-zinc-300 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1.5">
                  <span className="truncate text-[10px] font-semibold">
                    {platform.name}
                  </span>
                  {activeCount > 0 && (
                    <span className="rounded bg-zinc-200 dark:bg-zinc-200 px-1.5 py-0.5 font-mono text-[9px] font-bold text-zinc-950">
                      {activeCount}
                    </span>
                  )}
                </div>
                <span className="font-mono text-[9px] font-medium text-zinc-500 dark:text-zinc-400">
                  {platform.protocolBadge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Platform Config + Wire Payload Preview */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-6 rounded-md border border-zinc-300 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                {activePlatformMeta.name}
              </h3>
              <span className="rounded bg-zinc-200 dark:bg-zinc-800 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-zinc-700 dark:text-zinc-300">
                {activePlatformMeta.protocolBadge}
              </span>
            </div>

            <p className="text-[10.5px] text-zinc-600 dark:text-zinc-400">
              {lang === "id"
                ? activePlatformMeta.summaryId
                : activePlatformMeta.summary}
            </p>

            {activePlatformMeta.variants.length > 1 && (
              <label className="block space-y-1">
                <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-400">
                  {lang === "id" ? "Mode Koneksi" : "Protocol Mode"}
                </span>
                <select
                  value={activePlatformVariant.id}
                  onChange={(e) => handleSelectVariant(e.target.value)}
                  className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[10.5px] font-medium text-zinc-900 dark:text-zinc-100"
                >
                  {activePlatformMeta.variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {activePlatformMeta.supportsDirectPush ? (
              <>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-400">
                      {lang === "id" ? "Endpoint / Alamat Tujuan" : "Target Endpoint"}
                    </span>
                    <input
                      type="text"
                      value={endpointInput}
                      onChange={(e) => setEndpointInput(e.target.value)}
                      placeholder={activePlatformVariant.placeholder}
                      className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 font-mono text-[10.5px] text-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-400">
                      {lang === "id" ? "Label (Opsional)" : "Label (Optional)"}
                    </span>
                    <input
                      type="text"
                      value={targetNameInput}
                      onChange={(e) => setTargetNameInput(e.target.value)}
                      placeholder={activePlatformMeta.name}
                      className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[10.5px] text-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                </div>

                {/* Platform-specific tuning controls */}
                {selectedPlatform === "classx" && (
                  <label className="block space-y-1">
                    <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-400">
                      {lang === "id"
                        ? "Default ClassX Content Name (jika field tanpa #)"
                        : "Default ClassX Content Name (when ROI omits #)"}
                    </span>
                    <input
                      type="text"
                      value={classxContent}
                      onChange={(e) => setClassxContent(e.target.value)}
                      placeholder="scoreboard"
                      className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 font-mono text-[10.5px] text-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                )}

                {selectedPlatform === "xpression" && (
                  <label className="block space-y-1">
                    <span className="text-[10px] font-medium text-zinc-600 dark:text-zinc-400">
                      {lang === "id"
                        ? "Lebar Kolom ASCII (0 = dipisah spasi, >0 = fixed length)"
                        : "ASCII Column Width (0 = space-delimited, >0 = fixed padding)"}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={32}
                      value={xpressionWidth}
                      onChange={(e) =>
                        setXpressionWidth(Math.max(0, Math.min(32, Number(e.target.value) || 0)))
                      }
                      className="w-32 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 font-mono text-[10.5px] text-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-1 text-[10.5px] text-zinc-600 dark:text-zinc-300">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeTeamNames}
                      onChange={(e) => setIncludeTeamNames(e.target.checked)}
                      className="rounded border-zinc-300 dark:border-zinc-700 accent-zinc-300"
                    />
                    <span>
                      {lang === "id"
                        ? "Sertakan nama tim (HOME/AWAY)"
                        : "Include team names (HOME/AWAY)"}
                    </span>
                  </label>

                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendEverySecond}
                      onChange={(e) => setSendEverySecond(e.target.checked)}
                      className="rounded border-zinc-300 dark:border-zinc-700 accent-zinc-300"
                    />
                    <span>
                      {lang === "id" ? "Kirim ulang tiap 1 dtk" : "Send once per second"}
                    </span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={targetBusy}
                    data-testid="add-broadcast-target-btn"
                    onClick={handleAddTarget}
                    className="skin-accent-bg inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-semibold hover:opacity-90 disabled:opacity-50 transition-colors"
                  >
                    <Plus className="h-3 w-3" />
                    <span>
                      {lang === "id" ? "Tambah & Aktifkan Output" : "Add & Enable Output"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText("wire-payload", wirePayload.previewText)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    {copiedKey === "wire-payload" ? (
                      <>
                        <Check className="h-3 w-3 text-zinc-200" />
                        <span>{t.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>
                          {lang === "id" ? "Salin Payload" : "Copy Wire Payload"}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </>
            ) : selectedPlatform === "vmix" || selectedPlatform === "obs" ? (
              /* vMix & OBS Studio Integrated File / Folder Auto-Sync & HTTP Feed */
              <div className="space-y-2.5" data-testid="vmix-obs-controls">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="flex items-center justify-between gap-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1">
                    <span className="text-[10.5px] font-medium text-zinc-600 dark:text-zinc-400 shrink-0">
                      {t.outputFormatLabel}
                    </span>
                    <select
                      value={outputFormat}
                      onChange={(e) =>
                        onChangeOutputFormat(e.target.value as ExportFileFormat)
                      }
                      className="min-w-0 flex-1 rounded bg-white dark:bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none"
                    >
                      <option value="json">JSON</option>
                      <option value="xml">XML</option>
                      <option value="txt">TXT</option>
                    </select>
                  </label>

                  <label className="flex items-center justify-between gap-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1">
                    <span className="text-[10.5px] font-medium text-zinc-600 dark:text-zinc-400 shrink-0">
                      {t.outputFieldLabel}
                    </span>
                    <select
                      value={outputField}
                      onChange={(e) => onChangeOutputField(e.target.value)}
                      className="min-w-0 flex-1 rounded bg-white dark:bg-zinc-900 px-1.5 py-0.5 text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none"
                    >
                      <option value="all">{t.allFieldsOption}</option>
                      {availableFieldOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label} ({opt.key})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    aria-label={t.outputFileTargetLabel}
                    value={targetDisplayValue}
                    className="min-w-0 flex-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 font-mono text-[11px] text-zinc-800 dark:text-zinc-200"
                  />
                  <button
                    type="button"
                    title={canLinkLocalFile ? t.linkLocalFile : t.saveFile}
                    onClick={() => {
                      if (canLinkLocalFile) {
                        onLinkLocalFile(outputFormat, outputField);
                      } else {
                        downloadFeedFile(outputFormat, outputField);
                      }
                    }}
                    className="rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 font-mono text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
                  >
                    ...
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => downloadFeedFile(outputFormat, outputField)}
                    className="skin-accent-bg inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3 w-3" />
                    <span>
                      {t.saveFile} ({suggestedFileName})
                    </span>
                  </button>

                  {canLinkLocalFolder && !linkedFileName && (
                    <button
                      type="button"
                      onClick={() => onLinkLocalFolder(outputFormat, outputField)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <FolderOpen className="h-3 w-3" />
                      <span>{t.chooseFolder}</span>
                    </button>
                  )}

                  {canLinkLocalFile && !linkedFileName && (
                    <button
                      type="button"
                      onClick={() => onLinkLocalFile(outputFormat, outputField)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Link2 className="h-3 w-3" />
                      <span>{t.linkLocalFile}</span>
                    </button>
                  )}

                  {linkedFileName && (
                    <button
                      type="button"
                      onClick={onUnlinkLocalFile}
                      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-500/40 bg-zinc-500/10 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-zinc-500/20 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Unlink className="h-3 w-3" />
                      <span>{t.unlinkLocalFile}</span>
                    </button>
                  )}

                  {selectedPlatform === "obs" && (
                    <button
                      type="button"
                      onClick={() => copyText("obs-overlay", localOverlayUrl)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      {copiedKey === "obs-overlay" ? (
                        <>
                          <Check className="h-3 w-3 text-zinc-200" />
                          <span>{t.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>
                            {lang === "id"
                              ? "Salin Browser Source URL"
                              : "Copy Browser Source URL"}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {linkedFileName && (
                  <div className="text-[10.5px] font-medium text-zinc-300">
                    {t.liveFileSyncActive(linkedFileName)}
                  </div>
                )}

                {selectedPlatform === "obs" && (
                  <div className="flex items-center gap-2 pt-1 border-t border-zinc-300 dark:border-zinc-800">
                    <input
                      type="text"
                      readOnly
                      aria-label={
                        lang === "id" ? "URL Browser Source OBS" : "OBS Browser Source URL"
                      }
                      value={localOverlayUrl}
                      className="min-w-0 flex-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 font-mono text-[10.5px] text-zinc-600 dark:text-zinc-300"
                    />
                    <button
                      type="button"
                      onClick={() => copyText("obs-overlay", localOverlayUrl)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      {copiedKey === "obs-overlay" ? (
                        <>
                          <Check className="h-3 w-3 text-zinc-200" />
                          <span>{t.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>{t.copyUrl}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1 border-t border-zinc-300 dark:border-zinc-800">
                  <input
                    type="text"
                    readOnly
                    aria-label={t.liveDataFeeds}
                    value={networkFeedUrl}
                    className="min-w-0 flex-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 font-mono text-[10.5px] text-zinc-600 dark:text-zinc-300"
                  />
                  <button
                    type="button"
                    onClick={() => copyText("origin-feed", networkFeedUrl)}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedKey === "origin-feed" ? (
                      <>
                        <Check className="h-3 w-3 text-zinc-200" />
                        <span>{t.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>{t.copyUrl}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              /* Wirecast Multiple TXT Files + Browser Window URL */
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={downloadWirecastTxtFiles}
                    className="skin-accent-bg inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-semibold hover:opacity-90 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {lang === "id"
                        ? "Unduh Semua File TXT Per-Field"
                        : "Download Multiple TXT Files"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText("wirecast-overlay", localOverlayUrl)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    {copiedKey === "wirecast-overlay" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-zinc-200" />
                        <span>{t.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>
                          {lang === "id"
                            ? "Salin URL Browser Window"
                            : "Copy Browser Window URL"}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    aria-label={
                      lang === "id"
                        ? "URL Browser Window Wirecast"
                        : "Wirecast Browser Window URL"
                    }
                    value={localOverlayUrl}
                    className="min-w-0 flex-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 font-mono text-[10.5px] text-zinc-600 dark:text-zinc-300"
                  />
                </div>

                <div className="space-y-1">
                  <div className="text-[10.5px] font-medium text-zinc-600 dark:text-zinc-400">
                    {lang === "id"
                      ? "Endpoint TXT Per-Field untuk Wirecast / Network Server:"
                      : "Per-Field TXT Endpoints:"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.keys(wirePayload.multipleTxtFiles || {}).map((fname) => {
                      const fieldName = fname.replace(/\.txt$/i, "");
                      const url = buildNetworkFeedUrl({
                        host: activeHost,
                        port: activePort,
                        field: fieldName,
                        format: "txt",
                        sessionId: state.sessionId,
                      });
                      return (
                        <button
                          key={fname}
                          type="button"
                          onClick={() => copyText(`wc-${fname}`, url)}
                          className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-0.5 font-mono text-[10.5px] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <span>{fname}</span>
                          {copiedKey === `wc-${fname}` && (
                            <Check className="h-3 w-3 text-zinc-200" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-md border border-zinc-300 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/60 px-2.5 py-1.5 text-[10.5px] text-zinc-600 dark:text-zinc-400">
              {lang === "id"
                ? activePlatformMeta.fieldHintId
                : activePlatformMeta.fieldHint}
            </div>

            {targetNotice && (
              <div
                className={`rounded-md border px-2.5 py-1.5 text-[10px] font-medium ${
                  targetNotice.ok
                    ? "border-zinc-700 bg-zinc-500/15 text-zinc-700 dark:text-zinc-200"
                    : "border-zinc-500/60 bg-zinc-800 text-zinc-100"
                }`}
              >
                {targetNotice.text}
              </div>
            )}
          </div>

          <div className="min-w-0 lg:col-span-6 flex flex-col space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                {lang === "id"
                  ? `Pratinjau Payload Langsung · ${activePlatformMeta.name}`
                  : `Live Wire Payload Preview · ${activePlatformMeta.name}`}
              </h3>
              <span className="font-mono text-[9.5px] text-zinc-500 dark:text-zinc-400">
                {selectedPlatform === "vmix" || selectedPlatform === "obs"
                  ? `${outputFormat.toUpperCase()} · ${fieldSlug} · ${stabilityFrames}×`
                  : wirePayload.transport.toUpperCase()}
              </span>
            </div>
            <pre
              data-testid="broadcast-wire-preview"
              className="flex-1 min-h-[175px] max-h-[260px] overflow-auto whitespace-pre-wrap break-all rounded-md border border-zinc-300 dark:border-zinc-800 bg-zinc-950 p-2.5 font-mono text-[10px] text-zinc-200"
            >
              {wirePayload.previewText}
            </pre>
          </div>
        </div>

        {/* Configured Active Targets List */}
        {targets.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-zinc-300 dark:border-zinc-800">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {lang === "id"
                ? `Target Output Aktif (${targets.length})`
                : `Configured Output Targets (${targets.length})`}
            </h3>
            <div className="divide-y divide-zinc-300 dark:divide-zinc-800 rounded-md border border-zinc-300 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50">
              {targets.map((target) => {
                const pMeta = getPlatformMeta(target.platform);
                return (
                  <div
                    key={target.id}
                    data-testid={`output-target-row-${target.platform}`}
                    className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 text-[10px]"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {target.name}
                        </span>
                        <span className="rounded bg-zinc-200 dark:bg-zinc-800 px-1.5 py-0.5 font-mono text-[9.5px] text-zinc-600 dark:text-zinc-300">
                          {pMeta.protocolBadge}
                        </span>
                        <span
                          className={`font-mono text-[10px] font-semibold ${
                            !target.enabled
                              ? "text-zinc-400"
                              : target.status === "error"
                              ? "text-zinc-100 underline"
                              : target.status === "connected"
                              ? "text-zinc-200"
                              : "text-zinc-400"
                          }`}
                        >
                          {!target.enabled
                            ? lang === "id"
                              ? "Dijeda"
                              : "Paused"
                            : target.status === "error"
                            ? `Error: ${target.lastError || "Failed"}`
                            : target.status === "connected"
                            ? `${lang === "id" ? "Terkirim" : "Sent"} ${target.sentCount}×`
                            : lang === "id"
                            ? "Siap"
                            : "Ready"}
                        </span>
                      </div>
                      <div className="truncate font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400">
                        {target.endpoint}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={targetBusy}
                        onClick={() => handleToggleTarget(target)}
                        className={`rounded border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                          target.enabled
                            ? "border-zinc-400 bg-zinc-500/15 text-zinc-800 dark:text-zinc-100"
                            : "border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300"
                        }`}
                      >
                        {target.enabled
                          ? lang === "id"
                            ? "Aktif"
                            : "Enabled"
                          : lang === "id"
                          ? "Jeda"
                          : "Enable"}
                      </button>
                      <button
                        type="button"
                        disabled={targetBusy}
                        onClick={() => handleTestTarget(target)}
                        className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-0.5 text-[10.5px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <Send className="h-3 w-3" />
                        <span>{lang === "id" ? "Tes" : "Test"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={targetBusy}
                        aria-label={`Delete ${target.name}`}
                        onClick={() => handleDeleteTarget(target.id)}
                        className="rounded border border-zinc-300 dark:border-zinc-700 p-1 text-zinc-500 hover:text-zinc-200 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
      </DraggablePanel>

      {/* Row 2: Network Output Server */}
      <DraggablePanel
        panelId="network"
        title={t.networkOutputTitle}
        draggingId={draggingId}
        dragOverId={dragOverId}
        onDragStartPanel={setDraggingId}
        onDragOverPanel={setDragOverId}
        onDropPanel={handleDropPanel}
        onDragEndPanel={() => {
          setDraggingId(null);
          setDragOverId(null);
        }}
        style={{ order: panelOrder.indexOf("network") }}
        className="skin-panel rounded-lg border border-zinc-300 dark:border-zinc-800 overflow-hidden"
      >
      <section className="p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100">
            {t.networkOutputTitle}
          </h2>
          {netStatus.lanIps.length > 0 && (
            <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
              LAN IP: {netStatus.lanIps.join(", ")}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 items-start">
          <div className="min-w-0 lg:col-span-5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-400">
                <span>{t.networkPortLabel}</span>
                <input
                  type="number"
                  min={1024}
                  max={65535}
                  value={portInput}
                  onChange={(e) => setPortInput(e.target.value)}
                  className="w-20 rounded-md border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 font-mono text-[10.5px] font-semibold text-zinc-900 dark:text-white"
                />
              </label>

              <button
                type="button"
                disabled={netBusy}
                onClick={handleNetworkStart}
                className="skin-accent-bg inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[10px] font-semibold hover:opacity-90 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="h-3 w-3" />
                <span>{t.networkStart}</span>
              </button>

              <button
                type="button"
                disabled={netBusy || !netStatus.running}
                onClick={handleNetworkStop}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 px-3 py-1 text-[10px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                <Square className="h-3 w-3" />
                <span>{t.networkStop}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[10px]">
              <span
                className={`font-mono font-semibold ${
                  netStatus.running
                    ? "text-zinc-200"
                    : "text-zinc-500 dark:text-zinc-400"
                }`}
              >
                {netStatus.running
                  ? `${t.networkOnline} · ${netStatus.bindHost}:${netStatus.port}`
                  : t.networkOffline}
              </span>
            </div>

            {netStatus.error && (
              <div className="text-[10px] text-zinc-200 font-medium">{netStatus.error}</div>
            )}

            <button
              type="button"
              disabled={netBusy}
              aria-pressed={netStatus.allowLan}
              onClick={handleToggleAllowLan}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-md border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                netStatus.allowLan
                  ? "border-zinc-400 bg-zinc-500/15 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-500/20"
                  : "border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/60 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span>
                {netStatus.allowLan ? t.localNetworkAllowed : t.allowLocalNetwork}
              </span>
            </button>

            <div className="space-y-1 pt-0.5">
              <div className="text-[10.5px] font-medium text-zinc-600 dark:text-zinc-400">
                {lang === "id" ? "Format Host URL Output" : "Output URL Host"}
              </div>
              <div
                role="group"
                aria-label={lang === "id" ? "Format Host URL Output" : "Output URL Host"}
                className="grid grid-cols-2 gap-1.5"
              >
                <button
                  type="button"
                  data-testid="host-mode-ip"
                  aria-pressed={hostMode === "ip"}
                  onClick={() => handleChangeHostMode("ip")}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                    hostMode === "ip"
                      ? "border-zinc-400 bg-zinc-500/15 text-zinc-900 dark:text-white"
                      : "border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/60 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  }`}
                >
                  {netStatus.allowLan && netStatus.lanIps.length > 0
                    ? netStatus.lanIps[0]
                    : "127.0.0.1"}
                </button>
                <button
                  type="button"
                  data-testid="host-mode-local-domain"
                  aria-pressed={hostMode === "keyscore.local"}
                  onClick={() => handleChangeHostMode("keyscore.local")}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                    hostMode === "keyscore.local"
                      ? "border-zinc-400 bg-zinc-500/15 text-zinc-900 dark:text-white"
                      : "border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/60 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  }`}
                >
                  keyscore.local
                </button>
              </div>
              {hostMode === "keyscore.local" && (
                <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                  {lang === "id"
                    ? `Semua URL memakai keyscore.local:${activePort}. Pastikan keyscore.local diarahkan ke IP host ini di jaringan lokal.`
                    : `All URLs use keyscore.local:${activePort}. Ensure keyscore.local resolves to this host on your local network.`}
                </p>
              )}
            </div>
          </div>

          <div className="min-w-0 lg:col-span-7 space-y-2">
            {[
              { key: "net-xml", url: netXmlUrl },
              { key: "net-json", url: netJsonUrl },
              { key: "net-txt", url: netTxtUrl },
            ].map((row) => (
              <div key={row.key} className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={row.url}
                  className="min-w-0 flex-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-1.5 font-mono text-[11px] text-zinc-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => copyText(row.key, row.url)}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedKey === row.key ? (
                    <>
                      <Check className="h-3 w-3 text-zinc-200" />
                      <span>{t.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>COPY</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
      </DraggablePanel>

      {/* Row 3: OCR Event & Stabilization Log Table */}
      <DraggablePanel
        panelId="logs"
        title={t.ocrHistoryTitle}
        draggingId={draggingId}
        dragOverId={dragOverId}
        onDragStartPanel={setDraggingId}
        onDragOverPanel={setDragOverId}
        onDropPanel={handleDropPanel}
        onDragEndPanel={() => {
          setDraggingId(null);
          setDragOverId(null);
        }}
        style={{ order: panelOrder.indexOf("logs") }}
        className="skin-panel rounded-lg border border-zinc-300 dark:border-zinc-800 overflow-hidden"
      >
      <section className="p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100">
              {t.ocrHistoryTitle}
            </h2>
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
              {t.ocrHistoryDesc}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={logs.length === 0}
              onClick={downloadLogsCsv}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3 w-3" />
              <span>{t.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={onClearLogs}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-[10px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3 w-3" />
              <span>{t.clearLog}</span>
            </button>
          </div>
        </div>

        {logs.length === 0 ? (
          <div className="py-6 text-center text-[10.5px] text-zinc-500 dark:text-zinc-400">
            {t.noLogsYet}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[10px]">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400">
                  <th className="py-1.5 pr-3 font-medium">Time</th>
                  <th className="py-1.5 pr-3 font-medium">Field</th>
                  <th className="py-1.5 pr-3 font-medium">Previous</th>
                  <th className="py-1.5 pr-3 font-medium">Committed</th>
                  <th className="py-1.5 pr-3 font-medium text-right">Confidence</th>
                  <th className="py-1.5 font-medium text-right">Engine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/70">
                {logs.slice(0, 25).map((entry) => (
                  <tr key={entry.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                    <td className="py-1.5 pr-3 font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-1.5 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                      {resolveFieldLabel(entry.field)}
                    </td>
                    <td className="py-1.5 pr-3 font-mono tabular-nums text-zinc-500">
                      {entry.previous || "--"}
                    </td>
                    <td className="py-1.5 pr-3 font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {entry.next}
                    </td>
                    <td className="py-1.5 pr-3 font-mono tabular-nums text-right text-zinc-700 dark:text-zinc-300">
                      {Math.round(entry.confidence * 100)}%
                    </td>
                    <td className="py-1.5 text-right font-mono text-zinc-500 dark:text-zinc-400">
                      {entry.engine}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </DraggablePanel>
    </div>
  );
}
