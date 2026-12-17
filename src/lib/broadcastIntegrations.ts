import type { BroadcastState } from "../types";
import {
  buildOutputJson,
  buildOutputTxt,
  buildOutputXml,
  getActiveOutputEntries,
} from "./outputFormatter";

export type BroadcastPlatformId =
  | "vmix"
  | "obs"
  | "wirecast"
  | "casparcg"
  | "newblue"
  | "live-score-app"
  | "tricaster"
  | "xpression"
  | "lyric"
  | "vizrt"
  | "singular.live"
  | "wtvision"
  | "epiphan"
  | "flowics"
  | "magicsoft"
  | "classx"
  | "grafster";

export type BroadcastTransportType = "file-http" | "tcp" | "udp" | "ws" | "http-get" | "http-put" | "http-post" | "multi-txt";

export interface BroadcastPlatformVariant {
  id: string;
  label: string;
  transport: BroadcastTransportType;
  defaultEndpoint: string;
  placeholder: string;
  hint: string;
}

export interface BroadcastPlatformMeta {
  id: BroadcastPlatformId;
  name: string;
  docUrl: string;
  protocolBadge: string;
  summary: string;
  summaryId: string;
  fieldHint: string;
  fieldHintId: string;
  supportsDirectPush: boolean;
  variants: BroadcastPlatformVariant[];
}

export interface BroadcastTargetOptions {
  variant?: string;
  fileFormat?: "json" | "xml" | "txt";
  outputField?: string;
  classxContent?: string;
  casparTemplate?: string;
  xpressionWidth?: number;
  sendEverySecond?: boolean;
  includeTeamNames?: boolean;
}

export interface BroadcastTargetConfig {
  id: string;
  sessionId: string;
  platform: BroadcastPlatformId;
  name: string;
  endpoint: string;
  enabled: boolean;
  options: BroadcastTargetOptions;
}

export interface ParsedEndpoint {
  ok: boolean;
  error?: string;
  scheme?: string;
  host?: string;
  port?: number;
  path?: string;
  authHeader?: string;
  cleanUrl?: string;
  // CasparCG specifics
  casparChannel?: number;
  casparLayer?: number;
  casparFlashLayer?: number;
  // Lyric specifics
  lyricMessageNumber?: string;
  // Vizrt specifics
  vizSharedPath?: string;
  // singular.live specifics
  singularComposition?: string;
}

export interface BuiltWirePayload {
  transport: BroadcastTransportType;
  previewText: string;
  packets: Array<{
    payloadText: string;
    payloadBytesHex?: string;
    httpUrl?: string;
    httpMethod?: "GET" | "PUT" | "POST";
    httpHeaders?: Record<string, string>;
    httpBody?: string;
    wsUrl?: string;
    tcpHost?: string;
    tcpPort?: number;
    udpHost?: string;
    udpPort?: number;
    isBinaryStx?: boolean;
    isNullTerminated?: boolean;
  }>;
  multipleTxtFiles?: Record<string, string>;
}

export const BROADCAST_INTEGRATIONS: BroadcastPlatformMeta[] = [
  {
    id: "vmix",
    name: "vMix",
    docUrl: "https://scoreboard-ocr.com/vmix",
    protocolBadge: "XML / JSON / TXT",
    summary: "Live Data Sources (XML/JSON/TXT HTTP feed or auto-synced local file) for vMix GT Title Designer.",
    summaryId: "Data Source XML/JSON/TXT real-time (endpoint HTTP atau sinkron file lokal otomatis) untuk vMix Title.",
    fieldHint: "In vMix: Add Data Source -> XML/JSON and paste the Live Feed URL or select the synced local file.",
    fieldHintId: "Di vMix: Data Sources Manager -> XML/JSON lalu tempel URL Live Feed atau pilih file lokal tersinkron.",
    supportsDirectPush: false,
    variants: [
      {
        id: "file-http",
        label: "vMix Data Source (File & HTTP)",
        transport: "file-http",
        defaultEndpoint: "http://127.0.0.1:1024/all.xml",
        placeholder: "http://127.0.0.1:1024/all.xml",
        hint: "Supports auto-synced local XML/JSON/TXT file or live HTTP feed polling.",
      },
    ],
  },
  {
    id: "obs",
    name: "OBS Studio",
    docUrl: "https://scoreboard-ocr.com/obs",
    protocolBadge: "BROWSER / TXT",
    summary: "Browser Source live scoreboard overlay or Text (GDI+) per-field local/HTTP TXT sources.",
    summaryId: "Browser Source overlay papan skor langsung atau sumber teks lokal/HTTP TXT untuk Text (GDI+) OBS.",
    fieldHint: "Add Browser Source using the Overlay URL, or Text (GDI+) reading the auto-synced TXT file.",
    fieldHintId: "Tambahkan Browser Source dengan URL Overlay, atau Text (GDI+) membaca file TXT tersinkron.",
    supportsDirectPush: false,
    variants: [
      {
        id: "browser-txt",
        label: "Browser Overlay & Text (GDI+)",
        transport: "file-http",
        defaultEndpoint: "http://127.0.0.1:1024/overlay?session=live",
        placeholder: "http://127.0.0.1:1024/overlay?session=live",
        hint: "Provides Browser Source scoreboard overlay and single/multi TXT files for OBS.",
      },
    ],
  },
  {
    id: "wirecast",
    name: "Wirecast",
    docUrl: "https://scoreboard-ocr.com/wirecast",
    protocolBadge: "TXT / HTTP",
    summary: "Multiple per-field TXT files (10x/s in Wirecast v12+) or Browser Window overlay URL.",
    summaryId: "Multiple file TXT per field (10x/dtk di Wirecast v12+) atau Browser Window URL.",
    fieldHint: "Use Wirecast Text -> Source: File per field (.txt), or add a Web Page source using the Overlay URL.",
    fieldHintId: "Gunakan Wirecast Text -> Source: File per field (.txt), atau tambahkan Browser Window dengan URL Overlay.",
    supportsDirectPush: false,
    variants: [
      {
        id: "multi-txt",
        label: "Multiple TXT Files / LAN Feed",
        transport: "multi-txt",
        defaultEndpoint: "http://127.0.0.1:1024",
        placeholder: "http://127.0.0.1:1024",
        hint: "Generates individual <field>.txt files and LAN TXT endpoints updated in real time.",
      },
    ],
  },
  {
    id: "casparcg",
    name: "CasparCG",
    docUrl: "https://scoreboard-ocr.com/casparcg",
    protocolBadge: "TCP AMCP",
    summary: "Sends AMCP CG UPDATE XML commands directly to CasparCG Server over TCP.",
    summaryId: "Mengirim perintah AMCP CG UPDATE XML langsung ke CasparCG Server melalui TCP.",
    fieldHint: "Format: host:port/channel/layer/flash_layer (e.g. localhost:5250/1/20/1). Match ROI names to Flash/HTML fields.",
    fieldHintId: "Format: host:port/channel/layer/flash_layer (mis. localhost:5250/1/20/1). Samakan nama ROI dengan template CasparCG.",
    supportsDirectPush: true,
    variants: [
      {
        id: "amcp",
        label: "CasparCG AMCP TCP",
        transport: "tcp",
        defaultEndpoint: "localhost:5250/1/20/1",
        placeholder: "localhost:5250/1/20/1",
        hint: "Sends CG <ch>-<layer> UPDATE <flash_layer> XML packet over TCP port 5250.",
      },
    ],
  },
  {
    id: "newblue",
    name: "NewBlue Captivate",
    docUrl: "https://scoreboard-ocr.com/newblue",
    protocolBadge: "TCP JSON",
    summary: "Streams variable updates to NewBlue Captivate / Titler Live 5.7+ over TCP socket.",
    summaryId: "Mengirim pembaruan variabel ke NewBlue Captivate / Titler Live 5.7+ via soket TCP.",
    fieldHint: "Use exact variable names from NewBlue Motion & Data tab (e.g. Clock 1, Home Score).",
    fieldHintId: "Gunakan nama variabel persis seperti di tab Motion & Data NewBlue Captivate.",
    supportsDirectPush: true,
    variants: [
      {
        id: "tcp",
        label: "Captivate TCP Socket",
        transport: "tcp",
        defaultEndpoint: "tcp://localhost:9025",
        placeholder: "tcp://localhost:9025",
        hint: "Sends {action: 'update', variables: {...}}\\r\\n to NewBlue Captivate.",
      },
    ],
  },
  {
    id: "live-score-app",
    name: "live-score-app",
    docUrl: "https://scoreboard-ocr.com/live-score-app",
    protocolBadge: "TCP JSON",
    summary: "Sends Scoreboard OCR JSON packets to live-score-app v1.8.14+ over TCP.",
    summaryId: "Mengirim paket JSON Scoreboard OCR ke live-score-app v1.8.14+ melalui TCP.",
    fieldHint: "Enable Input / Scoreboard OCR in live-score-app (default tcp://localhost:1234).",
    fieldHintId: "Aktifkan Input / Scoreboard OCR di live-score-app (default tcp://localhost:1234).",
    supportsDirectPush: true,
    variants: [
      {
        id: "tcp",
        label: "TCP Socket",
        transport: "tcp",
        defaultEndpoint: "tcp://localhost:1234",
        placeholder: "tcp://localhost:1234",
        hint: 'Sends {"type":"ocr","values":{...}}\\n over TCP.',
      },
    ],
  },
  {
    id: "tricaster",
    name: "Tricaster",
    docUrl: "https://scoreboard-ocr.com/tricaster",
    protocolBadge: "WS / HTTP",
    summary: "Pushes DataLink keys to NewTek TriCaster Rev 5+ via WebSocket (10x/s) or HTTP GET.",
    summaryId: "Mengirim DataLink key ke NewTek TriCaster Rev 5+ via WebSocket (10x/dtk) atau HTTP GET.",
    fieldHint: "Disable Control Panel password in TriCaster Administration. Reference fields as %fieldName%.",
    fieldHintId: "Nonaktifkan password Control Panel di TriCaster. Gunakan %namaField% pada template TriCaster.",
    supportsDirectPush: true,
    variants: [
      {
        id: "ws",
        label: "TriCaster WS (Recommended, 10x/s)",
        transport: "ws",
        defaultEndpoint: "ws://192.168.1.1:80",
        placeholder: "ws://192.168.1.1:80",
        hint: "Connects to /v1/shortcut_notifications and sends set_datalink lines.",
      },
      {
        id: "http",
        label: "TriCaster HTTP DataLink",
        transport: "http-get",
        defaultEndpoint: "http://localhost:80",
        placeholder: "http://192.168.1.1:80",
        hint: "Sends HTTP GET /v1/datalink?key=<field>&value=<val>.",
      },
    ],
  },
  {
    id: "xpression",
    name: "Ross Xpression CG",
    docUrl: "https://scoreboard-ocr.com/xpression",
    protocolBadge: "TCP ASCII",
    summary: "Sends alphabetically ordered fixed-width ASCII records terminated with CR (\\r) to Ross Xpression.",
    summaryId: "Mengirim data ASCII terurut alfabetis dengan akhiran CR (\\r) ke Ross Xpression CG.",
    fieldHint: "Fields are automatically sorted A-Z. Set ASCII Datalink Source to TCP with CR end-of-packet.",
    fieldHintId: "Field otomatis diurutkan A-Z. Aktifkan ASCII Datalink Source TCP dengan akhiran CR di Xpression.",
    supportsDirectPush: true,
    variants: [
      {
        id: "ascii-tcp",
        label: "ASCII Datalink TCP",
        transport: "tcp",
        defaultEndpoint: "tcp://localhost:7795",
        placeholder: "tcp://localhost:7795",
        hint: "Concatenates sorted field values (padded to fixed width) + \\r.",
      },
    ],
  },
  {
    id: "lyric",
    name: "Chyron Hego Lyric",
    docUrl: "https://scoreboard-ocr.com/lyric",
    protocolBadge: "TCP U-CMD",
    summary: "Sends Chyron Hego Lyric Intelligent Interface U\\Msg\\Template\\Value\\\\ commands over TCP.",
    summaryId: "Mengirim perintah Chyron Hego Lyric U\\Msg\\Template\\Value\\\\ melalui soket TCP.",
    fieldHint: "Set endpoint as tcp://host:port/message_number (e.g. tcp://localhost:23/2001). Name ROIs by Lyric Template Number (e.g. 14).",
    fieldHintId: "Format endpoint tcp://host:port/message_number (mis. tcp://localhost:23/2001). Gunakan nomor Template Lyric sebagai nama ROI.",
    supportsDirectPush: true,
    variants: [
      {
        id: "tcp",
        label: "Lyric TCP Socket",
        transport: "tcp",
        defaultEndpoint: "tcp://localhost:23/2001",
        placeholder: "tcp://localhost:23/2001",
        hint: "Sends U\\<Message_Number>\\<Template_Number>\\<Data>\\\\\\r\\n.",
      },
    ],
  },
  {
    id: "vizrt",
    name: "Vizrt",
    docUrl: "https://scoreboard-ocr.com/vizrt",
    protocolBadge: "UDP",
    summary: "Streams UDP packets to Viz Engine Shared Memory (Master Poll UDP) or Viz Scene DataPool.",
    summaryId: "Mengirim paket UDP ke Viz Engine Shared Memory atau Viz Scene DataPool.",
    fieldHint: "Shared Memory uses udp://host:1234/sharedpath; Viz Scene DataPool uses fixed port udp://host:7124.",
    fieldHintId: "Shared Memory menggunakan udp://host:1234/sharedpath; Viz Scene DataPool menggunakan port 7124.",
    supportsDirectPush: true,
    variants: [
      {
        id: "engine-shm",
        label: "Viz Engine Shared Memory (UDP)",
        transport: "udp",
        defaultEndpoint: "udp://localhost:1234/sharedpath",
        placeholder: "udp://localhost:1234/sharedpath",
        hint: "Sends null-terminated SMMSystem_SetValue|/path/key|value\\0 packets.",
      },
      {
        id: "scene-datapool",
        label: "Viz Scene DataPool (UDP 7124)",
        transport: "udp",
        defaultEndpoint: "udp://localhost:7124",
        placeholder: "udp://localhost:7124",
        hint: "Sends null-terminated key=value;\\0 packets to port 7124.",
      },
    ],
  },
  {
    id: "singular.live",
    name: "singular.live",
    docUrl: "https://scoreboard-ocr.com/singular.live",
    protocolBadge: "HTTP PUT",
    summary: "Pushes real-time JSON payloads to singular.live Data Streams or Control API via HTTP PUT.",
    summaryId: "Mengirim payload JSON real-time ke singular.live Data Streams atau Control API via HTTP PUT.",
    fieldHint: "Recommended: https://datastream.singular.live/datastreams/<private_token>.",
    fieldHintId: "Disarankan: https://datastream.singular.live/datastreams/<private_token>.",
    supportsDirectPush: true,
    variants: [
      {
        id: "datastreams",
        label: "Data Streams (Recommended)",
        transport: "http-put",
        defaultEndpoint: "https://datastream.singular.live/datastreams/YOUR_PRIVATE_TOKEN",
        placeholder: "https://datastream.singular.live/datastreams/<token>",
        hint: 'HTTP PUT [{"compositionName":"","controlNode":{"payload":{...}}}]',
      },
      {
        id: "control-api",
        label: "Control API (Legacy)",
        transport: "http-put",
        defaultEndpoint: "https://app.singular.live/apiv1/control/YOUR_TOKEN/Composition1",
        placeholder: "https://app.singular.live/apiv1/control/<token>/<composition>",
        hint: 'HTTP PUT [{"compositionName":"Composition1","controlNode":{"payload":{...}}}]',
      },
    ],
  },
  {
    id: "wtvision",
    name: "wTVision",
    docUrl: "https://scoreboard-ocr.com/wtvision",
    protocolBadge: "HTTP / TCP",
    summary: "Feeds wTVision Sports Scorebug, Basketball Stats FIBA Edition, and SportStats (up to 10x/s).",
    summaryId: "Mengirim data ke wTVision Sports Scorebug, Basketball Stats FIBA, dan SportStats (10x/dtk).",
    fieldHint: "Supports HTTP JSON POST/PUT push or Network Output Server XML/JSON polling.",
    fieldHintId: "Mendukung push HTTP JSON POST atau polling feed XML/JSON dari Network Output Server.",
    supportsDirectPush: true,
    variants: [
      {
        id: "http-post",
        label: "wTVision SportStats HTTP Push",
        transport: "http-post",
        defaultEndpoint: "http://localhost:8080/api/scoreboard",
        placeholder: "http://wtvision-host:port/endpoint",
        hint: "Sends real-time OCR JSON payload via HTTP POST (up to 10x/sec).",
      },
      {
        id: "tcp-json",
        label: "wTVision TCP JSON Stream",
        transport: "tcp",
        defaultEndpoint: "tcp://localhost:8085",
        placeholder: "tcp://localhost:8085",
        hint: "Streams newline-delimited OCR JSON payload over TCP.",
      },
    ],
  },
  {
    id: "epiphan",
    name: "Epiphan Pearl",
    docUrl: "https://scoreboard-ocr.com/epiphan",
    protocolBadge: "HTTP GET",
    summary: "Updates Epiphan Pearl layout text variables %(FieldName) at up to 10x/s over HTTP.",
    summaryId: "Memperbarui variabel teks %(FieldName) di Epiphan Pearl hingga 10x/dtk melalui HTTP.",
    fieldHint: "Include Basic Auth credentials if enabled on Pearl: http://admin:password@192.168.10.10/admin/set_variables.cgi",
    fieldHintId: "Sertakan kredensial jika aktif: http://admin:password@192.168.10.10/admin/set_variables.cgi",
    supportsDirectPush: true,
    variants: [
      {
        id: "http-get",
        label: "Pearl set_variables.cgi",
        transport: "http-get",
        defaultEndpoint: "http://admin:password@192.168.10.10/admin/set_variables.cgi",
        placeholder: "http://admin:password@192.168.10.10/admin/set_variables.cgi",
        hint: "Sends HTTP GET /admin/set_variables.cgi?Field=Value with Basic Auth.",
      },
    ],
  },
  {
    id: "flowics",
    name: "Flowics",
    docUrl: "https://scoreboard-ocr.com/flowics",
    protocolBadge: "WSS JSON",
    summary: "Streams OCR scoreboard data at up to 10x/s to Flowics cloud graphics via Secure WebSocket.",
    summaryId: "Mengirim data skor ke Flowics cloud graphics hingga 10x/dtk via Secure WebSocket (WSS).",
    fieldHint: "Paste your Flowics WebSocket push token URL: wss://atthis.flowics.com/atthis/public/streams/ws/push/<token>",
    fieldHintId: "Tempel URL token push Flowics: wss://atthis.flowics.com/atthis/public/streams/ws/push/<token>",
    supportsDirectPush: true,
    variants: [
      {
        id: "wss",
        label: "Flowics Secure WebSocket",
        transport: "ws",
        defaultEndpoint: "wss://atthis.flowics.com/atthis/public/streams/ws/push/YOUR_TOKEN",
        placeholder: "wss://atthis.flowics.com/atthis/public/streams/ws/push/<token>",
        hint: 'Sends {"type":"ocr","values":{...}} over WSS.',
      },
    ],
  },
  {
    id: "magicsoft",
    name: "Magicsoft CG",
    docUrl: "https://scoreboard-ocr.com/magicsoft",
    protocolBadge: "TCP KV",
    summary: "Pushes [field]=value\\r\\n lines directly to MagicSoft CG Socket Communication server.",
    summaryId: "Mengirim baris [field]=value\\r\\n langsung ke server Socket Communication MagicSoft CG.",
    fieldHint: "In MagicSoft CG put [clock] (do not use [time], which is reserved). In OCR name the field clock.",
    fieldHintId: "Di MagicSoft CG tulis [clock] (hindari [time] karena variabel sistem). Di OCR cukup beri nama clock.",
    supportsDirectPush: true,
    variants: [
      {
        id: "tcp",
        label: "MagicSoft TCP Socket",
        transport: "tcp",
        defaultEndpoint: "tcp://localhost:2034",
        placeholder: "tcp://localhost:2034",
        hint: "Sends [fieldName]=value\\r\\n for every field over TCP port 2034.",
      },
    ],
  },
  {
    id: "classx",
    name: "ClassX",
    docUrl: "https://scoreboard-ocr.com/classx",
    protocolBadge: "TCP LBC",
    summary: "Sends LBC_SETTEMPLATEOBJECTVALUE commands directly to ClassX LiveBoard over TCP.",
    summaryId: "Mengirim perintah LBC_SETTEMPLATEOBJECTVALUE ke ClassX LiveBoard melalui soket TCP.",
    fieldHint: "Name ROIs CONTENTNAME#OBJECTNAME (e.g. scoreboard#clock) or set a default Content Name below.",
    fieldHintId: "Beri nama ROI CONTENTNAME#OBJECTNAME (mis. scoreboard#clock) atau isi Content Name default.",
    supportsDirectPush: true,
    variants: [
      {
        id: "tcp",
        label: "ClassX LiveBoard TCP",
        transport: "tcp",
        defaultEndpoint: "tcp://localhost:301",
        placeholder: "tcp://localhost:301",
        hint: 'Sends LBC_SETTEMPLATEOBJECTVALUE "content", "object", "value"\\n.',
      },
    ],
  },
  {
    id: "grafster",
    name: "Grafster",
    docUrl: "https://scoreboard-ocr.com/grafster",
    protocolBadge: "TCP STX",
    summary: "Sends \\TabName\\TabValue\\...\\#$02 delimited packets to Grafster over TCP.",
    summaryId: "Mengirim paket \\TabName\\TabValue\\...\\#$02 ke Grafster melalui soket TCP.",
    fieldHint: "Match ROI names to Grafster tab field names (e.g. TimeMinutes, Shotclock, Period).",
    fieldHintId: "Samakan nama ROI dengan nama tab di Grafster (mis. TimeMinutes, Shotclock, Period).",
    supportsDirectPush: true,
    variants: [
      {
        id: "tcp",
        label: "Grafster TCP Socket",
        transport: "tcp",
        defaultEndpoint: "tcp://localhost:1234",
        placeholder: "tcp://localhost:1234",
        hint: "Sends \\field1\\val1\\field2\\val2\\ followed by STX (0x02).",
      },
    ],
  },
];

export function getPlatformMeta(id: BroadcastPlatformId): BroadcastPlatformMeta {
  return (
    BROADCAST_INTEGRATIONS.find((p) => p.id === id) || BROADCAST_INTEGRATIONS[0]
  );
}

export function getPlatformVariant(
  platform: BroadcastPlatformId,
  variantId?: string
): BroadcastPlatformVariant {
  const meta = getPlatformMeta(platform);
  if (variantId) {
    const found = meta.variants.find((v) => v.id === variantId);
    if (found) return found;
  }
  return meta.variants[0];
}

function parsePortNumber(raw: string | undefined, fallback: number): number | null {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 65535) return null;
  return n;
}

export function parseBroadcastEndpoint(
  platform: BroadcastPlatformId,
  rawEndpoint: string,
  variantId?: string
): ParsedEndpoint {
  const endpoint = (rawEndpoint || "").trim();
  if (!endpoint) {
    return { ok: false, error: "Endpoint is required." };
  }

  const variant = getPlatformVariant(platform, variantId);

  if (platform === "casparcg") {
    // host:port/channel/layer/flash_layer (or tcp://host:port/channel/layer/flash_layer)
    const stripped = endpoint.replace(/^tcp:\/\//i, "");
    const parts = stripped.split("/").filter((s) => s.length > 0);
    const hostPort = parts[0] || "";
    const colonIdx = hostPort.lastIndexOf(":");
    const host = colonIdx >= 0 ? hostPort.slice(0, colonIdx) : hostPort;
    const portStr = colonIdx >= 0 ? hostPort.slice(colonIdx + 1) : "5250";
    const port = parsePortNumber(portStr, 5250);
    if (!host || port === null) {
      return { ok: false, error: "CasparCG requires host:port/channel/layer/flash_layer" };
    }
    const ch = Number(parts[1] || "1");
    const layer = Number(parts[2] || "20");
    const flashLayer = Number(parts[3] || "1");
    return {
      ok: true,
      scheme: "tcp",
      host,
      port,
      casparChannel: Number.isFinite(ch) && ch >= 1 ? Math.floor(ch) : 1,
      casparLayer: Number.isFinite(layer) && layer >= 1 ? Math.floor(layer) : 20,
      casparFlashLayer: Number.isFinite(flashLayer) && flashLayer >= 0 ? Math.floor(flashLayer) : 1,
    };
  }

  if (variant.transport === "tcp") {
    const normalized = /^[a-z]+:\/\//i.test(endpoint) ? endpoint : `tcp://${endpoint}`;
    try {
      const url = new URL(normalized);
      const defaultPort =
        platform === "newblue"
          ? 9025
          : platform === "xpression"
          ? 7795
          : platform === "lyric"
          ? 23
          : platform === "magicsoft"
          ? 2034
          : platform === "classx"
          ? 301
          : 1234;
      const port = parsePortNumber(url.port, defaultPort);
      if (!url.hostname || port === null) {
        return { ok: false, error: "Invalid TCP host or port." };
      }
      const cleanPath = url.pathname.replace(/^\/+|\/+$/g, "");
      if (platform === "lyric") {
        return {
          ok: true,
          scheme: "tcp",
          host: url.hostname,
          port,
          lyricMessageNumber: cleanPath || "2001",
        };
      }
      return {
        ok: true,
        scheme: "tcp",
        host: url.hostname,
        port,
        path: cleanPath,
      };
    } catch {
      return { ok: false, error: "Invalid TCP endpoint URL (use tcp://host:port)." };
    }
  }

  if (variant.transport === "udp") {
    const normalized = /^[a-z]+:\/\//i.test(endpoint) ? endpoint : `udp://${endpoint}`;
    try {
      const url = new URL(normalized);
      const defaultPort = variant.id === "scene-datapool" ? 7124 : 1234;
      const port = parsePortNumber(url.port, defaultPort);
      if (!url.hostname || port === null) {
        return { ok: false, error: "Invalid UDP host or port." };
      }
      const rawPath = url.pathname && url.pathname !== "/" ? url.pathname.replace(/\/+$/, "") : "/sharedpath";
      return {
        ok: true,
        scheme: "udp",
        host: url.hostname,
        port,
        vizSharedPath: rawPath.startsWith("/") ? rawPath : `/${rawPath}`,
      };
    } catch {
      return { ok: false, error: "Invalid UDP endpoint URL (use udp://host:port)." };
    }
  }

  if (variant.transport === "ws") {
    const normalized = /^wss?:\/\//i.test(endpoint)
      ? endpoint
      : platform === "flowics"
      ? `wss://${endpoint}`
      : `ws://${endpoint}`;
    try {
      const url = new URL(normalized);
      if (!url.hostname) {
        return { ok: false, error: "Invalid WebSocket host." };
      }
      if (platform === "tricaster") {
        const basePath = url.pathname === "/" ? "/v1/shortcut_notifications" : url.pathname;
        url.pathname = basePath;
      }
      return {
        ok: true,
        scheme: url.protocol.replace(":", ""),
        host: url.hostname,
        port: parsePortNumber(url.port, url.protocol === "wss:" ? 443 : 80) || 80,
        cleanUrl: url.toString(),
      };
    } catch {
      return { ok: false, error: "Invalid WebSocket URL." };
    }
  }

  // HTTP / multi-txt
  const normalized = /^https?:\/\//i.test(endpoint) ? endpoint : `http://${endpoint}`;
  try {
    const url = new URL(normalized);
    if (!url.hostname) {
      return { ok: false, error: "Invalid HTTP host." };
    }
    let authHeader: string | undefined;
    if (url.username || url.password) {
      const user = decodeURIComponent(url.username);
      const pass = decodeURIComponent(url.password);
      const rawAuth = `${user}:${pass}`;
      const b64 =
        typeof Buffer !== "undefined"
          ? Buffer.from(rawAuth, "utf8").toString("base64")
          : btoa(unescape(encodeURIComponent(rawAuth)));
      authHeader = `Basic ${b64}`;
      url.username = "";
      url.password = "";
    }

    let singularComposition = "";
    if (platform === "singular.live" && variant.id === "control-api") {
      const segs = url.pathname.split("/").filter(Boolean);
      // /apiv1/control/<TOKEN>/<compositionName>
      if (segs.length >= 4) {
        singularComposition = decodeURIComponent(segs.slice(3).join("/"));
      }
    }

    return {
      ok: true,
      scheme: url.protocol.replace(":", ""),
      host: url.hostname,
      port: parsePortNumber(url.port, url.protocol === "https:" ? 443 : 80) || 80,
      path: url.pathname,
      authHeader,
      cleanUrl: url.toString(),
      singularComposition,
    };
  } catch {
    return { ok: false, error: "Invalid HTTP endpoint URL." };
  }
}

function collectFieldMap(
  state: BroadcastState,
  includeTeamNames: boolean = false
): Record<string, string> {
  const entries = getActiveOutputEntries(state);
  const map: Record<string, string> = {};
  if (includeTeamNames) {
    map.homeName = state.homeName;
    map.awayName = state.awayName;
    map.homeCode = state.homeCode;
    map.awayCode = state.awayCode;
  }
  for (const [k, v] of entries) {
    map[k] = v ?? "";
  }
  return map;
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/'/g, "&apos;");
}

function escapeSingleQuotedJs(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function escapeDoubleQuoted(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function buildBroadcastWirePayload(
  platform: BroadcastPlatformId,
  state: BroadcastState,
  rawEndpoint: string,
  options: BroadcastTargetOptions = {}
): BuiltWirePayload {
  const variant = getPlatformVariant(platform, options.variant);
  const parsed = parseBroadcastEndpoint(platform, rawEndpoint || variant.defaultEndpoint, variant.id);
  const fields = collectFieldMap(state, Boolean(options.includeTeamNames));
  const fieldEntries = Object.entries(fields);

  switch (platform) {
    case "vmix": {
      const fmt = options.fileFormat || "xml";
      const field = options.outputField || "all";
      const preview =
        fmt === "json"
          ? buildOutputJson(state, field)
          : fmt === "xml"
          ? buildOutputXml(state, field)
          : buildOutputTxt(state, field);
      return {
        transport: "file-http",
        previewText: preview,
        packets: [],
      };
    }

    case "obs": {
      const fmt = options.fileFormat || "txt";
      const field = options.outputField || "all";
      const preview =
        fmt === "json"
          ? buildOutputJson(state, field)
          : fmt === "xml"
          ? buildOutputXml(state, field)
          : buildOutputTxt(state, field);
      const files: Record<string, string> = {};
      for (const [k, v] of fieldEntries) {
        files[`${k}.txt`] = v;
      }
      files["homeName.txt"] = state.homeName;
      files["awayName.txt"] = state.awayName;
      return {
        transport: "file-http",
        previewText: preview,
        packets: [],
        multipleTxtFiles: files,
      };
    }

    case "wirecast": {
      const files: Record<string, string> = {};
      for (const [k, v] of fieldEntries) {
        files[`${k}.txt`] = v;
      }
      files["homeName.txt"] = state.homeName;
      files["awayName.txt"] = state.awayName;
      const previewLines = Object.entries(files).map(
        ([fname, val]) => `${fname}  ->  "${val}"`
      );
      return {
        transport: "multi-txt",
        previewText: previewLines.join("\n"),
        packets: [],
        multipleTxtFiles: files,
      };
    }

    case "casparcg": {
      const ch = parsed.casparChannel ?? 1;
      const layer = parsed.casparLayer ?? 20;
      const flashLayer = parsed.casparFlashLayer ?? 1;
      const components = fieldEntries
        .map(
          ([k, v]) =>
            `<componentData id=\\"${escapeXmlAttr(k)}\\"><data id=\\"text\\" value=\\"${escapeXmlAttr(v)}\\"/></componentData>`
        )
        .join("");
      const cmd = `CG ${ch}-${layer} UPDATE ${flashLayer} "<templateData>${components}</templateData>"\r\n`;
      return {
        transport: "tcp",
        previewText: cmd.trimEnd(),
        packets: [
          {
            payloadText: cmd,
            tcpHost: parsed.host,
            tcpPort: parsed.port,
          },
        ],
      };
    }

    case "newblue": {
      const varPairs = fieldEntries
        .map(([k, v]) => `'${escapeSingleQuotedJs(k)}': '${escapeSingleQuotedJs(v)}'`)
        .join(", ");
      const cmd = `{action: 'update', variables: {${varPairs}}}\r\n`;
      return {
        transport: "tcp",
        previewText: cmd.trimEnd(),
        packets: [
          {
            payloadText: cmd,
            tcpHost: parsed.host,
            tcpPort: parsed.port,
          },
        ],
      };
    }

    case "live-score-app": {
      const cmd = `${JSON.stringify({ type: "ocr", values: fields })}\n`;
      return {
        transport: "tcp",
        previewText: cmd.trimEnd(),
        packets: [
          {
            payloadText: cmd,
            tcpHost: parsed.host,
            tcpPort: parsed.port,
          },
        ],
      };
    }

    case "tricaster": {
      if (variant.id === "http") {
        const base = parsed.cleanUrl ? parsed.cleanUrl.replace(/\/+$/, "") : "http://localhost:80";
        const originOnly = (() => {
          try {
            return new URL(base).origin;
          } catch {
            return base;
          }
        })();
        const packets = fieldEntries.map(([k, v]) => {
          const url = `${originOnly}/v1/datalink?key=${encodeURIComponent(k)}&value=${encodeURIComponent(v)}`;
          return {
            payloadText: `GET ${url}`,
            httpMethod: "GET" as const,
            httpUrl: url,
            httpHeaders: parsed.authHeader ? { Authorization: parsed.authHeader } : undefined,
          };
        });
        return {
          transport: "http-get",
          previewText: packets.map((p) => p.payloadText).join("\n"),
          packets,
        };
      }

      // TriCaster WS
      const lines = fieldEntries.map(
        ([k, v]) => `name=set_datalink&datalink_key=${encodeURIComponent(k)}&datalink_value=${encodeURIComponent(v)}`
      );
      const wsPayload = lines.join("\n");
      return {
        transport: "ws",
        previewText: wsPayload,
        packets: [
          {
            payloadText: wsPayload,
            wsUrl: parsed.cleanUrl || "ws://192.168.1.1:80/v1/shortcut_notifications",
          },
        ],
      };
    }

    case "xpression": {
      const sorted = [...fieldEntries].sort(([a], [b]) => a.localeCompare(b));
      const fixedWidth =
        typeof options.xpressionWidth === "number" && options.xpressionWidth >= 1 && options.xpressionWidth <= 32
          ? Math.floor(options.xpressionWidth)
          : 0;
      const serialized = sorted
        .map(([, v]) => {
          if (fixedWidth > 0) {
            return v.slice(0, fixedWidth).padEnd(fixedWidth, " ");
          }
          return v;
        })
        .join(fixedWidth > 0 ? "" : " ");
      const cmd = `${serialized}\r`;
      const mappingGuide = sorted
        .map(([k, v]) => `${k}="${v}"`)
        .join(" | ");
      return {
        transport: "tcp",
        previewText: `${serialized}\\r\n# A-Z Order: ${mappingGuide}`,
        packets: [
          {
            payloadText: cmd,
            tcpHost: parsed.host,
            tcpPort: parsed.port,
          },
        ],
      };
    }

    case "lyric": {
      const msgNum = parsed.lyricMessageNumber || "2001";
      const lines = fieldEntries.map(([k, v]) => `U\\${msgNum}\\${k}\\${v}\\\\\r\n`);
      const combined = lines.join("");
      return {
        transport: "tcp",
        previewText: lines.map((l) => l.trimEnd()).join("\n"),
        packets: [
          {
            payloadText: combined,
            tcpHost: parsed.host,
            tcpPort: parsed.port,
          },
        ],
      };
    }

    case "vizrt": {
      if (variant.id === "scene-datapool") {
        const packets = fieldEntries.map(([k, v]) => {
          const text = `${k}=${v};\0`;
          return {
            payloadText: text,
            udpHost: parsed.host,
            udpPort: parsed.port,
            isNullTerminated: true,
          };
        });
        return {
          transport: "udp",
          previewText: fieldEntries.map(([k, v]) => `${k}=${v};\\0`).join("\n"),
          packets,
        };
      }
      // Viz Engine Shared Memory UDP
      const shmBase = parsed.vizSharedPath || "/sharedpath";
      const prefix = shmBase.endsWith("/") ? shmBase : `${shmBase}/`;
      const packets = fieldEntries.map(([k, v]) => {
        const text = `SMMSystem_SetValue|${prefix}${k}|${v}\0`;
        return {
          payloadText: text,
          udpHost: parsed.host,
          udpPort: parsed.port,
          isNullTerminated: true,
        };
      });
      return {
        transport: "udp",
        previewText: fieldEntries
          .map(([k, v]) => `SMMSystem_SetValue|${prefix}${k}|${v}\\0`)
          .join("\n"),
        packets,
      };
    }

    case "singular.live": {
      const compName = variant.id === "control-api" ? parsed.singularComposition || "Composition1" : "";
      const bodyObj = [
        {
          compositionName: compName,
          controlNode: {
            payload: fields,
          },
        },
      ];
      const bodyStr = JSON.stringify(bodyObj, null, 2);
      const compactBody = JSON.stringify(bodyObj);
      const url = parsed.cleanUrl || variant.defaultEndpoint;
      return {
        transport: "http-put",
        previewText: `PUT ${url}\n${bodyStr}`,
        packets: [
          {
            payloadText: compactBody,
            httpMethod: "PUT",
            httpUrl: url,
            httpHeaders: {
              "Content-Type": "application/json",
              ...(parsed.authHeader ? { Authorization: parsed.authHeader } : {}),
            },
            httpBody: compactBody,
          },
        ],
      };
    }

    case "wtvision": {
      const jsonBody = JSON.stringify({
        sessionId: state.sessionId,
        sport: state.sport,
        homeName: state.homeName,
        homeCode: state.homeCode,
        awayName: state.awayName,
        awayCode: state.awayCode,
        ...fields,
        updatedAt: state.updatedAt,
      });
      if (variant.id === "tcp-json") {
        const cmd = `${jsonBody}\n`;
        return {
          transport: "tcp",
          previewText: jsonBody,
          packets: [
            {
              payloadText: cmd,
              tcpHost: parsed.host,
              tcpPort: parsed.port,
            },
          ],
        };
      }
      const url = parsed.cleanUrl || variant.defaultEndpoint;
      return {
        transport: "http-post",
        previewText: `POST ${url}\n${JSON.stringify(JSON.parse(jsonBody), null, 2)}`,
        packets: [
          {
            payloadText: jsonBody,
            httpMethod: "POST",
            httpUrl: url,
            httpHeaders: {
              "Content-Type": "application/json",
              ...(parsed.authHeader ? { Authorization: parsed.authHeader } : {}),
            },
            httpBody: jsonBody,
          },
        ],
      };
    }

    case "epiphan": {
      const base = parsed.cleanUrl || "http://192.168.10.10/admin/set_variables.cgi";
      const params = new URLSearchParams();
      for (const [k, v] of fieldEntries) {
        params.append(k, v);
      }
      const sep = base.includes("?") ? "&" : "?";
      const fullUrl = `${base}${sep}${params.toString()}`;
      return {
        transport: "http-get",
        previewText: `GET ${fullUrl}${parsed.authHeader ? "\nAuthorization: Basic ***" : ""}`,
        packets: [
          {
            payloadText: fullUrl,
            httpMethod: "GET",
            httpUrl: fullUrl,
            httpHeaders: parsed.authHeader ? { Authorization: parsed.authHeader } : undefined,
          },
        ],
      };
    }

    case "flowics": {
      const msg = JSON.stringify({ type: "ocr", values: fields });
      return {
        transport: "ws",
        previewText: msg,
        packets: [
          {
            payloadText: msg,
            wsUrl: parsed.cleanUrl || variant.defaultEndpoint,
          },
        ],
      };
    }

    case "magicsoft": {
      const lines = fieldEntries.map(([k, v]) => `[${k}]=${v}\r\n`);
      return {
        transport: "tcp",
        previewText: lines.map((l) => l.trimEnd()).join("\n"),
        packets: [
          {
            payloadText: lines.join(""),
            tcpHost: parsed.host,
            tcpPort: parsed.port,
          },
        ],
      };
    }

    case "classx": {
      const defaultContent = (options.classxContent || "scoreboard").trim() || "scoreboard";
      const lines = fieldEntries.map(([k, v]) => {
        const hashIdx = k.indexOf("#");
        const contentName = hashIdx > 0 ? k.slice(0, hashIdx) : defaultContent;
        const objectName = hashIdx > 0 ? k.slice(hashIdx + 1) : k;
        return `LBC_SETTEMPLATEOBJECTVALUE "${escapeDoubleQuoted(contentName)}", "${escapeDoubleQuoted(objectName)}", "${escapeDoubleQuoted(v)}"\n`;
      });
      return {
        transport: "tcp",
        previewText: lines.map((l) => l.trimEnd()).join("\n"),
        packets: [
          {
            payloadText: lines.join(""),
            tcpHost: parsed.host,
            tcpPort: parsed.port,
          },
        ],
      };
    }

    case "grafster": {
      const segments = fieldEntries.map(([k, v]) => `\\${k}\\${v}`).join("");
      const body = `${segments}\\`;
      const wire = `${body}\x02`;
      return {
        transport: "tcp",
        previewText: `${body}#$02`,
        packets: [
          {
            payloadText: wire,
            tcpHost: parsed.host,
            tcpPort: parsed.port,
            isBinaryStx: true,
          },
        ],
      };
    }
  }
}
