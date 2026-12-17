import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createLicenseKey, LICENSE_PLANS, getPlanLabel } = require("./trial-core.cjs");

const args = process.argv.slice(2);
const machineId = (args[0] || "ANY").trim().toUpperCase();
const arg2 = (args[1] || "0").trim().toLowerCase();

let expiryDays = 0;
let planId = "lifetime";

if (arg2 === "trial7" || arg2 === "--trial" || arg2 === "--trial7") {
  expiryDays = LICENSE_PLANS.trial7.days;
  planId = "trial7";
} else if (arg2 === "monthly" || arg2 === "bulanan" || arg2 === "--monthly") {
  expiryDays = LICENSE_PLANS.monthly.days;
  planId = "monthly";
} else if (arg2 === "yearly" || arg2 === "tahunan" || arg2 === "--yearly") {
  expiryDays = LICENSE_PLANS.yearly.days;
  planId = "yearly";
} else if (arg2 === "lifetime" || arg2 === "--lifetime") {
  expiryDays = 0;
  planId = "lifetime";
} else {
  expiryDays = Number(arg2);
  if (!Number.isFinite(expiryDays) || expiryDays < 0) {
    console.error("Usage: node electron/generate-license.mjs <MACHINE_ID|ANY> [trial7|monthly|yearly|lifetime|days]");
    process.exit(1);
  }
  planId = expiryDays === 0 ? "lifetime" : expiryDays === 7 ? "trial7" : expiryDays <= 31 ? "monthly" : expiryDays >= 360 ? "yearly" : "custom";
}

const key = createLicenseKey(machineId, undefined, expiryDays, planId);
console.log("");
console.log("=========================================================");
console.log("  KeyScoreOCR Pro - Offline License Key Generator");
console.log("=========================================================");
console.log(`  Target Machine ID : ${machineId}`);
console.log(`  License Plan      : ${getPlanLabel(planId)}`);
console.log(`  Duration          : ${expiryDays > 0 ? `${expiryDays} days` : "Lifetime (Permanent)"}`);
console.log(`  Activation Key    : ${key}`);
console.log("=========================================================");
console.log("");
