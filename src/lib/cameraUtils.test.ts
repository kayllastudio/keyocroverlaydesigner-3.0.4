import test from "node:test";
import assert from "node:assert/strict";
import { rankCameraDevices } from "./cameraUtils.ts";

test("rankCameraDevices prioritizes physical webcam and USB capture card over IR/virtual cameras", () => {
  const input = [
    { deviceId: "ir-1", label: "Integrated IR Camera" },
    { deviceId: "obs-1", label: "OBS Virtual Camera" },
    { deviceId: "usb-1", label: "USB Video Capture Card" },
    { deviceId: "cam-1", label: "Integrated Webcam HD" },
  ];

  const ranked = rankCameraDevices(input);
  assert.equal(ranked[0].deviceId, "usb-1");
  assert.equal(ranked[1].deviceId, "cam-1");
  assert.equal(ranked.length, 4);
});
