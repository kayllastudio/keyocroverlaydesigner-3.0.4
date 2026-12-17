export type LicensePlanId = "trial7" | "monthly" | "yearly" | "lifetime";

export interface LicensePlanOption {
  id: LicensePlanId;
  label: string;
  labelId: string;
  days: number;
  badge: string;
}

export const DEFAULT_LICENSE_SECRET = "KSOCR-PRO-2026-TRIAL-SIGNING-KEY-V1";

export const LICENSE_PLAN_OPTIONS: LicensePlanOption[] = [
  {
    id: "trial7",
    label: "7-Day Trial",
    labelId: "Trial 7 Hari",
    days: 7,
    badge: "7D",
  },
  {
    id: "monthly",
    label: "Monthly License (30 Days)",
    labelId: "Lisensi Bulanan (30 Hari)",
    days: 30,
    badge: "30D",
  },
  {
    id: "yearly",
    label: "Yearly License (365 Days)",
    labelId: "Lisensi Tahunan (365 Hari)",
    days: 365,
    badge: "365D",
  },
  {
    id: "lifetime",
    label: "Lifetime License (Permanent)",
    labelId: "Lisensi Lifetime (Permanen)",
    days: 0,
    badge: "PERM",
  },
];

export function normalizeMachineIdInput(raw: string): string {
  const cleaned = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
  return cleaned || "ANY";
}

function utf8ToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

export function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return b64.replace(/=+$/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export function base64UrlDecodeBytes(encoded: string): Uint8Array {
  let b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4 !== 0) b64 += "=";
  if (typeof atob === "function") {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

// Pure TypeScript SHA-256 + HMAC-SHA256 so key generation works 100% offline even on non-HTTPS LAN origins
const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

export function sha256Bytes(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

export function hmacSha256HexUpperSync(message: string, secret: string): string {
  const effectiveSecret = (secret || "").trim() || DEFAULT_LICENSE_SECRET;
  let keyBytes = utf8ToBytes(effectiveSecret);
  if (keyBytes.length > 64) {
    keyBytes = sha256Bytes(keyBytes);
  }
  const paddedKey = new Uint8Array(64);
  paddedKey.set(keyBytes);

  const oKeyPad = new Uint8Array(64);
  const iKeyPad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    oKeyPad[i] = paddedKey[i] ^ 0x5c;
    iKeyPad[i] = paddedKey[i] ^ 0x36;
  }

  const msgBytes = utf8ToBytes(message);
  const inner = new Uint8Array(64 + msgBytes.length);
  inner.set(iKeyPad, 0);
  inner.set(msgBytes, 64);
  const innerHash = sha256Bytes(inner);

  const outer = new Uint8Array(64 + innerHash.length);
  outer.set(oKeyPad, 0);
  outer.set(innerHash, 64);
  const finalHash = sha256Bytes(outer);

  let hex = "";
  for (let i = 0; i < finalHash.length; i++) {
    hex += finalHash[i].toString(16).padStart(2, "0").toUpperCase();
  }
  return hex;
}

export async function hmacSha256HexUpperAsync(
  message: string,
  secret: string
): Promise<string> {
  const effectiveSecret = (secret || "").trim() || DEFAULT_LICENSE_SECRET;
  if (typeof globalThis.crypto?.subtle?.importKey === "function") {
    const key = await globalThis.crypto.subtle.importKey(
      "raw",
      utf8ToBytes(effectiveSecret) as BufferSource,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuf = await globalThis.crypto.subtle.sign(
      "HMAC",
      key,
      utf8ToBytes(message) as BufferSource
    );
    const bytes = new Uint8Array(sigBuf);
    let hex = "";
    for (let i = 0; i < bytes.length; i++) {
      hex += bytes[i].toString(16).padStart(2, "0").toUpperCase();
    }
    return hex;
  }
  return hmacSha256HexUpperSync(message, effectiveSecret);
}

export interface GeneratedLicenseResult {
  key: string;
  machineId: string;
  planId: LicensePlanId;
  planLabel: string;
  days: number;
  expiresAt: number;
}

export function getPlanOption(planId: LicensePlanId): LicensePlanOption {
  return (
    LICENSE_PLAN_OPTIONS.find((p) => p.id === planId) ||
    LICENSE_PLAN_OPTIONS[LICENSE_PLAN_OPTIONS.length - 1]
  );
}

export function generateLicenseKeySync({
  machineId,
  planId,
  secret = DEFAULT_LICENSE_SECRET,
  nowMs = Date.now(),
}: {
  machineId: string;
  planId: LicensePlanId;
  secret?: string;
  nowMs?: number;
}): GeneratedLicenseResult {
  const plan = getPlanOption(planId);
  const target = normalizeMachineIdInput(machineId);
  const expiresAt = plan.days > 0 ? Math.floor(nowMs + plan.days * 86400000) : 0;
  const json = JSON.stringify({ m: target, e: expiresAt, p: plan.id });
  const rawBody = base64UrlEncodeBytes(utf8ToBytes(json));
  const sig = hmacSha256HexUpperSync(`LIC:${rawBody}`, secret).slice(0, 12);
  return {
    key: `KSOCR-PRO-${rawBody}-${sig}`,
    machineId: target,
    planId: plan.id,
    planLabel: plan.label,
    days: plan.days,
    expiresAt,
  };
}

export async function generateLicenseKeyAsync({
  machineId,
  planId,
  secret = DEFAULT_LICENSE_SECRET,
  nowMs = Date.now(),
}: {
  machineId: string;
  planId: LicensePlanId;
  secret?: string;
  nowMs?: number;
}): Promise<GeneratedLicenseResult> {
  const plan = getPlanOption(planId);
  const target = normalizeMachineIdInput(machineId);
  const expiresAt = plan.days > 0 ? Math.floor(nowMs + plan.days * 86400000) : 0;
  const json = JSON.stringify({ m: target, e: expiresAt, p: plan.id });
  const rawBody = base64UrlEncodeBytes(utf8ToBytes(json));
  const sig = (await hmacSha256HexUpperAsync(`LIC:${rawBody}`, secret)).slice(0, 12);
  return {
    key: `KSOCR-PRO-${rawBody}-${sig}`,
    machineId: target,
    planId: plan.id,
    planLabel: plan.label,
    days: plan.days,
    expiresAt,
  };
}

export function verifyLicenseKeySync(
  key: string,
  machineId: string,
  secret: string = DEFAULT_LICENSE_SECRET,
  nowMs: number = Date.now()
): { valid: boolean; reason?: string; plan?: string; expiresAt?: number; targetMachineId?: string } {
  const trimmed = String(key || "").trim();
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
  const expectedSig = hmacSha256HexUpperSync(`LIC:${rawBody}`, secret).slice(0, 12);
  if (sig !== expectedSig) {
    return { valid: false, reason: "License key signature mismatch." };
  }
  try {
    const parsed = JSON.parse(bytesToUtf8(base64UrlDecodeBytes(rawBody))) as {
      m?: string;
      e?: number;
      p?: string;
    };
    const target = String(parsed.m || "").toUpperCase();
    const current = normalizeMachineIdInput(machineId);
    if (target !== "ANY" && target !== current) {
      return { valid: false, reason: "Machine ID mismatch." };
    }
    const expiresAt = parsed.e ? Number(parsed.e) : 0;
    if (expiresAt > 0 && nowMs > expiresAt) {
      return { valid: false, reason: "License key has expired.", expiresAt, plan: parsed.p };
    }
    return { valid: true, targetMachineId: target, expiresAt, plan: parsed.p || "lifetime" };
  } catch {
    return { valid: false, reason: "Corrupted license key payload." };
  }
}
