import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import { Client } from '../models/Client.js';
import { Purchase } from '../models/Purchase.js';
import { getIsMongoConnected } from '../config/db.js';
import {
  isCloudinaryConfigured,
  testCloudinaryConnection,
  uploadImageBuffer
} from '../config/cloudinary.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LEGACY_DUI_FOLDER = path.resolve(__dirname, '../../../frontend/public/dui');
const DIST_DUI_FOLDER = path.resolve(__dirname, '../../../frontend/dist/dui');

const router = Router();

// Dynamic custom DUI folder (persisted by Electron or set at runtime)
let customDuiDirRuntime = process.env.PAWNSHOP_CUSTOM_DUI_DIR || '';

export function getCustomDuiDir() {
  return customDuiDirRuntime;
}

export function setCustomDuiDir(dir) {
  customDuiDirRuntime = dir ? String(dir).trim() : '';
  return customDuiDirRuntime;
}

// Ring buffer for recent backend errors
const MAX_ERRORS = 50;
const recentErrors = [];

export function recordBackendError(source, error) {
  recentErrors.unshift({
    timestamp: new Date().toISOString(),
    source: source || 'backend',
    message: error?.message || String(error)
  });
  if (recentErrors.length > MAX_ERRORS) {
    recentErrors.length = MAX_ERRORS;
  }
}

function getDuiSearchDirs() {
  const dirs = [];
  if (customDuiDirRuntime) {
    dirs.push(
      customDuiDirRuntime,
      path.join(customDuiDirRuntime, 'duiFrente'),
      path.join(customDuiDirRuntime, 'duiVuelto')
    );
  }
  if (process.env.PAWNSHOP_DUI_DIR) {
    dirs.push(process.env.PAWNSHOP_DUI_DIR);
  }
  dirs.push(
    LEGACY_DUI_FOLDER,
    path.join(LEGACY_DUI_FOLDER, 'duiFrente'),
    path.join(LEGACY_DUI_FOLDER, 'duiVuelto'),
    DIST_DUI_FOLDER
  );
  return dirs;
}

function buildCustomFolderIndex(rootDir) {
  const byBasename = new Map();
  const walk = (dir) => {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (_) {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const key = entry.name.toLowerCase();
        if (!byBasename.has(key)) {
          byBasename.set(key, fullPath);
        }
      }
    }
  };
  walk(rootDir);
  return byBasename;
}

function resolveLocalDuiPath(value, customFolder = null, customIndex = null) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return null;
  }
  // Normalize leading /dui/ or /
  const cleanName = trimmed.replace(/^\/?dui\//i, '').replace(/^\/+/, '');
  if (customFolder) {
    const direct = path.join(customFolder, cleanName);
    if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return direct;
    const baseDirect = path.join(customFolder, path.basename(cleanName));
    if (fs.existsSync(baseDirect) && fs.statSync(baseDirect).isFile()) return baseDirect;
    if (customIndex) {
      const found = customIndex.get(path.basename(cleanName).toLowerCase());
      if (found) return found;
    }
    return null;
  }
  for (const dir of getDuiSearchDirs()) {
    const candidate = path.join(dir, cleanName);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
    const baseCandidate = path.join(dir, path.basename(cleanName));
    if (fs.existsSync(baseCandidate) && fs.statSync(baseCandidate).isFile()) {
      return baseCandidate;
    }
  }
  return null;
}

function classifyDuiValue(val) {
  if (!val || typeof val !== 'string' || !val.trim()) return 'empty';
  const t = val.trim();
  if (t.startsWith('http://') || t.startsWith('https://')) return 'cloudinary';
  if (t.startsWith('data:')) return 'base64';
  return resolveLocalDuiPath(t) ? 'local_found' : 'local_missing';
}

function decodeBase64DataUri(dataUri) {
  const match = /^data:([^;]+);base64,(.+)$/i.exec(dataUri);
  if (!match) return null;
  return Buffer.from(match[2], 'base64');
}

// ─── GET /api/dev/diagnostics ────────────────────────────────────────────────
router.get('/diagnostics', async (req, res) => {
  try {
    const mongoConnected = getIsMongoConnected();
    const mongoStateMap = {
      0: 'Desconectado',
      1: 'Conectado',
      2: 'Conectando',
      3: 'Desconectando'
    };

    const duiSummary = {
      totalClients: 0,
      cloudinary: 0,
      localFound: 0,
      localMissing: 0,
      base64: 0,
      empty: 0
    };

    if (mongoConnected) {
      const clients = await Client.find({}, 'duiFrente duiVuelto').lean();
      duiSummary.totalClients = clients.length;
      for (const c of clients) {
        for (const field of [c.duiFrente, c.duiVuelto]) {
          const kind = classifyDuiValue(field);
          if (kind === 'cloudinary') duiSummary.cloudinary++;
          else if (kind === 'local_found') duiSummary.localFound++;
          else if (kind === 'local_missing') duiSummary.localMissing++;
          else if (kind === 'base64') duiSummary.base64++;
          else duiSummary.empty++;
        }
      }
    }

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      port: process.env.PORT || 5000,
      env: process.env.NODE_ENV || 'development',
      duiStorageDir: process.env.PAWNSHOP_DUI_DIR || LEGACY_DUI_FOLDER,
      customDuiDir: customDuiDirRuntime || null,
      mongodb: {
        connected: mongoConnected,
        state: mongoStateMap[mongoose.connection.readyState] || 'Desconocido',
        dbName: mongoose.connection?.name || null,
        host: mongoose.connection?.host || null
      },
      cloudinary: {
        configured: isCloudinaryConfigured(),
        cloudName: process.env.CLOUDINARY_CLOUD_NAME || null
      },
      duiSummary,
      recentErrors
    });
  } catch (error) {
    recordBackendError('dev/diagnostics', error);
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// ─── POST /api/dev/test-cloudinary ───────────────────────────────────────────
router.post('/test-cloudinary', async (req, res) => {
  try {
    const result = await testCloudinaryConnection();
    if (!result.ok) {
      recordBackendError('cloudinary-test', result.error);
    }
    res.json(result);
  } catch (error) {
    recordBackendError('cloudinary-test', error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// ─── POST /api/dev/migrate-duis-cloudinary ───────────────────────────────────
router.post('/migrate-duis-cloudinary', async (req, res) => {
  if (!isCloudinaryConfigured()) {
    return res.status(400).json({
      ok: false,
      message: 'Cloudinary no está configurado en el servidor.'
    });
  }
  if (!getIsMongoConnected()) {
    return res.status(503).json({
      ok: false,
      message: 'MongoDB no está conectado. No se pueden actualizar los registros.'
    });
  }

  const customFolder = req.body?.folderPath ? String(req.body.folderPath).trim() : '';
  if (customFolder && (!fs.existsSync(customFolder) || !fs.statSync(customFolder).isDirectory())) {
    return res.status(400).json({
      ok: false,
      message: `La carpeta seleccionada no existe o no es válida: ${customFolder}`
    });
  }

  try {
    const customIndex = customFolder ? buildCustomFolderIndex(customFolder) : null;
    const stats = {
      ok: true,
      sourceFolder: customFolder || 'Carpeta predeterminada del sistema',
      clientsChecked: 0,
      purchasesChecked: 0,
      uploaded: 0,
      alreadyCloud: 0,
      missingFiles: 0,
      failed: 0,
      errors: []
    };

    const uploadField = async (val, folder) => {
      if (!val || typeof val !== 'string' || !val.trim()) return { status: 'empty' };
      const t = val.trim();
      if (t.startsWith('http://') || t.startsWith('https://')) {
        stats.alreadyCloud++;
        return { status: 'already' };
      }

      let buffer = null;
      if (t.startsWith('data:')) {
        buffer = decodeBase64DataUri(t);
      } else {
        const localPath = resolveLocalDuiPath(t, customFolder || null, customIndex);
        if (localPath) {
          buffer = fs.readFileSync(localPath);
        }
      }

      if (!buffer) {
        stats.missingFiles++;
        return { status: 'missing', ref: t };
      }

      try {
        const uploaded = await uploadImageBuffer(buffer, folder);
        if (uploaded?.secure_url) {
          stats.uploaded++;
          return { status: 'uploaded', url: uploaded.secure_url };
        }
        stats.failed++;
        return { status: 'failed', error: 'Sin secure_url' };
      } catch (err) {
        stats.failed++;
        if (stats.errors.length < 20) {
          stats.errors.push(`${t.slice(0, 40)}: ${err.message}`);
        }
        return { status: 'failed', error: err.message };
      }
    };

    // 1. Migrate Clients (batches of 5)
    const clients = await Client.find({
      $or: [
        { duiFrente: { $exists: true, $ne: '' } },
        { duiVuelto: { $exists: true, $ne: '' } }
      ]
    });
    stats.clientsChecked = clients.length;

    const BATCH_SIZE = 5;
    for (let i = 0; i < clients.length; i += BATCH_SIZE) {
      const batch = clients.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (cli) => {
          const updates = {};
          const rFront = await uploadField(cli.duiFrente, 'clientes/dui');
          if (rFront.status === 'uploaded') updates.duiFrente = rFront.url;

          const rBack = await uploadField(cli.duiVuelto, 'clientes/dui');
          if (rBack.status === 'uploaded') updates.duiVuelto = rBack.url;

          if (Object.keys(updates).length > 0) {
            await Client.updateOne({ _id: cli._id }, { $set: updates });
          }
        })
      );
    }

    // 2. Migrate Purchases (if any still have local/base64 DUIs)
    const purchases = await Purchase.find({
      $or: [
        { duiFrente: { $exists: true, $ne: '' } },
        { duiVuelto: { $exists: true, $ne: '' } },
        { fotoDocumento: { $exists: true, $ne: '' } }
      ]
    });
    stats.purchasesChecked = purchases.length;

    for (let i = 0; i < purchases.length; i += BATCH_SIZE) {
      const batch = purchases.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (pur) => {
          const updates = {};
          const frontIsCloud = typeof pur.duiFrente === 'string' && /^https?:\/\//i.test(pur.duiFrente.trim());
          const docIsCloud = typeof pur.fotoDocumento === 'string' && /^https?:\/\//i.test(pur.fotoDocumento.trim());

          if (frontIsCloud && pur.fotoDocumento && !docIsCloud) {
            updates.fotoDocumento = pur.duiFrente.trim();
          } else if (docIsCloud && pur.duiFrente && !frontIsCloud) {
            updates.duiFrente = pur.fotoDocumento.trim();
          } else {
            const rFront = await uploadField(pur.duiFrente || pur.fotoDocumento, 'compras/documentos');
            if (rFront.status === 'uploaded') {
              updates.duiFrente = rFront.url;
              updates.fotoDocumento = rFront.url;
            }
          }

          const rBack = await uploadField(pur.duiVuelto, 'compras/documentos');
          if (rBack.status === 'uploaded') updates.duiVuelto = rBack.url;

          if (Object.keys(updates).length > 0) {
            await Purchase.updateOne({ _id: pur._id }, { $set: updates });
          }
        })
      );
    }

    res.json(stats);
  } catch (error) {
    recordBackendError('migrate-duis-cloudinary', error);
    res.status(500).json({ ok: false, message: error.message });
  }
});

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp']);

function collectImageFiles(rootDirs) {
  const seen = new Set();
  const files = [];
  const walk = (dir) => {
    if (!dir || !fs.existsSync(dir)) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (_) {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && IMAGE_EXTS.has(path.extname(entry.name).toLowerCase())) {
        const resolved = path.resolve(fullPath);
        if (!seen.has(resolved)) {
          seen.add(resolved);
          files.push(resolved);
        }
      }
    }
  };
  for (const d of rootDirs) walk(d);
  return files;
}

async function computeDuiFolderStatus(customFolder = '') {
  const targetDirs = customFolder
    ? [customFolder]
    : [LEGACY_DUI_FOLDER, ...(process.env.PAWNSHOP_DUI_DIR ? [process.env.PAWNSHOP_DUI_DIR] : [])];

  const imageFiles = collectImageFiles(targetDirs);
  const mongoConnected = getIsMongoConnected();
  let linkedCloudinary = 0;
  let pendingInDb = 0;

  if (mongoConnected) {
    const [clients, purchases] = await Promise.all([
      Client.find({}, 'duiFrente duiVuelto').lean(),
      Purchase.find({}, 'duiFrente duiVuelto fotoDocumento').lean()
    ]);
    for (const c of clients) {
      for (const f of [c.duiFrente, c.duiVuelto]) {
        if (!f || typeof f !== 'string' || !f.trim()) continue;
        const t = f.trim();
        if (t.startsWith('http://') || t.startsWith('https://')) linkedCloudinary++;
        else pendingInDb++;
      }
    }
    for (const p of purchases) {
      for (const f of [p.duiFrente, p.duiVuelto, p.fotoDocumento]) {
        if (!f || typeof f !== 'string' || !f.trim()) continue;
        const t = f.trim();
        if (t.startsWith('http://') || t.startsWith('https://')) linkedCloudinary++;
        else pendingInDb++;
      }
    }
  }

  const totalImagesInFolder = imageFiles.length;
  const canDeleteLocal = mongoConnected && totalImagesInFolder > 0 && pendingInDb === 0 && linkedCloudinary > 0;

  return {
    ok: true,
    mongoConnected,
    totalImagesInFolder,
    linkedCloudinary,
    pendingInDb,
    canDeleteLocal,
    imageFiles
  };
}

// ─── GET / POST /api/dev/custom-dui-dir ─────────────────────────────────────
router.get('/custom-dui-dir', (req, res) => {
  res.json({ folderPath: getCustomDuiDir() });
});

router.post('/custom-dui-dir', (req, res) => {
  const folderPath = req.body?.folderPath ? String(req.body.folderPath).trim() : '';
  if (folderPath && (!fs.existsSync(folderPath) || !fs.statSync(folderPath).isDirectory())) {
    return res.status(400).json({
      ok: false,
      message: `La carpeta no existe o no es un directorio válido: ${folderPath}`
    });
  }
  const saved = setCustomDuiDir(folderPath);
  res.json({ ok: true, folderPath: saved });
});

// ─── POST /api/dev/dui-folder-status ─────────────────────────────────────────
router.post('/dui-folder-status', async (req, res) => {
  try {
    const customFolder = req.body?.folderPath ? String(req.body.folderPath).trim() : '';
    if (customFolder && (!fs.existsSync(customFolder) || !fs.statSync(customFolder).isDirectory())) {
      return res.status(400).json({ ok: false, message: `Carpeta inválida: ${customFolder}` });
    }
    const status = await computeDuiFolderStatus(customFolder);
    const { imageFiles, ...publicStatus } = status;
    res.json(publicStatus);
  } catch (error) {
    res.status(500).json({ ok: false, message: error.message });
  }
});

// ─── POST /api/dev/delete-local-duis ─────────────────────────────────────────
router.post('/delete-local-duis', async (req, res) => {
  try {
    const customFolder = req.body?.folderPath ? String(req.body.folderPath).trim() : '';
    if (customFolder && (!fs.existsSync(customFolder) || !fs.statSync(customFolder).isDirectory())) {
      return res.status(400).json({ ok: false, message: `Carpeta inválida: ${customFolder}` });
    }

    const status = await computeDuiFolderStatus(customFolder);
    if (!status.mongoConnected) {
      return res.status(503).json({ ok: false, message: 'MongoDB no está conectado. No se pueden verificar los enlaces.' });
    }
    if (status.pendingInDb > 0) {
      return res.status(400).json({
        ok: false,
        message: `Operación bloqueada: aún hay ${status.pendingInDb} referencia(s) de DUI en la base de datos que no están enlazadas a Cloudinary.`
      });
    }
    if (status.linkedCloudinary === 0) {
      return res.status(400).json({
        ok: false,
        message: 'Operación bloqueada: no se encontraron registros enlazados a Cloudinary en la base de datos.'
      });
    }

    let deletedCount = 0;
    let failedCount = 0;
    for (const filePath of status.imageFiles) {
      try {
        fs.unlinkSync(filePath);
        deletedCount++;
      } catch (_) {
        failedCount++;
      }
    }

    res.json({
      ok: true,
      deletedCount,
      failedCount,
      remainingInFolder: failedCount
    });
  } catch (error) {
    recordBackendError('delete-local-duis', error);
    res.status(500).json({ ok: false, message: error.message });
  }
});

export default router;
