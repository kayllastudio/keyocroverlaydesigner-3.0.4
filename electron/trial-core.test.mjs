import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  TRIAL_MS,
  LICENSE_PLANS,
  getPlanLabel,
  resolveDesktopAppName,
  normalizeMachineId,
  signRecord,
  parseSignedRecord,
  createLicenseKey,
  verifyLicenseKey,
  evaluateTrialState,
} = require("./trial-core.cjs");

const SECRET = "TEST-SECRET-KEY";
const MACHINE_A = normalizeMachineId("WIN-MACHINE-GUID-001");
const MACHINE_B = normalizeMachineId("WIN-MACHINE-GUID-002");

test("signRecord and parseSignedRecord roundtrip and reject tampering", () => {
  const rec = { machineId: MACHINE_A, installedAt: 1000, lastSeenAt: 2000, licenseKey: "" };
  const token = signRecord(rec, SECRET);
  const parsed = parseSignedRecord(token, MACHINE_A, SECRET);
  assert.deepEqual(parsed, rec);

  // Wrong machine rejected
  assert.equal(parseSignedRecord(token, MACHINE_B, SECRET), null);
  // Tampered token rejected
  assert.equal(parseSignedRecord(token.slice(0, -2) + "AA", MACHINE_A, SECRET), null);
});

test("7-day trial tracks active days and expires after 7 days", () => {
  const start = 1_700_000_000_000;
  const record = { machineId: MACHINE_A, installedAt: start, lastSeenAt: start };

  const day0 = evaluateTrialState({ now: start + 1000, record, machineId: MACHINE_A, secret: SECRET });
  assert.equal(day0.active, true);
  assert.equal(day0.status, "trial");
  assert.equal(day0.daysLeft, 7);

  const day6 = evaluateTrialState({
    now: start + 6 * 86400000 + 12 * 3600 * 1000,
    record: { ...record, lastSeenAt: start + 6 * 86400000 },
    machineId: MACHINE_A,
    secret: SECRET,
  });
  assert.equal(day6.active, true);
  assert.equal(day6.daysLeft, 1);

  const day8 = evaluateTrialState({
    now: start + TRIAL_MS + 1000,
    record: { ...record, lastSeenAt: start + 6 * 86400000 },
    machineId: MACHINE_A,
    secret: SECRET,
  });
  assert.equal(day8.active, false);
  assert.equal(day8.status, "expired");
  assert.equal(day8.daysLeft, 0);
});

test("clock rollback is detected and blocks trial", () => {
  const start = 1_700_000_000_000;
  const record = { machineId: MACHINE_A, installedAt: start, lastSeenAt: start + 3 * 86400000 };
  const rolledBack = evaluateTrialState({
    now: start + 1 * 86400000,
    record,
    machineId: MACHINE_A,
    secret: SECRET,
  });
  assert.equal(rolledBack.active, false);
  assert.equal(rolledBack.status, "clock_tampered");
});

test("license key unlocks matching machine or ANY, and rejects other machines", () => {
  const start = 1_700_000_000_000;
  const keyA = createLicenseKey(MACHINE_A, SECRET, 0);
  const keyAny = createLicenseKey("ANY", SECRET, 0);

  assert.equal(verifyLicenseKey(keyA, MACHINE_A, SECRET).valid, true);
  assert.equal(verifyLicenseKey(keyA, MACHINE_B, SECRET).valid, false);
  assert.equal(verifyLicenseKey(keyAny, MACHINE_B, SECRET).valid, true);

  const expiredWithLicense = evaluateTrialState({
    now: start + 30 * 86400000,
    record: { machineId: MACHINE_A, installedAt: start, lastSeenAt: start + 7 * 86400000, licenseKey: keyA },
    machineId: MACHINE_A,
    secret: SECRET,
  });
  assert.equal(expiredWithLicense.active, true);
  assert.equal(expiredWithLicense.status, "licensed");
  assert.equal(expiredWithLicense.daysLeft, Infinity);
  assert.equal(expiredWithLicense.plan, "lifetime");
});

test("monthly, yearly, and trial7 plans calculate daysLeft, enforce requireActivation, and expire accurately", () => {
  const now = Date.now();
  const monthlyKey = createLicenseKey(MACHINE_A, SECRET, LICENSE_PLANS.monthly.days, "monthly");
  const yearlyKey = createLicenseKey(MACHINE_A, SECRET, LICENSE_PLANS.yearly.days, "yearly");
  const trialKey = createLicenseKey(MACHINE_A, SECRET, LICENSE_PLANS.trial7.days, "trial7");

  assert.equal(verifyLicenseKey(monthlyKey, MACHINE_A, SECRET, now).plan, "monthly");
  assert.equal(verifyLicenseKey(yearlyKey, MACHINE_A, SECRET, now).plan, "yearly");
  assert.equal(verifyLicenseKey(trialKey, MACHINE_A, SECRET, now).plan, "trial7");

  // Unactivated monthly/yearly build requires activation upfront
  const unactivated = evaluateTrialState({
    now,
    record: { machineId: MACHINE_A, installedAt: now, lastSeenAt: now, licenseKey: "" },
    machineId: MACHINE_A,
    secret: SECRET,
    requireActivation: true,
  });
  assert.equal(unactivated.active, false);
  assert.equal(unactivated.status, "activation_required");

  // Activated with monthly key
  const activeMonthly = evaluateTrialState({
    now: now + 5 * 86400000,
    record: { machineId: MACHINE_A, installedAt: now, lastSeenAt: now, licenseKey: monthlyKey },
    machineId: MACHINE_A,
    secret: SECRET,
    requireActivation: true,
  });
  assert.equal(activeMonthly.active, true);
  assert.equal(activeMonthly.status, "licensed");
  assert.equal(activeMonthly.plan, "monthly");
  assert.equal(activeMonthly.daysLeft, 25);

  // Expired after 31 days
  const expiredMonthly = evaluateTrialState({
    now: now + 31 * 86400000,
    record: { machineId: MACHINE_A, installedAt: now, lastSeenAt: now + 30 * 86400000, licenseKey: monthlyKey },
    machineId: MACHINE_A,
    secret: SECRET,
    requireActivation: true,
  });
  assert.equal(expiredMonthly.active, false);
  assert.equal(expiredMonthly.status, "expired");
});

test("resolveDesktopAppName starts as KeyScore OCR Trial v3.0.0 and switches to KeyScore OCR Pro v3.0.0 after license activation", () => {
  assert.equal(resolveDesktopAppName({ edition: "trial", trialState: null }), "KeyScore OCR Trial v3.0.0");
  assert.equal(
    resolveDesktopAppName({ edition: "trial", trialState: { status: "trial", active: true } }),
    "KeyScore OCR Trial v3.0.0"
  );
  assert.equal(
    resolveDesktopAppName({ edition: "trial", trialState: { status: "expired", active: false } }),
    "KeyScore OCR Trial v3.0.0"
  );
  assert.equal(
    resolveDesktopAppName({ edition: "trial", trialState: { status: "licensed", active: true } }),
    "KeyScore OCR Pro v3.0.0"
  );
  assert.equal(
    resolveDesktopAppName({ edition: "lifetime", trialState: null }),
    "KeyScore OCR Pro v3.0.0"
  );
});

test("default plan labels and verification errors use English", () => {
  assert.equal(getPlanLabel("trial7"), "7-Day Trial");
  assert.equal(getPlanLabel("monthly"), "Monthly License");
  assert.equal(getPlanLabel("yearly"), "Yearly License");
  assert.equal(getPlanLabel("lifetime"), "Lifetime License");

  const emptyErr = verifyLicenseKey("", MACHINE_A, SECRET);
  assert.equal(emptyErr.valid, false);
  assert.match(emptyErr.reason, /cannot be empty/i);
});
