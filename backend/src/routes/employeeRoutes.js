import { Router } from 'express';
import { friendlyError } from '../utils/errorHandler.js';
import bcrypt from 'bcryptjs';
import { Employee } from '../models/Employee.js';
import { getIsMongoConnected } from '../config/db.js';
import { fallbackStore } from '../services/fallbackStore.js';

const router = Router();

/**
 * Valida si un string ya es un hash vÃ¡lido de bcrypt ($2a$, $2b$, $2y$)
 */
export const isBcryptHash = (str) => {
  if (!str || typeof str !== 'string') return false;
  return /^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$/.test(str);
};

/**
 * Encripta la contraseÃ±a usando bcrypt (cost factor 10) si no estÃ¡ encriptada aÃºn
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
 * MigraciÃ³n en caliente: busca todos los empleados con contraseÃ±as en texto plano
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
        console.log(`âœ“ ContraseÃ±a encriptada para empleado #${emp.idEmpleado} (${emp.alias})`);
      }
    }
    if (migratedCount > 0) {
      console.log(`[SEGURIDAD] Se encriptaron con bcrypt ${migratedCount} contraseÃ±as en texto plano.`);
    }
  } catch (err) {
    console.warn('! Error al verificar contraseÃ±as encriptadas:', err.message);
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

// â”€â”€â”€ POST /api/empleados/login â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.post('/login', async (req, res) => {
  try {
    const { alias, clave } = req.body || {};
    if (!alias || !String(alias).trim()) {
      return res.status(400).json({ message: 'El usuario o alias es obligatorio.' });
    }
    if (!clave || !String(clave).trim()) {
      return res.status(400).json({ message: 'La contraseÃ±a es obligatoria.' });
    }

    const cleanAlias = String(alias).trim().toLowerCase();
    let user = null;

    if (getIsMongoConnected()) {
      user = await Employee.findOne({
        alias: { $regex: new RegExp(`^${cleanAlias}$`, 'i') }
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
      return res.status(403).json({ message: 'El usuario estÃ¡ inactivo. Contacte al administrador.' });
    }

    // ValidaciÃ³n segura de contraseÃ±a
    let isMatch = false;
    if (user.clave) {
      if (isBcryptHash(user.clave)) {
        isMatch = await bcrypt.compare(String(clave), user.clave);
      } else {
        // En caso de contraseÃ±a en texto plano, validar y migrar inmediatamente a bcrypt
        isMatch = user.clave === String(clave);
        if (isMatch && getIsMongoConnected()) {
          const newHash = await bcrypt.hash(String(clave), 10);
          await Employee.updateOne({ _id: user._id }, { clave: newHash });
        }
      }
    }

    if (!isMatch) {
      return res.status(401).json({ message: 'ContraseÃ±a incorrecta.' });
    }

    const { clave: _, ...userSafe } = user;
    return res.json({
      message: 'Inicio de sesiÃ³n correcto',
      user: userSafe
    });
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

// â”€â”€â”€ POST /api/empleados/login-dev (Acceso desarrollo sin contraseÃ±a) â”€â”€â”€â”€â”€â”€â”€â”€â”€
router.post('/login-dev', async (req, res) => {
  try {
    const { alias } = req.body || {};
    const cleanAlias = alias ? String(alias).trim().toLowerCase() : 'admin';
    let user = null;

    if (getIsMongoConnected()) {
      user = await Employee.findOne({
        alias: { $regex: new RegExp(`^${cleanAlias}$`, 'i') }
      }).lean();

      if (!user) {
        user = await Employee.findOne({ activo: { $ne: false } }).sort({ idEmpleado: 1 }).lean();
      }
    } else {
      user = (fallbackStore.getEmployees() || []).find(
        (e) => e.alias && e.alias.toLowerCase() === cleanAlias
      ) || (fallbackStore.getEmployees() || [])[0];
    }

    if (!user) {
      user = {
        idEmpleado: 1,
        nombreEmpleado: 'Administrador (Desarrollo)',
        alias: 'ADMIN',
        activo: true,
        estado: true
      };
    }

    const { clave: _, ...userSafe } = user;
    return res.json({
      message: 'Inicio de sesiÃ³n en modo desarrollo correcto',
      user: userSafe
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
      return res.json(emps.map(({ clave, ...e }) => e));
    }

    const employees = await Employee.find(filter).select('-clave').sort({ idEmpleado: -1 }).lean();
    return res.json(employees);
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
      const { clave, ...safe } = emp;
      return res.json(safe);
    }
    const employee = await Employee.findOne({ idEmpleado: Number(id) }).select('-clave').lean();
    if (!employee) return res.status(404).json({ message: 'Empleado no encontrado' });
    return res.json(employee);
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

router.post('/', async (req, res) => {
  try {
    const data = { ...req.body };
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

    // Encriptar contraseÃ±a siempre con bcrypt antes de guardar
    if (data.clave && typeof data.clave === 'string' && data.clave.trim()) {
      data.clave = await hashPasswordIfNeeded(data.clave);
    } else {
      data.clave = await bcrypt.hash('123456', 10);
    }

    if (!getIsMongoConnected()) {
      const created = fallbackStore.createEmployee(data);
      const { clave, ...safe } = created;
      return res.status(201).json(safe);
    }
    const created = await Employee.create(data);
    const createdObj = created.toObject();
    delete createdObj.clave;
    return res.status(201).json(createdObj);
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

    // Guard: Prevent deactivating self via update
    if (data.estado === false || data.estado === 'Inactivo') {
      const isSelf = await isSelfAction(id, currentUserId, currentUserAlias);
      if (isSelf) {
        return res.status(400).json({ message: 'No puede desactivar su propio usuario de sesiÃ³n actual.' });
      }
    }

    // Manejo de contraseÃ±a al editar:
    // Si viene vacÃ­a o no fue modificada, no sobreescribir la contraseÃ±a existente en la BD.
    // Si viene una nueva contraseÃ±a en texto plano, encriptarla con bcrypt.
    if (data.clave !== undefined) {
      if (typeof data.clave === 'string' && data.clave.trim()) {
        data.clave = await hashPasswordIfNeeded(data.clave);
      } else {
        delete data.clave;
      }
    }

    if (!getIsMongoConnected()) {
      const updated = fallbackStore.updateEmployee(id, data);
      if (!updated) return res.status(404).json({ message: 'Empleado no encontrado' });
      const { clave, ...safe } = updated;
      return res.json(safe);
    }

    const updated = await Employee.findOneAndUpdate(
      { idEmpleado: Number(id) },
      data,
      { new: true }
    ).select('-clave');
    if (!updated) {
      return res.status(404).json({ message: 'Empleado no encontrado' });
    }
    return res.json(updated);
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
      return res.status(400).json({ message: 'No puede desactivar su propio usuario de sesiÃ³n actual.' });
    }

    if (!getIsMongoConnected()) {
      fallbackStore.deleteEmployee(id);
      return res.json({ message: 'Empleado desactivado correctamente' });
    }
    const updated = await Employee.findOneAndUpdate(
      { idEmpleado: Number(id) },
      { estado: false },
      { new: true }
    ).select('-clave');
    if (!updated) {
      return res.status(404).json({ message: 'Empleado no encontrado' });
    }
    return res.json({ message: 'Empleado desactivado correctamente', employee: updated });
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
    ).select('-clave');
    if (!updated) {
      return res.status(404).json({ message: 'Empleado no encontrado' });
    }
    return res.json({ message: 'Empleado reactivado correctamente', employee: updated });
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
});

export default router;

