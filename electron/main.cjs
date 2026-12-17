const {
  app,
  BrowserWindow,
  Menu,
  clipboard,
  dialog,
  desktopCapturer,
  ipcMain,
  screen,
  session,
  shell,
  systemPreferences,
} = require("electron");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const dotenv = require("dotenv");
const { execFileSync } = require("node:child_process");
const { getPlanLabel, resolveDesktopAppName } = require("./trial-core.cjs");
const trialManager = require("./trial-manager.cjs");

const DEFAULT_APP_TITLE = "KeyScore OCR Pro v2.0.1";
const APP_VERSION = "2.0.1";
let mainWindow = null;
let activePort = 3000;
let activeEnvPath = "";
let serverBooted = false;
let desktopConfig = {
  trialEnabled: false,
  trialDays: 7,
  edition: "lifetime",
  requireActivation: false,
};
let currentTrialState = null;
let trialCheckTimer = null;

if (app && app.commandLine) {
  app.commandLine.appendSwitch("enable-media-stream");
  app.commandLine.appendSwitch("use-fake-ui-for-media-stream");
  app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
  app.commandLine.appendSwitch(
    "disable-features",
    "MediaFoundationVideoCapture,MediaFoundationD3D11VideoCapture"
  );
  app.commandLine.appendSwitch("force-fieldtrials", "WebRtcMediaFoundationCapturer/Disabled/");
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

function loadDesktopConfig() {
  try {
    const cfgPath = path.join(__dirname, "desktop-config.json");
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
      return {
        trialEnabled: Boolean(parsed.trialEnabled),
        trialDays: Number(parsed.trialDays ?? 7),
        edition: String(parsed.edition || (parsed.trialEnabled ? "trial" : "lifetime")),
        requireActivation: Boolean(parsed.requireActivation),
      };
    }
  } catch {
    // ignore
  }
  return { trialEnabled: false, trialDays: 7, edition: "lifetime", requireActivation: false };
}

function getAppName() {
  return resolveDesktopAppName({
    edition: desktopConfig.edition,
    trialState: currentTrialState,
  });
}

function syncWindowsBrandingOnActivation() {
  if (process.platform !== "win32") return;
  try {
    const psScript = `
      $ErrorActionPreference = 'SilentlyContinue'
      $desktop = [Environment]::GetFolderPath('Desktop')
      $startMenu = Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs'
      $oldNames = @('KeyScore OCR Trial.lnk', 'KeyScore OCR Trial v2.0.1.lnk', 'KeyScoreOCR Pro Trial.lnk')
      $dirsToScan = @(
        $desktop,
        $startMenu,
        (Join-Path $startMenu 'KeyScore OCR Trial'),
        (Join-Path $startMenu 'KeyScore OCR Trial v2.0.1'),
        (Join-Path $startMenu 'KeyScoreOCR Pro Trial'),
        (Join-Path $startMenu 'KeyScore OCR Pro'),
        (Join-Path $startMenu 'KeyScore OCR Pro v2.0.1')
      )
      foreach ($dir in $dirsToScan) {
        if (Test-Path $dir) {
          foreach ($oldName in $oldNames) {
            $oldLnk = Join-Path $dir $oldName
            $newLnk = Join-Path $dir 'KeyScore OCR Pro v2.0.1.lnk'
            if ((Test-Path $oldLnk) -and -not (Test-Path $newLnk)) {
              Move-Item -Path $oldLnk -Destination $newLnk -Force
            }
          }
          foreach ($oldUninst in @('Uninstall KeyScore OCR Trial.lnk', 'Uninstall KeyScore OCR Trial v2.0.1.lnk', 'Uninstall KeyScoreOCR Pro Trial.lnk')) {
            $oldU = Join-Path $dir $oldUninst
            $newU = Join-Path $dir 'Uninstall KeyScore OCR Pro v2.0.1.lnk'
            if ((Test-Path $oldU) -and -not (Test-Path $newU)) {
              Move-Item -Path $oldU -Destination $newU -Force
            }
          }
        }
      }
      foreach ($oldFolder in @('KeyScore OCR Trial', 'KeyScore OCR Trial v2.0.1', 'KeyScoreOCR Pro Trial')) {
        $oldStartDir = Join-Path $startMenu $oldFolder
        $newStartDir = Join-Path $startMenu 'KeyScore OCR Pro v2.0.1'
        if ((Test-Path $oldStartDir) -and -not (Test-Path $newStartDir)) {
          Move-Item -Path $oldStartDir -Destination $newStartDir -Force
        }
      }
      Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' | ForEach-Object {
        if ($_.DisplayName -like 'KeyScore*Trial*') {
          Set-ItemProperty -Path $_.PSPath -Name 'DisplayName' -Value 'KeyScore OCR Pro v2.0.1'
        }
      }
    `;
    execFileSync(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", psScript],
      { stdio: "ignore", windowsHide: true, timeout: 5000 }
    );
  } catch {
    // Non-fatal if OS restricts shortcut/registry updates
  }
}

function getTrialOptions() {
  return {
    trialMs: Math.max(0, Number(desktopConfig.trialDays || 0)) * 86400000,
    requireActivation: Boolean(desktopConfig.requireActivation),
  };
}

function resolveEnvPath() {
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (portableDir) {
    const portableEnv = path.join(portableDir, ".env");
    if (fs.existsSync(portableEnv)) return portableEnv;
  }
  const userDataDir = app.getPath("userData");
  fs.mkdirSync(userDataDir, { recursive: true });
  const userEnv = path.join(userDataDir, ".env");
  if (!fs.existsSync(userEnv)) {
    fs.writeFileSync(
      userEnv,
      "# KeyScoreOCR Pro Desktop Configuration\r\nPORT=3000\r\nGEMINI_API_KEY=\r\n",
      "utf8"
    );
  }
  return userEnv;
}

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once("error", () => resolve(false));
    tester.once("listening", () => {
      tester.close(() => resolve(true));
    });
    tester.listen(port, "0.0.0.0");
  });
}

async function findFreePort(preferredPort) {
  for (let p = preferredPort; p <= preferredPort + 20; p++) {
    if (await isPortAvailable(p)) return p;
  }
  return preferredPort;
}

function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Server did not respond at ${url}`));
          return;
        }
        setTimeout(attempt, 120);
      });
    };
    attempt();
  });
}

function createLoadingHtml() {
  const brandName = escapeHtml(getAppName());
  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  html,body{margin:0;height:100%;background:#090d16;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;user-select:none}
  .box{text-align:center}
  .title{font-size:24px;font-weight:700;letter-spacing:.04em;margin-bottom:8px;color:#34d399}
  .sub{font-size:13px;color:#94a3b8}
</style>
</head>
<body>
  <div class="box">
    <div class="title">${brandName}</div>
    <div class="sub">Starting local broadcast studio &amp; OCR engine...</div>
  </div>
</body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createActivationHtml(state, allowBackToStudio = false) {
  const brandName = getAppName();
  const isClock = state.status === "clock_tampered";
  const isNeedActivation = state.status === "activation_required";
  const isExpired = state.status === "expired" || state.status === "tampered";
  const isLicensed = state.status === "licensed";
  const editionLabel =
    desktopConfig.edition === "monthly"
      ? "Monthly Edition"
      : desktopConfig.edition === "yearly"
        ? "Yearly Edition"
        : "7-Day Trial";
  const badgeText = isLicensed
    ? state.expiresAt > 0
      ? `${getPlanLabel(state.plan).toUpperCase()} (${state.daysLeft} DAYS LEFT)`
      : "LIFETIME LICENSE ACTIVE"
    : isClock
      ? "INVALID SYSTEM CLOCK"
      : isNeedActivation
        ? `ACTIVATE ${editionLabel.toUpperCase()}`
        : isExpired
          ? "TRIAL / LICENSE EXPIRED"
          : `TRIAL ACTIVE (${state.daysLeft} DAYS LEFT)`;
  const headline = isClock
    ? "System Clock Rollback Detected"
    : isNeedActivation
      ? `Activate ${brandName} (${editionLabel})`
      : isExpired
        ? "Trial or License Period Has Expired"
        : isLicensed
          ? "KeyScore OCR Pro Activated"
          : `Activate ${brandName}`;
  const desc = isClock
    ? "Restore your Windows date and time to the current time, or enter an official License Key to unlock access."
    : isNeedActivation
      ? "Enter an official License Key (Monthly, Yearly, or Lifetime) to activate KeyScore OCR Pro on this device."
      : isExpired
        ? "Your trial or timed license has expired. Enter a new License Key to upgrade to KeyScore OCR Pro."
        : isLicensed && state.expiresAt > 0
          ? `License active until ${new Date(state.expiresAt).toLocaleDateString("en-US")} (${state.daysLeft} days remaining). You can update your key anytime.`
          : "You can continue using all features during your 7-day trial, or enter a License Key now to upgrade to KeyScore OCR Pro.";

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(brandName)} - Activation</title>
<style>
  *{box-sizing:border-box}
  html,body{margin:0;height:100%;background:#070b14;color:#e2e8f0;font-family:system-ui,-apple-system,Segoe UI,sans-serif;display:flex;align-items:center;justify-content:center}
  .card{width:min(480px,92vw);background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:28px;box-shadow:0 24px 60px rgba(0,0,0,.55)}
  .badge{display:inline-block;padding:5px 10px;border-radius:6px;font-size:11px;font-weight:700;letter-spacing:.06em;background:${
    state.active ? "rgba(16,185,129,.16)" : "rgba(239,68,68,.16)"
  };color:${state.active ? "#34d399" : "#f87171"};border:1px solid ${
    state.active ? "rgba(16,185,129,.35)" : "rgba(239,68,68,.35)"
  };margin-bottom:14px}
  h1{margin:0 0 8px;font-size:20px;font-weight:700;color:#f8fafc}
  p{margin:0 0 18px;font-size:13px;line-height:1.55;color:#94a3b8}
  .label{display:block;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:#94a3b8;margin-bottom:6px}
  .row{display:flex;gap:8px;margin-bottom:16px}
  input{flex:1;background:#020617;border:1px solid #334155;color:#f8fafc;border-radius:8px;padding:10px 12px;font-size:13px;font-family:ui-monospace,Consolas,monospace;outline:none}
  input:focus{border-color:#10b981}
  button{border:none;border-radius:8px;padding:10px 14px;font-size:13px;font-weight:600;cursor:pointer;transition:.15s}
  .btn-copy{background:#1e293b;color:#e2e8f0}
  .btn-copy:hover{background:#334155}
  .btn-primary{width:100%;background:#10b981;color:#022c22;font-weight:700;padding:11px}
  .btn-primary:hover{background:#34d399}
  .btn-secondary{width:100%;margin-top:8px;background:#1e293b;color:#cbd5e1}
  .btn-secondary:hover{background:#334155}
  .msg{margin-top:12px;font-size:12px;min-height:18px;color:#f87171}
  .msg.ok{color:#34d399}
</style>
</head>
<body>
  <div class="card">
    <div class="badge">${escapeHtml(badgeText)}</div>
    <h1>${escapeHtml(headline)}</h1>
    <p>${escapeHtml(desc)}</p>

    <span class="label">Device Machine ID</span>
    <div class="row">
      <input id="mid" type="text" readonly value="${escapeHtml(state.machineId)}" />
      <button class="btn-copy" onclick="copyMid()">Copy</button>
    </div>

    <span class="label">License Key</span>
    <div class="row">
      <input id="key" type="text" placeholder="KSOCR-PRO-..." autocomplete="off" />
    </div>
    <button class="btn-primary" onclick="activate()">Activate License</button>
    ${
      allowBackToStudio && state.active
        ? `<button class="btn-secondary" onclick="backToStudio()">Continue Trial (${state.daysLeft} Days Left)</button>`
        : ""
    }
    <div id="msg" class="msg"></div>
  </div>

<script>
  async function copyMid() {
    const val = document.getElementById('mid').value;
    await window.desktopApp.copyText(val);
    const m = document.getElementById('msg');
    m.className = 'msg ok';
    m.textContent = 'Machine ID copied: ' + val;
  }
  async function activate() {
    const key = document.getElementById('key').value.trim();
    const m = document.getElementById('msg');
    if (!key) { m.className = 'msg'; m.textContent = 'Please enter a License Key first.'; return; }
    const res = await window.desktopApp.activateLicense(key);
    if (res && res.ok) {
      m.className = 'msg ok';
      m.textContent = 'License activated! Launching KeyScore OCR Pro...';
      setTimeout(() => window.desktopApp.launchStudio(), 600);
    } else {
      m.className = 'msg';
      m.textContent = (res && res.error) ? res.error : 'Invalid License Key.';
    }
  }
  async function backToStudio() {
    await window.desktopApp.launchStudio();
  }
</script>
</body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function isLocalOrigin(origin) {
  if (!origin || origin === "null") return true;
  return (
    origin.startsWith("http://localhost:") ||
    origin.startsWith("http://127.0.0.1:") ||
    origin.startsWith(`http://localhost:${activePort}`) ||
    origin.startsWith(`http://127.0.0.1:${activePort}`)
  );
}

function setupPermissions() {
  const allowed = new Set([
    "media",
    "camera",
    "microphone",
    "videoCapture",
    "audioCapture",
    "display-capture",
    "mediaKeySystem",
    "clipboard-read",
    "clipboard-sanitized-write",
    "fullscreen",
    "notifications",
  ]);

  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(true);
  });

  session.defaultSession.setPermissionCheckHandler(() => {
    return true;
  });

  if (typeof session.defaultSession.setDevicePermissionHandler === "function") {
    session.defaultSession.setDevicePermissionHandler(() => true);
  }

  if (typeof session.defaultSession.setDisplayMediaRequestHandler === "function") {
    session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({ types: ["screen", "window"] });
        callback({ video: sources[0] });
      } catch {
        callback({});
      }
    });
  }
}

function getWindowTitle() {
  const brandName = getAppName();
  if (desktopConfig.trialEnabled && currentTrialState) {
    if (currentTrialState.status === "licensed") {
      if (currentTrialState.expiresAt > 0) {
        return `${brandName} (${getPlanLabel(currentTrialState.plan)}: ${currentTrialState.daysLeft} days left)`;
      }
      return `${brandName} (Lifetime)`;
    }
    if (currentTrialState.status === "trial") {
      return `${brandName} (${currentTrialState.daysLeft} days left)`;
    }
  }
  return brandName;
}

function buildAppMenu() {
  const brandName = getAppName();
  const studioItems = [
    {
      label: "Open in Web Browser (OBS/vMix URL)",
      click: () => shell.openExternal(`http://localhost:${activePort}`),
    },
    {
      label: "Edit Config (.env)",
      click: () => shell.openPath(activeEnvPath),
    },
    {
      label: "Show Config Folder",
      click: () => shell.showItemInFolder(activeEnvPath),
    },
  ];

  if (desktopConfig.trialEnabled) {
    studioItems.push({ type: "separator" });
    const licenseMenuLabel =
      currentTrialState && currentTrialState.status === "licensed"
        ? currentTrialState.expiresAt > 0
          ? `License Status: ${getPlanLabel(currentTrialState.plan)} (${currentTrialState.daysLeft} days left)`
          : "License Status: Lifetime Activated"
        : `Activate License (${currentTrialState ? currentTrialState.daysLeft : desktopConfig.trialDays} days left)...`;
    studioItems.push({
      label: licenseMenuLabel,
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          currentTrialState = trialManager.checkTrialStatus(app.getPath("userData"), getTrialOptions());
          mainWindow.loadURL(createActivationHtml(currentTrialState, true));
        }
      },
    });
  }

  studioItems.push(
    { type: "separator" },
    {
      label: "Reload Studio",
      accelerator: "CmdOrCtrl+R",
      click: () => mainWindow && mainWindow.reload(),
    },
    { role: "quit", label: "Exit" }
  );

  const template = [
    { label: "Studio", submenu: studioItems },
    {
      label: "View",
      submenu: [
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
        { role: "toggleDevTools" },
      ],
    },
    {
      label: "Help",
      submenu: [
        {
          label: `About ${brandName}`,
          click: () => {
            const trialLine =
              desktopConfig.trialEnabled && currentTrialState
                ? currentTrialState.status === "licensed"
                  ? currentTrialState.expiresAt > 0
                    ? `License: ${getPlanLabel(currentTrialState.plan)} (${currentTrialState.daysLeft} days left)\n`
                    : "License: Lifetime Activated\n"
                  : `Trial: ${currentTrialState.daysLeft} days remaining\n`
                : "License: Lifetime Edition\n";
            dialog.showMessageBox(mainWindow, {
              type: "info",
              title: brandName,
              message: `${brandName} v${app.getVersion()}`,
              detail:
                `${trialLine}` +
                `Local Server URL: http://localhost:${activePort}\n` +
                `Config File: ${activeEnvPath}`,
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function ensureServerRunningAndLoadStudio() {
  if (!serverBooted) {
    const requestedPort = Number(process.env.PORT || 3000) || 3000;
    activePort = await findFreePort(requestedPort);
    process.env.PORT = String(activePort);
    process.env.NODE_ENV = "production";

    const serverEntry = path.join(__dirname, "server.mjs");
    if (!fs.existsSync(serverEntry)) {
      throw new Error(`Bundled server missing: ${serverEntry}`);
    }
    await import(pathToFileURL(serverEntry).href);
    serverBooted = true;
  }

  const probeUrl = `http://127.0.0.1:${activePort}`;
  const studioUrl = `http://localhost:${activePort}`;
  await waitForServer(probeUrl);

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setTitle(getWindowTitle());
    buildAppMenu();
    await mainWindow.loadURL(studioUrl);
  }
}

async function bootApp() {
  desktopConfig = loadDesktopConfig();
  activeEnvPath = resolveEnvPath();
  dotenv.config({ path: activeEnvPath });

  setupPermissions();

  if (desktopConfig.trialEnabled) {
    currentTrialState = trialManager.checkTrialStatus(app.getPath("userData"), getTrialOptions());
  }

  if (typeof app.setName === "function") {
    app.setName(getAppName());
  }

  buildAppMenu();

  const iconPath = path.join(__dirname, "assets", "icon.png");
  const workArea = screen.getPrimaryDisplay().workAreaSize || { width: 1440, height: 920 };
  const initialWidth = Math.min(1440, Math.max(820, Math.round(workArea.width * 0.88)));
  const initialHeight = Math.min(920, Math.max(580, Math.round(workArea.height * 0.88)));

  mainWindow = new BrowserWindow({
    width: initialWidth,
    height: initialHeight,
    minWidth: 360,
    minHeight: 420,
    resizable: true,
    title: getWindowTitle(),
    backgroundColor: "#090d16",
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(`http://127.0.0.1:${activePort}`) || url.startsWith(`http://localhost:${activePort}`)) {
      return { action: "allow" };
    }
    if (url.startsWith("http://") || url.startsWith("https://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.on("closed", () => {
    if (trialCheckTimer) clearInterval(trialCheckTimer);
    mainWindow = null;
  });

  if (desktopConfig.trialEnabled && currentTrialState && !currentTrialState.active) {
    await mainWindow.loadURL(createActivationHtml(currentTrialState, false));
    return;
  }

  await mainWindow.loadURL(createLoadingHtml());
  await ensureServerRunningAndLoadStudio();

  if (desktopConfig.trialEnabled) {
    trialCheckTimer = setInterval(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      currentTrialState = trialManager.checkTrialStatus(app.getPath("userData"), getTrialOptions());
      mainWindow.setTitle(getWindowTitle());
      buildAppMenu();
      if (!currentTrialState.active) {
        mainWindow.loadURL(createActivationHtml(currentTrialState, false));
      }
    }, 5 * 60 * 1000);
  }
}

ipcMain.handle("desktop:open-external", (_event, url) => {
  if (typeof url === "string" && (url.startsWith("http://") || url.startsWith("https://"))) {
    return shell.openExternal(url);
  }
  return false;
});

ipcMain.handle("desktop:open-config", () => shell.openPath(activeEnvPath));
ipcMain.handle("desktop:server-info", () => ({
  port: activePort,
  url: `http://localhost:${activePort}`,
  envPath: activeEnvPath,
  appBrandName: getAppName(),
  trial: currentTrialState,
}));
ipcMain.handle("desktop:trial-status", () => {
  const machineId = trialManager.getMachineId();
  if (!desktopConfig.trialEnabled) {
    return {
      status: "full",
      active: true,
      plan: "lifetime",
      planLabel: getPlanLabel("lifetime"),
      edition: desktopConfig.edition,
      machineId,
      appVersion: APP_VERSION,
      appBrandName: DEFAULT_APP_TITLE,
    };
  }
  currentTrialState = trialManager.checkTrialStatus(app.getPath("userData"), getTrialOptions());
  const resolvedPlan =
    currentTrialState.status === "licensed"
      ? currentTrialState.plan || "lifetime"
      : desktopConfig.edition === "trial"
      ? "trial7"
      : desktopConfig.edition;
  return {
    ...currentTrialState,
    plan: resolvedPlan,
    planLabel: getPlanLabel(resolvedPlan),
    edition: desktopConfig.edition,
    machineId: currentTrialState.machineId || machineId,
    appVersion: APP_VERSION,
    appBrandName: getAppName(),
  };
});
ipcMain.handle("desktop:activate-license", (_event, key) => {
  const res = trialManager.activateLicense(app.getPath("userData"), key, getTrialOptions());
  if (res.ok) {
    currentTrialState = res.state;
    if (typeof app.setName === "function") {
      app.setName(getAppName());
    }
    syncWindowsBrandingOnActivation();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitle(getWindowTitle());
    }
    buildAppMenu();
  }
  return res;
});
ipcMain.handle("desktop:open-activation", async () => {
  if (desktopConfig.trialEnabled && mainWindow && !mainWindow.isDestroyed()) {
    currentTrialState = trialManager.checkTrialStatus(app.getPath("userData"), getTrialOptions());
    await mainWindow.loadURL(createActivationHtml(currentTrialState, Boolean(currentTrialState.active)));
    return true;
  }
  return false;
});
ipcMain.handle("desktop:launch-studio", async () => {
  if (desktopConfig.trialEnabled) {
    currentTrialState = trialManager.checkTrialStatus(app.getPath("userData"), getTrialOptions());
    if (!currentTrialState.active) {
      if (mainWindow && !mainWindow.isDestroyed()) {
        await mainWindow.loadURL(createActivationHtml(currentTrialState, false));
      }
      return false;
    }
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    await mainWindow.loadURL(createLoadingHtml());
  }
  await ensureServerRunningAndLoadStudio();
  return true;
});
ipcMain.handle("desktop:copy-text", (_event, text) => {
  clipboard.writeText(String(text || ""));
  return true;
});

ipcMain.handle("desktop:get-camera-access", async () => {
  try {
    if (systemPreferences && typeof systemPreferences.getMediaAccessStatus === "function") {
      let status = systemPreferences.getMediaAccessStatus("camera");
      if (status === "not-determined" && typeof systemPreferences.askForMediaAccess === "function") {
        const granted = await systemPreferences.askForMediaAccess("camera");
        status = granted ? "granted" : "denied";
      }
      return status;
    }
  } catch {
    // ignore
  }
  return "granted";
});

ipcMain.handle("desktop:open-camera-privacy", async () => {
  if (process.platform === "win32") {
    return shell.openExternal("ms-settings:privacy-webcam");
  }
  return false;
});

app.whenReady().then(async () => {
  try {
    await bootApp();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    dialog.showErrorBox(`${DEFAULT_APP_TITLE} Startup Error`, msg);
    app.quit();
  }
});

app.on("window-all-closed", () => {
  app.quit();
});
