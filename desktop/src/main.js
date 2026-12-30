const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const { spawn } = require("child_process");
const crypto = require("crypto");
const http = require("http");
const net = require("net");
const path = require("path");

let mainWindow = null;
let backendProc = null;
let backendPort = 8000;
const sessionToken = crypto.randomBytes(24).toString("hex");

function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function waitForBackend(port, token, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.request(
        {
          hostname: "127.0.0.1",
          port,
          path: "/api/v1/health",
          method: "GET",
          headers: { "X-Sonora-Token": token },
          timeout: 1500,
        },
        (res) => {
          if (res.statusCode === 200) {
            resolve();
          } else if (Date.now() - start > timeoutMs) {
            reject(new Error(`Backend returned status ${res.statusCode}`));
          } else {
            setTimeout(attempt, 350);
          }
        }
      );
      req.on("error", () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error("Timed out waiting for local FastAPI backend."));
        } else {
          setTimeout(attempt, 350);
        }
      });
      req.end();
    };
    attempt();
  });
}

function resolveRepoRoot() {
  if (!app.isPackaged) {
    return path.resolve(__dirname, "..", "..");
  }
  // When running from desktop/release/win-unpacked/SONORA AI.exe
  const candidate = path.resolve(path.dirname(app.getPath("exe")), "..", "..", "..");
  return candidate;
}

function startBackend(port) {
  const repoRoot = resolveRepoRoot();
  const pythonExe = path.join(repoRoot, "backend", ".venv", "Scripts", "python.exe");
  const mainPy = path.join(repoRoot, "backend", "app", "main.py");
  const userDataStorage = app.isPackaged
    ? path.join(app.getPath("userData"), "storage")
    : path.join(repoRoot, "storage");

  backendProc = spawn(pythonExe, [mainPy], {
    cwd: repoRoot,
    windowsHide: true,
    env: {
      ...process.env,
      SONORA_API_PORT: String(port),
      SONORA_SESSION_TOKEN: sessionToken,
      SONORA_STORAGE_DIR: userDataStorage,
      HF_HUB_OFFLINE: "1",
    },
  });

  backendProc.stderr.on("data", (chunk) => {
    // Log errors to stdout in dev without crashing
    if (!app.isPackaged) {
      process.stderr.write(`[backend] ${chunk}`);
    }
  });
}

function stopBackend() {
  if (backendProc && !backendProc.killed) {
    try {
      backendProc.kill("SIGTERM");
    } catch {
      // ignore
    }
    backendProc = null;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: "#0B0D12",
    title: "SONORA AI — Personal AI Music Studio",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (app.isPackaged) {
    const indexHtml = path.join(process.resourcesPath, "frontend", "index.html");
    void mainWindow.loadFile(indexHtml);
  } else {
    const distHtml = path.resolve(__dirname, "..", "..", "frontend", "dist", "index.html");
    void mainWindow.loadFile(distHtml);
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

ipcMain.handle("sonora:getBackendConfig", () => ({
  apiBase: `http://127.0.0.1:${backendPort}/api/v1`,
  token: sessionToken,
}));

ipcMain.handle("sonora:openAudioDialog", async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ["openFile"],
    filters: [
      {
        name: "Audio & Video",
        extensions: ["mp3", "wav", "flac", "m4a", "aac", "ogg", "opus", "mp4", "mkv", "webm"],
      },
    ],
  });
  return result.canceled ? null : result.filePaths[0];
});

app.whenReady().then(async () => {
  backendPort = await findFreePort();
  startBackend(backendPort);
  try {
    await waitForBackend(backendPort, sessionToken);
  } catch (err) {
    dialog.showErrorBox("SONORA AI Backend Error", String(err));
  }
  createWindow();
});

app.on("before-quit", () => {
  stopBackend();
});

app.on("window-all-closed", () => {
  stopBackend();
  app.quit();
});
