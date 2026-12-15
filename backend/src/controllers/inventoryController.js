import mongoose from 'mongoose';
import { InventoryItem } from '../models/InventoryItem.js';
import { Contract } from '../models/Contract.js';
import { Client } from '../models/Client.js';
import { AuditLog } from '../models/AuditLog.js';
import { friendlyError } from '../utils/errorHandler.js';
import {
  formatContractCorrelative,
  indexToAlphaSuffix,
  normalizePrendasPayload
} from '../utils/prendaParser.js';

const getTodayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const nextInventoryId = async (offset = 0) => {
  const last = await InventoryItem.findOne().sort({ idInventario: -1 }).select('idInventario').lean();
  let candidate = (Number(last?.idInventario) || 0) + 1 + offset;
  while (await InventoryItem.exists({ idInventario: candidate })) {
    candidate++;
  }
  return candidate;
};

const generateUniqueManualCode = async () => {
  const existing = await InventoryItem.find({
    codigoArticulo: { $regex: /^M\d+$/i }
  }).select('codigoArticulo').lean();

  let maxNum = 0;
  for (const doc of existing) {
    const m = String(doc.codigoArticulo || '').match(/^M(\d+)$/i);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }

  let candidate = maxNum + 1;
  let code = `M${candidate}`;
  while (await InventoryItem.exists({ codigoArticulo: code })) {
    candidate++;
    code = `M${candidate}`;
  }
  return code;
};

const generateUniqueContractItemCode = async (baseCorrelative, index) => {
  const baseCode = `${baseCorrelative}-${indexToAlphaSuffix(index)}`;
  if (!(await InventoryItem.exists({ codigoArticulo: baseCode }))) {
    return baseCode;
  }
  let extra = 2;
  while (await InventoryItem.exists({ codigoArticulo: `${baseCode}-${extra}` })) {
    extra++;
  }
  return `${baseCode}-${extra}`;
};

const writeAudit = async ({ action, entity = 'InventoryItem', targetId = null, targetAlias = '', user = {}, detail = '' }) => {
  try {
    await AuditLog.create({
      action,
      entity,
      targetId: targetId != null ? Number(targetId) : null,
      targetAlias: String(targetAlias || ''),
      performedById: user?.idEmpleado != null ? Number(user.idEmpleado) : null,
      performedByAlias: String(user?.alias || user?.nombreEmpleado || ''),
      status: 'success',
      detail
    });
  } catch (err) {
    console.warn('No se pudo registrar AuditLog:', err.message);
  }
};

// ─── GET /api/inventario ──────────────────────────────────────────────────────
export const getInventory = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 25,
      search = '',
      estado = '',
      origen = '',
      startDate = '',
      endDate = ''
    } = req.query;

    const numPage = Math.max(1, parseInt(page, 10) || 1);
    const numLimit = Math.max(1, parseInt(limit, 10) || 25);
    const skip = (numPage - 1) * numLimit;

    const baseConditions = [];

    if (search && search.trim()) {
      const term = search.trim();
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const isNum = !isNaN(term) && !isNaN(parseFloat(term));
      const orConds = [
        { codigoArticulo: { $regex: escaped, $options: 'i' } },
        { descripcion: { $regex: escaped, $options: 'i' } },
        { nombreCliente: { $regex: escaped, $options: 'i' } }
      ];
      if (isNum) {
        orConds.push({ idContrato: Number(term) });
        orConds.push({ idOriginalContrato: Number(term) });
        orConds.push({ idInventario: Number(term) });
      }
      baseConditions.push({ $or: orConds });
    }

    if (origen === 'contrato' || origen === 'manual') {
      baseConditions.push({ origen });
    }

    if (startDate && endDate) {
      baseConditions.push({
        fechaTraslado: { $gte: startDate, $lte: `${endDate} 23:59:59` }
      });
    }

    if (estado === 'Inactivo' || estado === 'inactivos') {
      baseConditions.push({ $or: [{ estado: 'Inactivo' }, { activo: false }] });
    } else if (estado === 'Disponible' || estado === 'Vendido') {
      baseConditions.push({ estado, activo: { $ne: false } });
    } else if (estado !== 'Todos_Con_Inactivos') {
      baseConditions.push({ estado: { $ne: 'Inactivo' }, activo: { $ne: false } });
    }

    const query = baseConditions.length > 0 ? { $and: baseConditions } : {};

    const [
      total,
      items,
      countDisponibles,
      countVendidas,
      countInactivos,
      summaryAgg
    ] = await Promise.all([
      InventoryItem.countDocuments(query),
      InventoryItem.find(query).sort({ idInventario: -1 }).skip(skip).limit(numLimit).lean(),
      InventoryItem.countDocuments({ estado: 'Disponible', activo: { $ne: false } }),
      InventoryItem.countDocuments({ estado: 'Vendido', activo: { $ne: false } }),
      InventoryItem.countDocuments({ $or: [{ estado: 'Inactivo' }, { activo: false }] }),
      InventoryItem.aggregate([
        { $match: { activo: { $ne: false }, estado: { $ne: 'Inactivo' } } },
        {
          $group: {
            _id: null,
            costoDisponible: {
              $sum: { $cond: [{ $eq: ['$estado', 'Disponible'] }, { $ifNull: ['$costo', 0] }, 0] }
            },
            costoVendido: {
              $sum: { $cond: [{ $eq: ['$estado', 'Vendido'] }, { $ifNull: ['$costo', 0] }, 0] }
            }
          }
        }
      ])
    ]);

    const totalPages = Math.ceil(total / numLimit) || 1;
    const startRange = total === 0 ? 0 : skip + 1;
    const endRange = Math.min(skip + numLimit, total);

    return res.json({
      data: items,
      pagination: {
        total,
        page: numPage,
        limit: numLimit,
        totalPages,
        hasNextPage: numPage < totalPages,
        hasPrevPage: numPage > 1,
        startRange,
        endRange
      },
      counts: {
        disponibles: countDisponibles,
        vendidas: countVendidas,
        inactivos: countInactivos,
        todos: countDisponibles + countVendidas
      },
      summary: {
        total: countDisponibles + countVendidas,
        disponibles: countDisponibles,
        vendidas: countVendidas,
        costoTotalDisponible: Number((summaryAgg[0]?.costoDisponible || 0).toFixed(2)),
        costoTotalVendido: Number((summaryAgg[0]?.costoVendido || 0).toFixed(2))
      }
    });
  } catch (error) {
    console.error('Error al obtener inventario:', error);
    return res.status(500).json({ message: friendlyError(error) });
  }
};

// ─── POST /api/inventario (Manual item) ───────────────────────────────────────
export const createManualInventoryItem = async (req, res) => {
  try {
    const {
      codigoArticulo: rawCodigo = '',
      descripcion = '',
      costo = 0,
      fechaTraslado = '',
      notas = '',
      usuario = {}
    } = req.body;

    const cleanDesc = String(descripcion || '').trim();
    if (!cleanDesc) {
      return res.status(400).json({ message: 'La descripción del producto es obligatoria.' });
    }

    const numericCost = Math.max(0, Number(costo) || 0);
    const cleanDate = String(fechaTraslado || '').trim() || getTodayStr();
    const idInventario = await nextInventoryId();

    const customCode = String(rawCodigo || '').trim();
    let codigoArticulo;
    if (customCode) {
      const duplicate = await InventoryItem.exists({ codigoArticulo: customCode });
      if (duplicate) {
        return res.status(409).json({
          message: `Ya existe una prenda en inventario con el código "${customCode}".`
        });
      }
      codigoArticulo = customCode;
    } else {
      codigoArticulo = await generateUniqueManualCode();
    }

    const created = await InventoryItem.create({
      idInventario,
      codigoArticulo,
      origen: 'manual',
      idContrato: null,
      idOriginalContrato: null,
      idPrenda: null,
      idCliente: null,
      nombreCliente: '',
      descripcion: cleanDesc,
      costo: numericCost,
      fechaTraslado: cleanDate,
      fechaVenta: null,
      estado: 'Disponible',
      activo: true,
      trasladadoPorId: usuario?.idEmpleado != null ? Number(usuario.idEmpleado) : null,
      trasladadoPorNombre: String(usuario?.nombreEmpleado || usuario?.alias || ''),
      notas: String(notas || '').trim()
    });

    await writeAudit({
      action: 'CREAR_PRENDA_MANUAL_INVENTARIO',
      targetId: created.idInventario,
      targetAlias: created.codigoArticulo,
      user: usuario,
      detail: `Registro manual en inventario: ${created.codigoArticulo} - ${created.descripcion}`
    });

    return res.status(201).json(created);
  } catch (error) {
    console.error('Error al crear prenda manual:', error);
    return res.status(500).json({ message: friendlyError(error) });
  }
};

// ─── POST /api/inventario/trasladar ───────────────────────────────────────────
export const transferFromContract = async (req, res) => {
  const createdIds = [];
  let session = null;

  try {
    const {
      idContrato,
      items = null,
      fechaTraslado = '',
      notas = '',
      usuario = {}
    } = req.body;

    if (!idContrato) {
      return res.status(400).json({ message: 'El ID del contrato es obligatorio.' });
    }

    const contract = await Contract.findOne({ idContrato: Number(idContrato) });
    if (!contract) {
      return res.status(404).json({ message: 'Contrato no encontrado.' });
    }
    if (contract.activo === false || contract.estado === 'Inactivo') {
      return res.status(400).json({ message: 'No se pueden trasladar prendas de un contrato inactivo.' });
    }
    if (['Cancelado', 'Renovado', 'Liquidado', 'Vendido', 'Anulado'].includes(contract.estado)) {
      return res.status(400).json({ message: `El contrato se encuentra en estado "${contract.estado}" y no puede trasladarse.` });
    }

    // Ensure contract has structured prendas (without losing original prenda string backup)
    if (!Array.isArray(contract.prendas) || contract.prendas.length === 0) {
      const normalized = normalizePrendasPayload(null, contract.prenda);
      if (!contract.prendaOriginalRespaldo) {
        contract.prendaOriginalRespaldo = contract.prenda || '';
      }
      contract.prendas = normalized.prendas;
    }

    if (!contract.prendas || contract.prendas.length === 0) {
      return res.status(400).json({ message: 'Este contrato no tiene prendas registradas para trasladar.' });
    }

    // Determine which prendas to transfer
    const requestedMap = new Map();
    if (Array.isArray(items) && items.length > 0) {
      for (const it of items) {
        if (it?.idPrenda) {
          requestedMap.set(String(it.idPrenda), Number(it.costo) || 0);
        }
      }
    }

    const prendasToTransfer = contract.prendas.filter((p) => {
      if (p.trasladadaAInventario) return false;
      if (requestedMap.size > 0) return requestedMap.has(String(p.idPrenda));
      return true;
    });

    if (prendasToTransfer.length === 0) {
      return res.status(400).json({
        message: 'Las prendas seleccionadas ya fueron trasladadas al inventario o no hay prendas pendientes.'
      });
    }

    // Double-check against active InventoryItem collection so no prenda can ever be duplicated
    const existingActive = await InventoryItem.find({
      idContrato: contract.idContrato,
      idPrenda: { $in: prendasToTransfer.map((p) => String(p.idPrenda)) },
      activo: true
    }).lean();

    if (existingActive.length > 0) {
      return res.status(409).json({
        message: `La prenda "${existingActive[0].descripcion}" ya se encuentra registrada en inventario (${existingActive[0].codigoArticulo}).`
      });
    }

    const cleanDate = String(fechaTraslado || '').trim() || getTodayStr();
    const baseCorrelative = formatContractCorrelative(contract.idOriginal || contract.idContrato);

    let clientFullName = String(contract.nombreCliente || '').trim();
    if ((!clientFullName || /^\d+$/.test(clientFullName)) && contract.idCliente != null) {
      const cli = await Client.findOne({ idCliente: Number(contract.idCliente) })
        .select('nombreCliente')
        .lean();
      if (cli?.nombreCliente) {
        clientFullName = String(cli.nombreCliente).trim();
      }
    }

    const isTxUnsupported = (err) =>
      err?.code === 20 ||
      err?.codeName === 'IllegalOperation' ||
      /Transaction numbers are only allowed on a replica set member or mongos/i.test(String(err?.message || ''));

    const executeTransfer = async (useTx) => {
      const localCreatedIds = [];
      const localCreatedItems = [];
      let txSession = null;

      if (useTx) {
        txSession = await mongoose.startSession();
        txSession.startTransaction();
      }

      try {
        for (let i = 0; i < prendasToTransfer.length; i++) {
          const prendaSub = prendasToTransfer[i];
          const ordenIdx = Math.max(0, (Number(prendaSub.orden) || (contract.prendas.indexOf(prendaSub) + 1)) - 1);
          const idInventario = await nextInventoryId(i);
          const codigoArticulo = await generateUniqueContractItemCode(baseCorrelative, ordenIdx);
          const itemCosto = requestedMap.has(String(prendaSub.idPrenda))
            ? Math.max(0, requestedMap.get(String(prendaSub.idPrenda)))
            : 0;

          const docPayload = {
            idInventario,
            codigoArticulo,
            origen: 'contrato',
            idContrato: contract.idContrato,
            idOriginalContrato: contract.idOriginal || contract.idContrato,
            idPrenda: String(prendaSub.idPrenda),
            idCliente: contract.idCliente,
            nombreCliente: clientFullName,
            descripcion: String(prendaSub.descripcion || '').trim(),
            costo: itemCosto,
            fechaTraslado: cleanDate,
            fechaVenta: null,
            estado: 'Disponible',
            activo: true,
            trasladadoPorId: usuario?.idEmpleado != null ? Number(usuario.idEmpleado) : null,
            trasladadoPorNombre: String(usuario?.nombreEmpleado || usuario?.alias || ''),
            notas: String(notas || '').trim()
          };

          let created;
          if (useTx && txSession) {
            const [cDoc] = await InventoryItem.create([docPayload], { session: txSession });
            created = cDoc;
          } else {
            created = await InventoryItem.create(docPayload);
          }

          localCreatedIds.push(created._id);
          localCreatedItems.push(created);

          prendaSub.trasladadaAInventario = true;
          prendaSub.idInventario = created.idInventario;
          prendaSub.codigoArticulo = created.codigoArticulo;
          prendaSub.fechaTraslado = cleanDate;
        }

        if (useTx && txSession) {
          await contract.save({ session: txSession });
          await txSession.commitTransaction();
        } else {
          await contract.save();
        }

        return localCreatedItems;
      } catch (innerErr) {
        if (useTx && txSession) {
          try { await txSession.abortTransaction(); } catch (_) {}
        } else if (localCreatedIds.length > 0) {
          // Standalone rollback to prevent partial inventory rows
          try { await InventoryItem.deleteMany({ _id: { $in: localCreatedIds } }); } catch (_) {}
        }
        throw innerErr;
      } finally {
        if (txSession) {
          try { await txSession.endSession(); } catch (_) {}
        }
      }
    };

    let createdItems;
    try {
      createdItems = await executeTransfer(true);
    } catch (txErr) {
      if (isTxUnsupported(txErr)) {
        createdItems = await executeTransfer(false);
      } else {
        throw txErr;
      }
    }

    await writeAudit({
      action: 'TRASLADO_INVENTARIO',
      entity: 'Contract',
      targetId: contract.idContrato,
      targetAlias: baseCorrelative,
      user: usuario,
      detail: `Traslado de ${createdItems.length} prenda(s) del contrato #${contract.idContrato} (${createdItems.map((x) => x.codigoArticulo).join(', ')})`
    });

    return res.status(201).json({
      message: `Se trasladaron ${createdItems.length} prenda(s) al inventario.`,
      items: createdItems,
      contract
    });
  } catch (error) {
    console.error('Error al trasladar prendas a inventario:', error);
    return res.status(500).json({ message: friendlyError(error) });
  }
};

// ─── PUT /api/inventario/:id ──────────────────────────────────────────────────
export const updateInventoryItem = async (req, res) => {
  try {
    const idParam = Number(req.params.id);
    const item = await InventoryItem.findOne({ idInventario: idParam });
    if (!item) {
      return res.status(404).json({ message: 'Prenda de inventario no encontrada.' });
    }

    const { codigoArticulo, descripcion, costo, fechaTraslado, fechaVenta, notas } = req.body;
    if (codigoArticulo !== undefined) {
      const cleanCode = String(codigoArticulo).trim();
      if (!cleanCode) {
        return res.status(400).json({ message: 'El código del artículo no puede estar vacío.' });
      }
      if (cleanCode !== item.codigoArticulo) {
        const duplicate = await InventoryItem.exists({
          codigoArticulo: cleanCode,
          idInventario: { $ne: item.idInventario }
        });
        if (duplicate) {
          return res.status(409).json({
            message: `Ya existe una prenda en inventario con el código "${cleanCode}".`
          });
        }
        item.codigoArticulo = cleanCode;
      }
    }
    if (descripcion !== undefined) {
      const clean = String(descripcion).trim();
      if (!clean) return res.status(400).json({ message: 'La descripción no puede estar vacía.' });
      item.descripcion = clean;
    }
    if (costo !== undefined) {
      item.costo = Math.max(0, Number(costo) || 0);
    }
    if (fechaTraslado !== undefined && String(fechaTraslado).trim()) {
      item.fechaTraslado = String(fechaTraslado).trim();
    }
    if (fechaVenta !== undefined) {
      const cleanVenta = fechaVenta ? String(fechaVenta).trim() : null;
      item.fechaVenta = cleanVenta;
      if (item.activo !== false) {
        item.estado = cleanVenta ? 'Vendido' : 'Disponible';
      }
    }
    if (notas !== undefined) {
      item.notas = String(notas || '').trim();
    }

    await item.save();
    return res.json(item);
  } catch (error) {
    console.error('Error al actualizar prenda:', error);
    return res.status(500).json({ message: friendlyError(error) });
  }
};

// ─── PATCH /api/inventario/:id/vender ─────────────────────────────────────────
export const markInventoryItemSold = async (req, res) => {
  try {
    const idParam = Number(req.params.id);
    const item = await InventoryItem.findOne({ idInventario: idParam });
    if (!item) {
      return res.status(404).json({ message: 'Prenda de inventario no encontrada.' });
    }
    if (item.activo === false || item.estado === 'Inactivo') {
      return res.status(400).json({ message: 'No se puede vender una prenda inactiva.' });
    }

    const { fechaVenta = '', usuario = {} } = req.body || {};
    const cleanVenta = String(fechaVenta || '').trim() || getTodayStr();
    item.fechaVenta = cleanVenta;
    item.estado = 'Vendido';
    await item.save();

    await writeAudit({
      action: 'VENTA_PRENDA_INVENTARIO',
      targetId: item.idInventario,
      targetAlias: item.codigoArticulo,
      user: usuario,
      detail: `Prenda vendida (${item.codigoArticulo}): ${item.descripcion} el ${cleanVenta}`
    });

    return res.json(item);
  } catch (error) {
    console.error('Error al registrar venta de prenda:', error);
    return res.status(500).json({ message: friendlyError(error) });
  }
};

// ─── PATCH /api/inventario/:id/disponible ─────────────────────────────────────
export const markInventoryItemAvailable = async (req, res) => {
  try {
    const idParam = Number(req.params.id);
    const item = await InventoryItem.findOne({ idInventario: idParam });
    if (!item) {
      return res.status(404).json({ message: 'Prenda de inventario no encontrada.' });
    }

    item.fechaVenta = null;
    item.estado = 'Disponible';
    item.activo = true;
    await item.save();
    return res.json(item);
  } catch (error) {
    console.error('Error al marcar disponible:', error);
    return res.status(500).json({ message: friendlyError(error) });
  }
};

// ─── DELETE /api/inventario/:id ───────────────────────────────────────────────
export const deleteInventoryItem = async (req, res) => {
  try {
    const idParam = Number(req.params.id);
    const item = await InventoryItem.findOne({ idInventario: idParam });
    if (!item) {
      return res.status(404).json({ message: 'Prenda de inventario no encontrada.' });
    }

    item.activo = false;
    item.estado = 'Inactivo';
    await item.save();
    return res.json({ message: 'Prenda desactivada del inventario.', item });
  } catch (error) {
    console.error('Error al desactivar prenda:', error);
    return res.status(500).json({ message: friendlyError(error) });
  }
};

// ─── PATCH /api/inventario/:id/reactivar ──────────────────────────────────────
export const reactivateInventoryItem = async (req, res) => {
  try {
    const idParam = Number(req.params.id);
    const item = await InventoryItem.findOne({ idInventario: idParam });
    if (!item) {
      return res.status(404).json({ message: 'Prenda de inventario no encontrada.' });
    }

    item.activo = true;
    item.estado = item.fechaVenta ? 'Vendido' : 'Disponible';
    await item.save();
    return res.json({ message: 'Prenda reactivada.', item });
  } catch (error) {
    console.error('Error al reactivar prenda:', error);
    return res.status(500).json({ message: friendlyError(error) });
  }
};
