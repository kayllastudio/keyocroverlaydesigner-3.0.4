import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  FileVideo,
  Grid,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Video,
} from "lucide-react";
import {
  STANDARD_FIELD_KEYS,
  type AppLang,
  type AppLicenseInfo,
  type AppSkin,
  type BroadcastState,
  type CameraAdjustments,
  type CanvasTransform,
  type ClockTimeFormat,
  type CustomSkinColors,
  type InputSourceType,
  type OcrEngineMode,
  type OcrFieldKey,
  type OcrLogEntry,
  type OverlayControllerState,
  type OverlayTemplate,
  type RoiBox,
  type RoiReadResult,
  type SportType,
  type VenueProfile,
} from "./types";
import { I18N, LANGUAGE_OPTIONS } from "./lib/i18n";
import { classifyMediaFile, MEDIA_FILE_ACCEPT } from "./lib/mediaUtils";
import { computeSkinStyle, DEFAULT_CUSTOM_SKIN, resolveInitialSkin } from "./lib/skinUtils";
import {
  createSimulatorRois,
  isRaceSport,
  parseVenueProfilesJson,
  ROI_PALETTE,
  sanitizeFieldKey,
} from "./lib/presets";
import {
  getRequiredStabilityFrames,
  processRoiWithLocalOcr,
} from "./lib/ocrEngine";
import {
  DEFAULT_CAMERA_ADJUSTMENTS,
  DEFAULT_CANVAS_TRANSFORM,
  renderTransformedSourceToCanvas,
} from "./lib/canvasTransform";
import {
  createDefaultSimulatorState,
  renderSimulatedScoreboard,
  type SimulatorState,
} from "./lib/scoreboardSimulator";
import {
  buildOutputJson,
  buildOutputTxt,
  buildOutputXml,
  type NetworkHostMode,
} from "./lib/outputFormatter";
import { rankCameraDevices } from "./lib/cameraUtils";
import {
  loadPagePanelOrder,
  reorderPanelList,
  savePagePanelOrder,
} from "./lib/panelLayout";
import { RoiCanvas } from "./components/RoiCanvas";
import { ObsFeedsPanel, type ExportFileFormat } from "./components/ObsFeedsPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { CameraTransformBar } from "./components/CameraTransformBar";
import { SimulatorControls } from "./components/SimulatorControls";
import { StudioSidebar } from "./components/StudioSidebar";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { ScoreboardDesigner } from "./components/ScoreboardDesigner";
import { OverlayController } from "./components/OverlayController";
import { DraggablePanel } from "./components/DraggablePanel";
import {
  createDefaultControllerState,
  createStarterOverlayTemplates,
} from "./lib/overlayEngine";

type ActiveTab = "studio" | "designer" | "controller" | "feeds" | "settings";

function resolveInitialTab(): ActiveTab {
  if (typeof window === "undefined") return "studio";
  try {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    if (
      tabParam === "designer" ||
      tabParam === "controller" ||
      tabParam === "feeds" ||
      tabParam === "settings" ||
      tabParam === "studio"
    ) {
      return tabParam;
    }
  } catch {
    // Ignore URL errors
  }
  return "studio";
}

interface DesktopAppBridge {
  isDesktop?: boolean;
  platform?: string;
  openExternal?: (url: string) => Promise<unknown>;
  getCameraAccessStatus?: () => Promise<string>;
  openCameraPrivacySettings?: () => Promise<unknown>;
  getTrialStatus?: () => Promise<{
    status?: AppLicenseInfo["status"];
    active?: boolean;
    daysLeft?: number | null;
    expiresAt?: number | null;
    plan?: string;
    planLabel?: string;
    edition?: string;
    machineId?: string;
    appVersion?: string;
    appBrandName?: string;
  }>;
  openActivation?: () => Promise<unknown>;
}

function getDesktopBridge(): DesktopAppBridge | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { desktopApp?: DesktopAppBridge }).desktopApp;
}

const INITIAL_BROADCAST_STATE: BroadcastState = {
  sessionId: "live",
  sport: "basketball",
  homeName: "HOME",
  homeCode: "HME",
  homeColor: "#dc2626",
  awayName: "AWAY",
  awayCode: "AWY",
  awayColor: "#2563eb",
  homeScore: "84",
  awayScore: "79",
  clock: "04:28",
  shotClock: "14",
  period: "4",
  homeFouls: "3",
  awayFouls: "2",
  roiValues: {
    homeScore: "84",
    awayScore: "79",
    clock: "04:28",
    period: "4",
    shotClock: "14",
    homeFouls: "3",
    awayFouls: "2",
  },
  overlayTheme: "broadcast",
  showShotClock: true,
  showFouls: false,
  showPeriod: true,
  updatedAt: Date.now(),
};

const INITIAL_SIM: SimulatorState = createDefaultSimulatorState("basketball");

export default function App() {
  return <KeyScoreOcrStudio />;
}

function KeyScoreOcrStudio() {
  const [lang, setLang] = useState<AppLang>(() => {
    try {
      const saved = localStorage.getItem("keyscoreocr_lang") as AppLang | null;
      if (saved && LANGUAGE_OPTIONS.some((item) => item.id === saved)) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return "en";
  });
  const t = I18N[lang];
  const [brandName, setBrandName] = useState<string>("KeyScore OCR Pro v3.0.0");
  const [desktopTrialDays, setDesktopTrialDays] = useState<number | null>(null);
  const [licenseInfo, setLicenseInfo] = useState<AppLicenseInfo>({
    editionName: "KeyScore OCR Pro v3.0.0",
    appVersion: "3.0.0",
    status: "full",
    planLabel: "Web Studio Edition",
    daysLeft: null,
    expiresAt: null,
    machineId: null,
    isDesktop: false,
  });

  useEffect(() => {
    document.title = brandName;
  }, [brandName]);

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge?.isDesktop || typeof bridge.getTrialStatus !== "function") return;
    let active = true;
    bridge
      .getTrialStatus()
      .then((status) => {
        if (!active || !status) return;
        const version = status.appVersion || "3.0.0";
        const nextName =
          status.appBrandName ||
          (status.status === "licensed" || status.status === "full"
            ? `KeyScore OCR Pro v${version}`
            : `KeyScore OCR Trial v${version}`);
        setBrandName(nextName);
        if (status.status === "trial" && typeof status.daysLeft === "number") {
          setDesktopTrialDays(status.daysLeft);
        } else {
          setDesktopTrialDays(null);
        }
        setLicenseInfo({
          editionName: nextName,
          appVersion: version,
          status: status.status || "trial",
          planLabel:
            status.planLabel ||
            (status.status === "licensed"
              ? "Pro Licensed"
              : status.status === "full"
              ? "Full Edition"
              : "7-Day Trial"),
          daysLeft: typeof status.daysLeft === "number" ? status.daysLeft : null,
          expiresAt: typeof status.expiresAt === "number" ? status.expiresAt : null,
          machineId: status.machineId || null,
          isDesktop: true,
        });
      })
      .catch(() => {
        // Ignore bridge errors
      });
    return () => {
      active = false;
    };
  }, []);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("keyscoreocr_dark");
      return saved === "false" ? false : true;
    } catch {
      return true;
    }
  });
  const [skin, setSkin] = useState<AppSkin>(() => {
    try {
      return resolveInitialSkin(localStorage.getItem("keyscoreocr_skin"));
    } catch {
      return resolveInitialSkin(null);
    }
  });
  const [customSkin, setCustomSkin] = useState<CustomSkinColors>(() => {
    try {
      const raw = localStorage.getItem("keyscoreocr_custom_skin");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.bg === "string" && typeof parsed.surface === "string" && typeof parsed.accent === "string") {
          return parsed;
        }
      }
    } catch {
      // Ignore invalid JSON
    }
    return DEFAULT_CUSTOM_SKIN;
  });
  const skinStyle = useMemo(
    () => computeSkinStyle(skin, darkMode, customSkin),
    [skin, darkMode, customSkin]
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>(resolveInitialTab);

  // Input source & OCR state
  const [sourceType, setSourceType] = useState<InputSourceType>("simulator");
  const [ocrRunning, setOcrRunning] = useState(true);
  const [ocrEngine, setOcrEngine] = useState<OcrEngineMode>("local");
  const [scanHz, setScanHz] = useState<2 | 5 | 10>(5);

  const [canvasTransform, setCanvasTransform] = useState<CanvasTransform>(
    DEFAULT_CANVAS_TRANSFORM
  );
  const canvasTransformRef = useRef<CanvasTransform>(DEFAULT_CANVAS_TRANSFORM);
  canvasTransformRef.current = canvasTransform;

  const [cameraAdjustments, setCameraAdjustments] = useState<CameraAdjustments>(
    DEFAULT_CAMERA_ADJUSTMENTS
  );
  const cameraAdjustmentsRef = useRef<CameraAdjustments>(DEFAULT_CAMERA_ADJUSTMENTS);
  cameraAdjustmentsRef.current = cameraAdjustments;

  const [showGrid, setShowGrid] = useState(false);

  // Camera & Screen capture devices / stream state
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [cameraConnecting, setCameraConnecting] = useState(false);
  const [hasActiveVideoStream, setHasActiveVideoStream] = useState(false);
  const [cameraPermission, setCameraPermission] = useState<
    "unknown" | "granted" | "prompt" | "denied"
  >("unknown");
  const [sourceError, setSourceError] = useState<string | null>(null);

  // Uploaded Media File state (Image or Video)
  const [mediaKind, setMediaKind] = useState<"none" | "image" | "video">("none");
  const [mediaName, setMediaName] = useState<string | null>(null);
  const [mediaPlaying, setMediaPlaying] = useState(false);
  const [mediaLoop, setMediaLoop] = useState(true);
  const [mediaProgress, setMediaProgress] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);
  const mediaObjectUrlRef = useRef<string | null>(null);
  const mediaImageElRef = useRef<HTMLImageElement | null>(null);
  const mediaVideoElRef = useRef<HTMLVideoElement | null>(null);

  const isEmbedded = useMemo(() => {
    try {
      return typeof window !== "undefined" && window.self !== window.top;
    } catch {
      return true;
    }
  }, []);

  // Simulator state
  const [simState, setSimState] = useState<SimulatorState>(INITIAL_SIM);

  // ROI & OCR results (persisted)
  const [rois, setRois] = useState<RoiBox[]>(() => {
    try {
      const saved = localStorage.getItem("keyscoreocr_rois");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore invalid saved ROIs
    }
    return createSimulatorRois("basketball");
  });
  const roisRef = useRef<RoiBox[]>(rois);
  roisRef.current = rois;

  const [selectedRoiId, setSelectedRoiId] = useState<OcrFieldKey>(
    () => rois[0]?.id || "homeScore"
  );
  const [customRoiNames, setCustomRoiNames] = useState<
    Partial<Record<OcrFieldKey, string>>
  >(() => {
    try {
      const saved = localStorage.getItem("keyscoreocr_roi_names");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const customRoiNamesRef = useRef(customRoiNames);
  customRoiNamesRef.current = customRoiNames;

  // Venue Profiles (persisted)
  const [profiles, setProfiles] = useState<VenueProfile[]>(() => {
    try {
      const saved = localStorage.getItem("keyscoreocr_profiles");
      return saved ? parseVenueProfilesJson(saved) : [];
    } catch {
      return [];
    }
  });

  const [results, setResults] = useState<Partial<Record<OcrFieldKey, RoiReadResult>>>({});
  const resultsRef = useRef(results);
  resultsRef.current = results;

  // Live broadcast output state & stabilization
  const [broadcastState, setBroadcastState] = useState<BroadcastState>(INITIAL_BROADCAST_STATE);
  const broadcastRef = useRef<BroadcastState>(INITIAL_BROADCAST_STATE);
  broadcastRef.current = broadcastState;

  // Local File / Folder Auto-Sync (vMix direct file watch)
  const [outputFormat, setOutputFormat] = useState<ExportFileFormat>("json");
  const [outputField, setOutputField] = useState<string>("all");
  const outputFormatRef = useRef<ExportFileFormat>("json");
  outputFormatRef.current = outputFormat;
  const outputFieldRef = useRef<string>("all");
  outputFieldRef.current = outputField;

  const [linkedFileName, setLinkedFileName] = useState<string | null>(null);
  const [linkedTargetType, setLinkedTargetType] = useState<"file" | "folder" | null>(null);
  const linkedFileHandleRef = useRef<FileSystemFileHandle | null>(null);
  const linkedDirHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const fileWritingRef = useRef(false);
  const pendingFileWriteRef = useRef<BroadcastState | null>(null);

  const canLinkLocalFile = useMemo(
    () => typeof window !== "undefined" && "showSaveFilePicker" in window,
    []
  );
  const canLinkLocalFolder = useMemo(
    () => typeof window !== "undefined" && "showDirectoryPicker" in window,
    []
  );

  const [stabilityFrames, setStabilityFrames] = useState<number>(2);
  const stabilityBufferRef = useRef<Record<string, { value: string; count: number }>>({});
  const forceNextScanCommitRef = useRef<boolean>(false);
  const [logs, setLogs] = useState<OcrLogEntry[]>([]);

  // Gemini Vision AI state
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  // Overlay Designer & Controller state (v3.0.0)
  const [overlayTemplates, setOverlayTemplates] = useState<OverlayTemplate[]>(() => {
    try {
      const saved = localStorage.getItem("keyscoreocr_overlay_templates_v3");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return createStarterOverlayTemplates();
  });
  const [activeDesignerTemplateId, setActiveDesignerTemplateId] = useState<string>(
    () => overlayTemplates[0]?.id || "tpl_basketball_gt"
  );
  const [controllerState, setControllerState] = useState<OverlayControllerState>(() => {
    try {
      const saved = localStorage.getItem("keyscoreocr_overlay_controller_v3");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.slots) && parsed.slots.length === 8) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return createDefaultControllerState(overlayTemplates, "live");
  });
  const [netStatus, setNetStatus] = useState<{
    running: boolean;
    port: number;
    allowLan: boolean;
    lanIps: string[];
  }>({ running: true, port: 1024, allowLan: true, lanIps: [] });
  const [networkHostMode, setNetworkHostMode] = useState<NetworkHostMode>(() => {
    try {
      return localStorage.getItem("keyscoreocr_network_host_mode") === "keyscore.local"
        ? "keyscore.local"
        : "ip";
    } catch {
      return "ip";
    }
  });
  const [studioPanelOrder, setStudioPanelOrder] = useState<string[]>(() =>
    loadPagePanelOrder("studio")
  );
  const [studioDragId, setStudioDragId] = useState<string | null>(null);
  const [studioDragOverId, setStudioDragOverId] = useState<string | null>(null);
  const handleStudioDrop = (targetId: string) => {
    if (!studioDragId || studioDragId === targetId) {
      setStudioDragId(null);
      setStudioDragOverId(null);
      return;
    }
    const next = reorderPanelList(studioPanelOrder, studioDragId, targetId);
    setStudioPanelOrder(next);
    savePagePanelOrder("studio", next);
    setStudioDragId(null);
    setStudioDragOverId(null);
  };
  const [overlaySyncedState, setOverlaySyncedState] = useState<BroadcastState>(
    INITIAL_BROADCAST_STATE
  );

  // DOM refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const workingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const simSourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const getWorkingCanvas = useCallback(() => {
    if (!workingCanvasRef.current) {
      const off = document.createElement("canvas");
      off.width = 1280;
      off.height = 720;
      workingCanvasRef.current = off;
    }
    return workingCanvasRef.current;
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (skinStyle.isDarkSurface) root.classList.add("dark");
    else root.classList.remove("dark");
    root.lang = lang;
    try {
      localStorage.setItem("keyscoreocr_lang", lang);
      localStorage.setItem("keyscoreocr_dark", String(darkMode));
      localStorage.setItem("keyscoreocr_skin", skin);
      localStorage.setItem("keyscoreocr_custom_skin", JSON.stringify(customSkin));
    } catch {
      // Ignore storage quota errors
    }
  }, [skinStyle.isDarkSurface, lang, darkMode, skin, customSkin]);

  useEffect(() => {
    try {
      localStorage.setItem("keyscoreocr_rois", JSON.stringify(rois));
    } catch {
      // Ignore storage quota errors
    }
  }, [rois]);

  useEffect(() => {
    try {
      localStorage.setItem("keyscoreocr_profiles", JSON.stringify(profiles));
    } catch {
      // Ignore storage quota errors
    }
  }, [profiles]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "keyscoreocr_overlay_templates_v3",
        JSON.stringify(overlayTemplates)
      );
    } catch {
      // Ignore storage quota errors
    }
    fetch("/api/overlay/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templates: overlayTemplates }),
    }).catch(() => {});
  }, [overlayTemplates]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "keyscoreocr_overlay_controller_v3",
        JSON.stringify(controllerState)
      );
    } catch {
      // Ignore storage quota errors
    }
    const sid = controllerState.sessionId || broadcastState.sessionId || "live";
    fetch(`/api/overlay/controller/${encodeURIComponent(sid)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(controllerState),
    }).catch(() => {});
  }, [controllerState, broadcastState.sessionId]);

  useEffect(() => {
    if (controllerState.autoSyncOcr) {
      setOverlaySyncedState(broadcastState);
    }
  }, [broadcastState, controllerState.autoSyncOcr]);

  useEffect(() => {
    fetch("/api/network/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setNetStatus({
            running: Boolean(data.running),
            port: Number(data.port) || 1024,
            allowLan: Boolean(data.allowLan ?? true),
            lanIps: Array.isArray(data.lanIps) ? data.lanIps : [],
          });
        }
      })
      .catch(() => {});
  }, [activeTab]);

  const flushLinkedLocalFile = useCallback(
    async (
      stateToSave: BroadcastState,
      fmt: ExportFileFormat = outputFormatRef.current,
      field: string = outputFieldRef.current
    ) => {
      const dirHandle = linkedDirHandleRef.current;
      const fileHandle = linkedFileHandleRef.current;
      if (!dirHandle && !fileHandle) return;
      if (fileWritingRef.current) {
        pendingFileWriteRef.current = stateToSave;
        return;
      }
      fileWritingRef.current = true;
      try {
        const content =
          fmt === "json"
            ? buildOutputJson(stateToSave, field)
            : fmt === "xml"
            ? buildOutputXml(stateToSave, field)
            : buildOutputTxt(stateToSave, field);
        let targetHandle = fileHandle;
        if (dirHandle) {
          const fileName =
            field && field !== "all"
              ? `${field}.${fmt}`
              : `scoreboard-${stateToSave.sessionId}.${fmt}`;
          targetHandle = await dirHandle.getFileHandle(fileName, { create: true });
        }
        if (targetHandle) {
          const writable = await targetHandle.createWritable();
          await writable.write(content);
          await writable.close();
        }
      } catch {
        // Ignore transient write errors
      } finally {
        fileWritingRef.current = false;
        const queued = pendingFileWriteRef.current;
        if (queued) {
          pendingFileWriteRef.current = null;
          flushLinkedLocalFile(queued, outputFormatRef.current, outputFieldRef.current);
        }
      }
    },
    []
  );

  const pushBroadcastState = useCallback(
    (next: BroadcastState) => {
      fetch(`/api/session/${encodeURIComponent(next.sessionId)}/state`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      }).catch(() => {});
      if (linkedFileHandleRef.current || linkedDirHandleRef.current) {
        flushLinkedLocalFile(next, outputFormatRef.current, outputFieldRef.current);
      }
    },
    [flushLinkedLocalFile]
  );

  const updateBroadcastState = useCallback(
    (patch: Partial<BroadcastState>) => {
      setBroadcastState((prev) => {
        const next: BroadcastState = {
          ...prev,
          ...patch,
          updatedAt: Date.now(),
        };
        pushBroadcastState(next);
        return next;
      });
    },
    [pushBroadcastState]
  );

  const resolveOutputKeyMap = useCallback(
    (
      roiList: RoiBox[],
      customNames: Partial<Record<OcrFieldKey, string>>
    ): Record<string, string> => {
      const used = new Set<string>();
      const map: Record<string, string> = {};
      for (const roi of roiList) {
        const isStandard = (STANDARD_FIELD_KEYS as readonly string[]).includes(roi.id);
        const baseKey = isStandard
          ? roi.id
          : sanitizeFieldKey(customNames[roi.id]?.trim() || roi.label, "roi");
        let uniqueKey = baseKey;
        let idx = 2;
        while (used.has(uniqueKey)) {
          uniqueKey = `${baseKey}_${idx++}`;
        }
        used.add(uniqueKey);
        map[roi.id] = uniqueKey;
      }
      return map;
    },
    []
  );

  const buildRoiValuesSnapshot = useCallback(
    (
      roiList: RoiBox[],
      customNames: Partial<Record<OcrFieldKey, string>>,
      currentBroadcast: BroadcastState,
      currentResults: Partial<Record<OcrFieldKey, RoiReadResult>>,
      overrides: Record<string, string> = {}
    ): Record<string, string> => {
      const keyMap = resolveOutputKeyMap(roiList, customNames);
      const next: Record<string, string> = {};
      for (const roi of roiList) {
        const outKey = keyMap[roi.id];
        if (Object.prototype.hasOwnProperty.call(overrides, roi.id)) {
          next[outKey] = overrides[roi.id];
        } else if (
          Object.prototype.hasOwnProperty.call(currentBroadcast.roiValues || {}, outKey)
        ) {
          next[outKey] = currentBroadcast.roiValues[outKey];
        } else if ((STANDARD_FIELD_KEYS as readonly string[]).includes(roi.id)) {
          const stdKey = roi.id as (typeof STANDARD_FIELD_KEYS)[number];
          next[outKey] = currentResults[roi.id]?.cleanText || currentBroadcast[stdKey] || "";
        } else {
          next[outKey] = currentResults[roi.id]?.cleanText || "";
        }
      }
      return next;
    },
    [resolveOutputKeyMap]
  );

  useEffect(() => {
    const initialRoiValues = buildRoiValuesSnapshot(
      roisRef.current,
      customRoiNamesRef.current,
      INITIAL_BROADCAST_STATE,
      {}
    );
    updateBroadcastState({ roiValues: initialRoiValues });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let mounted = true;
    let permStatus: PermissionStatus | null = null;
    const desktop = getDesktopBridge();

    if (desktop?.isDesktop) {
      setCameraPermission("granted");
      desktop
        .getCameraAccessStatus?.()
        .then((status) => {
          if (!mounted) return;
          if (status === "denied" || status === "restricted") {
            setCameraPermission("denied");
          } else {
            setCameraPermission("granted");
          }
        })
        .catch(() => {});
      navigator.mediaDevices
        ?.enumerateDevices?.()
        .then((devices) => {
          if (!mounted) return;
          const videoDevices = rankCameraDevices(devices.filter((d) => d.kind === "videoinput"));
          if (videoDevices.length > 0) {
            setCameras(videoDevices);
            setSelectedCameraId((prev) => prev || videoDevices[0].deviceId);
          }
        })
        .catch(() => {});
      return () => {
        mounted = false;
      };
    }

    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "camera" as PermissionName })
        .then((status) => {
          if (!mounted) return;
          permStatus = status;
          setCameraPermission(status.state);
          status.onchange = () => {
            if (mounted) setCameraPermission(status.state);
          };
        })
        .catch(() => {});
    }
    return () => {
      mounted = false;
      if (permStatus) permStatus.onchange = null;
    };
  }, []);

  const stopActiveStreams = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setHasActiveVideoStream(false);
  }, []);

  useEffect(() => {
    return () => {
      stopActiveStreams();
      if (mediaObjectUrlRef.current) {
        URL.revokeObjectURL(mediaObjectUrlRef.current);
      }
    };
  }, [stopActiveStreams]);

  const startCameraCapture = useCallback(
    async (deviceId?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setSourceError("Camera API is not supported in this browser or context.");
        return;
      }
      stopActiveStreams();
      setSourceType("camera");
      setSourceError(null);
      setCameraConnecting(true);

      const attemptStream = async (constraints: MediaStreamConstraints) => {
        const timeout = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("CAMERA_TIMEOUT")), 12000)
        );
        return Promise.race([
          navigator.mediaDevices.getUserMedia(constraints),
          timeout,
        ]);
      };

      try {
        const desktop = getDesktopBridge();
        if (desktop?.isDesktop && desktop.getCameraAccessStatus) {
          const osStatus = await desktop.getCameraAccessStatus().catch(() => "granted");
          if (osStatus === "denied" || osStatus === "restricted") {
            setCameraPermission("denied");
            setSourceError(t.cameraDesktopDeniedHint);
            return;
          }
        }

        // Allow Windows DirectShow / MediaFoundation a brief moment to release prior stream locks
        await new Promise((resolve) => setTimeout(resolve, 120));

        const tryConstraints = async (constraints: MediaStreamConstraints): Promise<MediaStream> => {
          return attemptStream(constraints);
        };

        let stream: MediaStream | null = null;
        let lastErr: unknown = null;

        if (deviceId) {
          const attempts: MediaStreamConstraints[] = [
            { video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
            { video: { deviceId: { exact: deviceId } }, audio: false },
            { video: { deviceId: { ideal: deviceId } }, audio: false },
          ];
          for (const c of attempts) {
            try {
              stream = await tryConstraints(c);
              break;
            } catch (err) {
              lastErr = err;
              const errName = err instanceof Error ? err.name : "";
              if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
                throw err;
              }
            }
          }
        } else {
          let rankedIds: string[] = [];
          try {
            const preDevices = await navigator.mediaDevices.enumerateDevices();
            const ranked = rankCameraDevices(
              preDevices.filter((d) => d.kind === "videoinput" && Boolean(d.deviceId))
            );
            if (ranked.length > 0) {
              setCameras(ranked);
            }
            rankedIds = ranked.map((d) => d.deviceId).slice(0, 4);
          } catch {
            rankedIds = [];
          }

          const attempts: MediaStreamConstraints[] = [];
          for (const id of rankedIds) {
            attempts.push({
              video: { deviceId: { exact: id }, width: { ideal: 1280 }, height: { ideal: 720 } },
              audio: false,
            });
            attempts.push({
              video: { deviceId: { exact: id } },
              audio: false,
            });
          }
          if (attempts.length === 0) {
            attempts.push({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
          }
          attempts.push({ video: true, audio: false });

          for (const c of attempts) {
            try {
              stream = await tryConstraints(c);
              break;
            } catch (err) {
              lastErr = err;
              const errName = err instanceof Error ? err.name : "";
              if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
                throw err;
              }
            }
          }
        }

        if (!stream) {
          throw lastErr || new Error("CAMERA_TIMEOUT");
        }

        streamRef.current = stream;
        setCameraPermission("granted");

        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => {});
        }
        setHasActiveVideoStream(true);

        const activeTrackDeviceId = stream.getVideoTracks()[0]?.getSettings?.().deviceId;
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = rankCameraDevices(devices.filter((d) => d.kind === "videoinput"));
        setCameras(videoDevices);
        if (activeTrackDeviceId) {
          setSelectedCameraId(activeTrackDeviceId);
        } else if (!deviceId && videoDevices[0]) {
          setSelectedCameraId(videoDevices[0].deviceId);
        }
      } catch (err) {
        const desktop = getDesktopBridge();
        const name = err instanceof Error ? err.name : "";
        const msg = err instanceof Error ? err.message : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraPermission("denied");
          setSourceError(desktop?.isDesktop ? t.cameraDesktopDeniedHint : t.cameraDeniedHint);
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setSourceError(t.cameraNotFoundHint);
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          setSourceError(t.cameraInUseHint);
        } else if (
          msg === "CAMERA_TIMEOUT" ||
          name === "AbortError" ||
          msg.toLowerCase().includes("timeout")
        ) {
          setSourceError(t.cameraTimeoutHint);
        } else {
          setSourceError(msg || "Failed to connect camera source.");
        }
      } finally {
        setCameraConnecting(false);
      }
    },
    [
      stopActiveStreams,
      t.cameraDeniedHint,
      t.cameraDesktopDeniedHint,
      t.cameraInUseHint,
      t.cameraNotFoundHint,
      t.cameraTimeoutHint,
    ]
  );

  const handleUploadMediaFile = useCallback(
    (file: File) => {
      stopActiveStreams();
      setSourceType("media");
      setSourceError(null);

      if (mediaObjectUrlRef.current) {
        URL.revokeObjectURL(mediaObjectUrlRef.current);
        mediaObjectUrlRef.current = null;
      }

      const objectUrl = URL.createObjectURL(file);
      mediaObjectUrlRef.current = objectUrl;
      setMediaName(file.name);

      const detectedKind = classifyMediaFile(file.name, file.type);
      if (detectedKind === "video") {
        setMediaKind("video");
        mediaImageElRef.current = null;
        const vid = mediaVideoElRef.current;
        if (vid) {
          vid.onerror = () => {
            setMediaPlaying(false);
            setSourceError(t.mediaCodecError);
          };
          vid.src = objectUrl;
          vid.loop = mediaLoop;
          vid.muted = true;
          vid.load();
          vid.onloadedmetadata = () => {
            setSourceError(null);
            setMediaDuration(vid.duration || 0);
            setMediaProgress(0);
          };
          vid.ontimeupdate = () => {
            setMediaProgress(vid.currentTime || 0);
          };
          vid.onplay = () => setMediaPlaying(true);
          vid.onpause = () => setMediaPlaying(false);
          vid.play().catch(() => setMediaPlaying(false));
        }
      } else {
        setMediaKind("image");
        setMediaPlaying(false);
        setMediaDuration(0);
        setMediaProgress(0);
        const img = new Image();
        img.onload = () => {
          mediaImageElRef.current = img;
          forceNextScanCommitRef.current = true;
        };
        img.src = objectUrl;
      }
    },
    [mediaLoop, stopActiveStreams, t.mediaCodecError]
  );

  // Simulator clock ticker
  useEffect(() => {
    if (sourceType !== "simulator" || !simState.running) return;
    const isCountUpRace = isRaceSport(simState.sport);
    const tickMs = isCountUpRace ? 100 : 1000;
    const timer = setInterval(() => {
      setSimState((prev) => {
        if (!prev.running) return prev;
        if (isRaceSport(prev.sport)) {
          return {
            ...prev,
            clockSeconds: Number((prev.clockSeconds + 0.1).toFixed(2)),
          };
        }
        const nextClock = prev.clockSeconds > 0 ? prev.clockSeconds - 1 : 600;
        const nextShot = prev.shotClock > 1 ? prev.shotClock - 1 : 24;
        return {
          ...prev,
          clockSeconds: nextClock,
          shotClock: nextShot,
        };
      });
    }, tickMs);
    return () => clearInterval(timer);
  }, [sourceType, simState.running, simState.sport]);

  // Continuous render loop -> workingCanvas & visible display canvas
  useEffect(() => {
    let rafId = 0;

    const renderFrame = () => {
      const work = getWorkingCanvas();
      const transform = canvasTransformRef.current;
      const adjustments = cameraAdjustmentsRef.current;

      if (sourceType === "simulator") {
        if (!simSourceCanvasRef.current) {
          const s = document.createElement("canvas");
          s.width = 1280;
          s.height = 720;
          simSourceCanvasRef.current = s;
        }
        renderSimulatedScoreboard(simSourceCanvasRef.current, simState);
        renderTransformedSourceToCanvas(
          work,
          simSourceCanvasRef.current,
          DEFAULT_CANVAS_TRANSFORM
        );
      } else if (sourceType === "camera") {
        const video = videoRef.current;
        if (video && video.readyState >= 2 && video.videoWidth > 0) {
          renderTransformedSourceToCanvas(work, video, transform, adjustments);
        }
      } else if (sourceType === "media") {
        if (mediaKind === "image" && mediaImageElRef.current?.complete) {
          renderTransformedSourceToCanvas(
            work,
            mediaImageElRef.current,
            DEFAULT_CANVAS_TRANSFORM,
            adjustments
          );
        } else if (
          mediaKind === "video" &&
          mediaVideoElRef.current &&
          mediaVideoElRef.current.readyState >= 2
        ) {
          renderTransformedSourceToCanvas(
            work,
            mediaVideoElRef.current,
            DEFAULT_CANVAS_TRANSFORM,
            adjustments
          );
        } else {
          const wCtx = work.getContext("2d");
          if (wCtx) {
            wCtx.fillStyle = "#020617";
            wCtx.fillRect(0, 0, work.width, work.height);
          }
        }
      }

      const display = canvasRef.current;
      if (display) {
        const dCtx = display.getContext("2d");
        if (dCtx) {
          dCtx.clearRect(0, 0, display.width, display.height);
          dCtx.drawImage(work, 0, 0, display.width, display.height);
        }
      }

      if (sourceType !== "simulator") {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    sourceType,
    simState,
    canvasTransform,
    cameraAdjustments,
    mediaKind,
    mediaName,
    hasActiveVideoStream,
    activeTab,
    getWorkingCanvas,
  ]);

  // Commit OCR readings with frame stability filter & lock protection
  const commitFieldValues = useCallback(
    (
      updates: Partial<
        Record<
          OcrFieldKey,
          {
            text: string;
            confidence: number;
            rawText?: string;
            detectedTimeFormat?: ClockTimeFormat;
          }
        >
      >,
      engine: "local" | "gemini" | "manual",
      bypassStability = false
    ) => {
      const current = broadcastRef.current;
      const activeRois = roisRef.current;
      const keyMap = resolveOutputKeyMap(activeRois, customRoiNamesRef.current);
      const patch: Partial<BroadcastState> = {};
      const committedOverrides: Record<string, string> = {};
      const newLogs: OcrLogEntry[] = [];

      for (const [key, info] of Object.entries(updates)) {
        if (!info || !info.text) continue;
        const roiObj = activeRois.find((r) => r.id === key);
        if (engine !== "manual" && roiObj?.locked) {
          continue;
        }

        const clean = info.text.trim();
        const outKey = keyMap[key] || key;
        const prevVal =
          current.roiValues?.[outKey] ??
          ((STANDARD_FIELD_KEYS as readonly string[]).includes(key)
            ? String(current[key as (typeof STANDARD_FIELD_KEYS)[number]] || "")
            : "");

        if (bypassStability || engine === "manual") {
          if (prevVal !== clean) {
            committedOverrides[key] = clean;
            if ((STANDARD_FIELD_KEYS as readonly string[]).includes(key)) {
              (patch as Record<string, unknown>)[key] = clean;
            }
            newLogs.push({
              id: `${Date.now()}-${key}-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: Date.now(),
              field: key,
              previous: prevVal,
              next: clean,
              confidence: info.confidence,
              engine,
            });
          }
          continue;
        }

        const buf = stabilityBufferRef.current[key];
        if (buf && buf.value === clean) {
          buf.count += 1;
        } else {
          stabilityBufferRef.current[key] = { value: clean, count: 1 };
        }

        const requiredFrames = getRequiredStabilityFrames(
          roiObj,
          stabilityFrames,
          info.confidence,
          info.rawText,
          info.detectedTimeFormat
        );

        if (
          stabilityBufferRef.current[key].count >= requiredFrames &&
          prevVal !== clean
        ) {
          committedOverrides[key] = clean;
          if ((STANDARD_FIELD_KEYS as readonly string[]).includes(key)) {
            (patch as Record<string, unknown>)[key] = clean;
          }
          newLogs.push({
            id: `${Date.now()}-${key}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: Date.now(),
            field: key,
            previous: prevVal,
            next: clean,
            confidence: info.confidence,
            engine,
          });
        }
      }

      if (Object.keys(committedOverrides).length > 0) {
        patch.roiValues = buildRoiValuesSnapshot(
          activeRois,
          customRoiNamesRef.current,
          current,
          resultsRef.current,
          committedOverrides
        );
        updateBroadcastState(patch);
        if (newLogs.length > 0) {
          setLogs((prev) => [...newLogs, ...prev].slice(0, 80));
        }
      }
    },
    [buildRoiValuesSnapshot, resolveOutputKeyMap, stabilityFrames, updateBroadcastState]
  );

  // Local 7-Segment OCR Loop
  useEffect(() => {
    if (!ocrRunning || ocrEngine === "gemini") return;

    const runScanPass = () => {
      const canvas = workingCanvasRef.current || canvasRef.current;
      if (!canvas) return;
      const activeRois = roisRef.current.filter((r) => r.enabled);
      const nextResults: Partial<Record<OcrFieldKey, RoiReadResult>> = {};
      const fieldUpdates: Partial<
        Record<
          OcrFieldKey,
          {
            text: string;
            confidence: number;
            rawText?: string;
            detectedTimeFormat?: ClockTimeFormat;
          }
        >
      > = {};
      const formatSwitches: Record<string, ClockTimeFormat> = {};

      for (const roi of activeRois) {
        const res = processRoiWithLocalOcr(
          canvas,
          canvas.width,
          canvas.height,
          roi,
          0
        );
        nextResults[roi.id] = res;
        if (
          res.detectedTimeFormat &&
          res.confidence >= 0.72 &&
          roi.autoTimeFormat &&
          roi.timeFormat &&
          roi.timeFormat !== "none" &&
          roi.timeFormat !== "auto" &&
          res.detectedTimeFormat !== roi.timeFormat
        ) {
          formatSwitches[roi.id] = res.detectedTimeFormat;
        }
        if (res.cleanText && res.confidence >= 0.35 && !roi.locked) {
          fieldUpdates[roi.id] = {
            text: res.cleanText,
            confidence: res.confidence,
            rawText: res.rawText,
            detectedTimeFormat: res.detectedTimeFormat,
          };
        }
      }

      if (Object.keys(formatSwitches).length > 0) {
        setRois((prev) =>
          prev.map((r) => {
            const nextFmt = formatSwitches[r.id];
            if (!nextFmt) return r;
            return {
              ...r,
              timeFormat: nextFmt,
              allowColon: true,
              allowDecimal: nextFmt.includes("."),
            };
          })
        );
      }

      const mergedResults = { ...resultsRef.current, ...nextResults };
      resultsRef.current = mergedResults;
      setResults(mergedResults);

      const bypass = forceNextScanCommitRef.current;
      forceNextScanCommitRef.current = false;
      commitFieldValues(fieldUpdates, "local", bypass);
    };

    runScanPass();
    const intervalMs = Math.round(1000 / scanHz);
    const timer = setInterval(runScanPass, intervalMs);
    return () => clearInterval(timer);
  }, [ocrRunning, ocrEngine, scanHz, sourceType, simState.sport, commitFieldValues]);

  // Gemini Vision AI: Auto-Detect ROIs or Read Fields
  const runGeminiVision = useCallback(
    async (mode: "auto-detect" | "read-fields") => {
      const canvas = workingCanvasRef.current || canvasRef.current;
      if (!canvas || aiBusy) return;
      setAiBusy(true);
      setAiMessage(null);
      try {
        const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        const customFields = roisRef.current
          .filter((r) => r.enabled && !(STANDARD_FIELD_KEYS as readonly string[]).includes(r.id))
          .map((r) => ({ id: r.id, label: customRoiNamesRef.current[r.id] || r.label }));

        const resp = await fetch("/api/ocr/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: dataUrl,
            mimeType: "image/jpeg",
            mode,
            sport: broadcastRef.current.sport,
            customFields,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || "Gemini Vision request failed.");
        }

        if (mode === "auto-detect" && Array.isArray(data.boxes)) {
          const detectedMap = new Map<
            string,
            {
              value: string;
              ymin: number;
              xmin: number;
              ymax: number;
              xmax: number;
              confidence?: number;
            }
          >();
          for (const b of data.boxes) {
            if (b && typeof b.field === "string") {
              detectedMap.set(b.field, b);
            }
          }

          setRois((prev) =>
            prev.map((roi) => {
              const hit = detectedMap.get(roi.id);
              if (!hit) return { ...roi, enabled: false };
              const x = Math.max(0, Math.min(96, hit.xmin / 10));
              const y = Math.max(0, Math.min(96, hit.ymin / 10));
              const w = Math.max(3, Math.min(100 - x, (hit.xmax - hit.xmin) / 10));
              const h = Math.max(3, Math.min(100 - y, (hit.ymax - hit.ymin) / 10));
              return {
                ...roi,
                enabled: true,
                x: Number(x.toFixed(2)),
                y: Number(y.toFixed(2)),
                w: Number(w.toFixed(2)),
                h: Number(h.toFixed(2)),
              };
            })
          );

          const updates: Partial<Record<OcrFieldKey, { text: string; confidence: number }>> =
            {};
          const resUpdates: Partial<Record<OcrFieldKey, RoiReadResult>> = {};
          for (const [field, hit] of detectedMap.entries()) {
            const key = field as OcrFieldKey;
            if (hit.value) {
              const conf = typeof hit.confidence === "number" ? hit.confidence : 0.95;
              updates[key] = { text: String(hit.value), confidence: conf };
              resUpdates[key] = {
                id: key,
                rawText: String(hit.value),
                cleanText: String(hit.value),
                confidence: conf,
                previewDataUrl: results[key]?.previewDataUrl || "",
                digitCount: String(hit.value).length,
                source: "gemini",
                updatedAt: Date.now(),
              };
            }
          }
          setResults((prev) => ({ ...prev, ...resUpdates }));
          commitFieldValues(updates, "gemini", true);
          setAiMessage(t.aiDetectedMsg(detectedMap.size));
        } else {
          const conf = typeof data.confidence === "number" ? data.confidence : 0.95;
          const updates: Partial<Record<OcrFieldKey, { text: string; confidence: number }>> =
            {};
          const resUpdates: Partial<Record<OcrFieldKey, RoiReadResult>> = {};
          for (const key of STANDARD_FIELD_KEYS) {
            const val = typeof data[key] === "string" ? data[key].trim() : "";
            if (val) {
              updates[key] = { text: val, confidence: conf };
              resUpdates[key] = {
                id: key,
                rawText: val,
                cleanText: val,
                confidence: conf,
                previewDataUrl: results[key]?.previewDataUrl || "",
                digitCount: val.length,
                source: "gemini",
                updatedAt: Date.now(),
              };
            }
          }
          if (Array.isArray(data.customValues)) {
            for (const cv of data.customValues) {
              if (cv && typeof cv.id === "string" && typeof cv.value === "string" && cv.value.trim()) {
                const val = cv.value.trim();
                updates[cv.id] = { text: val, confidence: conf };
                resUpdates[cv.id] = {
                  id: cv.id,
                  rawText: val,
                  cleanText: val,
                  confidence: conf,
                  previewDataUrl: results[cv.id]?.previewDataUrl || "",
                  digitCount: val.length,
                  source: "gemini",
                  updatedAt: Date.now(),
                };
              }
            }
          }
          setResults((prev) => ({ ...prev, ...resUpdates }));
          commitFieldValues(updates, "gemini", true);
          setAiMessage(t.aiReadUpdatedMsg);
        }
      } catch (err) {
        setAiMessage(err instanceof Error ? err.message : "AI OCR failed.");
      } finally {
        setAiBusy(false);
      }
    },
    [aiBusy, commitFieldValues, results, t]
  );

  useEffect(() => {
    if (!ocrRunning || ocrEngine === "local") return;
    const intervalMs = ocrEngine === "gemini" ? 2500 : 5000;
    const timer = setInterval(() => {
      runGeminiVision("read-fields");
    }, intervalMs);
    return () => clearInterval(timer);
  }, [ocrRunning, ocrEngine, runGeminiVision]);

  const updateRoi = useCallback((id: OcrFieldKey, patch: Partial<RoiBox>) => {
    setRois((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);

  const getRoiDisplayName = useCallback(
    (id: OcrFieldKey) => {
      const custom = customRoiNames[id]?.trim();
      if (custom) return custom;
      const roi = rois.find((r) => r.id === id);
      if (roi) return lang === "id" ? roi.labelId : roi.label;
      return t.fields[id as keyof typeof t.fields] || id;
    },
    [customRoiNames, lang, rois, t.fields]
  );

  const getOutputKeyForRoi = useCallback(
    (id: OcrFieldKey) => {
      const map = resolveOutputKeyMap(rois, customRoiNames);
      return map[id] || id;
    },
    [customRoiNames, resolveOutputKeyMap, rois]
  );

  const addCustomRoi = useCallback(
    (rawName: string) => {
      const cleaned = rawName.trim();
      if (!cleaned) return;
      const id = `custom_${Date.now().toString(36)}`;
      const color = ROI_PALETTE[rois.length % ROI_PALETTE.length];
      const newBox: RoiBox = {
        id,
        label: cleaned,
        labelId: cleaned,
        enabled: true,
        x: 38,
        y: 38,
        w: 16,
        h: 14,
        color,
        channel: "luminance",
        threshold: 110,
        autoThreshold: true,
        dilate: 1,
        allowColon: false,
        allowDecimal: false,
        timeFormat: "none",
      };
      const nextRois = [...rois, newBox];
      roisRef.current = nextRois;
      setRois(nextRois);
      setSelectedRoiId(id);

      const nextRoiValues = buildRoiValuesSnapshot(
        nextRois,
        customRoiNames,
        broadcastRef.current,
        resultsRef.current
      );
      updateBroadcastState({ roiValues: nextRoiValues });
    },
    [buildRoiValuesSnapshot, customRoiNames, rois, updateBroadcastState]
  );

  const renameRoi = useCallback(
    (id: OcrFieldKey, rawName: string) => {
      const cleaned = rawName.trim();
      const nextNames = { ...customRoiNames };
      if (!cleaned) {
        delete nextNames[id];
      } else {
        nextNames[id] = cleaned;
      }
      customRoiNamesRef.current = nextNames;
      setCustomRoiNames(nextNames);
      try {
        localStorage.setItem("keyscoreocr_roi_names", JSON.stringify(nextNames));
      } catch {
        // Ignore quota errors
      }
      const nextRoiValues = buildRoiValuesSnapshot(
        roisRef.current,
        nextNames,
        broadcastRef.current,
        resultsRef.current
      );
      updateBroadcastState({ roiValues: nextRoiValues });
    },
    [buildRoiValuesSnapshot, customRoiNames, updateBroadcastState]
  );

  const deleteRoi = useCallback(
    (id: OcrFieldKey) => {
      if (rois.length <= 1) return;
      const nextRois = rois.filter((r) => r.id !== id);
      roisRef.current = nextRois;
      setRois(nextRois);
      if (selectedRoiId === id) {
        setSelectedRoiId(nextRois[0].id);
      }

      const nextNames = { ...customRoiNames };
      delete nextNames[id];
      customRoiNamesRef.current = nextNames;
      setCustomRoiNames(nextNames);
      try {
        localStorage.setItem("keyscoreocr_roi_names", JSON.stringify(nextNames));
      } catch {
        // Ignore quota errors
      }

      const nextRoiValues = buildRoiValuesSnapshot(
        nextRois,
        nextNames,
        broadcastRef.current,
        resultsRef.current
      );
      updateBroadcastState({ roiValues: nextRoiValues });
    },
    [buildRoiValuesSnapshot, customRoiNames, rois, selectedRoiId, updateBroadcastState]
  );

  const handleSelectSimulatorSport = useCallback(
    (nextSport: SportType) => {
      const nextSim = createDefaultSimulatorState(nextSport);
      const nextRois = createSimulatorRois(nextSport);
      setSimState(nextSim);
      roisRef.current = nextRois;
      resultsRef.current = {};
      stabilityBufferRef.current = {};
      forceNextScanCommitRef.current = true;
      setRois(nextRois);
      setResults({});
      setSelectedRoiId(nextRois[0]?.id || "homeScore");

      const nextClock = isRaceSport(nextSport) ? "01:23.45" : "14:35";
      const seededBroadcast: BroadcastState = {
        ...broadcastRef.current,
        sport: nextSport,
        homeScore: String(nextSim.homeScore),
        awayScore: String(nextSim.awayScore),
        clock: nextClock,
        shotClock: String(nextSim.shotClock),
        period: String(nextSim.period),
        homeFouls: String(nextSim.homeFouls),
        awayFouls: String(nextSim.awayFouls),
      };
      const rebuiltRoiValues = buildRoiValuesSnapshot(
        nextRois,
        customRoiNamesRef.current,
        seededBroadcast,
        {}
      );
      updateBroadcastState({
        sport: nextSport,
        homeScore: seededBroadcast.homeScore,
        awayScore: seededBroadcast.awayScore,
        clock: seededBroadcast.clock,
        shotClock: seededBroadcast.shotClock,
        period: seededBroadcast.period,
        homeFouls: seededBroadcast.homeFouls,
        awayFouls: seededBroadcast.awayFouls,
        roiValues: rebuiltRoiValues,
      });
    },
    [buildRoiValuesSnapshot, updateBroadcastState]
  );

  const handleManualOverride = useCallback(
    (field: OcrFieldKey, nextVal: string) => {
      const cleaned = nextVal.trim();
      if (!cleaned) return;
      if (sourceType === "simulator" && (field === "homeScore" || field === "awayScore")) {
        const parsed = parseInt(cleaned, 10);
        if (Number.isFinite(parsed)) {
          setSimState((s) => ({ ...s, [field]: Math.max(0, parsed) }));
        }
      }
      commitFieldValues({ [field]: { text: cleaned, confidence: 1 } }, "manual", true);
    },
    [commitFieldValues, sourceType]
  );

  const adjustNumeric = (field: "homeScore" | "awayScore", delta: number) => {
    if (sourceType === "simulator") {
      setSimState((s) => ({ ...s, [field]: Math.max(0, s[field] + delta) }));
    }
    const cur = parseInt(broadcastState[field] || "0", 10) || 0;
    const nextVal = String(Math.max(0, cur + delta));
    commitFieldValues({ [field]: { text: nextVal, confidence: 1 } }, "manual", true);
  };

  // Venue Profile actions
  const handleSaveProfile = useCallback(
    (name: string) => {
      const newProfile: VenueProfile = {
        id: `prof_${Date.now().toString(36)}`,
        name,
        sport: broadcastRef.current.sport,
        rois: roisRef.current,
        customRoiNames: customRoiNamesRef.current,
        canvasTransform: canvasTransformRef.current,
        cameraAdjustments: cameraAdjustmentsRef.current,
        updatedAt: Date.now(),
      };
      setProfiles((prev) => [newProfile, ...prev]);
    },
    []
  );

  const handleLoadProfile = useCallback(
    (profileId: string) => {
      const target = profiles.find((p) => p.id === profileId);
      if (!target) return;
      roisRef.current = target.rois;
      customRoiNamesRef.current = target.customRoiNames || {};
      setRois(target.rois);
      setCustomRoiNames(target.customRoiNames || {});
      setCanvasTransform({
        ...DEFAULT_CANVAS_TRANSFORM,
        ...(target.canvasTransform || {}),
      });
      setCameraAdjustments(target.cameraAdjustments || DEFAULT_CAMERA_ADJUSTMENTS);
      setSelectedRoiId(target.rois[0]?.id || "homeScore");
      forceNextScanCommitRef.current = true;
      const rebuilt = buildRoiValuesSnapshot(
        target.rois,
        target.customRoiNames || {},
        broadcastRef.current,
        resultsRef.current
      );
      updateBroadcastState({ sport: target.sport, roiValues: rebuilt });
    },
    [buildRoiValuesSnapshot, profiles, updateBroadcastState]
  );

  const handleDeleteProfile = useCallback((profileId: string) => {
    setProfiles((prev) => prev.filter((p) => p.id !== profileId));
  }, []);

  const handleImportProfiles = useCallback((rawJson: string) => {
    const imported = parseVenueProfilesJson(rawJson);
    if (imported.length === 0) return 0;
    setProfiles((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const fresh = imported.filter((p) => !existingIds.has(p.id));
      return [...fresh, ...prev];
    });
    return imported.length;
  }, []);

  // Local File / Folder Sync handlers
  const handleLinkLocalFile = useCallback(
    async (fmt: ExportFileFormat, field: string) => {
      const w = window as unknown as {
        showSaveFilePicker?: (opts: {
          suggestedName?: string;
          types?: { description: string; accept: Record<string, string[]> }[];
        }) => Promise<FileSystemFileHandle>;
      };
      if (!w.showSaveFilePicker) return;
      const mimeByFmt: Record<string, string[]> =
        fmt === "json"
          ? { "application/json": [".json"] }
          : fmt === "xml"
          ? { "application/xml": [".xml"] }
          : { "text/plain": [".txt"] };
      const suggestedName =
        field && field !== "all"
          ? `${field}.${fmt}`
          : `scoreboard-${broadcastRef.current.sessionId}.${fmt}`;
      try {
        const handle = await w.showSaveFilePicker({
          suggestedName,
          types: [{ description: `${fmt.toUpperCase()} Live Feed`, accept: mimeByFmt }],
        });
        linkedDirHandleRef.current = null;
        linkedFileHandleRef.current = handle;
        setLinkedTargetType("file");
        setLinkedFileName(handle.name);
        await flushLinkedLocalFile(broadcastRef.current, fmt, field);
      } catch {
        // User cancelled
      }
    },
    [flushLinkedLocalFile]
  );

  const handleLinkLocalFolder = useCallback(
    async (fmt: ExportFileFormat, field: string) => {
      const w = window as unknown as {
        showDirectoryPicker?: (opts?: { mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle>;
      };
      if (!w.showDirectoryPicker) return;
      try {
        const dirHandle = await w.showDirectoryPicker({ mode: "readwrite" });
        linkedFileHandleRef.current = null;
        linkedDirHandleRef.current = dirHandle;
        setLinkedTargetType("folder");
        setLinkedFileName(dirHandle.name);
        await flushLinkedLocalFile(broadcastRef.current, fmt, field);
      } catch {
        // User cancelled
      }
    },
    [flushLinkedLocalFile]
  );

  const handleUnlinkLocalFile = useCallback(() => {
    linkedFileHandleRef.current = null;
    linkedDirHandleRef.current = null;
    setLinkedTargetType(null);
    setLinkedFileName(null);
  }, []);

  const enabledResults = Object.values(results).filter(
    (r): r is RoiReadResult => Boolean(r)
  );
  const avgConfidence =
    enabledResults.length > 0
      ? Math.round(
          (enabledResults.reduce((acc, r) => acc + r.confidence, 0) /
            enabledResults.length) *
            100
        )
      : 0;

  return (
    <div
      data-skin={skin}
      style={skinStyle.cssVars as CSSProperties}
      className={`skin-canvas min-h-screen flex flex-col ${
        activeTab === "controller" ? "lg:h-dvh lg:overflow-hidden" : ""
      } ${skin === "3d" ? "skin-3d" : ""}`}
    >
      {/* Hidden capture elements */}
      <video ref={videoRef} playsInline muted className="hidden" />
      <video ref={mediaVideoElRef} playsInline muted className="hidden" />

      {/* 3-Zone Top Bar Contract */}
      <header className="skin-header border-b border-zinc-200 dark:border-zinc-800/90">
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-x-5 gap-y-1.5 px-3 py-1.5 sm:px-5 sm:py-2">
          {/* Zone 1: Brand Title */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="#studio"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab("studio");
              }}
              className="text-xs sm:text-[13px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0"
            >
              {brandName}
            </a>
            {desktopTrialDays !== null && (
              <button
                type="button"
                onClick={() => getDesktopBridge()?.openActivation?.()}
                className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[9.5px] font-medium text-zinc-200 hover:bg-zinc-700 transition-colors whitespace-nowrap"
                title="Enter a license key to upgrade to KeyScore OCR Pro v3.0.0"
              >
                {desktopTrialDays}d Trial · Activate Pro
              </button>
            )}
          </div>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary"
            className="order-3 sm:order-2 flex w-full sm:w-auto items-center justify-between sm:justify-start gap-2 sm:gap-4 overflow-x-auto text-[10px] sm:text-[10.5px] font-medium border-t border-zinc-200 dark:border-zinc-800/80 pt-1.5 sm:border-t-0 sm:pt-0"
          >
            {(
              [
                { id: "designer", label: t.navDesigner },
                { id: "controller", label: t.navController },
                { id: "studio", label: t.navStudio },
                { id: "feeds", label: t.navOutputData },
                { id: "settings", label: t.navSettings },
              ] as { id: ActiveTab; label: string }[]
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`border-b-2 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "skin-nav-active text-zinc-900 dark:text-zinc-100 font-semibold"
                      : "border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action + Compact PWA Install */}
          <div className="order-2 sm:order-3 flex items-center gap-1.5 shrink-0">
            <PWAInstallButton lang={lang} compact />
            <button
              type="button"
              onClick={() => setOcrRunning((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                ocrRunning
                  ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:opacity-90"
                  : "border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800"
              }`}
            >
              {ocrRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              <span>{ocrRunning ? t.pauseOcr : t.startOcr}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Studio Toolbar (Input Sources + OCR Engine + AI Auto-Detect) */}
      {activeTab === "studio" && (
        <div className="skin-toolbar border-b border-zinc-200 dark:border-zinc-800">
          <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 py-1.5 sm:px-5 sm:py-2">
            {/* Left: Input Source Switcher */}
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <div className="flex flex-wrap items-center gap-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    stopActiveStreams();
                    setSourceError(null);
                    setSourceType("simulator");
                    const preset = createSimulatorRois(simState.sport);
                    roisRef.current = preset;
                    resultsRef.current = {};
                    stabilityBufferRef.current = {};
                    forceNextScanCommitRef.current = true;
                    setRois(preset);
                    setResults({});
                    const rebuilt = buildRoiValuesSnapshot(
                      preset,
                      customRoiNames,
                      broadcastRef.current,
                      {}
                    );
                    updateBroadcastState({ sport: simState.sport, roiValues: rebuilt });
                  }}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    sourceType === "simulator"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  <Video className="h-3 w-3" />
                  <span>{t.ledSimulator}</span>
                </button>

                <button
                  type="button"
                  disabled={cameraConnecting}
                  onClick={() => startCameraCapture()}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                    sourceType === "camera"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  <Camera className="h-3 w-3" />
                  <span>{cameraConnecting ? t.cameraConnecting : t.cameraFeed}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopActiveStreams();
                    setSourceError(null);
                    setSourceType("media");
                  }}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    sourceType === "media"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  <FileVideo className="h-3 w-3" />
                  <span>{t.mediaFile}</span>
                </button>
              </div>

              {sourceType === "simulator" && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                    {t.sportVariantLabel}:
                  </span>
                  <select
                    aria-label={t.sportVariantLabel}
                    value={simState.sport}
                    onChange={(e) =>
                      handleSelectSimulatorSport(e.target.value as SportType)
                    }
                    className="rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[10px] font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    <option value="basketball">{t.sports.basketball}</option>
                    <option value="futsal">{t.sports.futsal}</option>
                    <option value="volleyball">{t.sports.volleyball}</option>
                    <option value="badminton">{t.sports.badminton}</option>
                    <option value="baseball">{t.sports.baseball}</option>
                    <option value="cricket">{t.sports.cricket}</option>
                    <option value="hockey">{t.sports.hockey}</option>
                    <option value="judo">{t.sports.judo}</option>
                    <option value="boxing">{t.sports.boxing}</option>
                    <option value="race">{t.sports.race}</option>
                    <option value="run_race">{t.sports.run_race}</option>
                    <option value="swimming">{t.sports.swimming}</option>
                    <option value="cycling">{t.sports.cycling}</option>
                    <option value="rowing">{t.sports.rowing}</option>
                    <option value="horse_racing">{t.sports.horse_racing}</option>
                  </select>
                </div>
              )}

              {sourceType === "camera" && (
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  {cameras.length > 0 && (
                    <select
                      value={selectedCameraId}
                      disabled={cameraConnecting}
                      onChange={(e) => {
                        setSelectedCameraId(e.target.value);
                        startCameraCapture(e.target.value);
                      }}
                      className="max-w-full min-w-0 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[10px] text-zinc-800 dark:text-zinc-200"
                    >
                      {cameras.map((cam, i) => (
                        <option key={cam.deviceId || i} value={cam.deviceId}>
                          {cam.label || `Camera ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    disabled={cameraConnecting}
                    onClick={() => startCameraCapture(selectedCameraId || undefined)}
                    className="rounded border border-zinc-200 dark:border-zinc-700 px-2 py-1 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {t.retryCamera}
                  </button>
                </div>
              )}

              {profiles.length > 0 && (
                <select
                  aria-label={t.venueProfilesTitle}
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      handleLoadProfile(e.target.value);
                      e.target.value = "";
                    }
                  }}
                  className="rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-[10px] text-zinc-700 dark:text-zinc-200"
                >
                  <option value="">{t.venueProfilesTitle}...</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Right: OCR Engine Mode + AI Auto-Detect */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-0.5 rounded bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-0.5">
                {(
                  [
                    { id: "local", label: "7-Seg Local" },
                    { id: "gemini", label: "Gemini AI" },
                    { id: "hybrid", label: "Hybrid" },
                  ] as { id: OcrEngineMode; label: string }[]
                ).map((eng) => (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => setOcrEngine(eng.id)}
                    className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      ocrEngine === eng.id
                        ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                        : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                    }`}
                  >
                    {eng.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={aiBusy}
                onClick={() => runGeminiVision("auto-detect")}
                className="inline-flex items-center gap-1 rounded border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1 text-[10px] font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3 w-3" />
                <span>{aiBusy ? t.detecting : "AI Auto-Detect ROI"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      {activeTab === "designer" ? (
        <main className="flex-1 flex flex-col min-h-0">
          <ScoreboardDesigner
            lang={lang}
            sport={simState.sport}
            broadcastState={broadcastState}
            templates={overlayTemplates}
            activeTemplateId={activeDesignerTemplateId}
            onSelectTemplate={setActiveDesignerTemplateId}
            onSaveTemplate={(tpl) => {
              const stamped: OverlayTemplate = { ...tpl, updatedAt: Date.now() };
              setOverlayTemplates((prev) => {
                const exists = prev.some((item) => item.id === stamped.id);
                return exists
                  ? prev.map((item) => (item.id === stamped.id ? stamped : item))
                  : [stamped, ...prev];
              });
            }}
            onSaveAsTemplate={(tpl, newName) => {
              const copy: OverlayTemplate = {
                ...structuredClone(tpl),
                id: `tpl_${Date.now().toString(36)}`,
                name: newName,
                updatedAt: Date.now(),
              };
              setOverlayTemplates((prev) => [copy, ...prev]);
              setActiveDesignerTemplateId(copy.id);
              return copy;
            }}
            onDeleteTemplate={(id) => {
              if (overlayTemplates.length <= 1) return;
              const remaining = overlayTemplates.filter((item) => item.id !== id);
              setOverlayTemplates(remaining);
              if (activeDesignerTemplateId === id && remaining[0]) {
                setActiveDesignerTemplateId(remaining[0].id);
              }
            }}
            onSendToController={(templateId) => {
              setControllerState((prev) => {
                const alreadyAssigned = prev.slots.some(
                  (s) => s.templateId === templateId
                );
                const nextSlots = alreadyAssigned
                  ? prev.slots
                  : prev.slots.map((s) =>
                      s.slotIndex === 1
                        ? {
                            ...s,
                            templateId,
                            label:
                              overlayTemplates.find((x) => x.id === templateId)?.name ||
                              s.label,
                          }
                        : s
                    );
                return {
                  ...prev,
                  previewTemplateId: templateId,
                  slots: nextSlots,
                  updatedAt: Date.now(),
                };
              });
              setActiveTab("controller");
            }}
          />
        </main>
      ) : activeTab === "controller" ? (
        <main className="flex-1 flex flex-col min-h-0">
          <OverlayController
            lang={lang}
            broadcastState={overlaySyncedState}
            templates={overlayTemplates}
            controller={controllerState}
            networkRunning={netStatus.running}
            networkPort={netStatus.port}
            networkAllowLan={netStatus.allowLan}
            networkHostMode={networkHostMode}
            networkLanIps={netStatus.lanIps}
            onChangeController={setControllerState}
            onSyncOcrNow={() => {
              forceNextScanCommitRef.current = true;
              const snap = broadcastRef.current;
              setOverlaySyncedState(snap);
              fetch(
                `/api/session/${encodeURIComponent(snap.sessionId)}/state?syncOverlay=1`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(snap),
                }
              ).catch(() => {});
              fetch("/api/overlay/templates", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ templates: overlayTemplates }),
              }).catch(() => {});
              const sid = controllerState.sessionId || snap.sessionId || "live";
              fetch(`/api/overlay/controller/${encodeURIComponent(sid)}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(controllerState),
              }).catch(() => {});
            }}
            onOpenInDesigner={(templateId) => {
              setActiveDesignerTemplateId(templateId);
              setActiveTab("designer");
            }}
          />
        </main>
      ) : activeTab === "feeds" ? (
        <main className="flex-1">
          <ObsFeedsPanel
            lang={lang}
            state={broadcastState}
            rois={rois}
            customRoiNames={customRoiNames}
            logs={logs}
            stabilityFrames={stabilityFrames}
            onClearLogs={() => setLogs([])}
            outputFormat={outputFormat}
            onChangeOutputFormat={(fmt) => {
              setOutputFormat(fmt);
              if (linkedFileHandleRef.current || linkedDirHandleRef.current) {
                flushLinkedLocalFile(broadcastRef.current, fmt, outputFieldRef.current);
              }
            }}
            outputField={outputField}
            onChangeOutputField={(field) => {
              setOutputField(field);
              if (linkedFileHandleRef.current || linkedDirHandleRef.current) {
                flushLinkedLocalFile(broadcastRef.current, outputFormatRef.current, field);
              }
            }}
            linkedFileName={linkedFileName}
            linkedTargetType={linkedTargetType}
            canLinkLocalFile={canLinkLocalFile}
            canLinkLocalFolder={canLinkLocalFolder}
            onLinkLocalFile={handleLinkLocalFile}
            onLinkLocalFolder={handleLinkLocalFolder}
            onUnlinkLocalFile={handleUnlinkLocalFile}
            hostMode={networkHostMode}
            onChangeHostMode={setNetworkHostMode}
            onNetworkStatusChange={setNetStatus}
          />
        </main>
      ) : activeTab === "settings" ? (
        <main className="flex-1">
          <SettingsPanel
            lang={lang}
            onChangeLang={setLang}
            darkMode={darkMode}
            onToggleDarkMode={setDarkMode}
            skin={skin}
            onChangeSkin={setSkin}
            customSkin={customSkin}
            onChangeCustomSkin={setCustomSkin}
            sessionId={broadcastState.sessionId}
            onChangeSessionId={(id) => {
              updateBroadcastState({ sessionId: id });
              setControllerState((prev) => ({ ...prev, sessionId: id }));
            }}
            stabilityFrames={stabilityFrames}
            onChangeStabilityFrames={setStabilityFrames}
            scanHz={scanHz}
            onChangeScanHz={setScanHz}
            profiles={profiles}
            onSaveProfile={handleSaveProfile}
            onLoadProfile={handleLoadProfile}
            onDeleteProfile={handleDeleteProfile}
            onImportProfiles={handleImportProfiles}
            licenseInfo={licenseInfo}
            onOpenActivation={
              getDesktopBridge()?.isDesktop
                ? () => getDesktopBridge()?.openActivation?.()
                : undefined
            }
          />
        </main>
      ) : (
        <main className="mx-auto w-full max-w-[1920px] flex-1 p-2 sm:p-4">
          {(sourceError || aiMessage) && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-[10px]">
              <span className={sourceError ? "text-zinc-100 font-semibold" : "text-zinc-300 font-medium"}>
                {sourceError || aiMessage}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSourceError(null);
                  setAiMessage(null);
                }}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                {t.dismiss}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-12 items-start">
            {/* Left Viewport: Canvas + Transform Controls */}
            <DraggablePanel
              panelId="viewport"
              title="Scoreboard Viewport & Calibration"
              draggingId={studioDragId}
              dragOverId={studioDragOverId}
              onDragStartPanel={setStudioDragId}
              onDragOverPanel={setStudioDragOverId}
              onDropPanel={handleStudioDrop}
              onDragEndPanel={() => {
                setStudioDragId(null);
                setStudioDragOverId(null);
              }}
              style={{ order: studioPanelOrder.indexOf("viewport") }}
              className="min-w-0 md:col-span-7 lg:col-span-8 rounded-lg border border-zinc-300/60 dark:border-zinc-800/80 overflow-hidden"
            >
            <div className="p-2.5 space-y-2.5 sm:space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  <span>
                    {ocrRunning ? `${scanHz} Hz · ${ocrEngine}` : t.paused}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.confidence} {avgConfidence}%
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowGrid((g) => !g)}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] transition-colors ${
                      showGrid
                        ? "border-zinc-400 dark:border-zinc-500 bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                        : "border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <Grid className="h-3 w-3" />
                    <span>Grid</span>
                  </button>

                  {sourceType === "camera" && (
                    <button
                      type="button"
                      onClick={() => setCanvasTransform(DEFAULT_CANVAS_TRANSFORM)}
                      className="inline-flex items-center gap-1 rounded border border-zinc-200 dark:border-zinc-800 px-2 py-0.5 text-[11px] hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{t.resetCanvas}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const reset = createSimulatorRois(simState.sport);
                      roisRef.current = reset;
                      setRois(reset);
                      setSelectedRoiId(reset[0]?.id || "homeScore");
                      const rebuilt = buildRoiValuesSnapshot(
                        reset,
                        customRoiNames,
                        broadcastRef.current,
                        resultsRef.current
                      );
                      updateBroadcastState({ roiValues: rebuilt });
                    }}
                    className="rounded border border-zinc-200 dark:border-zinc-800 px-2 py-0.5 text-[11px] hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    {t.resetRois}
                  </button>
                </div>
              </div>

              <RoiCanvas
                canvasRef={canvasRef}
                rois={rois}
                selectedRoiId={selectedRoiId}
                results={results}
                showGrid={showGrid}
                hideRois={
                  (sourceType === "camera" && !hasActiveVideoStream) ||
                  (sourceType === "media" && mediaKind === "none")
                }
                onSelectRoi={setSelectedRoiId}
                onUpdateRoi={updateRoi}
                overlaySlot={
                  sourceType === "camera" && !hasActiveVideoStream ? (
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/90 p-4 text-center">
                      <div className="max-w-md space-y-2.5">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200">
                          <Camera className="h-4 w-4" />
                        </div>
                        <h3 className="text-xs sm:text-sm font-semibold text-zinc-100">
                          {cameraConnecting
                            ? t.cameraConnecting
                            : getDesktopBridge()?.isDesktop && cameraPermission !== "denied"
                              ? t.cameraFeed
                              : t.cameraAccessTitle}
                        </h3>
                        <p className="text-[11px] leading-relaxed text-zinc-300">
                          {cameraConnecting
                            ? t.cameraAccessDesc
                            : sourceError ||
                              (cameraPermission === "denied"
                                ? getDesktopBridge()?.isDesktop
                                  ? t.cameraDesktopDeniedHint
                                  : t.cameraDeniedHint
                                : t.cameraAccessDesc)}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={cameraConnecting}
                            onClick={() => startCameraCapture(selectedCameraId || undefined)}
                            className="inline-flex items-center gap-1.5 rounded bg-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
                          >
                            <Camera className="h-3.5 w-3.5" />
                            <span>
                              {cameraConnecting
                                ? t.cameraConnecting
                                : getDesktopBridge()?.isDesktop && cameraPermission !== "denied"
                                  ? t.retryCamera
                                  : t.allowCameraAccess}
                            </span>
                          </button>
                          {getDesktopBridge()?.isDesktop && cameraPermission === "denied" && (
                            <button
                              type="button"
                              onClick={() => getDesktopBridge()?.openCameraPrivacySettings?.()}
                              className="inline-flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-800"
                            >
                              <span>{t.openCameraSettings}</span>
                            </button>
                          )}
                          {isEmbedded && !getDesktopBridge()?.isDesktop && (
                            <a
                              href={typeof window !== "undefined" ? window.location.href : "/"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-800"
                            >
                              <span>{t.openInNewTab}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : sourceType === "media" && mediaKind === "none" ? (
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const file = e.dataTransfer.files?.[0];
                        if (file) handleUploadMediaFile(file);
                      }}
                      className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/90 p-4 text-center"
                    >
                      <div className="max-w-md space-y-2.5">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200">
                          <FileVideo className="h-4 w-4" />
                        </div>
                        <h3 className="text-xs sm:text-sm font-semibold text-zinc-100">
                          {t.mediaFile}
                        </h3>
                        <p className="text-[11px] leading-relaxed text-zinc-300">
                          {t.mediaNoFileHint}
                        </p>
                        <div className="pt-1">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-zinc-200">
                            <FileVideo className="h-3.5 w-3.5" />
                            <span>{t.chooseMediaFile}</span>
                            <input
                              type="file"
                              accept={MEDIA_FILE_ACCEPT}
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadMediaFile(file);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  ) : undefined
                }
              />

              <CameraTransformBar
                lang={lang}
                sourceType={sourceType}
                canvasTransform={canvasTransform}
                onChangeTransform={setCanvasTransform}
                onResetTransform={() => setCanvasTransform(DEFAULT_CANVAS_TRANSFORM)}
                cameraAdjustments={cameraAdjustments}
                onChangeAdjustments={setCameraAdjustments}
                onResetAdjustments={() => setCameraAdjustments(DEFAULT_CAMERA_ADJUSTMENTS)}
                mediaKind={mediaKind}
                mediaName={mediaName}
                mediaPlaying={mediaPlaying}
                mediaLoop={mediaLoop}
                mediaProgress={mediaProgress}
                mediaDuration={mediaDuration}
                onToggleMediaPlay={() => {
                  const vid = mediaVideoElRef.current;
                  if (!vid) return;
                  if (vid.paused) vid.play().catch(() => {});
                  else vid.pause();
                }}
                onToggleMediaLoop={() => {
                  setMediaLoop((prev) => {
                    const next = !prev;
                    if (mediaVideoElRef.current) mediaVideoElRef.current.loop = next;
                    return next;
                  });
                }}
                onSeekMedia={(sec) => {
                  const vid = mediaVideoElRef.current;
                  if (!vid) return;
                  vid.currentTime = sec;
                  setMediaProgress(sec);
                }}
                onUploadMediaFile={handleUploadMediaFile}
              />

              {sourceType === "simulator" && (
                <SimulatorControls
                  lang={lang}
                  simState={simState}
                  onUpdateSim={setSimState}
                />
              )}
            </div>
            </DraggablePanel>

            {/* Right Inspector */}
            <DraggablePanel
              panelId="sidebar"
              title="ROI & OCR Inspector"
              draggingId={studioDragId}
              dragOverId={studioDragOverId}
              onDragStartPanel={setStudioDragId}
              onDragOverPanel={setStudioDragOverId}
              onDropPanel={handleStudioDrop}
              onDragEndPanel={() => {
                setStudioDragId(null);
                setStudioDragOverId(null);
              }}
              style={{ order: studioPanelOrder.indexOf("sidebar") }}
              className="min-w-0 md:col-span-5 lg:col-span-4 rounded-lg border border-zinc-300/60 dark:border-zinc-800/80 overflow-hidden"
            >
            <StudioSidebar
              lang={lang}
              sport={simState.sport}
              broadcastState={broadcastState}
              rois={rois}
              selectedRoiId={selectedRoiId}
              results={results}
              aiBusy={aiBusy}
              getRoiDisplayName={getRoiDisplayName}
              getOutputKeyForRoi={getOutputKeyForRoi}
              onSelectRoi={setSelectedRoiId}
              onUpdateRoi={updateRoi}
              onAddCustomRoi={addCustomRoi}
              onRenameRoi={renameRoi}
              onDeleteRoi={deleteRoi}
              onManualOverride={handleManualOverride}
              onAdjustNumeric={adjustNumeric}
              onOpenOutputData={() => setActiveTab("feeds")}
              onRunGeminiRead={() => runGeminiVision("read-fields")}
            />
            </DraggablePanel>
          </div>
        </main>
      )}

      <OfflineIndicator lang={lang} />
    </div>
  );
}
