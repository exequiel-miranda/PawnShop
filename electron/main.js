
import { app, BrowserWindow, dialog, ipcMain } from "electron";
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
// ACTUALIZACIONES AUTOMÁTICAS
// ==========================================

function configurarActualizaciones() {
  // No buscar actualizaciones durante desarrollo
  if (!app.isPackaged) {
    writeLog("Actualizaciones desactivadas en modo desarrollo.");
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("checking-for-update", () => {
    writeLog("Buscando actualizaciones de PawnShop...");
  });

  autoUpdater.on("update-available", (info) => {
    writeLog(`Nueva actualización disponible: ${info.version}`);
  });

  autoUpdater.on("update-not-available", () => {
    writeLog("PawnShop está actualizado.");
  });

  autoUpdater.on("download-progress", (progress) => {
    writeLog(`Descargando actualización: ${Math.round(progress.percent)}%`);
  });

  autoUpdater.on("update-downloaded", async (info) => {
    if (!mainWindow) return;

    const respuesta = await dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "Actualización disponible",
      message: `PawnShop ${info.version} está listo para instalarse.`,
      detail: "¿Deseas reiniciar la aplicación para instalar la actualización?",
      buttons: ["Reiniciar ahora", "Más tarde"],
      defaultId: 0,
      cancelId: 1
    });

    if (respuesta.response === 0) {
      writeLog("Instalando actualización...");
      autoUpdater.quitAndInstall();
    } else {
      writeLog("Actualización pendiente de instalación.");
    }
  });

  autoUpdater.on("error", (error) => {
    writeLog(`ERROR EN ACTUALIZACIÓN: ${error.message}`);
  });

  // Buscar actualizaciones
  autoUpdater.checkForUpdates().catch((error) => {
    writeLog(`No se pudo comprobar actualizaciones: ${error.message}`);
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
    if (backendProcess && backendProcess.exitCode === null) {
      backendProcess.kill();
    }
  });
}
