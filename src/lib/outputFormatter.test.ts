import test from "node:test";
import assert from "node:assert/strict";
import type { BroadcastState, OcrLogEntry } from "../types";
import {
  buildLocalOverlayUrl,
  buildNetworkFeedUrl,
  buildOcrLogsCsv,
  buildOutputJson,
  buildOutputTxt,
  buildOutputXml,
  normalizeNetworkPort,
  resolveNetworkHost,
  safeXmlTag,
} from "./outputFormatter";

const SAMPLE_STATE: BroadcastState = {
  sessionId: "live",
  sport: "basketball",
  homeName: "GARUDA & BANDUNG",
  homeCode: "GRB",
  homeColor: "#dc2626",
  awayName: "SATRIA MUDA",
  awayCode: "SMJ",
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
    bonusLap: "12",
  },
  overlayTheme: "broadcast",
  showShotClock: true,
  showFouls: false,
  showPeriod: true,
  updatedAt: 1700000000000,
};

test("safeXmlTag sanitizes invalid XML start characters", () => {
  assert.equal(safeXmlTag("homeScore"), "homeScore");
  assert.equal(safeXmlTag("1stLap"), "field_1stLap");
});

test("buildOutputJson handles full scoreboard and single field", () => {
  const full = JSON.parse(buildOutputJson(SAMPLE_STATE, "all"));
  assert.equal(full.homeScore, "84");
  assert.equal(full.bonusLap, "12");

  const single = JSON.parse(buildOutputJson(SAMPLE_STATE, "clock"));
  assert.equal(single.field, "clock");
  assert.equal(single.value, "04:28");
});

test("buildOutputXml escapes special characters and builds valid tags", () => {
  const xml = buildOutputXml(SAMPLE_STATE, "all");
  assert.ok(xml.includes("<homeName>GARUDA &amp; BANDUNG</homeName>"));
  assert.ok(xml.includes("<bonusLap>12</bonusLap>"));

  const singleXml = buildOutputXml(SAMPLE_STATE, "clock");
  assert.ok(singleXml.includes("<clock>04:28</clock>"));
  assert.ok(singleXml.includes("<value>04:28</value>"));
});

test("buildOutputTxt formats uppercase keys and single-field raw output", () => {
  const txt = buildOutputTxt(SAMPLE_STATE, "all");
  assert.ok(txt.includes("HOME_SCORE=84"));
  assert.ok(txt.includes("BONUS_LAP=12"));

  assert.equal(buildOutputTxt(SAMPLE_STATE, "clock"), "04:28");
});

test("buildOcrLogsCsv outputs properly escaped CSV rows", () => {
  const logs: OcrLogEntry[] = [
    {
      id: "1",
      timestamp: 1700000000000,
      field: "homeScore",
      previous: "82",
      next: "84",
      confidence: 0.96,
      engine: "local",
    },
  ];
  const csv = buildOcrLogsCsv(logs);
  assert.ok(csv.startsWith("timestamp_iso,field,previous,committed,confidence_pct,engine\n"));
  assert.ok(csv.includes("homeScore,82,84,96,local"));
});

test("resolveNetworkHost selects loopback, LAN IP, or keyscore.local", () => {
  assert.equal(
    resolveNetworkHost({ hostMode: "ip", allowLan: false, lanIps: ["192.168.1.50"] }),
    "127.0.0.1"
  );
  assert.equal(
    resolveNetworkHost({ hostMode: "ip", allowLan: true, lanIps: ["192.168.1.50"] }),
    "192.168.1.50"
  );
  assert.equal(
    resolveNetworkHost({ hostMode: "ip", allowLan: true, lanIps: [] }),
    "127.0.0.1"
  );
  assert.equal(
    resolveNetworkHost({ hostMode: "keyscore.local", allowLan: false, lanIps: [] }),
    "keyscore.local"
  );
  assert.equal(
    resolveNetworkHost({ hostMode: "keyscore.local", allowLan: true, lanIps: ["192.168.1.50"] }),
    "keyscore.local"
  );
});

test("buildNetworkFeedUrl and buildLocalOverlayUrl follow Network Output host and port", () => {
  assert.equal(normalizeNetworkPort("8088"), 8088);
  assert.equal(normalizeNetworkPort("80"), 1024);

  assert.equal(
    buildNetworkFeedUrl({
      host: "127.0.0.1",
      port: 1024,
      field: "all",
      format: "xml",
      sessionId: "live",
    }),
    "http://127.0.0.1:1024/all.xml"
  );

  assert.equal(
    buildNetworkFeedUrl({
      host: "keyscore.local",
      port: 8088,
      field: "homeScore",
      format: "json",
      sessionId: "live",
    }),
    "http://keyscore.local:8088/homeScore.json"
  );

  assert.equal(
    buildNetworkFeedUrl({
      host: "192.168.1.20",
      port: 1024,
      field: "clock",
      format: "txt",
      sessionId: "court2",
    }),
    "http://192.168.1.20:1024/court2/clock.txt"
  );

  assert.equal(
    buildLocalOverlayUrl({
      host: "keyscore.local",
      port: 1024,
      sessionId: "live",
    }),
    "http://keyscore.local:1024/overlay?session=live"
  );
});

