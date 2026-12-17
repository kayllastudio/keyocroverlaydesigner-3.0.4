import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const edition = args.includes("--trial") || args.includes("--trial7")
  ? "trial"
  : args.includes("--monthly")
    ? "monthly"
    : args.includes("--yearly")
      ? "yearly"
      : "lifetime";

const EDITION_META = {
  trial: {
    tag: "-Trial",
    label: "7-Day Trial",
    productName: "KeyScore OCR Trial v3.0.0",
    desktopConfig: { trialEnabled: true, trialDays: 7, edition: "trial", requireActivation: false },
  },
  monthly: {
    tag: "-Monthly",
    label: "Monthly License (30 Days)",
    productName: "KeyScore OCR Pro v3.0.0 Monthly",
    desktopConfig: { trialEnabled: true, trialDays: 0, edition: "monthly", requireActivation: true },
  },
  yearly: {
    tag: "-Yearly",
    label: "Yearly License (365 Days)",
    productName: "KeyScore OCR Pro v3.0.0 Yearly",
    desktopConfig: { trialEnabled: true, trialDays: 0, edition: "yearly", requireActivation: true },
  },
  lifetime: {
    tag: "-Lifetime",
    label: "Lifetime License (Permanent)",
    productName: "KeyScore OCR Pro v3.0.0",
    desktopConfig: { trialEnabled: false, trialDays: 0, edition: "lifetime", requireActivation: false },
  },
}[edition];

const rootDir = process.cwd();
const stageDir = path.resolve(rootDir, "release", ".desktop-stage");

const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
const deps = rootPkg.dependencies || {};

fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });

fs.cpSync(path.join(rootDir, "dist"), path.join(stageDir, "dist"), { recursive: true });
if (fs.existsSync(path.join(rootDir, "public"))) {
  fs.cpSync(path.join(rootDir, "public"), path.join(stageDir, "public"), { recursive: true });
}
if (fs.existsSync(path.join(rootDir, ".env.example"))) {
  fs.copyFileSync(path.join(rootDir, ".env.example"), path.join(stageDir, ".env.example"));
}

fs.copyFileSync(path.join(rootDir, "electron", "main.cjs"), path.join(stageDir, "main.cjs"));
fs.copyFileSync(path.join(rootDir, "electron", "preload.cjs"), path.join(stageDir, "preload.cjs"));
fs.copyFileSync(path.join(rootDir, "electron", "trial-core.cjs"), path.join(stageDir, "trial-core.cjs"));
fs.copyFileSync(path.join(rootDir, "electron", "trial-manager.cjs"), path.join(stageDir, "trial-manager.cjs"));

fs.writeFileSync(
  path.join(stageDir, "desktop-config.json"),
  JSON.stringify(EDITION_META.desktopConfig, null, 2) + "\n",
  "utf8"
);

const assetsDir = path.join(stageDir, "assets");
execFileSync(process.execPath, [path.join(rootDir, "electron", "make-icon.mjs"), assetsDir], {
  stdio: "inherit",
});

const editionTag = EDITION_META.tag;

const desktopPkg = {
  name: "keyscoreocr-pro",
  version: "3.0.0",
  description: "KeyScore OCR Pro v3.0.0 - Real-time Scoreboard OCR & Broadcast Studio",
  author: "KeyScoreOCR Studio",
  private: true,
  main: "main.cjs",
  dependencies: {
    "@google/genai": deps["@google/genai"] || "^2.4.0",
    dotenv: deps.dotenv || "^17.2.3",
    express: deps.express || "^4.21.2",
  },
  devDependencies: {
    electron: "^45.7.0",
    "electron-builder": "^26.18.0",
  },
  build: {
    appId: "com.keyscoreocr.pro",
    productName: EDITION_META.productName,
    asar: false,
    directories: {
      output: "..",
    },
    files: [
      "main.cjs",
      "preload.cjs",
      "trial-core.cjs",
      "trial-manager.cjs",
      "desktop-config.json",
      "server.mjs",
      "dist/**/*",
      "public/**/*",
      "assets/**/*",
      ".env.example",
    ],
    win: {
      icon: "assets/icon.ico",
      target: [
        { target: "nsis", arch: ["x64"] },
        { target: "portable", arch: ["x64"] },
      ],
    },
    nsis: {
      oneClick: false,
      perMachine: false,
      allowToChangeInstallationDirectory: true,
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      shortcutName: EDITION_META.productName,
      artifactName:
        edition === "trial"
          ? `KeyScore-OCR-Trial-Setup-\${version}.exe`
          : `KeyScore-OCR-Pro${editionTag}-Setup-\${version}.exe`,
    },
    portable: {
      artifactName:
        edition === "trial"
          ? `KeyScore-OCR-Trial-Portable-\${version}.exe`
          : `KeyScore-OCR-Pro${editionTag}-Portable-\${version}.exe`,
    },
  },
};

fs.writeFileSync(path.join(stageDir, "package.json"), JSON.stringify(desktopPkg, null, 2) + "\n", "utf8");
console.log(`Prepared Electron desktop staging (${EDITION_META.label}) at:`, stageDir);
