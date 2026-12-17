const crypto = require("node:crypto");

const TRIAL_DAYS = 7;
const TRIAL_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;
const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000;
const DEFAULT_SECRET = "KSOCR-PRO-2026-TRIAL-SIGNING-KEY-V1";

function getSigningSecret(overrideSecret) {
  return (overrideSecret || process.env.KEYSCORE_LICENSE_SECRET || DEFAULT_SECRET).trim();
}

function normalizeMachineId(rawSeed) {
  const hash = crypto.createHash("sha256").update(String(rawSeed || "UNKNOWN")).digest("hex").toUpperCase();
  return `KSOCR-${hash.slice(0, 4)}-${hash.slice(4, 8)}`;
}

function hmacHex(data, secret) {
  return crypto.createHmac("sha256", getSigningSecret(secret)).update(data).digest("hex").toUpperCase();
}

function signRecord(record, secret) {
  const payload = {
    v: 1,
    m: String(record.machineId),
    i: Number(record.installedAt),
    l: Number(record.lastSeenAt),
    k: record.licenseKey ? String(record.licenseKey) : "",
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = hmacHex(encoded, secret).slice(0, 24);
  return `${encoded}.${sig}`;
}

function parseSignedRecord(token, expectedMachineId, secret) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [encoded, sig] = token.trim().split(".");
  if (!encoded || !sig) return null;
  const expectedSig = hmacHex(encoded, secret).slice(0, 24);
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed || parsed.v !== 1) return null;
    if (expectedMachineId && parsed.m !== expectedMachineId) return null;
    if (!Number.isFinite(parsed.i) || !Number.isFinite(parsed.l)) return null;
    return {
      machineId: parsed.m,
      installedAt: parsed.i,
      lastSeenAt: parsed.l,
      licenseKey: parsed.k || "",
    };
  } catch {
    return null;
  }
}

const LICENSE_PLANS = {
  trial7: { id: "trial7", label: "7-Day Trial", days: 7 },
  monthly: { id: "monthly", label: "Monthly License", days: 30 },
  yearly: { id: "yearly", label: "Yearly License", days: 365 },
  lifetime: { id: "lifetime", label: "Lifetime License", days: 0 },
};

function resolvePlanFromDays(expiryDays, explicitPlan) {
  if (explicitPlan && LICENSE_PLANS[explicitPlan]) {
    return explicitPlan;
  }
  const d = Number(expiryDays || 0);
  if (d <= 0) return "lifetime";
  if (d === 7) return "trial7";
  if (d >= 28 && d <= 31) return "monthly";
  if (d >= 360 && d <= 366) return "yearly";
  return "custom";
}

function getPlanLabel(planId) {
  if (planId && LICENSE_PLANS[planId]) {
    return LICENSE_PLANS[planId].label;
  }
  return planId === "timed" ? "Timed License" : "Active License";
}

function resolveDesktopAppName({ edition, trialState }) {
  if (edition === "trial") {
    if (trialState && trialState.status === "licensed") {
      return "KeyScore OCR Pro v2.0.1";
    }
    return "KeyScore OCR Trial v2.0.1";
  }
  return "KeyScore OCR Pro v2.0.1";
}

function createLicenseKey(machineId, secret, expiryDays = 0, explicitPlan = "") {
  const target = String(machineId || "ANY").trim().toUpperCase();
  const days = Number(expiryDays || 0);
  const exp = days > 0 ? Math.floor(Date.now() + days * 86400000) : 0;
  const plan = resolvePlanFromDays(days, explicitPlan);
  const bodyObj = { m: target, e: exp, p: plan };
  const rawBody = Buffer.from(JSON.stringify(bodyObj), "utf8").toString("base64url");
  const sig = hmacHex(`LIC:${rawBody}`, secret).slice(0, 12);
  return `KSOCR-PRO-${rawBody}-${sig}`;
}

function verifyLicenseKey(key, machineId, secret, now = Date.now()) {
  if (!key || typeof key !== "string") {
    return { valid: false, reason: "License key cannot be empty." };
  }
  const trimmed = key.trim();
  if (!trimmed.startsWith("KSOCR-PRO-")) {
    return { valid: false, reason: "Invalid license key prefix." };
  }
  const rest = trimmed.slice("KSOCR-PRO-".length);
  const lastDash = rest.lastIndexOf("-");
  if (lastDash <= 0) {
    return { valid: false, reason: "Invalid license key format." };
  }
  const rawBody = rest.slice(0, lastDash);
  const sig = rest.slice(lastDash + 1).toUpperCase();
  const expectedSig = hmacHex(`LIC:${rawBody}`, secret).slice(0, 12);
  if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return { valid: false, reason: "License key signature mismatch." };
  }

  try {
    const parsed = JSON.parse(Buffer.from(rawBody, "base64url").toString("utf8"));
    const target = String(parsed.m || "").toUpperCase();
    const current = String(machineId || "").toUpperCase();
    if (target !== "ANY" && target !== current) {
      return { valid: false, reason: "License key does not match this device Machine ID." };
    }
    const expiresAt = parsed.e ? Number(parsed.e) : 0;
    const plan = parsed.p ? String(parsed.p) : expiresAt > 0 ? "timed" : "lifetime";
    if (expiresAt > 0 && now > expiresAt) {
      return { valid: false, expired: true, expiresAt, plan, reason: "License key has expired." };
    }
    return { valid: true, targetMachineId: target, expiresAt, plan };
  } catch {
    return { valid: false, reason: "Corrupted license key payload." };
  }
}

function evaluateTrialState({
  now = Date.now(),
  record,
  machineId,
  secret,
  trialMs = TRIAL_MS,
  requireActivation = false,
}) {
  if (record && record.licenseKey) {
    const lic = verifyLicenseKey(record.licenseKey, machineId, secret, now);
    if (lic.valid) {
      if (
        lic.expiresAt > 0 &&
        Number.isFinite(record.lastSeenAt) &&
        now < record.lastSeenAt - CLOCK_SKEW_TOLERANCE_MS
      ) {
        return {
          status: "clock_tampered",
          active: false,
          daysLeft: 0,
          remainingMs: 0,
          expiresAt: lic.expiresAt,
          plan: lic.plan,
          machineId,
        };
      }
      const remainingMs = lic.expiresAt > 0 ? Math.max(0, lic.expiresAt - now) : Infinity;
      const daysLeft = lic.expiresAt > 0 ? Math.ceil(remainingMs / 86400000) : Infinity;
      return {
        status: "licensed",
        active: true,
        daysLeft,
        remainingMs,
        expiresAt: lic.expiresAt || 0,
        plan: lic.plan,
        machineId,
      };
    }
    if (lic.expired) {
      return {
        status: "expired",
        active: false,
        daysLeft: 0,
        remainingMs: 0,
        expiresAt: lic.expiresAt || 0,
        plan: lic.plan || "expired",
        machineId,
      };
    }
  }

  if (requireActivation) {
    if (record && Number.isFinite(record.lastSeenAt) && now < record.lastSeenAt - CLOCK_SKEW_TOLERANCE_MS) {
      return {
        status: "clock_tampered",
        active: false,
        daysLeft: 0,
        remainingMs: 0,
        expiresAt: 0,
        machineId,
      };
    }
    return {
      status: "activation_required",
      active: false,
      daysLeft: 0,
      remainingMs: 0,
      expiresAt: 0,
      machineId,
    };
  }

  if (!record || !Number.isFinite(record.installedAt)) {
    return {
      status: "tampered",
      active: false,
      daysLeft: 0,
      remainingMs: 0,
      expiresAt: 0,
      machineId,
    };
  }

  if (Number.isFinite(record.lastSeenAt) && now < record.lastSeenAt - CLOCK_SKEW_TOLERANCE_MS) {
    return {
      status: "clock_tampered",
      active: false,
      daysLeft: 0,
      remainingMs: 0,
      expiresAt: record.installedAt + trialMs,
      machineId,
    };
  }

  const elapsed = Math.max(0, now - record.installedAt);
  const remainingMs = Math.max(0, trialMs - elapsed);
  const daysLeft = remainingMs > 0 ? Math.ceil(remainingMs / 86400000) : 0;

  return {
    status: remainingMs > 0 ? "trial" : "expired",
    active: remainingMs > 0,
    daysLeft,
    remainingMs,
    expiresAt: record.installedAt + trialMs,
    machineId,
  };
}

module.exports = {
  TRIAL_DAYS,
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
};
