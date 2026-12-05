
import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import { spawn } from "child_process";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import electronUpdater from "electron-updater";

const { autoUpdater } = electronUpdater;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ==========================================
// ZOOM PERSISTENCE
// ==========================================

const SETTINGS_PATH = path.join(app.getPath("userData"), "app-settings.json");

function readSettings() {
  try {
    if (fs.existsSync(SETTINGS_PATH)) {
      return JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf8"));
    }
  } catch (_) { }
  return {};
}

function writeSettings(data) {
  try {
    const current = readSettings();
    fs.writeFileSync(SETTINGS_PATH, JSON.stringify({ ...current, ...data }, null, 2));
  } catch (_) { }
}

const DEFAULT_ZOOM = 1.0;
const MIN_ZOOM = 0.7;
const MAX_ZOOM = 1.1;

let mainWindow = null;
let backendProcess = null;
let backendError = "";

const PORT = 5000;
const API_URL = `http://127.0.0.1:${PORT}`;

const logPath = path.join(app.getPath("userData"), "pawnshop-error.log");

function writeLog(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`;

  try {
    fs.appendFileSync(logPath, line);
  } catch (error) {
    console.error("No se pudo escribir el log:", error);
  }

  console.log(message);
}

// ==========================================
// ACTUALIZACIONES AUTOMÁTICAS (CONTROL TOTAL)
// ==========================================

let isDownloading = false;
let isUpdateDownloaded = false;
let progressWindow = null;
let currentUpdateInfo = null;

function cerrarVentanaProgreso() {
  if (progressWindow && !progressWindow.isDestroyed()) {
    try {
      progressWindow.removeAllListeners("close");
      progressWindow.destroy();
    } catch (_) {}
    progressWindow = null;
  }
}

function crearVentanaProgreso(version) {
  if (progressWindow && !progressWindow.isDestroyed()) {
    progressWindow.focus();
    return progressWindow;
  }

  progressWindow = new BrowserWindow({
    title: "Descargando actualización - PawnShop",
    width: 480,
    height: 250,
    resizable: false,
    maximizable: false,
    minimizable: false,
    parent: mainWindow && !mainWindow.isDestroyed() ? mainWindow : null,
    modal: true,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  progressWindow.removeMenu();

  const versionText = version ? `v${version}` : "";
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Descargando actualización</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #ffffff;
      color: #0f172a;
      padding: 24px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      user-select: none;
    }
    .header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 12px;
    }
    .icon-badge {
      width: 40px;
      height: 40px;
      background: #ecfdf5;
      color: #059669;
      border: 1px solid #a7f3d0;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .icon-badge svg {
      width: 22px;
      height: 22px;
    }
    .title-box h2 {
      font-size: 16px;
      font-weight: 700;
      color: #0f172a;
      letter-spacing: -0.01em;
    }
    .title-box .version {
      font-size: 13px;
      color: #059669;
      font-weight: 600;
      margin-top: 2px;
    }
    .message {
      font-size: 13px;
      color: #64748b;
      margin-bottom: 16px;
      line-height: 1.4;
    }
    .progress-box {
      width: 100%;
      background: #e2e8f0;
      height: 10px;
      border-radius: 9999px;
      overflow: hidden;
      margin-bottom: 8px;
    }
    .progress-bar {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #059669 0%, #10b981 100%);
      border-radius: 9999px;
      transition: width 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .stats {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      color: #64748b;
      font-weight: 500;
    }
    .percent {
      font-weight: 700;
      color: #0f172a;
      font-size: 13px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="icon-badge">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
        <polyline points="7 10 12 15 17 10"></polyline>
        <line x1="12" y1="15" x2="12" y2="3"></line>
      </svg>
    </div>
    <div class="title-box">
      <h2>Descargando actualización</h2>
      <div class="version">PawnShop ${versionText}</div>
    </div>
  </div>
  <p class="message">Descarga en curso. Por favor espere mientras se descarga la nueva versión. La aplicación se mantendrá activa.</p>
  <div class="progress-box">
    <div id="bar" class="progress-bar"></div>
  </div>
  <div class="stats">
    <span id="percent" class="percent">0%</span>
    <span id="details">Iniciando descarga...</span>
  </div>
  <script>
    window.updateProgress = function(percent, transferred, total, speed) {
      const bar = document.getElementById('bar');
      const pText = document.getElementById('percent');
      const dText = document.getElementById('details');
      if (bar) bar.style.width = percent + '%';
      if (pText) pText.textContent = percent + '%';
      if (dText) {
        if (transferred && total) {
          dText.textContent = transferred + ' MB de ' + total + ' MB (' + speed + ' MB/s)';
        } else {
          dText.textContent = 'Descargando...';
        }
      }
    };
  </script>
</body>
</html>`;

  progressWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

  progressWindow.once("ready-to-show", () => {
    progressWindow.show();
  });

  progressWindow.on("close", (e) => {
    if (isDownloading) {
      e.preventDefault();
    }
  });

  return progressWindow;
}

function iniciarDescarga(info) {
  if (isDownloading) {
    writeLog("Intento de iniciar descarga duplicada omitido.");
    return;
  }
  isDownloading = true;

  const version = info?.version || currentUpdateInfo?.version || "";
  crearVentanaProgreso(version);

  autoUpdater.downloadUpdate().catch((error) => {
    writeLog(`Error al iniciar descarga de actualización: ${error.message}`);
    cerrarVentanaProgreso();
    isDownloading = false;
    mostrarErrorActualizacion(error);
  });
}

function mostrarErrorActualizacion(error) {
  writeLog(`ERROR EN SISTEMA DE ACTUALIZACIÓN: ${error?.message || error}`);
  cerrarVentanaProgreso();
  const wasDownloading = isDownloading;
  isDownloading = false;

  if (mainWindow && !mainWindow.isDestroyed()) {
    dialog.showMessageBox(mainWindow, {
      type: "warning",
      title: "Aviso de actualización",
      message: wasDownloading
        ? "No se pudo completar la descarga de la actualización."
        : "No se pudo comprobar la existencia de actualizaciones.",
      detail: "PawnShop continuará funcionando normalmente.\n\nDetalle: " + (error?.message || "Error de red o conexión."),
      buttons: ["Aceptar"],
      noLink: true
    }).catch(() => {});
  }
}

function configurarActualizaciones() {
  if (!app.isPackaged) {
    const devConfigPath = path.join(__dirname, "../dev-app-update.yml");
    if (fs.existsSync(devConfigPath)) {
      writeLog("Modo desarrollo detectado con dev-app-update.yml. Habilitando comprobación de actualizaciones.");
      autoUpdater.forceDevUpdateConfig = true;
    } else {
      writeLog("Actualizaciones desactivadas en modo desarrollo.");
      return;
    }
  }

  // 1. NO descargar automáticamente
  autoUpdater.autoDownload = false;
  // 2. Permitir instalar automáticamente si el usuario cierra la app habiendo descargado la actualización
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.logger = {
    info: (msg) => writeLog(`[UPDATER]: ${msg}`),
    warn: (msg) => writeLog(`[UPDATER WARN]: ${msg}`),
    error: (msg) => writeLog(`[UPDATER ERROR]: ${msg}`)
  };

  autoUpdater.on("checking-for-update", () => {
    writeLog("Buscando actualizaciones de PawnShop en GitHub Releases...");
  });

  // Evento: Actualización disponible
  autoUpdater.on("update-available", async (info) => {
    writeLog(`Nueva actualización disponible encontrada: ${info.version}`);
    currentUpdateInfo = info;

    if (isDownloading || isUpdateDownloaded) {
      writeLog("Descarga ya en curso o completada, omitiendo diálogo.");
      return;
    }

    if (!mainWindow || mainWindow.isDestroyed()) return;

    const respuesta = await dialog.showMessageBox(mainWindow, {
      type: "question",
      title: "Actualización disponible",
      message: "Hay una nueva versión disponible de PawnShop.",
      detail: `Versión disponible: v${info.version}\nVersión actual: v${app.getVersion()}\n\n¿Deseas descargarla e instalarla ahora?`,
      buttons: ["Actualizar ahora", "Más tarde"],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });

    if (respuesta.response === 0) {
      writeLog("El usuario eligió 'Actualizar ahora'. Iniciando descarga...");
      iniciarDescarga(info);
    } else {
      writeLog("El usuario eligió 'Más tarde'. Se volverá a comprobar en el siguiente inicio de PawnShop.");
    }
  });

  // Evento: No hay actualizaciones (no mostrar ventanas innecesarias)
  autoUpdater.on("update-not-available", () => {
    writeLog("PawnShop está actualizado a la última versión disponible.");
  });

  // Evento: Progreso de descarga
  autoUpdater.on("download-progress", (progress) => {
    const percent = Math.min(100, Math.max(0, Math.round(progress.percent || 0)));
    const transferredMB = (((progress.transferred || 0)) / (1024 * 1024)).toFixed(1);
    const totalMB = (((progress.total || 0)) / (1024 * 1024)).toFixed(1);
    const speedMB = (((progress.bytesPerSecond || 0)) / (1024 * 1024)).toFixed(1);

    writeLog(`Descargando actualización: ${percent}% (${transferredMB}/${totalMB} MB a ${speedMB} MB/s)`);

    if (progressWindow && !progressWindow.isDestroyed()) {
      progressWindow.webContents.executeJavaScript(
        `if (window.updateProgress) window.updateProgress(${percent}, '${transferredMB}', '${totalMB}', '${speedMB}');`
      ).catch(() => {});
    }
  });

  // Evento: Actualización descargada
  autoUpdater.on("update-downloaded", async (info) => {
    writeLog(`Actualización descargada correctamente: ${info.version}`);
    isDownloading = false;
    isUpdateDownloaded = true;

    cerrarVentanaProgreso();

    if (!mainWindow || mainWindow.isDestroyed()) return;

    const respuesta = await dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "Actualización lista",
      message: "La actualización está lista.",
      detail: "¿Deseas reiniciar PawnShop para instalarla ahora?",
      buttons: ["Reiniciar ahora", "Más tarde"],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });

    if (respuesta.response === 0) {
      writeLog("El usuario seleccionó reiniciar ahora. Instalando actualización...");
      if (backendProcess && backendProcess.exitCode === null) {
        try { backendProcess.kill(); } catch (_) {}
      }
      setImmediate(() => {
        autoUpdater.quitAndInstall(false, true);
      });
    } else {
      writeLog("El usuario seleccionó más tarde. La actualización se instalará cuando el usuario cierre PawnShop.");
    }
  });

  // Evento: Error
  autoUpdater.on("error", (error) => {
    mostrarErrorActualizacion(error);
  });

  // Comprobar al iniciar
  autoUpdater.checkForUpdates().catch((error) => {
    writeLog(`No se pudo comprobar actualizaciones al iniciar: ${error.message}`);
  });
}

// ==========================================
// EVITAR MÚLTIPLES INSTANCIAS
// ==========================================

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {

  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }

      mainWindow.focus();
    }
  });

  // ==========================================
  // INICIAR BACKEND
  // ==========================================

  function startBackend() {
    const backendDir = app.isPackaged
      ? path.join(process.resourcesPath, "backend")
      : path.join(__dirname, "../backend");

    const backendEntry = path.join(
      backendDir,
      "src",
      "server.js"
    );

    writeLog(`Directorio backend: ${backendDir}`);
    writeLog(`Archivo backend: ${backendEntry}`);

    if (!fs.existsSync(backendEntry)) {
      throw new Error(
        `No se encontró el archivo del backend:\n${backendEntry}`
      );
    }

    backendProcess = spawn(
      process.execPath,
      [backendEntry],
      {
        cwd: backendDir,
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: "1",
          PAWNSHOP_DUI_DIR: path.join(app.getPath("userData"), "dui"),
          PAWNSHOP_CUSTOM_DUI_DIR: readSettings().customDuiDir || "",
          NODE_ENV: app.isPackaged
            ? "production"
            : "development"
        },
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true
      }
    );

    backendProcess.stdout.on("data", (data) => {
      writeLog(`[BACKEND]: ${data.toString().trim()}`);
    });

    backendProcess.stderr.on("data", (data) => {
      const message = data.toString().trim();

      backendError += message + "\n";

      writeLog(`[BACKEND ERROR]: ${message}`);
    });

    backendProcess.on("error", (error) => {
      backendError += error.message + "\n";
      writeLog(`[ERROR AL EJECUTAR BACKEND]: ${error.message}`);
    });

    backendProcess.on("exit", (code, signal) => {
      writeLog(
        `Backend finalizado. Código: ${code}. Señal: ${signal}`
      );
    });
  }

  // ==========================================
  // ESPERAR AL BACKEND
  // ==========================================

  async function waitForBackend() {
    const maxAttempts = 30;

    for (let i = 0; i < maxAttempts; i++) {

      if (!backendProcess || backendProcess.exitCode !== null) {
        throw new Error(
          "El backend se cerró durante el inicio.\n\n" +
          "Detalles del error:\n" +
          (backendError || "No se recibió información del proceso.")
        );
      }

      try {
        const response = await fetch(`${API_URL}/api/health`);

        if (response.ok) {
          writeLog("Backend disponible correctamente.");
          return true;
        }

      } catch (error) {
        // Esperar mientras Express inicia.
      }

      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    throw new Error(
      "El backend no respondió después de 30 segundos.\n\n" +
      "Detalles:\n" +
      (backendError || "No se recibió información del backend.")
    );
  }

  // ==========================================
  // CREAR VENTANA
  // ==========================================

  function createWindow() {
    const savedZoom = readSettings().zoom ?? DEFAULT_ZOOM;

    mainWindow = new BrowserWindow({
      title: "PawnShop - Sistema de Gestión",
      width: 1400,
      height: 900,
      minWidth: 980,
      minHeight: 620,
      show: false,
      autoHideMenuBar: true,

      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, "preload.js"),
        zoomFactor: savedZoom,
      }
    });

    // ── IPC: Zoom handlers ──────────────────────────────────────

    ipcMain.handle("zoom:get", () => {
      return mainWindow?.webContents.getZoomFactor() ?? DEFAULT_ZOOM;
    });

    ipcMain.handle("zoom:set", (_e, level) => {
      const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(level) || DEFAULT_ZOOM));
      if (mainWindow) {
        mainWindow.webContents.setZoomFactor(clamped);
        writeSettings({ zoom: clamped });
      }
      return clamped;
    });

    ipcMain.handle("zoom:reset", () => {
      if (mainWindow) {
        mainWindow.webContents.setZoomFactor(DEFAULT_ZOOM);
        writeSettings({ zoom: DEFAULT_ZOOM });
      }
      return DEFAULT_ZOOM;
    });

    ipcMain.handle("updater:check", async () => {
      if (isDownloading) {
        return { status: "downloading" };
      }
      if (isUpdateDownloaded) {
        return { status: "downloaded" };
      }
      try {
        const result = await autoUpdater.checkForUpdates();
        return { status: "checked", version: result?.updateInfo?.version };
      } catch (err) {
        return { status: "error", message: err.message };
      }
    });

    ipcMain.handle("app:getInfo", () => {
      return {
        version: app.getVersion(),
        isPackaged: app.isPackaged,
        platform: process.platform,
        arch: process.arch,
        electronVersion: process.versions.electron,
        nodeVersion: process.versions.node,
        userDataPath: app.getPath("userData"),
        logPath,
        backendError: backendError.trim() || null
      };
    });

    ipcMain.handle("app:getLogs", () => {
      try {
        if (!fs.existsSync(logPath)) return { ok: true, lines: [] };
        const raw = fs.readFileSync(logPath, "utf8");
        const lines = raw.split(/\r?\n/).filter(Boolean).slice(-150);
        return { ok: true, lines };
      } catch (err) {
        return { ok: false, error: err.message, lines: [] };
      }
    });

    ipcMain.handle("app:openUserData", async () => {
      try {
        const res = await shell.openPath(app.getPath("userData"));
        return { ok: !res, error: res || null };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    });

    ipcMain.handle("dialog:selectFolder", async () => {
      try {
        const res = await dialog.showOpenDialog(mainWindow, {
          title: "Seleccionar carpeta de imágenes DUI",
          properties: ["openDirectory"]
        });
        if (res.canceled || !res.filePaths?.length) {
          return { canceled: true, path: null };
        }
        return { canceled: false, path: res.filePaths[0] };
      } catch (err) {
        return { canceled: true, path: null, error: err.message };
      }
    });

    ipcMain.handle("dui:getCustomFolder", () => {
      return readSettings().customDuiDir || "";
    });

    ipcMain.handle("dui:selectCustomFolder", async () => {
      try {
        const res = await dialog.showOpenDialog(mainWindow, {
          title: "Seleccionar carpeta local de imágenes DUI",
          properties: ["openDirectory"]
        });
        if (res.canceled || !res.filePaths?.length) {
          return { canceled: true, path: readSettings().customDuiDir || "" };
        }
        const selected = res.filePaths[0];
        writeSettings({ customDuiDir: selected });
        try {
          await fetch(`${API_URL}/api/dev/custom-dui-dir`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ folderPath: selected })
          });
        } catch (_) {}
        return { canceled: false, path: selected };
      } catch (err) {
        return { canceled: true, error: err.message };
      }
    });

    ipcMain.handle("dui:clearCustomFolder", async () => {
      writeSettings({ customDuiDir: "" });
      try {
        await fetch(`${API_URL}/api/dev/custom-dui-dir`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ folderPath: "" })
        });
      } catch (_) {}
      return { ok: true, path: "" };
    });

    mainWindow.removeMenu();

    const frontendPath = app.isPackaged
      ? path.join(
        process.resourcesPath,
        "frontend",
        "dist",
        "index.html"
      )
      : path.join(
        __dirname,
        "../frontend",
        "dist",
        "index.html"
      );

    writeLog(`Cargando frontend: ${frontendPath}`);

    if (!fs.existsSync(frontendPath)) {
      throw new Error(
        `No se encontró el frontend:\n${frontendPath}`
      );
    }

    mainWindow.webContents.on(
      "did-fail-load",
      (event, code, description, url) => {
        writeLog(
          `Error frontend: ${code} - ${description} - ${url}`
        );
      }
    );

    mainWindow.loadFile(frontendPath);

    mainWindow.once("ready-to-show", () => {
      mainWindow.show();
    });

    mainWindow.on("closed", () => {
      mainWindow = null;
    });
  }

  // ==========================================
  // INICIAR APLICACIÓN
  // ==========================================

  app.whenReady().then(async () => {
    try {
      fs.writeFileSync(logPath, "");

      writeLog("========== INICIANDO PAWNSHOP ==========");

      startBackend();

      await waitForBackend();

      createWindow();

      // Comprobar actualizaciones después de iniciar la aplicación
      configurarActualizaciones();

    } catch (error) {
      writeLog(`ERROR FATAL: ${error.stack || error.message}`);

      dialog.showErrorBox(
        "Error al iniciar PawnShop",
        error.message +
        "\n\nRegistro completo:\n" +
        logPath
      );

      app.quit();
    }
  });

  // ==========================================
  // CERRAR BACKEND AL SALIR
  // ==========================================

  app.on("before-quit", () => {
    cerrarVentanaProgreso();
    if (backendProcess && backendProcess.exitCode === null) {
      backendProcess.kill();
    }
  });
}
