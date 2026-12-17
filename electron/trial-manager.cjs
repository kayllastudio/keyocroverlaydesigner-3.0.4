const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  normalizeMachineId,
  signRecord,
  parseSignedRecord,
  verifyLicenseKey,
  evaluateTrialState,
} = require("./trial-core.cjs");

const REG_KEY = "HKCU\\Software\\KeyScoreOCRPro";
const REG_VALUE = "TrialData";

function readWindowsMachineGuid() {
  if (process.platform !== "win32") return "";
  try {
    const out = execFileSync(
      "reg.exe",
      ["query", "HKLM\\SOFTWARE\\Microsoft\\Cryptography", "/v", "MachineGuid"],
      { encoding: "utf8", windowsHide: true, timeout: 2000 }
    );
    const match = out.match(/MachineGuid\s+REG_SZ\s+([^\r\n]+)/i);
    return match ? match[1].trim() : "";
  } catch {
    return "";
  }
}

function getMachineId() {
  const guid = readWindowsMachineGuid();
  const seed = `${guid}|${os.hostname()}|${os.platform()}|${os.arch()}`;
  return normalizeMachineId(seed);
}

function readRegistryToken() {
  if (process.platform !== "win32") return "";
  try {
    const out = execFileSync("reg.exe", ["query", REG_KEY, "/v", REG_VALUE], {
      encoding: "utf8",
      windowsHide: true,
      timeout: 2000,
    });
    const match = out.match(/TrialData\s+REG_SZ\s+([^\r\n]+)/i);
    return match ? match[1].trim() : "";
  } catch {
    return "";
  }
}

function writeRegistryToken(token) {
  if (process.platform !== "win32") return;
  try {
    execFileSync(
      "reg.exe",
      ["add", REG_KEY, "/v", REG_VALUE, "/t", "REG_SZ", "/d", token, "/f"],
      { stdio: "ignore", windowsHide: true, timeout: 2000 }
    );
  } catch {
    // Non-fatal fallback to file mirrors
  }
}

function getStoragePaths(userDataDir) {
  const primary = path.join(userDataDir, "trial.lic");
  const localAppData = process.env.LOCALAPPDATA || userDataDir;
  const mirrorDir = path.join(localAppData, "KeyScoreOCR-Pro");
  const mirror = path.join(mirrorDir, ".ksocr_tr");
  return { primary, mirror };
}

function readFileToken(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, "utf8").trim();
    }
  } catch {
    // ignore
  }
  return "";
}

function writeFileToken(filePath, token) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, token, "utf8");
  } catch {
    // ignore
  }
}

function loadMergedRecord(userDataDir, machineId, secret) {
  const { primary, mirror } = getStoragePaths(userDataDir);
  const tokens = [readFileToken(primary), readFileToken(mirror), readRegistryToken()].filter(Boolean);
  const validRecords = tokens
    .map((t) => parseSignedRecord(t, machineId, secret))
    .filter(Boolean);

  if (validRecords.length === 0) {
    // Distinguish brand-new install (no tokens anywhere) vs corrupted tokens
    if (tokens.length > 0) {
      return { record: null, corrupted: true };
    }
    const now = Date.now();
    return {
      record: { machineId, installedAt: now, lastSeenAt: now, licenseKey: "" },
      corrupted: false,
      isFirstRun: true,
    };
  }

  let earliestInstall = validRecords[0].installedAt;
  let latestSeen = validRecords[0].lastSeenAt;
  let licenseKey = "";

  for (const r of validRecords) {
    if (r.installedAt < earliestInstall) earliestInstall = r.installedAt;
    if (r.lastSeenAt > latestSeen) latestSeen = r.lastSeenAt;
    if (!licenseKey && r.licenseKey) {
      const check = verifyLicenseKey(r.licenseKey, machineId, secret);
      if (check.valid) licenseKey = r.licenseKey;
    }
  }

  return {
    record: {
      machineId,
      installedAt: earliestInstall,
      lastSeenAt: latestSeen,
      licenseKey,
    },
    corrupted: false,
    isFirstRun: false,
  };
}

function saveRecord(userDataDir, record, secret) {
  const { primary, mirror } = getStoragePaths(userDataDir);
  const token = signRecord(record, secret);
  writeFileToken(primary, token);
  writeFileToken(mirror, token);
  writeRegistryToken(token);
}

function resolveManagerArgs(optionsOrSecret, maybeSecret) {
  if (typeof optionsOrSecret === "string") {
    return { options: {}, secret: optionsOrSecret };
  }
  return { options: optionsOrSecret || {}, secret: maybeSecret };
}

function checkTrialStatus(userDataDir, optionsOrSecret, maybeSecret) {
  const { options, secret } = resolveManagerArgs(optionsOrSecret, maybeSecret);
  const machineId = getMachineId();
  const now = Date.now();
  const loaded = loadMergedRecord(userDataDir, machineId, secret);

  if (loaded.corrupted) {
    return evaluateTrialState({
      now,
      record: null,
      machineId,
      secret,
      trialMs: options.trialMs,
      requireActivation: options.requireActivation,
    });
  }

  const record = loaded.record;
  const state = evaluateTrialState({
    now,
    record,
    machineId,
    secret,
    trialMs: options.trialMs,
    requireActivation: options.requireActivation,
  });

  if (state.status !== "clock_tampered") {
    const updated = {
      ...record,
      lastSeenAt: Math.max(record.lastSeenAt || 0, now),
    };
    saveRecord(userDataDir, updated, secret);
  } else if (loaded.isFirstRun) {
    saveRecord(userDataDir, record, secret);
  }

  return state;
}

function activateLicense(userDataDir, licenseKey, optionsOrSecret, maybeSecret) {
  const { options, secret } = resolveManagerArgs(optionsOrSecret, maybeSecret);
  const machineId = getMachineId();
  const now = Date.now();
  const check = verifyLicenseKey(licenseKey, machineId, secret, now);
  if (!check.valid) {
    return { ok: false, error: check.reason || "Invalid license key." };
  }

  const loaded = loadMergedRecord(userDataDir, machineId, secret);
  const base = loaded.record || {
    machineId,
    installedAt: now,
    lastSeenAt: now,
    licenseKey: "",
  };

  const updated = {
    ...base,
    lastSeenAt: Math.max(base.lastSeenAt || 0, now),
    licenseKey: String(licenseKey).trim(),
  };
  saveRecord(userDataDir, updated, secret);
  return {
    ok: true,
    state: evaluateTrialState({
      now,
      record: updated,
      machineId,
      secret,
      trialMs: options.trialMs,
      requireActivation: options.requireActivation,
    }),
  };
}

module.exports = {
  getMachineId,
  checkTrialStatus,
  activateLicense,
};
