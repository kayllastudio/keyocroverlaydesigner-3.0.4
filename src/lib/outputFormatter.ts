import type { BroadcastState, OcrLogEntry } from "../types";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function safeXmlTag(key: string): string {
  const cleaned = key.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!cleaned || /^[0-9-]/.test(cleaned)) return `field_${cleaned || "roi"}`;
  return cleaned;
}

export function getActiveOutputEntries(
  state: BroadcastState
): [string, string][] {
  if (state.roiValues && Object.keys(state.roiValues).length > 0) {
    return Object.entries(state.roiValues);
  }
  return [
    ["homeScore", state.homeScore],
    ["awayScore", state.awayScore],
    ["clock", state.clock],
    ["shotClock", state.shotClock],
    ["period", state.period],
    ["homeFouls", state.homeFouls],
    ["awayFouls", state.awayFouls],
  ];
}

export function resolveSingleFieldValue(
  state: BroadcastState,
  field: string
): string {
  if (!field || field === "all") return "";
  if (
    state.roiValues &&
    Object.prototype.hasOwnProperty.call(state.roiValues, field)
  ) {
    return state.roiValues[field] ?? "";
  }
  const fallbackMap: Record<string, string> = {
    homeScore: state.homeScore,
    awayScore: state.awayScore,
    clock: state.clock,
    shotClock: state.shotClock,
    period: state.period,
    homeFouls: state.homeFouls,
    awayFouls: state.awayFouls,
    homeName: state.homeName,
    awayName: state.awayName,
    homeCode: state.homeCode,
    awayCode: state.awayCode,
  };
  return fallbackMap[field] ?? "";
}

export function buildOutputJson(
  state: BroadcastState,
  field: string = "all"
): string {
  if (field && field !== "all") {
    const val = resolveSingleFieldValue(state, field);
    const payload: Record<string, string | number> = {
      sessionId: state.sessionId,
      field,
      value: val,
      [field]: val,
      updatedAt: state.updatedAt,
    };
    return JSON.stringify(payload, null, 2);
  }

  const entries = getActiveOutputEntries(state);
  const payload: Record<string, string | number> = {
    sessionId: state.sessionId,
    sport: state.sport,
    homeName: state.homeName,
    homeCode: state.homeCode,
    awayName: state.awayName,
    awayCode: state.awayCode,
  };
  for (const [key, val] of entries) {
    payload[key] = val;
  }
  payload.updatedAt = state.updatedAt;
  return JSON.stringify(payload, null, 2);
}

export function buildOutputXml(
  state: BroadcastState,
  field: string = "all"
): string {
  if (field && field !== "all") {
    const val = resolveSingleFieldValue(state, field);
    const tag = safeXmlTag(field);
    return (
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<scoreboard session="${escapeXml(state.sessionId)}" sport="${escapeXml(state.sport)}" field="${escapeXml(field)}" updatedAt="${state.updatedAt}">\n` +
      `  <${tag}>${escapeXml(val)}</${tag}>\n` +
      `  <value>${escapeXml(val)}</value>\n` +
      `</scoreboard>\n`
    );
  }

  const entries = getActiveOutputEntries(state);
  const lines = entries.map(([key, val]) => {
    const tag = safeXmlTag(key);
    return `  <${tag}>${escapeXml(val)}</${tag}>`;
  });

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<scoreboard session="${escapeXml(state.sessionId)}" sport="${escapeXml(state.sport)}" updatedAt="${state.updatedAt}">\n` +
    `  <homeName>${escapeXml(state.homeName)}</homeName>\n` +
    `  <awayName>${escapeXml(state.awayName)}</awayName>\n` +
    lines.join("\n") +
    (lines.length > 0 ? "\n" : "") +
    `</scoreboard>\n`
  );
}

export function buildOutputTxt(
  state: BroadcastState,
  field: string = "all"
): string {
  if (field && field !== "all") {
    return resolveSingleFieldValue(state, field);
  }
  const entries = getActiveOutputEntries(state);
  const lines = [
    `HOME_NAME=${state.homeName}`,
    `AWAY_NAME=${state.awayName}`,
    ...entries.map(([key, val]) => {
      const upperKey = key
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/[^a-zA-Z0-9_]/g, "_")
        .toUpperCase();
      return `${upperKey}=${val}`;
    }),
  ];
  return lines.join("\n") + "\n";
}

export function buildOcrLogsCsv(logs: OcrLogEntry[]): string {
  const header = "timestamp_iso,field,previous,committed,confidence_pct,engine";
  const rows = logs.map((entry) => {
    const iso = new Date(entry.timestamp).toISOString();
    const confPct = String(Math.round(entry.confidence * 100));
    return [
      escapeCsvCell(iso),
      escapeCsvCell(entry.field),
      escapeCsvCell(entry.previous),
      escapeCsvCell(entry.next),
      escapeCsvCell(confPct),
      escapeCsvCell(entry.engine),
    ].join(",");
  });
  return [header, ...rows].join("\n") + "\n";
}

export type NetworkHostMode = "ip" | "keyscore.local";

export function normalizeNetworkPort(
  port: number | string | undefined,
  fallback: number = 1024
): number {
  const parsed = Math.floor(Number(port));
  if (Number.isFinite(parsed) && parsed >= 1024 && parsed <= 65535) {
    return parsed;
  }
  return fallback;
}

export function resolveNetworkHost({
  hostMode,
  allowLan,
  lanIps,
}: {
  hostMode: NetworkHostMode;
  allowLan: boolean;
  lanIps: string[];
}): string {
  if (hostMode === "keyscore.local") {
    return "keyscore.local";
  }
  if (allowLan && Array.isArray(lanIps)) {
    const firstLan = lanIps.find((ip) => typeof ip === "string" && ip.trim().length > 0);
    if (firstLan) return firstLan.trim();
  }
  return "127.0.0.1";
}

export function buildNetworkFeedUrl({
  host,
  port,
  field = "all",
  format,
  sessionId,
}: {
  host: string;
  port: number | string | undefined;
  field?: string;
  format: "json" | "xml" | "txt";
  sessionId?: string;
}): string {
  const cleanHost = (host || "").trim() || "127.0.0.1";
  const cleanPort = normalizeNetworkPort(port, 1024);
  const fieldSlug =
    field && field !== "all" ? encodeURIComponent(field) : "all";
  const cleanSession = (sessionId || "").trim();
  if (cleanSession && cleanSession !== "live") {
    return `http://${cleanHost}:${cleanPort}/${encodeURIComponent(cleanSession)}/${fieldSlug}.${format}`;
  }
  return `http://${cleanHost}:${cleanPort}/${fieldSlug}.${format}`;
}

export function buildLocalOverlayUrl({
  host,
  port,
  sessionId = "live",
}: {
  host: string;
  port: number | string | undefined;
  sessionId?: string;
}): string {
  const cleanHost = (host || "").trim() || "127.0.0.1";
  const cleanPort = normalizeNetworkPort(port, 1024);
  const sid = encodeURIComponent((sessionId || "live").trim() || "live");
  return `http://${cleanHost}:${cleanPort}/overlay?session=${sid}`;
}

