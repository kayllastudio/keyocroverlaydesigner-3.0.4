import assert from "node:assert/strict";
import dgram from "node:dgram";
import http from "node:http";
import net from "node:net";
import test from "node:test";
import type { BroadcastState } from "../src/types";
import { BroadcastDispatcher } from "./broadcastDispatcher";

const STATE: BroadcastState = {
  sessionId: "live",
  sport: "basketball",
  homeName: "HOME",
  homeCode: "HME",
  homeColor: "#dc2626",
  awayName: "AWAY",
  awayCode: "AWY",
  awayColor: "#2563eb",
  homeScore: "91",
  awayScore: "87",
  clock: "01:12",
  shotClock: "11",
  period: "4",
  homeFouls: "3",
  awayFouls: "2",
  roiValues: {
    homeScore: "91",
    awayScore: "87",
    clock: "01:12",
  },
  overlayTheme: "broadcast",
  showShotClock: true,
  showFouls: false,
  showPeriod: true,
  updatedAt: 1700000000000,
};

test("BroadcastDispatcher delivers real TCP, UDP, and HTTP Basic Auth packets over loopback", async () => {
  const dispatcher = new BroadcastDispatcher(1500);

  // 1. TCP server (Grafster / NewBlue / CasparCG)
  const tcpChunks: Buffer[] = [];
  const tcpServer = net.createServer((sock) => {
    sock.on("data", (chunk) => tcpChunks.push(chunk));
  });
  await new Promise<void>((res) => tcpServer.listen(0, "127.0.0.1", () => res()));
  const tcpAddr = tcpServer.address() as net.AddressInfo;

  // 2. UDP server (Vizrt Engine Shared Memory)
  const udpPackets: Buffer[] = [];
  const udpServer = dgram.createSocket("udp4");
  udpServer.on("message", (msg) => udpPackets.push(msg));
  await new Promise<void>((res) => udpServer.bind(0, "127.0.0.1", () => res()));
  const udpAddr = udpServer.address() as net.AddressInfo;

  // 3. HTTP server (Epiphan Pearl Basic Auth + query params)
  const httpRequests: Array<{ url: string; auth?: string }> = [];
  const httpServer = http.createServer((req, res) => {
    httpRequests.push({
      url: req.url || "",
      auth: req.headers.authorization,
    });
    res.writeHead(200);
    res.end("OK");
  });
  await new Promise<void>((res) => httpServer.listen(0, "127.0.0.1", () => res()));
  const httpAddr = httpServer.address() as net.AddressInfo;

  try {
    const tcpAdded = dispatcher.upsertTarget({
      id: "graf-test",
      sessionId: "live",
      platform: "grafster",
      endpoint: `tcp://127.0.0.1:${tcpAddr.port}`,
      enabled: true,
    });
    assert.equal(tcpAdded.ok, true);

    const udpAdded = dispatcher.upsertTarget({
      id: "viz-test",
      sessionId: "live",
      platform: "vizrt",
      endpoint: `udp://127.0.0.1:${udpAddr.port}/arena`,
      enabled: true,
      options: { variant: "engine-shm" },
    });
    assert.equal(udpAdded.ok, true);

    const httpAdded = dispatcher.upsertTarget({
      id: "epiphan-test",
      sessionId: "live",
      platform: "epiphan",
      endpoint: `http://admin:secret@127.0.0.1:${httpAddr.port}/admin/set_variables.cgi`,
      enabled: true,
    });
    assert.equal(httpAdded.ok, true);

    const r1 = await dispatcher.testTarget("graf-test", STATE);
    const r2 = await dispatcher.testTarget("viz-test", STATE);
    const r3 = await dispatcher.testTarget("epiphan-test", STATE);
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(r3.ok, true);

    await new Promise((r) => setTimeout(r, 80));

    const tcpCombined = Buffer.concat(tcpChunks);
    assert.equal(tcpCombined[tcpCombined.length - 1], 0x02);
    assert.match(tcpCombined.toString("utf8"), /\\homeScore\\91\\awayScore\\87\\clock\\01:12\\/);

    assert.equal(udpPackets.length, 3);
    assert.equal(udpPackets[0][udpPackets[0].length - 1], 0x00);
    assert.equal(udpPackets[0].toString("utf8"), "SMMSystem_SetValue|/arena/homeScore|91\0");

    assert.equal(httpRequests.length, 1);
    assert.match(httpRequests[0].url, /\/admin\/set_variables\.cgi\?.*homeScore=91/);
    assert.equal(
      httpRequests[0].auth,
      `Basic ${Buffer.from("admin:secret").toString("base64")}`
    );
  } finally {
    dispatcher.closeAll();
    await new Promise<void>((res) => tcpServer.close(() => res()));
    await new Promise<void>((res) => udpServer.close(() => res()));
    await new Promise<void>((res) => httpServer.close(() => res()));
  }
});
