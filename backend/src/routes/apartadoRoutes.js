import { Router } from 'express';
import { Apartado } from '../models/Apartado.js';
import { Employee } from '../models/Employee.js';
import { Client } from '../models/Client.js';
import { getIsMongoConnected } from '../config/db.js';
import { fallbackStore } from '../services/fallbackStore.js';

const router = Router();

// ─── Normalize & compute fields ────────────────────────────────────────────────
const normalizeData = async (data) => {
  if (data.idEmpleado !== undefined && data.idEmpleado !== '')
    data.idEmpleado = Number(data.idEmpleado);
  if (data.idCliente !== undefined && data.idCliente !== '' && data.idCliente !== null)
    data.idCliente = Number(data.idCliente);
  else data.idCliente = null;

  if (data.idOriginal !== undefined && data.idOriginal !== '' && data.idOriginal !== null)
    data.idOriginal = Number(data.idOriginal);
  else data.idOriginal = null;

  // Numeric fields
  const nums = ['precioVenta', 'saldoAnterior', 'saldoActual', 'cobroPorDesistir'];
  nums.forEach((f) => {
    if (data[f] !== undefined && data[f] !== '') data[f] = parseFloat(data[f]) || 0;
    else if (data[f] === undefined || data[f] === '') data[f] = 0;
  });

  // Abono field (optional, can be null)
  if (data.abono !== undefined && data.abono !== '' && data.abono !== null) {
    const parsedAbono = parseFloat(data.abono);
    data.abono = isNaN(parsedAbono) ? null : parsedAbono;
  } else {
    data.abono = null;
  }

  // Auto-compute saldoActual = (saldoAnterior || precioVenta) - abono
  const base = data.saldoAnterior || data.precioVenta || 0;
  data.saldoActual = Math.max(0, base - (data.abono || 0));

  // Set fechaApartado if missing
  if (!data.fechaApartado) {
    data.fechaApartado = new Date().toISOString().slice(0, 10);
  }

  // Handle estado & activo consistency
  if (data.estado !== undefined) {
    if (data.estado === 'Cancelado') {
      data.activo = false;
    } else if (data.activo === undefined) {
      data.activo = true;
    }
  }

  // Resolve employee name from DB if missing
  if (!data.nombreEmpleado && data.idEmpleado) {
    try {
      if (getIsMongoConnected()) {
        const emp = await Employee.findOne({ idEmpleado: data.idEmpleado }).lean();
        if (emp) data.nombreEmpleado = emp.nombreEmpleado;
      } else {
        const emp = (fallbackStore.getEmployees() || []).find(e => Number(e.idEmpleado) === Number(data.idEmpleado));
        if (emp) data.nombreEmpleado = emp.nombreEmpleado;
      }
    } catch (_) {}
  }

  // Resolve client info from DB if missing
  if (data.idCliente && (!data.nombreCliente || !data.telefonoCliente)) {
    try {
      if (getIsMongoConnected()) {
        const cli = await Client.findOne({ idCliente: data.idCliente }).lean();
        if (cli) {
          if (!data.nombreCliente) data.nombreCliente = cli.nombreCliente;
          if (!data.telefonoCliente) data.telefonoCliente = cli.telefonoCliente || '';
        }
      } else {
        const cli = (fallbackStore.getClients() || []).find(c => Number(c.idCliente) === Number(data.idCliente));
        if (cli) {
          if (!data.nombreCliente) data.nombreCliente = cli.nombreCliente;
          if (!data.telefonoCliente) data.telefonoCliente = cli.telefonoCliente || '';
        }
      }
    } catch (_) {}
  }

  return data;
};

// ─── GET ALL ─────────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    if (!getIsMongoConnected()) {
      return res.json(fallbackStore.getApartados());
    }
    const list = await Apartado.find().sort({ idApartado: -1 }).lean();
    return res.json(list);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// ─── GET BY ID ───────────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!getIsMongoConnected()) {
      const item = fallbackStore.getApartadoById(id);
      return item ? res.json(item) : res.status(404).json({ message: 'Apartado no encontrado' });
    }
    const item = await Apartado.findOne({ idApartado: Number(id) }).lean();
    return item ? res.json(item) : res.status(404).json({ message: 'Apartado no encontrado' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// ─── CREATE ──────────────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    let data = { ...req.body };
    data = await normalizeData(data);

    if (!getIsMongoConnected()) {
      const created = fallbackStore.createApartado(data);
      return res.status(201).json(created);
    }

    // Auto-increment ID
    const last = await Apartado.findOne().sort({ idApartado: -1 }).lean();
    data.idApartado = (last?.idApartado || 0) + 1;

    // Auto-generate receipt number
    if (!data.numeroRecibo) {
      data.numeroRecibo = `APT-${String(data.idApartado).padStart(4, '0')}`;
    }

    const item = await Apartado.create(data);
    return res.status(201).json(item);
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

// ─── UPDATE ──────────────────────────────────────────────────────────────────
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let data = { ...req.body };
    data = await normalizeData(data);

    if (!getIsMongoConnected()) {
      const updated = fallbackStore.updateApartado(id, data);
      return updated ? res.json(updated) : res.status(404).json({ message: 'No encontrado' });
    }

    const item = await Apartado.findOneAndUpdate(
      { idApartado: Number(id) },
      { $set: data },
      { new: true }
    ).lean();

    return item ? res.json(item) : res.status(404).json({ message: 'No encontrado' });
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

// ─── REGISTRAR ABONO (Crea nuevo registro correlativo vinculado a la reserva original) ───
const handleRegistrarAbono = async (req, res) => {
  try {
    const { id } = req.params;
    const { abono, fechaAbono, idEmpleado, nombreEmpleado, notas } = req.body;
    const nuevoAbono = parseFloat(abono) || 0;

    if (nuevoAbono <= 0) {
      return res.status(400).json({ message: 'El monto de abono debe ser mayor a 0.' });
    }

    if (!getIsMongoConnected()) {
      const existing = fallbackStore.getApartadoById(id);
      if (!existing) return res.status(404).json({ message: 'Reserva no encontrada' });

      // ID de la reserva raíz original
      const originalId = existing.idOriginal || existing.idApartado;

      // Calcular nuevo saldo
      const saldoAnterior = existing.saldoActual !== undefined
        ? Number(existing.saldoActual)
        : Math.max(0, (Number(existing.precioVenta) || 0) - (Number(existing.abono) || 0));
      const saldoActual = Math.max(0, saldoAnterior - nuevoAbono);
      const estado = saldoActual <= 0 ? 'Pagado' : 'Activo';

      // Marcar registro previo como 'Abonado'
      fallbackStore.updateApartado(id, { estado: 'Abonado' });

      // Crear nuevo registro con nuevo correlativo
      const newRecord = fallbackStore.createApartado({
        idOriginal: originalId,
        idCliente: existing.idCliente,
        nombreCliente: existing.nombreCliente,
        telefonoCliente: existing.telefonoCliente,
        descripcionProducto: existing.descripcionProducto,
        marca: existing.marca,
        precioVenta: existing.precioVenta,
        saldoAnterior,
        abono: nuevoAbono,
        saldoActual,
        cobroPorDesistir: existing.cobroPorDesistir || 5,
        fechaApartado: fechaAbono || new Date().toISOString().slice(0, 10),
        fechaVencimientoReserva: existing.fechaVencimientoReserva,
        idEmpleado: idEmpleado || existing.idEmpleado || 1,
        nombreEmpleado: nombreEmpleado || existing.nombreEmpleado || 'Administrador',
        notas: notas || `Abono de $${nuevoAbono.toFixed(2)} a reserva #${originalId}`,
        estado,
        activo: true
      });

      return res.status(201).json(newRecord);
    }

    const existing = await Apartado.findOne({ idApartado: Number(id) }).lean();
    if (!existing) return res.status(404).json({ message: 'Reserva no encontrada' });

    // Determinar el idOriginal raíz
    const originalId = existing.idOriginal || existing.idApartado;

    // Calcular saldos del nuevo registro correlativo
    const saldoAnterior = existing.saldoActual !== undefined
      ? Number(existing.saldoActual)
      : Math.max(0, (Number(existing.precioVenta) || 0) - (Number(existing.abono) || 0));
    const saldoActual = Math.max(0, saldoAnterior - nuevoAbono);
    const estado = saldoActual <= 0 ? 'Pagado' : 'Activo';

    // 1. Marcar el registro previo como 'Abonado' (histórico superado)
    await Apartado.updateOne(
      { idApartado: Number(id) },
      { $set: { estado: 'Abonado' } }
    );

    // 2. Obtener siguiente idApartado correlativo
    const last = await Apartado.findOne().sort({ idApartado: -1 }).lean();
    const newId = (last?.idApartado || 0) + 1;
    const numeroRecibo = `APT-${String(newId).padStart(4, '0')}`;

    // 3. Crear el nuevo registro con nuevo correlativo y señalar el original
    const newRecord = await Apartado.create({
      idApartado: newId,
      idOriginal: originalId,
      numeroRecibo,
      idCliente: existing.idCliente,
      nombreCliente: existing.nombreCliente,
      telefonoCliente: existing.telefonoCliente,
      descripcionProducto: existing.descripcionProducto,
      marca: existing.marca,
      precioVenta: existing.precioVenta,
      saldoAnterior,
      abono: nuevoAbono,
      saldoActual,
      cobroPorDesistir: existing.cobroPorDesistir || 5,
      fechaApartado: fechaAbono || new Date().toISOString().slice(0, 10),
      fechaVencimientoReserva: existing.fechaVencimientoReserva,
      idEmpleado: idEmpleado || existing.idEmpleado || 1,
      nombreEmpleado: nombreEmpleado || existing.nombreEmpleado || 'Administrador',
      notas: notas || `Abono de $${nuevoAbono.toFixed(2)} a reserva #${originalId}`,
      estado,
      activo: true
    });

    return res.status(201).json(newRecord);
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
};

router.patch('/:id/abono', handleRegistrarAbono);
router.post('/:id/abono', handleRegistrarAbono);

// ─── DELETE (soft) ───────────────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!getIsMongoConnected()) {
      const ok = fallbackStore.deleteApartado(id);
      return ok ? res.json({ message: 'Eliminado' }) : res.status(404).json({ message: 'No encontrado' });
    }
    const item = await Apartado.findOneAndUpdate(
      { idApartado: Number(id) },
      { $set: { activo: false, estado: 'Cancelado' } },
      { new: true }
    ).lean();
    return item ? res.json({ message: 'Cancelado' }) : res.status(404).json({ message: 'No encontrado' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

export default router;
