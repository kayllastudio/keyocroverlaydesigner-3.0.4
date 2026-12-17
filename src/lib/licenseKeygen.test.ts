import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  DEFAULT_LICENSE_SECRET,
  generateLicenseKeyAsync,
  generateLicenseKeySync,
  normalizeMachineIdInput,
  verifyLicenseKeySync,
  type LicensePlanId,
} from "./licenseKeygen";

const require = createRequire(import.meta.url);
const trialCore = require("../../electron/trial-core.cjs") as {
  verifyLicenseKey: (
    key: string,
    machineId: string,
    secret?: string,
    now?: number
  ) => { valid: boolean; plan?: string; expiresAt?: number; targetMachineId?: string };
};

test("normalizeMachineIdInput trims, uppercases, and defaults empty to ANY", () => {
  assert.equal(normalizeMachineIdInput(""), "ANY");
  assert.equal(normalizeMachineIdInput("  ksocr-ab12-cd34 "), "KSOCR-AB12-CD34");
});

test("browser sync & async license keys verify identically in electron/trial-core.cjs", async () => {
  const plans: LicensePlanId[] = ["trial7", "monthly", "yearly", "lifetime"];
  const machineId = "KSOCR-1234-ABCD";
  const now = Date.now();

  for (const planId of plans) {
    const syncRes = generateLicenseKeySync({
      machineId,
      planId,
      secret: DEFAULT_LICENSE_SECRET,
      nowMs: now,
    });
    const asyncRes = await generateLicenseKeyAsync({
      machineId,
      planId,
      secret: DEFAULT_LICENSE_SECRET,
      nowMs: now,
    });

    assert.equal(syncRes.key, asyncRes.key);

    const desktopCheck = trialCore.verifyLicenseKey(
      syncRes.key,
      machineId,
      DEFAULT_LICENSE_SECRET,
      now + 1000
    );
    assert.equal(desktopCheck.valid, true, `Desktop should accept ${planId}`);
    assert.equal(desktopCheck.plan, planId);

    const browserCheck = verifyLicenseKeySync(
      syncRes.key,
      machineId,
      DEFAULT_LICENSE_SECRET,
      now + 1000
    );
    assert.equal(browserCheck.valid, true, `Browser verifier should accept ${planId}`);

    const wrongMachine = trialCore.verifyLicenseKey(
      syncRes.key,
      "KSOCR-9999-ZZZZ",
      DEFAULT_LICENSE_SECRET,
      now + 1000
    );
    assert.equal(wrongMachine.valid, false);
  }
});

test("universal ANY license works on any machine and rejects wrong secret", () => {
  const res = generateLicenseKeySync({
    machineId: "ANY",
    planId: "lifetime",
    secret: "CUSTOM-SECRET-99",
  });
  const ok = trialCore.verifyLicenseKey(res.key, "KSOCR-7777-8888", "CUSTOM-SECRET-99");
  assert.equal(ok.valid, true);

  const badSecret = trialCore.verifyLicenseKey(res.key, "KSOCR-7777-8888", DEFAULT_LICENSE_SECRET);
  assert.equal(badSecret.valid, false);
});

test("licenseKeygen uses English defaults for plan labels and verification errors", () => {
  const res = generateLicenseKeySync({
    machineId: "ANY",
    planId: "trial7",
    secret: DEFAULT_LICENSE_SECRET,
  });
  assert.equal(res.planLabel, "7-Day Trial");

  const emptyErr = verifyLicenseKeySync("", "ANY", DEFAULT_LICENSE_SECRET);
  assert.equal(emptyErr.valid, false);
  assert.match(emptyErr.reason || "", /invalid license key prefix/i);
});
