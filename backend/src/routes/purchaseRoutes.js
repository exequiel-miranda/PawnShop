import { Router } from 'express';
import { Purchase } from '../models/Purchase.js';
import { Employee } from '../models/Employee.js';
import { Client } from '../models/Client.js';
import { getIsMongoConnected } from '../config/db.js';
import { fallbackStore } from '../services/fallbackStore.js';
import { uploadPurchaseDoc } from '../middlewares/uploadMiddleware.js';
import { uploadImageBuffer } from '../config/cloudinary.js';

const router = Router();

const normalizePurchaseData = async (data, files) => {
  // If files uploaded for document photos:
  const frontFile = files?.duiFrente?.[0] || files?.fotoDocumento?.[0] || files?.fotoDui?.[0] || (files?.buffer ? files : null);
  const backFile = files?.duiVuelto?.[0];

  const uploadPromises = [];

  if (frontFile && frontFile.buffer) {
    uploadPromises.push(
      uploadImageBuffer(frontFile.buffer, 'compras/documentos')
        .then((uploaded) => {
          data.duiFrente = uploaded.secure_url;
          data.fotoDocumento = uploaded.secure_url;
        })
        .catch((err) => {
          console.warn('Error subiendo DUI frente a Cloudinary:', err.message);
          data.duiFrente = `data:${frontFile.mimetype};base64,${frontFile.buffer.toString('base64')}`;
          data.fotoDocumento = data.duiFrente;
        })
    );
  }

  if (backFile && backFile.buffer) {
    uploadPromises.push(
      uploadImageBuffer(backFile.buffer, 'compras/documentos')
        .then((uploaded) => {
          data.duiVuelto = uploaded.secure_url;
        })
        .catch((err) => {
          console.warn('Error subiendo DUI reverso a Cloudinary:', err.message);
          data.duiVuelto = `data:${backFile.mimetype};base64,${backFile.buffer.toString('base64')}`;
        })
    );
  }

  if (uploadPromises.length > 0) {
    await Promise.all(uploadPromises);
  }

  if (!data.duiFrente && data.fotoDocumento) {
    data.duiFrente = data.fotoDocumento;
  }
  if (!data.fotoDocumento && data.duiFrente) {
    data.fotoDocumento = data.duiFrente;
  }

  // Coerce numbers
  if (data.idEmpleado !== undefined && data.idEmpleado !== '') {
    data.idEmpleado = Number(data.idEmpleado);
  }
  if (data.idCliente !== undefined && data.idCliente !== '' && data.idCliente !== null) {
    data.idCliente = Number(data.idCliente);
  } else {
    data.idCliente = null;
  }

  if (data.precioCompra !== undefined || data.precio !== undefined) {
    const precioVal = Number(data.precioCompra !== undefined && data.precioCompra !== '' ? data.precioCompra : (data.precio || 0));
    data.precio = isNaN(precioVal) ? 0 : precioVal;
    data.precioCompra = data.precio;
  }

  if (data.valorVenta !== undefined && data.valorVenta !== '' && data.valorVenta !== null) {
    const vv = Number(data.valorVenta);
    data.valorVenta = isNaN(vv) ? null : vv;
  } else {
    data.valorVenta = null;
  }

  // Prenda / Descripcion sync
  const descripcionVal = (data.descripcion || data.prenda || '').trim();
  data.descripcion = descripcionVal;
  data.prenda = descripcionVal;

  // Fecha compra
  if (!data.fechaCompra) {
    const now = new Date();
    data.fechaCompra = now.toISOString().slice(0, 10) + ' ' + now.toTimeString().slice(0, 8);
  }

  // Resolve nombreEmpleado if empty
  if (!data.nombreEmpleado && data.idEmpleado) {
    try {
      if (getIsMongoConnected()) {
        const emp = await Employee.findOne({ idEmpleado: data.idEmpleado }).lean();
        if (emp) data.nombreEmpleado = emp.nombreEmpleado;
      } else {
        const emp = fallbackStore.getEmployees().find(e => Number(e.idEmpleado) === Number(data.idEmpleado));
        if (emp) data.nombreEmpleado = emp.nombreEmpleado;
      }
    } catch (_) {}
  }

  // Resolve client data if empty and idCliente is provided
  if (data.idCliente) {
    try {
      let cli = null;
      if (getIsMongoConnected()) {
        cli = await Client.findOne({
          $or: [{ idCliente: Number(data.idCliente) || 0 }, { idCliente: data.idCliente }]
        }).lean();
      } else {
        cli = fallbackStore.getClientById(data.idCliente);
      }
      if (cli) {
        if (!data.nombreCliente) data.nombreCliente = cli.nombreCliente;
        if (!data.duiCliente) data.duiCliente = cli.duiCliente || '';
        if (!data.nitCliente) data.nitCliente = cli.nitCliente || '';
        if (!data.telefonoCliente) data.telefonoCliente = cli.telefonoCliente || '';
        if (!data.direccionCliente) data.direccionCliente = cli.direccionCliente || '';
        if (!data.fechaExpedicionDocCliente) data.fechaExpedicionDocCliente = cli.fechaExpedicionDocCliente || '';
        if (!data.duiFrente && cli.duiFrente) data.duiFrente = cli.duiFrente;
        if (!data.duiVuelto && cli.duiVuelto) data.duiVuelto = cli.duiVuelto;
        if (!data.fotoDocumento) data.fotoDocumento = data.duiFrente || cli.duiFrente || '';
      }
    } catch (_) {}
  }

  return data;
};

router.get('/', async (req, res) => {
  try {
    if (!getIsMongoConnected()) {
      return res.json(fallbackStore.getPurchases());
    }
    const purchases = await Purchase.find().sort({ idCompra: -1 }).lean();
    return res.json(purchases);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.post('/', uploadPurchaseDoc, async (req, res) => {
  try {
    const rawData = { ...req.body };
    const data = await normalizePurchaseData(rawData, req.files);

    if (!data.idCompra) {
      if (!getIsMongoConnected()) {
        const item = fallbackStore.createPurchase(data);
        if (!item.numeroRecibo) {
          item.numeroRecibo = `REC-${String(item.idCompra).padStart(5, '0')}`;
          fallbackStore.updatePurchase(item.idCompra, { numeroRecibo: item.numeroRecibo });
        }
        return res.status(201).json(item);
      }
      const maxPurchase = await Purchase.findOne().sort({ idCompra: -1 }).lean();
      data.idCompra = maxPurchase ? maxPurchase.idCompra + 1 : 1;
    }

    if (!data.numeroRecibo) {
      data.numeroRecibo = `REC-${String(data.idCompra).padStart(5, '0')}`;
    }

    data.activo = true;
    data.estado = 'Activo';

    if (!getIsMongoConnected()) {
      const item = fallbackStore.createPurchase(data);
      return res.status(201).json(item);
    }

    const created = await Purchase.create(data);
    return res.status(201).json(created);
  } catch (error) {
    console.error('Error al crear compra:', error);
    return res.status(500).json({ message: error.message });
  }
});

router.put('/:id', uploadPurchaseDoc, async (req, res) => {
  try {
    const { id } = req.params;
    const rawData = { ...req.body };
    const data = await normalizePurchaseData(rawData, req.files);

    if (!getIsMongoConnected()) {
      const updated = fallbackStore.updatePurchase(id, data);
      if (!updated) return res.status(404).json({ message: 'Compra no encontrada' });
      return res.json(updated);
    }

    const updated = await Purchase.findOneAndUpdate(
      { idCompra: Number(id) },
      data,
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Compra no encontrada' });
    }
    return res.json(updated);
  } catch (error) {
    console.error('Error al actualizar compra:', error);
    return res.status(500).json({ message: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!getIsMongoConnected()) {
      fallbackStore.deletePurchase(id);
      return res.json({ message: 'Compra desactivada correctamente (soft delete)' });
    }
    const updated = await Purchase.findOneAndUpdate(
      { idCompra: Number(id) },
      { activo: false, estado: 'Inactivo' },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Compra no encontrada' });
    }
    return res.json({ message: 'Compra desactivada correctamente (soft delete)', purchase: updated });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.patch('/:id/reactivar', async (req, res) => {
  try {
    const { id } = req.params;
    if (!getIsMongoConnected()) {
      const p = fallbackStore.reactivatePurchase(id);
      if (!p) return res.status(404).json({ message: 'Compra no encontrada' });
      return res.json({ message: 'Compra reactivada correctamente', purchase: p });
    }
    const updated = await Purchase.findOneAndUpdate(
      { idCompra: Number(id) },
      { activo: true, estado: 'Activo' },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Compra no encontrada' });
    }
    return res.json({ message: 'Compra reactivada correctamente', purchase: updated });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

export default router;
