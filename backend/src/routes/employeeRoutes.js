import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { friendlyError } from '../utils/errorHandler.js';
import { Employee } from '../models/Employee.js';
import { AuditLog } from '../models/AuditLog.js';
import { getIsMongoConnected } from '../config/db.js';
import { fallbackStore } from '../services/fallbackStore.js';

const router = Router();

const RECOVERY_MAX_ATTEMPTS = 5;
const RECOVERY_LOCK_MS = 15 * 60 * 1000; // 15 minutos
const RECOVERY_TOKEN_TTL_MS = 5 * 60 * 1000; // 5 minutos
const DUMMY_BCRYPT_HASH = '$2b$10$wT8K8U1yZ1oG7VdE9pQzXe8g7h6j5k4l3m2n1o0p9q8r7s6t5u4v';
const GENERIC_RECOVERY_ERROR = 'No se pudo verificar los datos de recuperación. Verifica tu usuario y PIN.';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sha256 = (str) => crypto.createHash('sha256').update(String(str)).digest('hex');

// Rate limiter en memoria (ventana deslizante por IP)
function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 15 } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.headers['x-forwarded-for'] || 'local';
    const record = hits.get(key) || [];
    const recent = record.filter((ts) => now - ts < windowMs);
    if (recent.length >= max) {
      return res.status(429).json({
        message: 'Demasiadas solicitudes de recuperación desde este equipo. Por favor espere unos minutos antes de reintentar.'
      });
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 1000) {
      for (const [k, v] of hits.entries()) {
        if (!v.some((ts) => now - ts < windowMs)) hits.delete(k);
      }
    }
    next();
  };
}

const recoveryRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 15 });

async function writeAuditLog({ action, targetId = null, targetAlias = '', performedById = null, performedByAlias = '', ip = '', status = 'success', detail = '' }) {
  if (!getIsMongoConnected()) return;
  try {
    await AuditLog.create({
      action,
      entity: 'Employee',
      targetId,
      targetAlias,
      performedById,
      performedByAlias,
      ip,
      status,
      detail
    });
  } catch (err) {
    console.warn('! No se pudo registrar en bitácora:', err.message);
  }
}

export const isAdminEmployee = (emp) => {
  if (!emp || emp.estado === false || emp.activo === false) return false;
  const aliasUpper = String(emp.alias || '').trim().toUpperCase();
  const oficio = String(emp.oficioEmpleado || '');
  return aliasUpper === 'ADMIN' || /admin/i.test(oficio) || Number(emp.idEmpleado) === 1;
};

const sanitizeEmployee = (emp) => {
  if (!emp) return null;
  const obj = typeof emp.toObject === 'function' ? emp.toObject() : { ...emp };
  const hasRecoveryPin = Boolean(obj.recoveryPinHash);
  const isAdmin = isAdminEmployee(obj);
  delete obj.clave;
  delete obj.recoveryPinHash;
  delete obj.recoveryTokenHash;
  delete obj.recoveryTokenExpiresAt;
  delete obj.recoveryAttempts;
  delete obj.recoveryLockedUntil;
  return {
    ...obj,
    hasRecoveryPin,
    isAdmin
  };
};

const validateRecoveryPin = (pin) => {
  if (pin === undefined || pin === null) return false;
  return /^\d{4,6}$/.test(String(pin).trim());
};

const stripInternalSecurityFields = (data) => {
  delete data.recoveryPinHash;
  delete data.recoveryAttempts;
  delete data.recoveryLockedUntil;
  delete data.recoveryTokenHash;
  delete data.recoveryTokenExpiresAt;
  delete data.sessionVersion;
  delete data.passwordChangedAt;
  delete data.hasRecoveryPin;
  delete data.isAdmin;
};

async function getRequestingEmployee(req) {
  const currentUserId = req.headers['x-user-id'];
  const currentUserAlias = req.headers['x-user-alias'];
  if (!currentUserId && !currentUserAlias) return null;

  if (getIsMongoConnected()) {
    if (currentUserId && !isNaN(Number(currentUserId))) {
      const byId = await Employee.findOne({ idEmpleado: Number(currentUserId) }).lean();
      if (byId) return byId;
    }
    if (currentUserAlias) {
      try {
        const decoded = decodeURIComponent(currentUserAlias).trim();
        const byAlias = await Employee.findOne({
          alias: { $regex: new RegExp(`^${escapeRegex(decoded)}$`, 'i') }
        }).lean();
        if (byAlias) return byAlias;
      } catch (_) {}
    }
    return null;
  }

  const list = fallbackStore.getEmployees() || [];
  if (currentUserId) {
    const byId = list.find((e) => String(e.idEmpleado) === String(currentUserId));
    if (byId) return byId;
  }
  if (currentUserAlias) {
    try {
      const decoded = decodeURIComponent(currentUserAlias).toLowerCase();
      return list.find((e) => e.alias && e.alias.toLowerCase() === decoded) || null;
    } catch (_) {}
  }
  return null;
}

/**
 * Valida si un string ya es un hash válido de bcrypt ($2a$, $2b$, $2y$)
 */
export const isBcryptHash = (str) => {
  if (!str || typeof str !== 'string') return false;
  return /^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$/.test(str);
};

/**
 * Encripta la contraseña usando bcrypt (cost factor 10) si no está encriptada aún
 */
export const hashPasswordIfNeeded = async (pwd) => {
  if (!pwd || typeof pwd !== 'string') return null;
  const trimmed = pwd.trim();
  if (!trimmed) return null;
  if (isBcryptHash(trimmed)) {
    return trimmed;
  }
  return await bcrypt.hash(trimmed, 10);
};

/**
 * Migración en caliente: busca todos los empleados con contraseñas en texto plano
 * y las reemplaza inmediatamente por su correspondiente hash seguro de bcrypt.
 */
export const ensureAllPasswordsHashed = async () => {
  if (!getIsMongoConnected()) return;
  try {
    const emps = await Employee.find({}).lean();
    let migratedCount = 0;
    for (const emp of emps) {
      if (emp.clave && !isBcryptHash(emp.clave)) {
        const hashed = await bcrypt.hash(emp.clave, 10);
        await Employee.updateOne({ _id: emp._id }, { clave: hashed });
        migratedCount++;
        console.log(`✓ Contraseña encriptada para empleado #${emp.idEmpleado} (${emp.alias})`);
      }
    }
    if (migratedCount > 0) {
      console.log(`[SEGURIDAD] Se encriptaron con bcrypt ${migratedCount} contraseñas en texto plano.`);
    }
  } catch (err) {
    console.warn('! Error al verificar contraseñas encriptadas:', err.message);
  }
};

const isSelfAction = async (targetId, currentUserId, currentUserAlias) => {
  if (currentUserId && String(currentUserId) === String(targetId)) return true;
  if (currentUserAlias) {
    try {
      const decodedAlias = decodeURIComponent(currentUserAlias).toLowerCase();
      if (getIsMongoConnected()) {
        const emp = await Employee.findOne({ idEmpleado: Number(targetId) }).select('alias').lean();
        if (emp && emp.alias && emp.alias.toLowerCase() === decodedAlias) return true;
      } else {
        const emp = (fallbackStore.getEmployees() || []).find((x) => String(x.idEmpleado) === String(targetId));
        if (emp && emp.alias && emp.alias.toLowerCase() === decodedAlias) return true;
      }
    } catch (_) {}
  }
  return false;
};

let firstSetupInProgress = false;

// ─── GET /api/empleados/setup-status ────────────────────────────────────────
router.get('/setup-status', async (req, res) => {
  try {
    if (!getIsMongoConnected()) {
      return res.json({ needsSetup: false, mongoConnected: false });
    }
    const count = await Employee.countDocuments();
    return res.json({ needsSetup: count === 0, mongoConnected: true });
  } catch (err) {
    return res.status(500).json({ message: friendlyError(err, 'Error al verificar estado inicial del sistema') });
  }
});

// ─── POST /api/empleados/setup-first-user ───────────────────────────────────
router.post('/setup-first-user', recoveryRateLimiter, async (req, res) => {
  const clientIp = req.ip || req.connection?.remoteAddress || '';
  if (!getIsMongoConnected()) {
    return res.status(503).json({ message: 'Base de datos no conectada. No es posible completar la configuración inicial.' });
  }

  if (firstSetupInProgress) {
    return res.status(409).json({ message: 'Ya hay una creación de usuario inicial en proceso. Intenta de nuevo en unos segundos.' });
  }

  firstSetupInProgress = true;
  try {
    const existingCount = await Employee.countDocuments();
    if (existingCount > 0) {
      await writeAuditLog({
        action: 'FIRST_SETUP_BLOCKED',
        ip: clientIp,
        status: 'blocked',
        detail: 'Intento de crear usuario inicial cuando ya existen empleados registrados',
      });
      return res.status(403).json({ message: 'El sistema ya cuenta con usuarios registrados. La configuración inicial está bloqueada.' });
    }

    const {
      alias,
      nombreEmpleado,
      clave,
      confirmClave,
      duiEmpleado,
      nitEmpleado,
      fechaNacimientoEmpleado,
      generoEmpleado,
      telefonoEmpleado,
      correoEmpleado,
      recoveryPin,
      confirmRecoveryPin,
    } = req.body || {};

    const cleanAlias = typeof alias === 'string' ? alias.trim() : '';
    const cleanNombre = typeof nombreEmpleado === 'string' && nombreEmpleado.trim()
      ? nombreEmpleado.trim()
      : cleanAlias;
    const cleanDui = typeof duiEmpleado === 'string' && duiEmpleado.trim()
      ? duiEmpleado.trim()
      : 'N/A';
    const cleanNit = typeof nitEmpleado === 'string' && nitEmpleado.trim()
      ? nitEmpleado.trim()
      : 'N/A';
    const cleanFechaNac = typeof fechaNacimientoEmpleado === 'string' && fechaNacimientoEmpleado.trim()
      ? fechaNacimientoEmpleado.trim()
      : '1990-01-01';

    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanAlias)) {
      return res.status(400).json({ message: 'El usuario (alias) debe tener entre 3 y 30 caracteres (letras, números, punto, guion o guion bajo).' });
    }
    if (typeof clave !== 'string' || clave.length < 6) {
      return res.status(400).json({ message: 'La contraseña debe tener al menos 6 caracteres.' });
    }
    if (clave !== confirmClave) {
      return res.status(400).json({ message: 'Las contraseñas no coinciden.' });
    }

    let recoveryPinHash = null;
    if (recoveryPin !== undefined && recoveryPin !== null && String(recoveryPin).trim() !== '') {
      const pinStr = String(recoveryPin).trim();
      if (!validateRecoveryPin(pinStr)) {
        return res.status(400).json({ message: 'El PIN de recuperación debe ser numérico de 4 a 6 dígitos.' });
      }
      if (pinStr !== String(confirmRecoveryPin || '').trim()) {
        return res.status(400).json({ message: 'Los PIN de recuperación no coinciden.' });
      }
      recoveryPinHash = await bcrypt.hash(pinStr, 10);
    }

    // Re-check count right before writing to prevent race conditions
    const doubleCheckCount = await Employee.countDocuments();
    if (doubleCheckCount > 0) {
      await writeAuditLog({
        action: 'FIRST_SETUP_BLOCKED',
        ip: clientIp,
        status: 'blocked',
        detail: 'Condición de carrera detectada en setup-first-user',
      });
      return res.status(403).json({ message: 'El sistema ya cuenta con usuarios registrados.' });
    }

    const hashedPassword = await bcrypt.hash(clave, 10);

    const created = await Employee.create({
      idEmpleado: 1,
      alias: cleanAlias,
      clave: hashedPassword,
      nombreEmpleado: cleanNombre,
      generoEmpleado: generoEmpleado === undefined ? true : Boolean(generoEmpleado),
      fechaNacimientoEmpleado: cleanFechaNac,
      duiEmpleado: cleanDui,
      nitEmpleado: cleanNit,
      oficioEmpleado: 'Administrador',
      telefonoEmpleado: typeof telefonoEmpleado === 'string' ? telefonoEmpleado.trim() : '',
      correoEmpleado: typeof correoEmpleado === 'string' ? correoEmpleado.trim() : '',
      estado: true,
      recoveryPinHash,
      sessionVersion: 1,
      passwordChangedAt: new Date(),
    });

    await writeAuditLog({
      action: 'FIRST_ADMIN_CREATED',
      targetId: created.idEmpleado,
      targetAlias: created.alias,
      performedById: created.idEmpleado,
      performedByAlias: created.alias,
      ip: clientIp,
      status: 'success',
      detail: 'Primer usuario administrador creado mediante configuración inicial',
    });

    return res.status(201).json(sanitizeEmployee(created));
  } catch (err) {
    return res.status(400).json({ message: friendlyError(err, 'No se pudo crear el usuario inicial') });
  } finally {
    firstSetupInProgress = false;
  }
});

// ─── POST /api/empleados/login ──────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { alias, clave } = req.body || {};
    if (!alias || !String(alias).trim()) {
      return res.status(400).json({ message: 'El usuario o alias es obligatorio.' });
    }
    if (!clave || !String(clave).trim()) {
      return res.status(400).json({ message: 'La contraseña es obligatoria.' });
    }

    const cleanAlias = String(alias).trim().toLowerCase();
    let user = null;

    if (getIsMongoConnected()) {
      user = await Employee.findOne({
        alias: { $regex: new RegExp(`^${escapeRegex(cleanAlias)}$`, 'i') }
      }).lean();
    } else {
      user = (fallbackStore.getEmployees() || []).find(
        (e) => e.alias && e.alias.toLowerCase() === cleanAlias
      );
    }

    if (!user) {
      return res.status(401).json({ message: 'El usuario ingresado no existe.' });
    }

    if (user.estado === false || user.activo === false) {
      return res.status(403).json({ message: 'El usuario está inactivo. Contacte al administrador.' });
    }

    // Validación segura de contraseña (nunca permitir PIN como método de login)
    let isMatch = false;
    if (user.clave) {
      if (isBcryptHash(user.clave)) {
        isMatch = await bcrypt.compare(String(clave), user.clave);
      } else {
        // En caso de contraseña en texto plano, validar y migrar inmediatamente a bcrypt
        isMatch = user.clave === String(clave);
        if (isMatch && getIsMongoConnected()) {
          const newHash = await bcrypt.hash(String(clave), 10);
          await Employee.updateOne({ _id: user._id }, { clave: newHash });
        }
      }
    }

    if (!isMatch) {
      return res.status(401).json({ message: 'Contraseña incorrecta.' });
    }

    return res.json({
      message: 'Inicio de sesión correcto',
      user: sanitizeEmployee(user)
    });
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

// ─── POST /api/empleados/recovery/verify-pin ────────────────────────────────
router.post('/recovery/verify-pin', recoveryRateLimiter, async (req, res) => {
  try {
    const { alias, pin } = req.body || {};
    const cleanAlias = String(alias || '').trim();
    const cleanPin = String(pin || '').trim();
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '';

    if (!cleanAlias || !validateRecoveryPin(cleanPin)) {
      return res.status(400).json({
        message: 'Ingresa un nombre de usuario válido y un PIN numérico de 4 a 6 dígitos.'
      });
    }

    if (!getIsMongoConnected()) {
      return res.status(503).json({
        message: 'La recuperación de contraseña requiere conexión activa con la base de datos.'
      });
    }

    const user = await Employee.findOne({
      alias: { $regex: new RegExp(`^${escapeRegex(cleanAlias)}$`, 'i') }
    });

    // No revelar si el usuario existe, está inactivo o no tiene PIN configurado
    if (!user || user.estado === false || user.activo === false || !user.recoveryPinHash) {
      await bcrypt.compare(cleanPin, DUMMY_BCRYPT_HASH);
      await writeAuditLog({
        action: 'RECOVERY_PIN_FAILED',
        targetAlias: cleanAlias.toUpperCase(),
        ip: clientIp,
        status: 'failure',
        detail: 'Intento de recuperación con credenciales no válidas o sin PIN.'
      });
      return res.status(401).json({ message: GENERIC_RECOVERY_ERROR });
    }

    const now = new Date();
    if (user.recoveryLockedUntil && new Date(user.recoveryLockedUntil) > now) {
      await writeAuditLog({
        action: 'RECOVERY_LOCKED',
        targetId: user.idEmpleado,
        targetAlias: user.alias,
        ip: clientIp,
        status: 'blocked',
        detail: 'Intento de recuperación mientras la cuenta está bloqueada temporalmente.'
      });
      return res.status(429).json({
        message: 'Demasiados intentos fallidos. Por seguridad, la recuperación está bloqueada temporalmente. Intenta en 15 minutos.'
      });
    }

    const isPinValid = await bcrypt.compare(cleanPin, user.recoveryPinHash);
    if (!isPinValid) {
      const nextAttempts = (user.recoveryAttempts || 0) + 1;
      const updates = { recoveryAttempts: nextAttempts };
      let justLocked = false;

      if (nextAttempts >= RECOVERY_MAX_ATTEMPTS) {
        updates.recoveryLockedUntil = new Date(Date.now() + RECOVERY_LOCK_MS);
        updates.recoveryAttempts = 0;
        justLocked = true;
      }

      await Employee.updateOne({ _id: user._id }, { $set: updates });
      await writeAuditLog({
        action: justLocked ? 'RECOVERY_LOCKED' : 'RECOVERY_PIN_FAILED',
        targetId: user.idEmpleado,
        targetAlias: user.alias,
        ip: clientIp,
        status: justLocked ? 'blocked' : 'failure',
        detail: justLocked
          ? `Cuenta bloqueada temporalmente tras ${RECOVERY_MAX_ATTEMPTS} intentos fallidos de PIN.`
          : `PIN incorrecto en recuperación (intento ${nextAttempts}/${RECOVERY_MAX_ATTEMPTS}).`
      });

      if (justLocked) {
        return res.status(429).json({
          message: 'Has superado el máximo de intentos permitidos. La recuperación se bloqueó temporalmente por 15 minutos.'
        });
      }
      return res.status(401).json({ message: GENERIC_RECOVERY_ERROR });
    }

    // PIN correcto: generar autorización temporal de un solo uso
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = sha256(rawToken);
    const expiresAt = new Date(Date.now() + RECOVERY_TOKEN_TTL_MS);

    await Employee.updateOne(
      { _id: user._id },
      {
        $set: {
          recoveryAttempts: 0,
          recoveryLockedUntil: null,
          recoveryTokenHash: tokenHash,
          recoveryTokenExpiresAt: expiresAt
        }
      }
    );

    await writeAuditLog({
      action: 'RECOVERY_PIN_VERIFIED',
      targetId: user.idEmpleado,
      targetAlias: user.alias,
      ip: clientIp,
      status: 'success',
      detail: 'PIN de seguridad verificado; autorización temporal de recuperación emitida.'
    });

    return res.json({
      message: 'PIN verificado correctamente.',
      recoveryToken: rawToken,
      expiresInSeconds: Math.floor(RECOVERY_TOKEN_TTL_MS / 1000)
    });
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

// ─── POST /api/empleados/recovery/reset-password ────────────────────────────
router.post('/recovery/reset-password', recoveryRateLimiter, async (req, res) => {
  try {
    const { alias, recoveryToken, newPassword, confirmPassword } = req.body || {};
    const cleanAlias = String(alias || '').trim();
    const token = String(recoveryToken || '').trim();
    const pwd = typeof newPassword === 'string' ? newPassword.trim() : '';
    const confirmPwd = typeof confirmPassword === 'string' ? confirmPassword.trim() : '';
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '';

    if (!cleanAlias || !token) {
      return res.status(400).json({ message: 'Autorización de recuperación inválida o incompleta.' });
    }
    if (!pwd || pwd.length < 6) {
      return res.status(400).json({ message: 'La nueva contraseña debe tener al menos 6 caracteres.' });
    }
    if (pwd !== confirmPwd) {
      return res.status(400).json({ message: 'Las contraseñas no coinciden.' });
    }

    if (!getIsMongoConnected()) {
      return res.status(503).json({
        message: 'El restablecimiento de contraseña requiere conexión activa con la base de datos.'
      });
    }

    const tokenHash = sha256(token);
    const hashedPassword = await bcrypt.hash(pwd, 10);
    const now = new Date();

    // Operación atómica: consume el token de un solo uso, actualiza la contraseña e invalida sesiones previas
    const updated = await Employee.findOneAndUpdate(
      {
        alias: { $regex: new RegExp(`^${escapeRegex(cleanAlias)}$`, 'i') },
        estado: { $ne: false },
        recoveryTokenHash: tokenHash,
        recoveryTokenExpiresAt: { $gt: now }
      },
      {
        $set: {
          clave: hashedPassword,
          passwordChangedAt: now,
          recoveryTokenHash: null,
          recoveryTokenExpiresAt: null,
          recoveryAttempts: 0,
          recoveryLockedUntil: null
        },
        $inc: { sessionVersion: 1 }
      },
      { new: true }
    );

    if (!updated) {
      await writeAuditLog({
        action: 'PASSWORD_RESET_FAILED',
        targetAlias: cleanAlias.toUpperCase(),
        ip: clientIp,
        status: 'failure',
        detail: 'Token de recuperación inválido, expirado o ya utilizado.'
      });
      return res.status(401).json({
        message: 'La autorización de recuperación es inválida, expiró o ya fue utilizada. Inicia el proceso nuevamente.'
      });
    }

    await writeAuditLog({
      action: 'PASSWORD_RESET_BY_PIN',
      targetId: updated.idEmpleado,
      targetAlias: updated.alias,
      performedById: updated.idEmpleado,
      performedByAlias: updated.alias,
      ip: clientIp,
      status: 'success',
      detail: 'Contraseña restablecida mediante PIN de recuperación. Sesiones anteriores invalidadas.'
    });

    return res.json({
      message: 'Contraseña actualizada correctamente. Todas las sesiones anteriores han sido cerradas.'
    });
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

router.get('/', async (req, res) => {
  try {
    const { activo, estado } = req.query;
    const filter = {};

    if (activo === 'true' || estado === 'true') {
      filter.estado = { $ne: false };
    } else if (activo === 'false' || estado === 'false') {
      filter.estado = false;
    }

    if (!getIsMongoConnected()) {
      let emps = fallbackStore.getEmployees() || [];
      if (activo === 'true' || estado === 'true') {
        emps = emps.filter(e => e.estado !== false && e.activo !== false && e.estado !== 'Inactivo');
      } else if (activo === 'false' || estado === 'false') {
        emps = emps.filter(e => e.estado === false || e.activo === false || e.estado === 'Inactivo');
      }
      return res.json(emps.map(sanitizeEmployee));
    }

    const employees = await Employee.find(filter)
      .select('-clave -recoveryTokenHash -recoveryTokenExpiresAt -recoveryAttempts -recoveryLockedUntil')
      .sort({ idEmpleado: -1 })
      .lean();
    return res.json(employees.map(sanitizeEmployee));
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!getIsMongoConnected()) {
      const emp = (fallbackStore.getEmployees() || []).find((x) => String(x.idEmpleado) === String(id));
      if (!emp) return res.status(404).json({ message: 'Empleado no encontrado' });
      return res.json(sanitizeEmployee(emp));
    }
    const employee = await Employee.findOne({ idEmpleado: Number(id) })
      .select('-clave -recoveryTokenHash -recoveryTokenExpiresAt -recoveryAttempts -recoveryLockedUntil')
      .lean();
    if (!employee) return res.status(404).json({ message: 'Empleado no encontrado' });
    return res.json(sanitizeEmployee(employee));
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

router.post('/', async (req, res) => {
  try {
    const data = { ...req.body };
    const rawRecoveryPin = data.recoveryPin;
    const rawConfirmPin = data.confirmRecoveryPin;
    delete data.recoveryPin;
    delete data.confirmRecoveryPin;
    stripInternalSecurityFields(data);

    const actor = await getRequestingEmployee(req);

    if (rawRecoveryPin !== undefined && String(rawRecoveryPin).trim() !== '') {
      if (actor && !isAdminEmployee(actor)) {
        return res.status(403).json({ message: 'Solo usuarios administradores pueden configurar el PIN de seguridad.' });
      }
      if (!validateRecoveryPin(rawRecoveryPin)) {
        return res.status(400).json({ message: 'El PIN de recuperación debe tener entre 4 y 6 dígitos numéricos.' });
      }
      if (rawConfirmPin !== undefined && String(rawRecoveryPin).trim() !== String(rawConfirmPin).trim()) {
        return res.status(400).json({ message: 'Los PIN de recuperación ingresados no coinciden.' });
      }
      data.recoveryPinHash = await bcrypt.hash(String(rawRecoveryPin).trim(), 10);
    }

    if (!data.idEmpleado) {
      if (getIsMongoConnected()) {
        const last = await Employee.findOne().sort({ idEmpleado: -1 }).select('idEmpleado').lean();
        data.idEmpleado = (last?.idEmpleado || 0) + 1;
      } else {
        const last = (fallbackStore.getEmployees() || [])[0];
        data.idEmpleado = (last?.idEmpleado || 0) + 1;
      }
    } else {
      data.idEmpleado = Number(data.idEmpleado);
    }
    if (data.estado === undefined) data.estado = true;
    if (data.oficioEmpleado === undefined || data.oficioEmpleado === null || !String(data.oficioEmpleado).trim()) {
      data.oficioEmpleado = 'Cajero';
    } else {
      data.oficioEmpleado = String(data.oficioEmpleado).trim();
    }

    // Encriptar contraseña siempre con bcrypt antes de guardar
    if (data.clave && typeof data.clave === 'string' && data.clave.trim()) {
      data.clave = await hashPasswordIfNeeded(data.clave);
    } else {
      data.clave = await bcrypt.hash('123456', 10);
    }

    if (!getIsMongoConnected()) {
      const created = fallbackStore.createEmployee(data);
      return res.status(201).json(sanitizeEmployee(created));
    }
    const created = await Employee.create(data);
    if (data.recoveryPinHash) {
      await writeAuditLog({
        action: 'RECOVERY_PIN_CONFIGURED',
        targetId: created.idEmpleado,
        targetAlias: created.alias,
        performedById: actor?.idEmpleado || null,
        performedByAlias: actor?.alias || '',
        ip: req.ip || '',
        status: 'success',
        detail: 'PIN de recuperación configurado al registrar empleado.'
      });
    }
    return res.status(201).json(sanitizeEmployee(created));
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const data = { ...req.body };
    const currentUserId = req.headers['x-user-id'];
    const currentUserAlias = req.headers['x-user-alias'];
    const rawRecoveryPin = data.recoveryPin;
    const rawConfirmPin = data.confirmRecoveryPin;
    delete data.recoveryPin;
    delete data.confirmRecoveryPin;
    stripInternalSecurityFields(data);

    // Guard: Prevent deactivating self via update
    if (data.estado === false || data.estado === 'Inactivo') {
      const isSelf = await isSelfAction(id, currentUserId, currentUserAlias);
      if (isSelf) {
        return res.status(400).json({ message: 'No puede desactivar su propio usuario de sesión actual.' });
      }
    }

    const actor = await getRequestingEmployee(req);
    let pinUpdated = false;
    if (rawRecoveryPin !== undefined && String(rawRecoveryPin).trim() !== '') {
      const isSelf = await isSelfAction(id, currentUserId, currentUserAlias);
      if (!isSelf && (!actor || !isAdminEmployee(actor))) {
        return res.status(403).json({
          message: 'Solo los usuarios con permisos administrativos autorizados pueden modificar el PIN de otros empleados.'
        });
      }
      if (!validateRecoveryPin(rawRecoveryPin)) {
        return res.status(400).json({ message: 'El PIN de recuperación debe tener entre 4 y 6 dígitos numéricos.' });
      }
      if (rawConfirmPin !== undefined && String(rawRecoveryPin).trim() !== String(rawConfirmPin).trim()) {
        return res.status(400).json({ message: 'Los PIN de recuperación ingresados no coinciden.' });
      }
      data.recoveryPinHash = await bcrypt.hash(String(rawRecoveryPin).trim(), 10);
      data.recoveryAttempts = 0;
      data.recoveryLockedUntil = null;
      data.recoveryTokenHash = null;
      data.recoveryTokenExpiresAt = null;
      pinUpdated = true;
    }

    // Manejo de contraseña al editar:
    // Si viene vacía o no fue modificada, no sobreescribir la contraseña existente en la BD.
    // Si viene una nueva contraseña en texto plano, encriptarla con bcrypt e invalidar sesiones previas.
    let updateDoc = data;
    if (data.clave !== undefined) {
      if (typeof data.clave === 'string' && data.clave.trim()) {
        data.clave = await hashPasswordIfNeeded(data.clave);
        data.passwordChangedAt = new Date();
        updateDoc = { $set: data, $inc: { sessionVersion: 1 } };
      } else {
        delete data.clave;
      }
    }

    if (!getIsMongoConnected()) {
      const updated = fallbackStore.updateEmployee(id, data);
      if (!updated) return res.status(404).json({ message: 'Empleado no encontrado' });
      return res.json(sanitizeEmployee(updated));
    }

    const updated = await Employee.findOneAndUpdate(
      { idEmpleado: Number(id) },
      updateDoc,
      { new: true }
    ).select('-clave -recoveryTokenHash -recoveryTokenExpiresAt -recoveryAttempts -recoveryLockedUntil');

    if (!updated) {
      return res.status(404).json({ message: 'Empleado no encontrado' });
    }

    if (pinUpdated) {
      await writeAuditLog({
        action: 'RECOVERY_PIN_CONFIGURED',
        targetId: updated.idEmpleado,
        targetAlias: updated.alias,
        performedById: actor?.idEmpleado || null,
        performedByAlias: actor?.alias || '',
        ip: req.ip || '',
        status: 'success',
        detail: 'PIN de recuperación configurado o actualizado.'
      });
    }

    return res.json(sanitizeEmployee(updated));
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

// ─── PUT /api/empleados/:id/recovery-pin ────────────────────────────────────
router.put('/:id/recovery-pin', async (req, res) => {
  try {
    const { id } = req.params;
    const { pin, confirmPin } = req.body || {};
    const currentUserId = req.headers['x-user-id'];
    const currentUserAlias = req.headers['x-user-alias'];

    const actor = await getRequestingEmployee(req);
    const isSelf = await isSelfAction(id, currentUserId, currentUserAlias);
    if (!isSelf && (!actor || !isAdminEmployee(actor))) {
      return res.status(403).json({
        message: 'Solo los usuarios con permisos administrativos autorizados pueden configurar o modificar el PIN de otros empleados.'
      });
    }

    if (!validateRecoveryPin(pin)) {
      return res.status(400).json({
        message: 'El PIN de seguridad debe contener entre 4 y 6 dígitos numéricos.'
      });
    }
    if (String(pin).trim() !== String(confirmPin ?? '').trim()) {
      return res.status(400).json({
        message: 'La confirmación del PIN no coincide.'
      });
    }

    if (!getIsMongoConnected()) {
      return res.status(503).json({
        message: 'La configuración del PIN requiere conexión activa con MongoDB.'
      });
    }

    const pinHash = await bcrypt.hash(String(pin).trim(), 10);
    const updated = await Employee.findOneAndUpdate(
      { idEmpleado: Number(id) },
      {
        $set: {
          recoveryPinHash: pinHash,
          recoveryAttempts: 0,
          recoveryLockedUntil: null,
          recoveryTokenHash: null,
          recoveryTokenExpiresAt: null
        }
      },
      { new: true }
    ).select('-clave -recoveryTokenHash -recoveryTokenExpiresAt -recoveryAttempts -recoveryLockedUntil');

    if (!updated) {
      return res.status(404).json({ message: 'Empleado no encontrado' });
    }

    await writeAuditLog({
      action: 'RECOVERY_PIN_CONFIGURED',
      targetId: updated.idEmpleado,
      targetAlias: updated.alias,
      performedById: actor?.idEmpleado || null,
      performedByAlias: actor?.alias || '',
      ip: req.ip || '',
      status: 'success',
      detail: 'PIN de seguridad configurado/actualizado desde el módulo de empleados.'
    });

    return res.json({
      message: 'PIN de seguridad guardado correctamente.',
      employee: sanitizeEmployee(updated)
    });
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.headers['x-user-id'];
    const currentUserAlias = req.headers['x-user-alias'];

    // Guard: Prevent deactivating self
    const isSelf = await isSelfAction(id, currentUserId, currentUserAlias);
    if (isSelf) {
      return res.status(400).json({ message: 'No puede desactivar su propio usuario de sesión actual.' });
    }

    if (!getIsMongoConnected()) {
      fallbackStore.deleteEmployee(id);
      return res.json({ message: 'Empleado desactivado correctamente' });
    }
    const updated = await Employee.findOneAndUpdate(
      { idEmpleado: Number(id) },
      { estado: false },
      { new: true }
    ).select('-clave -recoveryTokenHash -recoveryTokenExpiresAt -recoveryAttempts -recoveryLockedUntil');
    if (!updated) {
      return res.status(404).json({ message: 'Empleado no encontrado' });
    }
    return res.json({ message: 'Empleado desactivado correctamente', employee: sanitizeEmployee(updated) });
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

router.patch('/:id/reactivar', async (req, res) => {
  try {
    const { id } = req.params;
    if (!getIsMongoConnected()) {
      const e = (fallbackStore.getEmployees() || []).find((x) => String(x.idEmpleado) === String(id));
      if (e) e.estado = true;
      return res.json({ message: 'Empleado reactivado' });
    }
    const updated = await Employee.findOneAndUpdate(
      { idEmpleado: Number(id) },
      { estado: true },
      { new: true }
    ).select('-clave -recoveryTokenHash -recoveryTokenExpiresAt -recoveryAttempts -recoveryLockedUntil');
    if (!updated) {
      return res.status(404).json({ message: 'Empleado no encontrado' });
    }
    return res.json({ message: 'Empleado reactivado correctamente', employee: sanitizeEmployee(updated) });
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

export default router;
