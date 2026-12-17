import assert from "node:assert/strict";
import test from "node:test";
import type { BroadcastState } from "../types";
import {
  BROADCAST_INTEGRATIONS,
  buildBroadcastWirePayload,
  parseBroadcastEndpoint,
  type BroadcastPlatformId,
} from "./broadcastIntegrations";

const SAMPLE_STATE: BroadcastState = {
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
  },
  overlayTheme: "broadcast",
  showShotClock: true,
  showFouls: false,
  showPeriod: true,
  updatedAt: 1700000000000,
};

test("all 17 broadcast integrations (vMix, OBS Studio + 15 requested platforms) are registered", () => {
  const expected: BroadcastPlatformId[] = [
    "vmix",
    "obs",
    "wirecast",
    "casparcg",
    "newblue",
    "live-score-app",
    "tricaster",
    "xpression",
    "lyric",
    "vizrt",
    "singular.live",
    "wtvision",
    "epiphan",
    "flowics",
    "magicsoft",
    "classx",
    "grafster",
  ];
  assert.equal(BROADCAST_INTEGRATIONS.length, 17);
  for (const id of expected) {
    const found = BROADCAST_INTEGRATIONS.find((p) => p.id === id);
    assert.ok(found, `Missing platform: ${id}`);
    assert.ok(found.docUrl.startsWith("https://scoreboard-ocr.com/"));
  }
});

test("vMix and OBS Studio format XML, JSON, and TXT payloads", () => {
  const vmixXml = buildBroadcastWirePayload("vmix", SAMPLE_STATE, "", {
    fileFormat: "xml",
    outputField: "all",
  });
  assert.equal(vmixXml.transport, "file-http");
  assert.match(vmixXml.previewText, /<homeScore>84<\/homeScore>/);

  const obsTxt = buildBroadcastWirePayload("obs", SAMPLE_STATE, "", {
    fileFormat: "txt",
    outputField: "clock",
  });
  assert.equal(obsTxt.transport, "file-http");
  assert.equal(obsTxt.previewText, "04:28");
  assert.equal(obsTxt.multipleTxtFiles?.["homeScore.txt"], "84");
});

test("CasparCG endpoint parser and AMCP CG UPDATE command", () => {
  const parsed = parseBroadcastEndpoint("casparcg", "192.168.1.50:5250/2/10/1");
  assert.equal(parsed.ok, true);
  assert.equal(parsed.host, "192.168.1.50");
  assert.equal(parsed.port, 5250);
  assert.equal(parsed.casparChannel, 2);
  assert.equal(parsed.casparLayer, 10);
  assert.equal(parsed.casparFlashLayer, 1);

  const built = buildBroadcastWirePayload("casparcg", SAMPLE_STATE, "192.168.1.50:5250/2/10/1");
  assert.equal(built.transport, "tcp");
  assert.match(built.packets[0].payloadText, /^CG 2-10 UPDATE 1 "<templateData>/);
  assert.match(built.packets[0].payloadText, /<componentData id=\\"homeScore\\"><data id=\\"text\\" value=\\"84\\"\/><\/componentData>/);
  assert.ok(built.packets[0].payloadText.endsWith("\r\n"));
});

test("NewBlue Captivate builds expected update command with CRLF", () => {
  const built = buildBroadcastWirePayload("newblue", SAMPLE_STATE, "tcp://localhost:9025");
  assert.equal(built.transport, "tcp");
  assert.equal(built.packets[0].tcpPort, 9025);
  assert.ok(built.packets[0].payloadText.startsWith("{action: 'update', variables: {"));
  assert.match(built.packets[0].payloadText, /'homeScore': '84'/);
  assert.ok(built.packets[0].payloadText.endsWith("}}\r\n"));
});

test("live-score-app and Flowics produce matching JSON ocr payloads", () => {
  const lsa = buildBroadcastWirePayload("live-score-app", SAMPLE_STATE, "tcp://localhost:1234");
  assert.equal(lsa.transport, "tcp");
  assert.ok(lsa.packets[0].payloadText.endsWith("\n"));
  const lsaJson = JSON.parse(lsa.packets[0].payloadText.trim());
  assert.equal(lsaJson.type, "ocr");
  assert.equal(lsaJson.values.clock, "04:28");

  const flowics = buildBroadcastWirePayload(
    "flowics",
    SAMPLE_STATE,
    "wss://atthis.flowics.com/atthis/public/streams/ws/push/tok123"
  );
  assert.equal(flowics.transport, "ws");
  const flJson = JSON.parse(flowics.packets[0].payloadText);
  assert.equal(flJson.type, "ocr");
  assert.equal(flJson.values.homeScore, "84");
});

test("Tricaster WS and HTTP variants", () => {
  const ws = buildBroadcastWirePayload("tricaster", SAMPLE_STATE, "ws://192.168.1.1:80", { variant: "ws" });
  assert.equal(ws.transport, "ws");
  assert.equal(ws.packets[0].wsUrl, "ws://192.168.1.1/v1/shortcut_notifications");
  assert.match(ws.packets[0].payloadText, /name=set_datalink&datalink_key=clock&datalink_value=04%3A28/);

  const http = buildBroadcastWirePayload("tricaster", SAMPLE_STATE, "http://192.168.1.1:80", { variant: "http" });
  assert.equal(http.transport, "http-get");
  assert.equal(http.packets.length, 5);
  assert.ok(http.packets.some((p) => p.httpUrl === "http://192.168.1.1/v1/datalink?key=homeScore&value=84"));
});

test("Ross Xpression CG sorts fields alphabetically and ends with CR", () => {
  const built = buildBroadcastWirePayload("xpression", SAMPLE_STATE, "tcp://localhost:7795", {
    xpressionWidth: 5,
  });
  assert.equal(built.transport, "tcp");
  // Sorted: awayScore, clock, homeScore, period, shotClock
  assert.equal(built.packets[0].payloadText, "79   04:2884   4    14   \r");
});

test("Chyron Hego Lyric parses message number and formats U-commands", () => {
  const built = buildBroadcastWirePayload("lyric", SAMPLE_STATE, "tcp://localhost:23/2001");
  assert.equal(built.packets[0].tcpPort, 23);
  assert.match(built.packets[0].payloadText, /U\\2001\\clock\\04:28\\\\\r\n/);
});

test("Vizrt Engine Shared Memory and Scene DataPool UDP packets", () => {
  const shm = buildBroadcastWirePayload("vizrt", SAMPLE_STATE, "udp://10.0.0.5:1234/arena", {
    variant: "engine-shm",
  });
  assert.equal(shm.transport, "udp");
  assert.equal(shm.packets[0].udpHost, "10.0.0.5");
  assert.equal(shm.packets[0].udpPort, 1234);
  assert.equal(shm.packets[0].payloadText, "SMMSystem_SetValue|/arena/homeScore|84\0");

  const scene = buildBroadcastWirePayload("vizrt", SAMPLE_STATE, "udp://10.0.0.5:7124", {
    variant: "scene-datapool",
  });
  assert.equal(scene.packets[0].udpPort, 7124);
  assert.equal(scene.packets[0].payloadText, "homeScore=84;\0");
});

test("singular.live Data Streams and legacy Control API PUT payloads", () => {
  const ds = buildBroadcastWirePayload(
    "singular.live",
    SAMPLE_STATE,
    "https://datastream.singular.live/datastreams/secret_tok",
    { variant: "datastreams" }
  );
  assert.equal(ds.transport, "http-put");
  const dsJson = JSON.parse(ds.packets[0].httpBody || "[]");
  assert.equal(dsJson[0].compositionName, "");
  assert.equal(dsJson[0].controlNode.payload.homeScore, "84");

  const legacy = buildBroadcastWirePayload(
    "singular.live",
    SAMPLE_STATE,
    "https://app.singular.live/apiv1/control/TOK123/Score%20Bug",
    { variant: "control-api" }
  );
  const legJson = JSON.parse(legacy.packets[0].httpBody || "[]");
  assert.equal(legJson[0].compositionName, "Score Bug");
});

test("Epiphan Pearl strips credentials into Basic Auth header for fetch compatibility", () => {
  const ep = buildBroadcastWirePayload(
    "epiphan",
    SAMPLE_STATE,
    "http://admin:pass123@192.168.10.10/admin/set_variables.cgi"
  );
  assert.equal(ep.transport, "http-get");
  const pkt = ep.packets[0];
  assert.ok(pkt.httpUrl?.startsWith("http://192.168.10.10/admin/set_variables.cgi?"));
  assert.ok(!pkt.httpUrl?.includes("pass123"));
  assert.equal(
    pkt.httpHeaders?.Authorization,
    `Basic ${Buffer.from("admin:pass123").toString("base64")}`
  );
  assert.match(pkt.httpUrl || "", /homeScore=84/);
});

test("Magicsoft CG, ClassX, Grafster, Wirecast, and wTVision formats", () => {
  const ms = buildBroadcastWirePayload("magicsoft", SAMPLE_STATE, "tcp://localhost:2034");
  assert.match(ms.packets[0].payloadText, /\[clock\]=04:28\r\n/);

  const cx = buildBroadcastWirePayload(
    "classx",
    {
      ...SAMPLE_STATE,
      roiValues: { "scoreboard#clock": "04:28", homeScore: "84" },
    },
    "tcp://localhost:301",
    { classxContent: "basket" }
  );
  assert.match(cx.packets[0].payloadText, /LBC_SETTEMPLATEOBJECTVALUE "scoreboard", "clock", "04:28"\n/);
  assert.match(cx.packets[0].payloadText, /LBC_SETTEMPLATEOBJECTVALUE "basket", "homeScore", "84"\n/);

  const gr = buildBroadcastWirePayload("grafster", SAMPLE_STATE, "tcp://localhost:1234");
  assert.ok(gr.packets[0].payloadText.startsWith("\\homeScore\\84\\"));
  assert.ok(gr.packets[0].payloadText.endsWith("\\\x02"));
  assert.ok(gr.previewText.endsWith("#$02"));

  const wc = buildBroadcastWirePayload("wirecast", SAMPLE_STATE, "http://127.0.0.1:1024");
  assert.equal(wc.transport, "multi-txt");
  assert.equal(wc.multipleTxtFiles?.["clock.txt"], "04:28");

  const wt = buildBroadcastWirePayload("wtvision", SAMPLE_STATE, "http://localhost:8080/api/scoreboard");
  assert.equal(wt.transport, "http-post");
  const wtBody = JSON.parse(wt.packets[0].httpBody || "{}");
  assert.equal(wtBody.homeScore, "84");
});
