import test from "node:test";
import assert from "node:assert/strict";
import {
  createSimulatorRois,
  isRaceSport,
  parseVenueProfilesJson,
  sanitizeFieldKey,
} from "./presets";

test("sanitizeFieldKey converts arbitrary ROI names to safe camelCase keys", () => {
  assert.equal(sanitizeFieldKey("Home Score"), "homeScore");
  assert.equal(sanitizeFieldKey("1st Car #"), "f_1stCar");
  assert.equal(sanitizeFieldKey("   "), "roi");
});

test("createSimulatorRois provides valid presets for every sport including race variants and new sports", () => {
  for (const sport of [
    "basketball",
    "futsal",
    "volleyball",
    "badminton",
    "baseball",
    "cricket",
    "hockey",
    "judo",
    "boxing",
    "race",
    "run_race",
    "swimming",
    "cycling",
    "rowing",
    "horse_racing",
  ] as const) {
    const rois = createSimulatorRois(sport);
    assert.ok(rois.length >= 6);
    assert.ok(rois.some((r) => r.id === "clock"));
    assert.ok(rois.some((r) => r.id === "homeScore"));
    assert.ok(rois.some((r) => r.id === "awayScore"));
  }
  const cricketHome = createSimulatorRois("cricket").find((r) => r.id === "homeScore");
  assert.ok(cricketHome && cricketHome.w >= 19);
  assert.equal(isRaceSport("run_race"), true);
  assert.equal(isRaceSport("swimming"), true);
  assert.equal(isRaceSport("cycling"), true);
  assert.equal(isRaceSport("rowing"), true);
  assert.equal(isRaceSport("basketball"), false);
  assert.equal(isRaceSport("boxing"), false);
});

test("parseVenueProfilesJson validates and filters malformed entries", () => {
  const validJson = JSON.stringify([
    {
      id: "arena-1",
      name: "GOR C-Tra",
      sport: "basketball",
      rois: createSimulatorRois("basketball"),
      customRoiNames: {},
      canvasTransform: { zoom: 1, tiltDeg: 0, rotateXDeg: 0, rotateYDeg: 0 },
      cameraAdjustments: {
        cropLeft: 0,
        cropRight: 0,
        cropTop: 0,
        cropBottom: 0,
        blackLevel: 0,
        whiteLevel: 255,
        brightness: 0,
        invert: false,
      },
      updatedAt: 1700000000000,
    },
    { id: "broken" },
  ]);

  const parsed = parseVenueProfilesJson(validJson);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, "GOR C-Tra");
  assert.deepEqual(parseVenueProfilesJson("{not-json"), []);
});
