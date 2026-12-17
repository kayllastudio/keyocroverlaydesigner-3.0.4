import express from "express";
import type { Request, Response } from "express";
import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import type {
  BroadcastState,
  OverlayControllerState,
  OverlayTemplate,
} from "./src/types.ts";
import {
  BROADCAST_INTEGRATIONS,
  type BroadcastPlatformId,
  type BroadcastTargetOptions,
} from "./src/lib/broadcastIntegrations.ts";
import {
  createDefaultControllerState,
  createOverlayElement,
  createStarterOverlayTemplates,
} from "./src/lib/overlayEngine.ts";
import { buildOverlayOutHtml } from "./src/lib/overlayRendererHtml.ts";
import { BroadcastDispatcher } from "./server/broadcastDispatcher.ts";

dotenv.config();

const currentDir =
  typeof import.meta !== "undefined" && import.meta.url
    ? path.dirname(fileURLToPath(import.meta.url))
    : typeof __dirname !== "undefined"
      ? path.resolve(__dirname, "..")
      : process.cwd();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

interface LiveBroadcastPayload {
  sessionId: string;
  sport: string;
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
  roiValues: Record<string, string>;
  overlayTheme: string;
  showShotClock: boolean;
  showFouls: boolean;
  showPeriod: boolean;
  updatedAt: number;
}

const DEFAULT_STATE = (sessionId: string): LiveBroadcastPayload => ({
  sessionId,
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
});

const sessions = new Map<string, LiveBroadcastPayload>();
const sseClients = new Map<string, Set<Response>>();
const broadcastDispatcher = new BroadcastDispatcher();
let overlayTemplatesStore: OverlayTemplate[] = createStarterOverlayTemplates();
const overlayControllers = new Map<string, OverlayControllerState>();
const overlaySseClients = new Map<string, Set<Response>>();
const overlaySessionSnapshots = new Map<string, LiveBroadcastPayload>();

function getOrCreateOverlayController(id: string): OverlayControllerState {
  const key = sanitizeSessionId(id);
  let ctrl = overlayControllers.get(key);
  if (!ctrl) {
    ctrl = createDefaultControllerState(overlayTemplatesStore, key);
    overlayControllers.set(key, ctrl);
  }
  return ctrl;
}

function getOverlaySessionState(id: string): LiveBroadcastPayload {
  const key = sanitizeSessionId(id);
  return overlaySessionSnapshots.get(key) || getOrCreateSession(key);
}

function broadcastOverlayToSession(sessionId: string) {
  const key = sanitizeSessionId(sessionId);
  const clients = overlaySseClients.get(key);
  if (!clients || clients.size === 0) return;
  const payload = {
    templates: overlayTemplatesStore,
    controller: getOrCreateOverlayController(key),
    state: getOverlaySessionState(key),
  };
  const serialized = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    res.write(serialized);
  }
}

function sanitizeSessionId(raw: string | undefined): string {
  const cleaned = (raw || "live").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
  return cleaned || "live";
}

function getOrCreateSession(id: string): LiveBroadcastPayload {
  const key = sanitizeSessionId(id);
  let state = sessions.get(key);
  if (!state) {
    state = DEFAULT_STATE(key);
    sessions.set(key, state);
  }
  return state;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function safeStr(val: unknown, fallback: string, maxLen = 40): string {
  if (typeof val !== "string") return fallback;
  return val.trim().slice(0, maxLen) || fallback;
}

function safeColor(val: unknown, fallback: string): string {
  if (typeof val === "string" && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

function safeXmlTag(key: string): string {
  const cleaned = key.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!cleaned || /^[0-9-]/.test(cleaned)) return `field_${cleaned || "roi"}`;
  return cleaned;
}

function resolveFieldValue(s: LiveBroadcastPayload, field: string): string {
  if (!field || field === "all") return "";
  if (s.roiValues && Object.prototype.hasOwnProperty.call(s.roiValues, field)) {
    return s.roiValues[field] ?? "";
  }
  const fallback: Record<string, string> = {
    homeScore: s.homeScore,
    awayScore: s.awayScore,
    clock: s.clock,
    shotClock: s.shotClock,
    period: s.period,
    homeFouls: s.homeFouls,
    awayFouls: s.awayFouls,
    homeName: s.homeName,
    awayName: s.awayName,
    homeCode: s.homeCode,
    awayCode: s.awayCode,
  };
  return fallback[field] ?? "";
}

function buildFeedJsonPayload(
  s: LiveBroadcastPayload,
  field?: string
): Record<string, unknown> {
  if (field && field !== "all") {
    const val = resolveFieldValue(s, field);
    return {
      sessionId: s.sessionId,
      field,
      value: val,
      [field]: val,
      updatedAt: s.updatedAt,
    };
  }
  return {
    sessionId: s.sessionId,
    sport: s.sport,
    homeName: s.homeName,
    homeCode: s.homeCode,
    awayName: s.awayName,
    awayCode: s.awayCode,
    ...s.roiValues,
    updatedAt: s.updatedAt,
  };
}

function buildFeedXmlString(s: LiveBroadcastPayload, field?: string): string {
  if (field && field !== "all") {
    const val = resolveFieldValue(s, field);
    const tag = safeXmlTag(field);
    return (
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<scoreboard session="${escapeXml(s.sessionId)}" sport="${escapeXml(s.sport)}" field="${escapeXml(field)}" updatedAt="${s.updatedAt}">\n` +
      `  <${tag}>${escapeXml(val)}</${tag}>\n` +
      `  <value>${escapeXml(val)}</value>\n` +
      `</scoreboard>\n`
    );
  }

  const dynamicLines = Object.entries(s.roiValues || {}).map(([key, val]) => {
    const tag = safeXmlTag(key);
    return `  <${tag}>${escapeXml(val)}</${tag}>`;
  });

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<scoreboard session="${escapeXml(s.sessionId)}" sport="${escapeXml(s.sport)}" updatedAt="${s.updatedAt}">\n` +
    `  <homeName>${escapeXml(s.homeName)}</homeName>\n` +
    `  <awayName>${escapeXml(s.awayName)}</awayName>\n` +
    dynamicLines.join("\n") +
    (dynamicLines.length > 0 ? "\n" : "") +
    `</scoreboard>\n`
  );
}

function buildFeedTxtString(s: LiveBroadcastPayload, field?: string): string {
  if (field && field !== "all") {
    return resolveFieldValue(s, field);
  }
  const lines = [
    `HOME_NAME=${s.homeName}`,
    `AWAY_NAME=${s.awayName}`,
    ...Object.entries(s.roiValues || {}).map(([key, val]) => {
      const upperKey = key
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/[^a-zA-Z0-9_]/g, "_")
        .toUpperCase();
      return `${upperKey}=${val}`;
    }),
  ];
  return lines.join("\n") + "\n";
}

function buildOverlayHtml(sessionId: string, jsonEndpoint: string): string {
  const safeSession = sanitizeSessionId(sessionId);
  const safeJsonPath = JSON.stringify(jsonEndpoint);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>KeyScoreOCR Overlay (${safeSession})</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: transparent; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #fff; overflow: hidden; }
  .wrap { display: flex; justify-content: center; padding: 18px; }
  .bug {
    display: inline-flex; align-items: stretch; border-radius: 10px; overflow: hidden;
    background: rgba(11, 15, 25, 0.92); border: 1px solid rgba(255,255,255,0.16);
    box-shadow: 0 10px 28px rgba(0,0,0,0.45);
  }
  .team { display: flex; align-items: center; gap: 10px; padding: 10px 16px; min-width: 145px; }
  .bar { width: 5px; align-self: stretch; border-radius: 3px; background: #dc2626; }
  .away .bar { background: #2563eb; }
  .code { font-size: 14px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.95; }
  .score { margin-left: auto; font-size: 28px; font-weight: 900; font-variant-numeric: tabular-nums; }
  .center {
    display: flex; align-items: center; gap: 12px; padding: 10px 18px;
    background: rgba(255,255,255,0.06); border-left: 1px solid rgba(255,255,255,0.12); border-right: 1px solid rgba(255,255,255,0.12);
  }
  .clock { font-size: 26px; font-weight: 800; font-variant-numeric: tabular-nums; color: #fde047; min-width: 78px; text-align: center; }
  .pill { font-size: 12px; font-weight: 700; padding: 3px 8px; border-radius: 5px; background: rgba(255,255,255,0.12); color: #e2e8f0; }
  .shot { background: rgba(245,158,11,0.22); color: #fbbf24; }
</style>
</head>
<body>
  <div class="wrap">
    <div class="bug">
      <div class="team home">
        <div class="bar" id="homeBar"></div>
        <span class="code" id="homeCode">HME</span>
        <span class="score" id="homeScore">0</span>
      </div>
      <div class="center">
        <span class="pill" id="period">P1</span>
        <span class="clock" id="clock">00:00</span>
        <span class="pill shot" id="shotClock">24</span>
      </div>
      <div class="team away">
        <div class="bar" id="awayBar"></div>
        <span class="code" id="awayCode">AWY</span>
        <span class="score" id="awayScore">0</span>
      </div>
    </div>
  </div>
  <script>
    (function () {
      var endpoint = ${safeJsonPath};
      var elHomeCode = document.getElementById("homeCode");
      var elAwayCode = document.getElementById("awayCode");
      var elHomeScore = document.getElementById("homeScore");
      var elAwayScore = document.getElementById("awayScore");
      var elClock = document.getElementById("clock");
      var elPeriod = document.getElementById("period");
      var elShot = document.getElementById("shotClock");
      async function refresh() {
        try {
          var res = await fetch(endpoint, { cache: "no-store" });
          if (!res.ok) return;
          var d = await res.json();
          elHomeCode.textContent = d.homeCode || d.homeName || "HOME";
          elAwayCode.textContent = d.awayCode || d.awayName || "AWAY";
          elHomeScore.textContent = d.homeScore != null ? String(d.homeScore) : "0";
          elAwayScore.textContent = d.awayScore != null ? String(d.awayScore) : "0";
          elClock.textContent = d.clock || "00:00";
          elPeriod.textContent = d.period ? "P" + d.period : "";
          elPeriod.style.display = d.period ? "" : "none";
          elShot.textContent = d.shotClock || "";
          elShot.style.display = d.shotClock ? "" : "none";
        } catch (e) {}
      }
      refresh();
      setInterval(refresh, 250);
    })();
  </script>
</body>
</html>`;
}

function getLocalLanIps(): string[] {
  const ifaces = os.networkInterfaces();
  const candidates: string[] = [];
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === "IPv4" && !info.internal && info.address) {
        candidates.push(info.address);
      }
    }
  }
  return candidates.sort((a, b) => {
    const rank = (ip: string) =>
      ip.startsWith("192.168.") ? 0 : ip.startsWith("10.") ? 1 : ip.startsWith("172.") ? 2 : 3;
    return rank(a) - rank(b);
  });
}

let netServer: http.Server | null = null;
let netRunning = false;
let netPort = PORT === 1024 ? 1025 : 1024;
let netAllowLan = true;
let netSessionId = "live";
let netLastError: string | null = null;

function getNetworkStatusPayload() {
  return {
    running: netRunning,
    port: netPort,
    allowLan: netAllowLan,
    bindHost: netAllowLan ? "0.0.0.0" : "127.0.0.1",
    sessionId: netSessionId,
    lanIps: getLocalLanIps(),
    error: netLastError,
  };
}

function stopNetworkOutputServer(): Promise<void> {
  return new Promise((resolve) => {
    const srv = netServer;
    netServer = null;
    netRunning = false;
    if (!srv) {
      resolve();
      return;
    }
    try {
      srv.closeAllConnections?.();
      srv.close(() => resolve());
    } catch {
      resolve();
    }
  });
}

async function startNetworkOutputServer(
  port: number,
  allowLan: boolean,
  sessionId: string
): Promise<{ ok: boolean; error?: string }> {
  const parsedPort = Math.floor(Number(port));
  if (!Number.isFinite(parsedPort) || parsedPort < 1024 || parsedPort > 65535) {
    netLastError = "Port must be between 1024 and 65535.";
    return { ok: false, error: netLastError };
  }
  if (parsedPort === PORT) {
    netLastError = `Port ${PORT} is already used by the main studio server. Choose another port (e.g. 1024 or 8088).`;
    return { ok: false, error: netLastError };
  }

  await stopNetworkOutputServer();
  const host = allowLan ? "0.0.0.0" : "127.0.0.1";
  const cleanSession = sanitizeSessionId(sessionId);

  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${parsedPort}`);
      const pathname = reqUrl.pathname.replace(/^\/+|\/+$/g, "");
      const s = getOrCreateSession(netSessionId);

      if (pathname === "overlay") {
        const requestedSession = sanitizeSessionId(
          reqUrl.searchParams.get("session") || s.sessionId
        );
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(
          buildOverlayHtml(
            requestedSession,
            `/${encodeURIComponent(requestedSession)}/all.json`
          )
        );
        return;
      }

      if (pathname === "overlay-out") {
        const requestedSession = sanitizeSessionId(
          reqUrl.searchParams.get("session") || s.sessionId
        );
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(buildOverlayOutHtml(requestedSession));
        return;
      }

      if (pathname.startsWith("api/overlay-out/")) {
        const outParts = pathname.split("/");
        const sid = sanitizeSessionId(outParts[2] || s.sessionId);
        const action = outParts[3] || "bootstrap";
        if (action === "bootstrap") {
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(
            JSON.stringify({
              templates: overlayTemplatesStore,
              controller: getOrCreateOverlayController(sid),
              state: getOverlaySessionState(sid),
            })
          );
          return;
        }
        if (action === "stream") {
          res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            Connection: "keep-alive",
          });
          let clients = overlaySseClients.get(sid);
          if (!clients) {
            clients = new Set<Response>();
            overlaySseClients.set(sid, clients);
          }
          const fakeRes = res as unknown as Response;
          clients.add(fakeRes);
          res.write(
            `data: ${JSON.stringify({
              templates: overlayTemplatesStore,
              controller: getOrCreateOverlayController(sid),
              state: getOverlaySessionState(sid),
            })}\n\n`
          );
          const keepAlive = setInterval(() => {
            res.write(": ping\n\n");
          }, 20000);
          req.on("close", () => {
            clearInterval(keepAlive);
            clients?.delete(fakeRes);
          });
          return;
        }
      }

      const parts = pathname.split("/").filter(Boolean);
      const lastSeg = parts[parts.length - 1] || "all.json";
      const match = /^([a-zA-Z0-9_-]+)\.(json|xml|txt)$/i.exec(lastSeg);

      if (!match) {
        if (pathname === "health") {
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: true, sessionId: s.sessionId }));
          return;
        }
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(buildFeedJsonPayload(s), null, 2));
        return;
      }

      let fieldName = match[1];
      const ext = match[2].toLowerCase();
      let targetSession = s;

      if (parts[0] === "api" && parts[1] === "feed") {
        if (parts.length === 3) {
          targetSession = getOrCreateSession(match[1]);
          const qField = reqUrl.searchParams.get("field");
          fieldName = qField || "all";
        } else if (parts.length >= 4) {
          targetSession = getOrCreateSession(parts[2]);
        }
      } else if (parts.length >= 2) {
        targetSession = getOrCreateSession(parts[0]);
      }

      if (ext === "json") {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(buildFeedJsonPayload(targetSession, fieldName), null, 2));
      } else if (ext === "xml") {
        res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8" });
        res.end(buildFeedXmlString(targetSession, fieldName));
      } else {
        res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(buildFeedTxtString(targetSession, fieldName));
      }
    });

    srv.once("error", (err: NodeJS.ErrnoException) => {
      netServer = null;
      netRunning = false;
      netLastError =
        err.code === "EADDRINUSE"
          ? `Port ${parsedPort} is already in use.`
          : err.message || "Failed to bind network output port.";
      resolve({ ok: false, error: netLastError });
    });

    srv.listen(parsedPort, host, () => {
      netServer = srv;
      netRunning = true;
      netPort = parsedPort;
      netAllowLan = allowLan;
      netSessionId = cleanSession;
      netLastError = null;
      resolve({ ok: true });
    });
  });
}

function broadcastToSession(sessionId: string, payload: LiveBroadcastPayload) {
  const clients = sseClients.get(sessionId);
  if (!clients || clients.size === 0) return;
  const serialized = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    res.write(serialized);
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "8mb" }));

  app.use("/api/feed", (_req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    next();
  });

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.get("/api/session/:id/state", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    res.json(getOrCreateSession(id));
  });

  app.post("/api/session/:id/state", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    const current = getOrCreateSession(id);
    const body = (req.body || {}) as Record<string, unknown>;

    let nextRoiValues = current.roiValues;
    if (body.roiValues && typeof body.roiValues === "object" && !Array.isArray(body.roiValues)) {
      const sanitized: Record<string, string> = {};
      for (const [k, v] of Object.entries(body.roiValues as Record<string, unknown>)) {
        const cleanKey = k.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 36);
        if (!cleanKey || /^[0-9-]/.test(cleanKey)) continue;
        if (typeof v === "string") {
          sanitized[cleanKey] = v.slice(0, 40);
        }
      }
      nextRoiValues = sanitized;
    }

    const next: LiveBroadcastPayload = {
      sessionId: id,
      sport: safeStr(body.sport, current.sport, 20),
      homeName: safeStr(body.homeName, current.homeName, 36),
      homeCode: safeStr(body.homeCode, current.homeCode, 6),
      homeColor: safeColor(body.homeColor, current.homeColor),
      awayName: safeStr(body.awayName, current.awayName, 36),
      awayCode: safeStr(body.awayCode, current.awayCode, 6),
      awayColor: safeColor(body.awayColor, current.awayColor),
      homeScore: typeof body.homeScore === "string" ? body.homeScore.slice(0, 8) : current.homeScore,
      awayScore: typeof body.awayScore === "string" ? body.awayScore.slice(0, 8) : current.awayScore,
      clock: typeof body.clock === "string" ? body.clock.slice(0, 12) : current.clock,
      shotClock: typeof body.shotClock === "string" ? body.shotClock.slice(0, 8) : current.shotClock,
      period: typeof body.period === "string" ? body.period.slice(0, 8) : current.period,
      homeFouls: typeof body.homeFouls === "string" ? body.homeFouls.slice(0, 6) : current.homeFouls,
      awayFouls: typeof body.awayFouls === "string" ? body.awayFouls.slice(0, 6) : current.awayFouls,
      roiValues: nextRoiValues,
      overlayTheme: safeStr(body.overlayTheme, current.overlayTheme, 20),
      showShotClock: typeof body.showShotClock === "boolean" ? body.showShotClock : current.showShotClock,
      showFouls: typeof body.showFouls === "boolean" ? body.showFouls : current.showFouls,
      showPeriod: typeof body.showPeriod === "boolean" ? body.showPeriod : current.showPeriod,
      updatedAt: Date.now(),
    };

    sessions.set(id, next);
    broadcastToSession(id, next);
    const ctrl = getOrCreateOverlayController(id);
    if (ctrl.autoSyncOcr || req.query.syncOverlay === "1") {
      overlaySessionSnapshots.set(id, next);
      broadcastOverlayToSession(id);
    }
    broadcastDispatcher.dispatchSessionState(next as unknown as BroadcastState);
    res.json(next);
  });

  app.get("/api/session/:id/stream", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    let clients = sseClients.get(id);
    if (!clients) {
      clients = new Set<Response>();
      sseClients.set(id, clients);
    }
    clients.add(res);

    const initial = getOrCreateSession(id);
    res.write(`data: ${JSON.stringify(initial)}\n\n`);

    const keepAlive = setInterval(() => {
      res.write(": ping\n\n");
    }, 20000);

    req.on("close", () => {
      clearInterval(keepAlive);
      clients?.delete(res);
    });
  });

  app.get("/api/feed/:id.json", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    const s = getOrCreateSession(id);
    const field = typeof req.query.field === "string" ? req.query.field : undefined;
    res.json(buildFeedJsonPayload(s, field));
  });

  app.get("/api/feed/:id.xml", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    const s = getOrCreateSession(id);
    const field = typeof req.query.field === "string" ? req.query.field : undefined;
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.send(buildFeedXmlString(s, field));
  });

  app.get("/api/feed/:id.txt", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    const s = getOrCreateSession(id);
    const field = typeof req.query.field === "string" ? req.query.field : undefined;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.send(buildFeedTxtString(s, field));
  });

  app.get("/api/feed/:id/:target", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    const s = getOrCreateSession(id);
    const match = /^([a-zA-Z0-9_-]+)\.(json|xml|txt)$/i.exec(req.params.target || "");
    if (!match) {
      res.status(404).json({ error: "Unsupported feed format." });
      return;
    }
    const fieldName = match[1];
    const ext = match[2].toLowerCase();
    if (ext === "json") {
      res.json(buildFeedJsonPayload(s, fieldName));
    } else if (ext === "xml") {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.send(buildFeedXmlString(s, fieldName));
    } else {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(buildFeedTxtString(s, fieldName));
    }
  });

  app.get("/overlay", (req: Request, res: Response) => {
    const sid = sanitizeSessionId(
      typeof req.query.session === "string" ? req.query.session : "live"
    );
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(buildOverlayHtml(sid, `/api/feed/${encodeURIComponent(sid)}.json`));
  });

  app.get("/overlay-out", (req: Request, res: Response) => {
    const sid = sanitizeSessionId(
      typeof req.query.session === "string" ? req.query.session : "live"
    );
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(buildOverlayOutHtml(sid));
  });

  app.get("/api/overlay/templates", (_req: Request, res: Response) => {
    res.json({ ok: true, templates: overlayTemplatesStore });
  });

  app.post("/api/overlay/templates", (req: Request, res: Response) => {
    const body = (req.body || {}) as { templates?: OverlayTemplate[]; sessionId?: string };
    if (!Array.isArray(body.templates)) {
      res.status(400).json({ ok: false, error: "Expected templates array." });
      return;
    }
    overlayTemplatesStore = body.templates.slice(0, 60);
    const sid = sanitizeSessionId(body.sessionId || "live");
    broadcastOverlayToSession(sid);
    res.json({ ok: true, templates: overlayTemplatesStore });
  });

  app.get("/api/overlay/controller/:id", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    res.json({ ok: true, controller: getOrCreateOverlayController(id) });
  });

  app.post("/api/overlay/controller/:id", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    const body = (req.body || {}) as Partial<OverlayControllerState>;
    const current = getOrCreateOverlayController(id);
    const next: OverlayControllerState = {
      ...current,
      ...body,
      sessionId: id,
      slots: Array.isArray(body.slots) ? body.slots.slice(0, 8) : current.slots,
      manualOverrides:
        body.manualOverrides && typeof body.manualOverrides === "object"
          ? body.manualOverrides
          : current.manualOverrides,
      updatedAt: Date.now(),
    };
    overlayControllers.set(id, next);
    broadcastOverlayToSession(id);
    res.json({ ok: true, controller: next });
  });

  app.get("/api/overlay-out/:id/bootstrap", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.json({
      templates: overlayTemplatesStore,
      controller: getOrCreateOverlayController(id),
      state: getOverlaySessionState(id),
    });
  });

  app.get("/api/overlay-out/:id/stream", (req: Request, res: Response) => {
    const id = sanitizeSessionId(req.params.id);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    let clients = overlaySseClients.get(id);
    if (!clients) {
      clients = new Set<Response>();
      overlaySseClients.set(id, clients);
    }
    clients.add(res);

    res.write(
      `data: ${JSON.stringify({
        templates: overlayTemplatesStore,
        controller: getOrCreateOverlayController(id),
        state: getOverlaySessionState(id),
      })}\n\n`
    );

    const keepAlive = setInterval(() => {
      res.write(": ping\n\n");
    }, 20000);

    req.on("close", () => {
      clearInterval(keepAlive);
      clients?.delete(res);
    });
  });

  app.post("/api/overlay/ai-design", async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: "GEMINI_API_KEY is not configured in Settings > Secrets.",
      });
      return;
    }

    const body = (req.body || {}) as {
      mode?: "generate-template" | "choreograph-animations";
      prompt?: string;
      sport?: string;
      elements?: Array<{ id: string; name: string; type: string; groupName?: string }>;
    };

    const mode =
      body.mode === "choreograph-animations"
        ? "choreograph-animations"
        : "generate-template";
    const userPrompt = String(body.prompt || "").trim().slice(0, 600);
    const sport = String(body.sport || "basketball").trim();

    try {
      if (mode === "choreograph-animations") {
        const elementsList = Array.isArray(body.elements) ? body.elements.slice(0, 40) : [];
        const prompt =
          `You are a broadcast motion designer for vMix GT Title / sports overlays. ` +
          `Given these layers: ${JSON.stringify(elementsList)}. ` +
          `Style brief: ${userPrompt || "Staggered broadcast reveal where background shapes enter first, followed by team names, scores, and clock"}. ` +
          `Return cohesive staggered animIn and animOut settings for each element id. ` +
          `Allowed transition: none|fade|fly|bounce|zoom|zoomFade|reveal|rotate|scroll|expand. ` +
          `Allowed easing: cubic-out|cubic-in-out|back-out|ease-in-out|linear. ` +
          `Allowed direction: top-left|top|top-right|left|center|right|bottom-left|bottom|bottom-right.`;

        const interaction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: prompt,
          generation_config: { thinking_level: "low" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                animations: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      animIn: {
                        type: "object",
                        properties: {
                          transition: { type: "string" },
                          delay: { type: "number" },
                          duration: { type: "number" },
                          easing: { type: "string" },
                          direction: { type: "string" },
                          reverse: { type: "boolean" },
                        },
                        required: ["transition", "delay", "duration", "easing", "direction"],
                      },
                      animOut: {
                        type: "object",
                        properties: {
                          transition: { type: "string" },
                          delay: { type: "number" },
                          duration: { type: "number" },
                          easing: { type: "string" },
                          direction: { type: "string" },
                          reverse: { type: "boolean" },
                        },
                        required: ["transition", "delay", "duration", "easing", "direction"],
                      },
                    },
                    required: ["id", "animIn", "animOut"],
                  },
                },
              },
              required: ["animations"],
            },
          },
          store: false,
        });

        const parsed = JSON.parse((interaction.output_text ?? "{}").trim());
        res.json({ ok: true, ...parsed });
        return;
      }

      const prompt =
        `Design a broadcast 16:9 scoreboard overlay template (coordinates x,y,w,h are percentages 0..100 on a 1920x1080 frame) for sport "${sport}". ` +
        `Prompt: ${userPrompt || "Modern broadcast sports scoreboard with skewed polygon accents, home/away scores, team names, and clock"}. ` +
        `Bind dynamic text using {{homeName}}, {{awayName}}, {{homeScore}}, {{awayScore}}, {{clock}}, {{period}}, {{shotClock}}. ` +
        `For custom skewed polygon shapes set type="polygon" and provide 4 corner points (0..100 inside element box). ` +
        `Provide coordinated staggered animIn and animOut for every element.`;

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: prompt,
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              name: { type: "string" },
              category: { type: "string" },
              elements: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    type: { type: "string" },
                    groupName: { type: "string" },
                    x: { type: "number" },
                    y: { type: "number" },
                    w: { type: "number" },
                    h: { type: "number" },
                    fillColor: { type: "string" },
                    strokeColor: { type: "string" },
                    strokeWidth: { type: "number" },
                    borderRadius: { type: "number" },
                    text: { type: "string" },
                    bindingKey: { type: "string" },
                    fontSize: { type: "number" },
                    textColor: { type: "string" },
                    points: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          x: { type: "number" },
                          y: { type: "number" },
                        },
                        required: ["x", "y"],
                      },
                    },
                    animIn: {
                      type: "object",
                      properties: {
                        transition: { type: "string" },
                        delay: { type: "number" },
                        duration: { type: "number" },
                        easing: { type: "string" },
                        direction: { type: "string" },
                      },
                      required: ["transition", "delay", "duration", "easing", "direction"],
                    },
                    animOut: {
                      type: "object",
                      properties: {
                        transition: { type: "string" },
                        delay: { type: "number" },
                        duration: { type: "number" },
                        easing: { type: "string" },
                        direction: { type: "string" },
                      },
                      required: ["transition", "delay", "duration", "easing", "direction"],
                    },
                  },
                  required: ["name", "type", "x", "y", "w", "h"],
                },
              },
            },
            required: ["name", "elements"],
          },
        },
        store: false,
      });

      const raw = JSON.parse((interaction.output_text ?? "{}").trim()) as {
        name?: string;
        category?: string;
        elements?: Array<Record<string, unknown>>;
      };

      const normalizedElements = (Array.isArray(raw.elements) ? raw.elements : []).map(
        (item, idx) =>
          createOverlayElement(
            (String(item.type || "rect") as OverlayTemplate["elements"][number]["type"]) || "rect",
            {
              id: `ai-el-${Date.now().toString(36)}-${idx}`,
              name: String(item.name || `Layer ${idx + 1}`),
              groupName: typeof item.groupName === "string" ? item.groupName : "AI Group",
              x: Math.max(0, Math.min(95, Number(item.x ?? 20))),
              y: Math.max(0, Math.min(95, Number(item.y ?? 75))),
              w: Math.max(2, Math.min(100, Number(item.w ?? 20))),
              h: Math.max(2, Math.min(100, Number(item.h ?? 10))),
              fillColor: typeof item.fillColor === "string" ? item.fillColor : "#0f172a",
              strokeColor: typeof item.strokeColor === "string" ? item.strokeColor : "#38bdf8",
              strokeWidth: Number(item.strokeWidth ?? 1),
              borderRadius: Number(item.borderRadius ?? 4),
              text: typeof item.text === "string" ? item.text : undefined,
              bindingKey: typeof item.bindingKey === "string" ? item.bindingKey : undefined,
              fontSize: Number(item.fontSize ?? 32),
              textColor: typeof item.textColor === "string" ? item.textColor : "#ffffff",
              points: Array.isArray(item.points)
                ? (item.points as Array<{ x: number; y: number }>).map((p) => ({
                    x: Math.max(0, Math.min(100, Number(p.x ?? 0))),
                    y: Math.max(0, Math.min(100, Number(p.y ?? 0))),
                  }))
                : undefined,
              animIn: item.animIn as OverlayTemplate["elements"][number]["animIn"],
              animOut: item.animOut as OverlayTemplate["elements"][number]["animOut"],
            }
          )
      );

      res.json({
        ok: true,
        template: {
          id: `tpl-ai-${Date.now().toString(36)}`,
          name: raw.name || "Gemini AI Scoreboard",
          sport: sport || "general",
          category: raw.category || "AI Generated",
          width: 1920,
          height: 1080,
          elements: normalizedElements,
          updatedAt: Date.now(),
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gemini AI overlay design failed.";
      res.status(502).json({ ok: false, error: msg });
    }
  });

  app.get("/api/network/status", (_req: Request, res: Response) => {
    res.json(getNetworkStatusPayload());
  });

  app.post("/api/network/start", async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      port?: number;
      allowLan?: boolean;
      sessionId?: string;
    };
    const requestedPort = typeof body.port === "number" ? body.port : netPort;
    const requestedLan =
      typeof body.allowLan === "boolean" ? body.allowLan : netAllowLan;
    const requestedSession =
      typeof body.sessionId === "string" ? body.sessionId : netSessionId;

    const result = await startNetworkOutputServer(
      requestedPort,
      requestedLan,
      requestedSession
    );
    if (!result.ok) {
      res.status(400).json({ ...getNetworkStatusPayload(), ok: false });
      return;
    }
    res.json({ ...getNetworkStatusPayload(), ok: true });
  });

  app.post("/api/network/stop", async (_req: Request, res: Response) => {
    await stopNetworkOutputServer();
    netLastError = null;
    res.json({ ...getNetworkStatusPayload(), ok: true });
  });

  app.post("/api/network/allow-lan", async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      allowLan?: boolean;
      port?: number;
      sessionId?: string;
    };
    const nextAllowLan =
      typeof body.allowLan === "boolean" ? body.allowLan : !netAllowLan;
    netAllowLan = nextAllowLan;
    if (typeof body.port === "number" && Number.isFinite(body.port)) {
      netPort = Math.floor(body.port);
    }
    if (typeof body.sessionId === "string") {
      netSessionId = sanitizeSessionId(body.sessionId);
    }
    if (netRunning) {
      const result = await startNetworkOutputServer(
        netPort,
        netAllowLan,
        netSessionId
      );
      if (!result.ok) {
        res.status(400).json({ ...getNetworkStatusPayload(), ok: false });
        return;
      }
    } else {
      netLastError = null;
    }
    res.json({ ...getNetworkStatusPayload(), ok: true });
  });

  // Outbound Broadcast CG & Switcher Targets
  app.get("/api/outputs", (req: Request, res: Response) => {
    const sid =
      typeof req.query.sessionId === "string"
        ? sanitizeSessionId(req.query.sessionId)
        : undefined;
    res.json({
      ok: true,
      targets: broadcastDispatcher.listTargets(sid),
    });
  });

  app.post("/api/outputs", (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      id?: string;
      sessionId?: string;
      platform?: string;
      name?: string;
      endpoint?: string;
      enabled?: boolean;
      options?: BroadcastTargetOptions;
    };
    const platformValid = BROADCAST_INTEGRATIONS.some((p) => p.id === body.platform);
    if (!platformValid || typeof body.platform !== "string") {
      res.status(400).json({ ok: false, error: "Unsupported broadcast platform." });
      return;
    }
    const sid = sanitizeSessionId(body.sessionId);
    const result = broadcastDispatcher.upsertTarget({
      id: typeof body.id === "string" ? body.id : undefined,
      sessionId: sid,
      platform: body.platform as BroadcastPlatformId,
      name: typeof body.name === "string" ? body.name : undefined,
      endpoint: typeof body.endpoint === "string" ? body.endpoint : "",
      enabled: typeof body.enabled === "boolean" ? body.enabled : true,
      options: body.options && typeof body.options === "object" ? body.options : {},
    });
    if (!result.ok) {
      res.status(400).json({ ok: false, error: result.error || "Invalid target configuration." });
      return;
    }
    if (result.target?.enabled) {
      const currentState = getOrCreateSession(sid);
      broadcastDispatcher.dispatchSessionState(currentState as unknown as BroadcastState);
    }
    res.json({
      ok: true,
      target: result.target,
      targets: broadcastDispatcher.listTargets(sid),
    });
  });

  app.post("/api/outputs/:id/test", async (req: Request, res: Response) => {
    const target = broadcastDispatcher.getTarget(req.params.id);
    if (!target) {
      res.status(404).json({ ok: false, error: "Output target not found." });
      return;
    }
    const state = getOrCreateSession(target.sessionId);
    const result = await broadcastDispatcher.testTarget(
      target.id,
      state as unknown as BroadcastState
    );
    if (!result.ok) {
      res.status(502).json({
        ok: false,
        error: result.error,
        target: result.target,
        previewText: result.previewText,
        targets: broadcastDispatcher.listTargets(target.sessionId),
      });
      return;
    }
    res.json({
      ok: true,
      target: result.target,
      previewText: result.previewText,
      targets: broadcastDispatcher.listTargets(target.sessionId),
    });
  });

  app.delete("/api/outputs/:id", (req: Request, res: Response) => {
    const target = broadcastDispatcher.getTarget(req.params.id);
    const removed = broadcastDispatcher.removeTarget(req.params.id);
    if (!removed) {
      res.status(404).json({ ok: false, error: "Output target not found." });
      return;
    }
    res.json({
      ok: true,
      targets: broadcastDispatcher.listTargets(target?.sessionId),
    });
  });

  // Gemini Vision OCR & Auto-Detect ROIs using @google/genai Interactions API
  app.post("/api/ocr/analyze", async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured in Settings > Secrets.",
      });
      return;
    }

    const body = (req.body || {}) as {
      imageBase64?: string;
      mimeType?: string;
      mode?: "auto-detect" | "read-fields";
      sport?: string;
      customFields?: Array<{ id: string; label: string }>;
    };

    if (!body.imageBase64 || typeof body.imageBase64 !== "string") {
      res.status(400).json({ error: "Missing imageBase64 payload." });
      return;
    }

    const base64Clean = body.imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const mimeType =
      typeof body.mimeType === "string" && body.mimeType.startsWith("image/")
        ? body.mimeType
        : "image/jpeg";
    const mode = body.mode === "read-fields" ? "read-fields" : "auto-detect";

    try {
      if (mode === "auto-detect") {
        const prompt =
          "Analyze this sports scoreboard image. Locate the exact bounding box of ONLY the numeric/text display digits (not text labels like 'HOME' or 'PERIOD') for each visible scoreboard field: homeScore, awayScore, clock, shotClock, period, homeFouls, awayFouls. " +
          "Return coordinates in a 0 to 1000 normalized scale (ymin, xmin, ymax, xmax) tightly wrapping the digits for each detected field, along with the exact read value string and confidence (0..1). " +
          "If a field is not visible on this scoreboard, omit it from boxes.";

        const interaction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: [
            {
              type: "image",
              mime_type: mimeType,
              data: base64Clean,
            },
            {
              type: "text",
              text: prompt,
            },
          ],
          generation_config: {
            thinking_level: "low",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                detectedSport: { type: "string" },
                boxes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      field: { type: "string" },
                      value: { type: "string" },
                      ymin: { type: "number" },
                      xmin: { type: "number" },
                      ymax: { type: "number" },
                      xmax: { type: "number" },
                      confidence: { type: "number" },
                    },
                    required: ["field", "value", "ymin", "xmin", "ymax", "xmax"],
                  },
                },
              },
              required: ["boxes"],
            },
          },
          store: false,
        });

        const parsed = JSON.parse((interaction.output_text ?? "{}").trim());
        res.json(parsed);
        return;
      }

      const customList = Array.isArray(body.customFields)
        ? body.customFields
            .filter((f) => f && typeof f.id === "string" && typeof f.label === "string")
            .slice(0, 12)
        : [];

      const customHint =
        customList.length > 0
          ? ` Also read any custom fields if visible: ${customList.map((f) => `${f.id} (${f.label})`).join(", ")}.`
          : "";

      const prompt =
        "Read the exact digital scoreboard values from this image for homeScore, awayScore, clock, shotClock, period, homeFouls, awayFouls." +
        customHint +
        " Return exact strings as displayed (e.g. '04:28', '84', '14', '4'). Leave empty string if not present.";

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: base64Clean,
          },
          {
            type: "text",
            text: prompt,
          },
        ],
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              homeScore: { type: "string" },
              awayScore: { type: "string" },
              clock: { type: "string" },
              shotClock: { type: "string" },
              period: { type: "string" },
              homeFouls: { type: "string" },
              awayFouls: { type: "string" },
              confidence: { type: "number" },
              customValues: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    value: { type: "string" },
                  },
                  required: ["id", "value"],
                },
              },
            },
            required: ["homeScore", "awayScore", "clock"],
          },
        },
        store: false,
      });

      const parsed = JSON.parse((interaction.output_text ?? "{}").trim());
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gemini OCR request failed.";
      res.status(502).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    if (process.env.DISABLE_HMR === "true") {
      app.get("/@vite/client", (_req: Request, res: Response) => {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.send(
          `export class ErrorOverlay {}\n` +
            `export function createHotContext() {\n` +
            `  return {\n` +
            `    data: {},\n` +
            `    accept() {},\n` +
            `    acceptExports() {},\n` +
            `    prune() {},\n` +
            `    dispose() {},\n` +
            `    decline() {},\n` +
            `    invalidate() {},\n` +
            `    on() {},\n` +
            `    off() {},\n` +
            `    send() {},\n` +
            `  };\n` +
            `}\n` +
            `export function updateStyle(id, content) {\n` +
            `  let style = document.querySelector('style[data-vite-dev-id="' + id + '"]');\n` +
            `  if (!style) {\n` +
            `    style = document.createElement("style");\n` +
            `    style.setAttribute("data-vite-dev-id", id);\n` +
            `    document.head.appendChild(style);\n` +
            `  }\n` +
            `  style.textContent = content;\n` +
            `}\n` +
            `export function removeStyle(id) {\n` +
            `  const el = document.querySelector('style[data-vite-dev-id="' + id + '"]');\n` +
            `  if (el) el.remove();\n` +
            `}\n` +
            `export function injectQuery(id) { return id; }\n`
        );
      });
    }

    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        port: PORT,
        ws: process.env.DISABLE_HMR === "true" ? false : { server: httpServer },
        hmr: process.env.DISABLE_HMR === "true" ? false : true,
      },
      appType: "spa",
    });

    app.get(["/license/", "/license/index.html"], async (req: Request, res: Response, next) => {
      try {
        const licenseHtmlPath = path.resolve(currentDir, "license", "index.html");
        const rawHtml = await fs.promises.readFile(licenseHtmlPath, "utf-8");
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const isolated = transformed
          .replace(/<link[^>]*href=["']\/manifest\.webmanifest["'][^>]*>\s*/gi, "")
          .replace(/<script[^>]*id=["']vite-plugin-pwa:register-sw["'][^>]*><\/script>\s*/gi, "")
          .replace(/<script[^>]*src=["']\/registerSW\.js["'][^>]*><\/script>\s*/gi, "");
        res.status(200).set({ "Content-Type": "text/html; charset=utf-8" }).end(isolated);
      } catch (err) {
        next(err);
      }
    });

    app.get("/license", (req: Request, res: Response, next) => {
      if (req.path === "/license") {
        res.redirect(302, "/license/");
        return;
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(currentDir, "dist");
    app.use((req: Request, res: Response, next) => {
      if (req.path === "/license") {
        res.redirect(302, "/license/");
        return;
      }
      next();
    });
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith(".webmanifest")) {
            res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
          }
        },
      })
    );
    app.get("*", (req: Request, res: Response) => {
      const targetHtml = req.path.startsWith("/license")
        ? path.join(distDir, "license", "index.html")
        : path.join(distDir, "index.html");
      if (fs.existsSync(targetHtml)) {
        res.sendFile(targetHtml);
      } else {
        res.status(404).send("Build not found. Run npm run build first.");
      }
    });
  }

  const initialNet = await startNetworkOutputServer(netPort, netAllowLan, netSessionId);
  if (!initialNet.ok && netPort !== 8099) {
    await startNetworkOutputServer(8099, netAllowLan, netSessionId);
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`KeyScoreOCR Pro server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
