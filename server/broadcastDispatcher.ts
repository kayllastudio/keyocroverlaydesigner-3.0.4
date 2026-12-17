import net from "node:net";
import dgram from "node:dgram";
import type { BroadcastState } from "../src/types";
import {
  buildBroadcastWirePayload,
  getPlatformMeta,
  parseBroadcastEndpoint,
  type BroadcastPlatformId,
  type BroadcastTargetConfig,
  type BroadcastTargetOptions,
} from "../src/lib/broadcastIntegrations";

export type TargetDeliveryStatus = "idle" | "connected" | "error";

export interface BroadcastTargetView extends BroadcastTargetConfig {
  status: TargetDeliveryStatus;
  sentCount: number;
  lastSentAt: number | null;
  lastError: string | null;
  lastPayloadPreview: string;
}

interface TargetRuntime {
  config: BroadcastTargetConfig;
  status: TargetDeliveryStatus;
  sentCount: number;
  lastSentAt: number | null;
  lastError: string | null;
  lastPayloadPreview: string;
  inFlight: boolean;
  pendingState: BroadcastState | null;
  tcpSocket: net.Socket | null;
  tcpKey: string | null;
  wsClient: WebSocket | null;
  wsKey: string | null;
  keepAliveTimer: ReturnType<typeof setInterval> | null;
  lastState: BroadcastState | null;
}

export class BroadcastDispatcher {
  private targets = new Map<string, TargetRuntime>();
  private udpSocket: dgram.Socket | null = null;
  private timeoutMs: number;

  constructor(timeoutMs = 2500) {
    this.timeoutMs = timeoutMs;
  }

  private getUdpSocket(): dgram.Socket {
    if (!this.udpSocket) {
      this.udpSocket = dgram.createSocket("udp4");
      this.udpSocket.on("error", () => {
        // Individual send errors are handled per-send callback
      });
    }
    return this.udpSocket;
  }

  public listTargets(sessionId?: string): BroadcastTargetView[] {
    const out: BroadcastTargetView[] = [];
    for (const rt of this.targets.values()) {
      if (sessionId && rt.config.sessionId !== sessionId) continue;
      out.push(this.toView(rt));
    }
    return out;
  }

  public getTarget(id: string): BroadcastTargetView | null {
    const rt = this.targets.get(id);
    return rt ? this.toView(rt) : null;
  }

  public upsertTarget(input: {
    id?: string;
    sessionId: string;
    platform: BroadcastPlatformId;
    name?: string;
    endpoint: string;
    enabled?: boolean;
    options?: BroadcastTargetOptions;
  }): { ok: boolean; target?: BroadcastTargetView; error?: string } {
    const meta = getPlatformMeta(input.platform);
    const variantId = input.options?.variant;
    const endpointCheck = parseBroadcastEndpoint(input.platform, input.endpoint, variantId);
    if (!endpointCheck.ok) {
      return { ok: false, error: endpointCheck.error || "Invalid endpoint." };
    }

    const id =
      input.id && input.id.trim()
        ? input.id.trim().slice(0, 64)
        : `${input.platform}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const existing = this.targets.get(id);
    if (existing) {
      this.closeConnections(existing);
    }

    const config: BroadcastTargetConfig = {
      id,
      sessionId: input.sessionId || "live",
      platform: input.platform,
      name: (input.name || meta.name).trim().slice(0, 64) || meta.name,
      endpoint: input.endpoint.trim(),
      enabled: typeof input.enabled === "boolean" ? input.enabled : true,
      options: input.options ? { ...input.options } : {},
    };

    const rt: TargetRuntime = {
      config,
      status: "idle",
      sentCount: existing?.sentCount ?? 0,
      lastSentAt: existing?.lastSentAt ?? null,
      lastError: null,
      lastPayloadPreview: existing?.lastPayloadPreview ?? "",
      inFlight: false,
      pendingState: null,
      tcpSocket: null,
      tcpKey: null,
      wsClient: null,
      wsKey: null,
      keepAliveTimer: null,
      lastState: existing?.lastState ?? null,
    };

    if (config.enabled && config.options.sendEverySecond) {
      rt.keepAliveTimer = setInterval(() => {
        if (rt.config.enabled && rt.lastState && !rt.inFlight) {
          void this.dispatchTarget(rt, rt.lastState);
        }
      }, 1000);
    }

    this.targets.set(id, rt);
    return { ok: true, target: this.toView(rt) };
  }

  public removeTarget(id: string): boolean {
    const rt = this.targets.get(id);
    if (!rt) return false;
    this.closeConnections(rt);
    this.targets.delete(id);
    return true;
  }

  public dispatchSessionState(state: BroadcastState): void {
    for (const rt of this.targets.values()) {
      if (rt.config.sessionId !== state.sessionId) continue;
      rt.lastState = state;
      if (!rt.config.enabled) continue;
      void this.enqueueDispatch(rt, state);
    }
  }

  public async testTarget(
    id: string,
    state: BroadcastState
  ): Promise<{ ok: boolean; target?: BroadcastTargetView; error?: string; previewText?: string }> {
    const rt = this.targets.get(id);
    if (!rt) {
      return { ok: false, error: "Output target not found." };
    }
    rt.lastState = state;
    const built = buildBroadcastWirePayload(
      rt.config.platform,
      state,
      rt.config.endpoint,
      rt.config.options
    );
    rt.lastPayloadPreview = built.previewText;
    try {
      await this.sendBuiltPayload(rt, built);
      rt.status = "connected";
      rt.sentCount += 1;
      rt.lastSentAt = Date.now();
      rt.lastError = null;
      return { ok: true, target: this.toView(rt), previewText: built.previewText };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Delivery failed.";
      rt.status = "error";
      rt.lastError = msg;
      return { ok: false, target: this.toView(rt), error: msg, previewText: built.previewText };
    }
  }

  public closeAll(): void {
    for (const rt of this.targets.values()) {
      this.closeConnections(rt);
    }
    this.targets.clear();
    if (this.udpSocket) {
      try {
        this.udpSocket.close();
      } catch {
        // ignore
      }
      this.udpSocket = null;
    }
  }

  private toView(rt: TargetRuntime): BroadcastTargetView {
    return {
      ...rt.config,
      status: rt.status,
      sentCount: rt.sentCount,
      lastSentAt: rt.lastSentAt,
      lastError: rt.lastError,
      lastPayloadPreview: rt.lastPayloadPreview,
    };
  }

  private closeConnections(rt: TargetRuntime): void {
    if (rt.keepAliveTimer) {
      clearInterval(rt.keepAliveTimer);
      rt.keepAliveTimer = null;
    }
    if (rt.tcpSocket) {
      try {
        rt.tcpSocket.destroy();
      } catch {
        // ignore
      }
      rt.tcpSocket = null;
      rt.tcpKey = null;
    }
    if (rt.wsClient) {
      try {
        rt.wsClient.close();
      } catch {
        // ignore
      }
      rt.wsClient = null;
      rt.wsKey = null;
    }
  }

  private async enqueueDispatch(rt: TargetRuntime, state: BroadcastState): Promise<void> {
    if (rt.inFlight) {
      rt.pendingState = state;
      return;
    }
    await this.dispatchTarget(rt, state);
  }

  private async dispatchTarget(rt: TargetRuntime, state: BroadcastState): Promise<void> {
    rt.inFlight = true;
    try {
      const built = buildBroadcastWirePayload(
        rt.config.platform,
        state,
        rt.config.endpoint,
        rt.config.options
      );
      rt.lastPayloadPreview = built.previewText;
      await this.sendBuiltPayload(rt, built);
      rt.status = "connected";
      rt.sentCount += 1;
      rt.lastSentAt = Date.now();
      rt.lastError = null;
    } catch (err: unknown) {
      rt.status = "error";
      rt.lastError = err instanceof Error ? err.message : "Delivery failed.";
    } finally {
      rt.inFlight = false;
      const queued = rt.pendingState;
      if (queued && rt.config.enabled) {
        rt.pendingState = null;
        void this.dispatchTarget(rt, queued);
      }
    }
  }

  private async sendBuiltPayload(
    rt: TargetRuntime,
    built: ReturnType<typeof buildBroadcastWirePayload>
  ): Promise<void> {
    if (built.transport === "multi-txt" || built.packets.length === 0) {
      return;
    }

    if (built.transport === "tcp") {
      for (const pkt of built.packets) {
        if (!pkt.tcpHost || !pkt.tcpPort) {
          throw new Error("Missing TCP host or port.");
        }
        await this.sendTcp(rt, pkt.tcpHost, pkt.tcpPort, pkt.payloadText);
      }
      return;
    }

    if (built.transport === "udp") {
      for (const pkt of built.packets) {
        if (!pkt.udpHost || !pkt.udpPort) {
          throw new Error("Missing UDP host or port.");
        }
        await this.sendUdp(pkt.udpHost, pkt.udpPort, pkt.payloadText);
      }
      return;
    }

    if (built.transport === "ws") {
      for (const pkt of built.packets) {
        if (!pkt.wsUrl) {
          throw new Error("Missing WebSocket URL.");
        }
        await this.sendWs(rt, pkt.wsUrl, pkt.payloadText);
      }
      return;
    }

    // HTTP GET / PUT / POST
    for (const pkt of built.packets) {
      if (!pkt.httpUrl) {
        throw new Error("Missing HTTP URL.");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const res = await fetch(pkt.httpUrl, {
          method: pkt.httpMethod || "GET",
          headers: pkt.httpHeaders,
          body: pkt.httpBody,
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} ${res.statusText}`.trim());
        }
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async ensureTcpSocket(rt: TargetRuntime, host: string, port: number): Promise<net.Socket> {
    const key = `${host}:${port}`;
    if (rt.tcpSocket && rt.tcpKey === key && !rt.tcpSocket.destroyed && rt.tcpSocket.writable) {
      return rt.tcpSocket;
    }
    if (rt.tcpSocket) {
      try {
        rt.tcpSocket.destroy();
      } catch {
        // ignore
      }
      rt.tcpSocket = null;
      rt.tcpKey = null;
    }

    return new Promise((resolve, reject) => {
      const socket = new net.Socket();
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        socket.destroy();
        reject(new Error(`TCP connect timeout (${host}:${port})`));
      }, this.timeoutMs);

      socket.once("error", (err) => {
        clearTimeout(timer);
        if (rt.tcpSocket === socket) {
          rt.tcpSocket = null;
          rt.tcpKey = null;
        }
        if (!settled) {
          settled = true;
          reject(err);
        }
      });

      socket.once("close", () => {
        if (rt.tcpSocket === socket) {
          rt.tcpSocket = null;
          rt.tcpKey = null;
        }
      });

      socket.connect(port, host, () => {
        clearTimeout(timer);
        if (settled) {
          socket.destroy();
          return;
        }
        settled = true;
        socket.setNoDelay(true);
        rt.tcpSocket = socket;
        rt.tcpKey = key;
        resolve(socket);
      });
    });
  }

  private async sendTcp(
    rt: TargetRuntime,
    host: string,
    port: number,
    payload: string
  ): Promise<void> {
    const socket = await this.ensureTcpSocket(rt, host, port);
    await new Promise<void>((resolve, reject) => {
      const buf = Buffer.from(payload, "utf8");
      socket.write(buf, (err) => {
        if (err) {
          try {
            socket.destroy();
          } catch {
            // ignore
          }
          if (rt.tcpSocket === socket) {
            rt.tcpSocket = null;
            rt.tcpKey = null;
          }
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }

  private sendUdp(host: string, port: number, payload: string): Promise<void> {
    const sock = this.getUdpSocket();
    const buf = Buffer.from(payload, "utf8");
    return new Promise((resolve, reject) => {
      sock.send(buf, port, host, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  private async ensureWs(rt: TargetRuntime, wsUrl: string): Promise<WebSocket> {
    if (
      rt.wsClient &&
      rt.wsKey === wsUrl &&
      rt.wsClient.readyState === WebSocket.OPEN
    ) {
      return rt.wsClient;
    }
    if (rt.wsClient) {
      try {
        rt.wsClient.close();
      } catch {
        // ignore
      }
      rt.wsClient = null;
      rt.wsKey = null;
    }

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          ws.close();
        } catch {
          // ignore
        }
        reject(new Error(`WebSocket connect timeout (${wsUrl})`));
      }, this.timeoutMs);

      ws.addEventListener("open", () => {
        clearTimeout(timer);
        if (settled) {
          ws.close();
          return;
        }
        settled = true;
        rt.wsClient = ws;
        rt.wsKey = wsUrl;
        resolve(ws);
      });

      ws.addEventListener("error", () => {
        clearTimeout(timer);
        if (rt.wsClient === ws) {
          rt.wsClient = null;
          rt.wsKey = null;
        }
        if (!settled) {
          settled = true;
          reject(new Error(`WebSocket connection failed (${wsUrl})`));
        }
      });

      ws.addEventListener("close", () => {
        if (rt.wsClient === ws) {
          rt.wsClient = null;
          rt.wsKey = null;
        }
      });
    });
  }

  private async sendWs(rt: TargetRuntime, wsUrl: string, payload: string): Promise<void> {
    const ws = await this.ensureWs(rt, wsUrl);
    ws.send(payload);
  }
}
