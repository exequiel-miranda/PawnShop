import { Router } from 'express';
import { Client } from '../models/Client.js';
import { getIsMongoConnected } from '../config/db.js';
import { fallbackStore } from '../services/fallbackStore.js';
import { uploadDuiImages } from '../middlewares/uploadMiddleware.js';
import { uploadImageBuffer, isCloudinaryConfigured } from '../config/cloudinary.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carpeta donde se guardan los DUI localmente (usa PAWNSHOP_DUI_DIR en Electron empaquetado para evitar escribir en Program Files)
const DUI_FOLDER = process.env.PAWNSHOP_DUI_DIR || path.resolve(__dirname, '../../../frontend/public/dui');
if (!fs.existsSync(DUI_FOLDER)) {
  fs.mkdirSync(DUI_FOLDER, { recursive: true });
}

/**
 * Procesa la imagen del DUI:
 * 1. La guarda en la carpeta local frontend/public/dui/
 * 2. Si Cloudinary está configurado, la sube para disponibilidad en la nube y producción (Electron)
 * 3. Retorna la URL de Cloudinary o el nombre de archivo local como fallback
 */
async function processDuiFile(file) {
  if (!file || !file.buffer) return null;

  const ext = path.extname(file.originalname || '.jpg') || '.jpg';
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;

  // 1. Guardar copia local en frontend/public/dui
  try {
    fs.writeFileSync(path.join(DUI_FOLDER, filename), file.buffer);
  } catch (err) {
    console.warn('No se pudo guardar copia local del DUI:', err.message);
  }

  // 2. Subir a Cloudinary si está disponible
  if (isCloudinaryConfigured()) {
    try {
      const result = await uploadImageBuffer(file.buffer, 'clientes/dui');
      if (result && result.secure_url) {
        return result.secure_url;
      }
    } catch (err) {
      console.warn('Error al subir imagen DUI a Cloudinary, usando archivo local:', err.message);
    }
  }

  return filename;
}

const router = Router();

// Helper to check if param is a valid numeric ID or 24-hex ObjectId
function isValidClientIdParam(id) {
  if (!id || id === 'undefined' || id === 'null') return false;
  const num = Number(id);
  if (!isNaN(num) && String(id).trim() !== '') return true;
  if (typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id.trim())) return true;
  return false;
}

// Helper to find client by idCliente or _id safely without casting errors
function buildClientIdQuery(id) {
  const num = Number(id);
  const conditions = [];

  if (!isNaN(num) && String(id).trim() !== '') {
    conditions.push({ idCliente: num });
  }

  if (typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id.trim())) {
    conditions.push({ _id: id.trim() });
  }

  if (conditions.length === 0) {
    return { idCliente: -1 };
  }
  if (conditions.length === 1) {
    return conditions[0];
  }
  return { $or: conditions };
}

router.get('/', async (req, res) => {
  try {
    const {
      page,
      limit,
      search = '',
      status = 'activos'
    } = req.query;

    const isPaginated = page !== undefined || limit !== undefined;

    // Si no se solicitan parámetros de paginación, devolver lista completa (para selectors/dropdowns)
    if (!isPaginated) {
      if (!getIsMongoConnected()) {
        return res.json(fallbackStore.getClients());
      }
      const clients = await Client.find().sort({ idCliente: -1 }).lean();
      return res.json(clients);
    }

    const numPage = Math.max(1, parseInt(page, 10) || 1);
    const numLimit = Math.max(1, parseInt(limit, 10) || 25);
    const skip = (numPage - 1) * numLimit;

    if (!getIsMongoConnected()) {
      return res.json(
        fallbackStore.getClientsPaginated({
          page: numPage,
          limit: numLimit,
          search,
          status
        })
      );
    }

    // Construir query de MongoDB
    const query = {};

    // 1. Filtro por estado
    let statusFilterCondition = null;
    if (status === 'activos') {
      statusFilterCondition = { activo: { $ne: false }, estado: { $ne: 'Inactivo' } };
    } else if (status === 'inactivos') {
      statusFilterCondition = { $or: [{ activo: false }, { estado: 'Inactivo' }] };
    } else if (status === 'lista-negra') {
      statusFilterCondition = { listaNegra: true };
    }

    // 2. Filtro de búsqueda
    let searchCondition = null;
    if (search && String(search).trim()) {
      const term = String(search).trim();
      const isNum = !isNaN(term) && !isNaN(parseFloat(term));
      const searchOr = [
        { nombreCliente: { $regex: term, $options: 'i' } },
        { duiCliente: { $regex: term, $options: 'i' } },
        { nitCliente: { $regex: term, $options: 'i' } },
        { telefonoCliente: { $regex: term, $options: 'i' } },
        { emailCliente: { $regex: term, $options: 'i' } }
      ];
      if (isNum) {
        searchOr.push({ idCliente: Number(term) });
      }
      searchCondition = { $or: searchOr };
    }

    // Combinar condiciones
    const andClauses = [];
    if (statusFilterCondition) andClauses.push(statusFilterCondition);
    if (searchCondition) andClauses.push(searchCondition);

    if (andClauses.length === 1) {
      Object.assign(query, andClauses[0]);
    } else if (andClauses.length > 1) {
      query.$and = andClauses;
    }

    // Ejecutar conteos y consulta paginada en paralelo
    const [
      total,
      clients,
      countActivos,
      countInactivos,
      countListaNegra,
      countActiveListaNegra,
      countTodos
    ] = await Promise.all([
      Client.countDocuments(query),
      Client.find(query)
        .sort({ idCliente: -1 })
        .skip(skip)
        .limit(numLimit)
        .lean(),
      Client.countDocuments({ activo: { $ne: false }, estado: { $ne: 'Inactivo' } }),
      Client.countDocuments({ $or: [{ activo: false }, { estado: 'Inactivo' }] }),
      Client.countDocuments({ listaNegra: true }),
      Client.countDocuments({ listaNegra: true, activo: { $ne: false }, estado: { $ne: 'Inactivo' } }),
      Client.countDocuments({})
    ]);

    const totalPages = Math.ceil(total / numLimit) || 1;
    const startRange = total === 0 ? 0 : skip + 1;
    const endRange = Math.min(skip + numLimit, total);

    return res.json({
      data: clients,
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
        activos: countActivos,
        inactivos: countInactivos,
        listaNegra: countListaNegra,
        activeListaNegra: countActiveListaNegra,
        todos: countTodos
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

// Depuración de clientes en lista negra: conteo previo
router.get('/depurar-lista-negra/count', async (req, res) => {
  try {
    if (!getIsMongoConnected()) {
      const clients = fallbackStore.getClients();
      const activeBlacklist = clients.filter(c => c.listaNegra && c.activo !== false && c.estado !== 'Inactivo');
      return res.json({
        totalBlacklisted: clients.filter(c => c.listaNegra).length,
        activeBlacklisted: activeBlacklist.length
      });
    }

    const totalBlacklisted = await Client.countDocuments({ listaNegra: true });
    const activeBlacklisted = await Client.countDocuments({
      listaNegra: true,
      $or: [{ activo: true }, { estado: { $ne: 'Inactivo' } }]
    });

    return res.json({ totalBlacklisted, activeBlacklisted });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

// Depuración masiva: desactivar todos los clientes que están en lista negra
router.post('/depurar-lista-negra', async (req, res) => {
  try {
    if (!getIsMongoConnected()) {
      const deactivatedCount = fallbackStore.depurarListaNegra();
      return res.json({
        message: `Depuración completada. Se desactivaron ${deactivatedCount} cliente(s) en lista negra.`,
        deactivatedCount
      });
    }

    const filter = {
      listaNegra: true,
      $or: [{ activo: true }, { estado: { $ne: 'Inactivo' } }]
    };

    const countToDeactivate = await Client.countDocuments(filter);
    if (countToDeactivate === 0) {
      return res.json({
        message: 'No hay clientes activos en la lista negra para depurar.',
        deactivatedCount: 0
      });
    }

    const result = await Client.updateMany(filter, {
      $set: {
        activo: false,
        estado: 'Inactivo'
      }
    });

    return res.json({
      message: `Depuración completada. Se desactivaron ${result.modifiedCount} cliente(s) en lista negra.`,
      deactivatedCount: result.modifiedCount
    });
  } catch (error) {
    console.error('Error al depurar clientes en lista negra:', error);
    return res.status(500).json({ message: error.message || 'Error al depurar clientes en lista negra' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidClientIdParam(id)) {
      return res.status(400).json({ message: 'Identificador de cliente no válido' });
    }
    if (!getIsMongoConnected()) {
      const cli = fallbackStore.getClientById(id);
      return cli ? res.json(cli) : res.status(404).json({ message: 'Cliente no encontrado' });
    }
    const client = await Client.findOne(buildClientIdQuery(id)).lean();
    return client ? res.json(client) : res.status(404).json({ message: 'Cliente no encontrado' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.post('/', uploadDuiImages, async (req, res) => {
  try {
    const data = { ...req.body };

    // Format types from multipart/form-data
    if (data.generoCliente !== undefined) {
      data.generoCliente = data.generoCliente === 'true' || data.generoCliente === true;
    }
    if (data.edadCliente !== undefined) {
      data.edadCliente = Number(data.edadCliente) || 0;
    }
    if (data.idCliente) {
      data.idCliente = Number(data.idCliente);
    }
    if (data.listaNegra !== undefined) {
      data.listaNegra = data.listaNegra === 'true' || data.listaNegra === true;
      if (data.listaNegra && !data.fechaListaNegra) {
        data.fechaListaNegra = new Date().toISOString().slice(0, 10);
      }
    }
    if (data.motivoListaNegra !== undefined) {
      data.motivoListaNegra = String(data.motivoListaNegra || '').trim();
    }

    // Guardar imágenes DUI (local + Cloudinary)
    const frontFile = req.files?.duiFrente?.[0];
    const backFile = req.files?.duiVuelto?.[0];

    if (frontFile) {
      data.duiFrente = await processDuiFile(frontFile);
    }
    if (backFile) {
      data.duiVuelto = await processDuiFile(backFile);
    }

    if (!getIsMongoConnected()) {
      const created = fallbackStore.createClient(data);
      return res.status(201).json(created);
    }
    if (!data.idCliente) {
      const last = await Client.findOne().sort({ idCliente: -1 }).select('idCliente').lean();
      data.idCliente = (last?.idCliente || 100) + 1;
    }
    const created = await Client.create(data);
    return res.status(201).json(created);
  } catch (error) {
    console.error('Error al registrar cliente:', error);
    return res.status(500).json({ message: error.message || 'Error al registrar cliente' });
  }
});

router.put('/:id', uploadDuiImages, async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidClientIdParam(id)) {
      return res.status(400).json({ message: 'Identificador de cliente no válido' });
    }
    const data = { ...req.body };

    if (data.generoCliente !== undefined) {
      data.generoCliente = data.generoCliente === 'true' || data.generoCliente === true;
    }
    if (data.edadCliente !== undefined) {
      data.edadCliente = Number(data.edadCliente) || 0;
    }
    if (data.idCliente) {
      data.idCliente = Number(data.idCliente);
    }
    if (data.listaNegra !== undefined) {
      data.listaNegra = data.listaNegra === 'true' || data.listaNegra === true;
      if (data.listaNegra && !data.fechaListaNegra) {
        data.fechaListaNegra = new Date().toISOString().slice(0, 10);
      }
    }
    if (data.motivoListaNegra !== undefined) {
      data.motivoListaNegra = String(data.motivoListaNegra || '').trim();
    }

    // Guardar imágenes DUI nuevas (local + Cloudinary)
    const frontFile = req.files?.duiFrente?.[0];
    const backFile = req.files?.duiVuelto?.[0];

    if (frontFile) {
      data.duiFrente = await processDuiFile(frontFile);
    }
    if (backFile) {
      data.duiVuelto = await processDuiFile(backFile);
    }

    if (!getIsMongoConnected()) {
      const updated = fallbackStore.updateClient(id, data);
      return updated ? res.json(updated) : res.status(404).json({ message: 'No encontrado' });
    }
    const updated = await Client.findOneAndUpdate(buildClientIdQuery(id), data, { new: true }).lean();
    return updated ? res.json(updated) : res.status(404).json({ message: 'No encontrado' });
  } catch (error) {
    console.error('Error al actualizar cliente:', error);
    return res.status(500).json({ message: error.message || 'Error al actualizar cliente' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidClientIdParam(id)) {
      return res.status(400).json({ message: 'Identificador de cliente no válido' });
    }
    if (!getIsMongoConnected()) {
      fallbackStore.deleteClient(id);
      return res.json({ message: 'Cliente desactivado correctamente' });
    }
    const updated = await Client.findOneAndUpdate(
      buildClientIdQuery(id),
      { activo: false, estado: 'Inactivo' },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Cliente no encontrado' });
    }
    return res.json({ message: 'Cliente desactivado correctamente', client: updated });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.patch('/:id/reactivar', async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidClientIdParam(id)) {
      return res.status(400).json({ message: 'Identificador de cliente no válido' });
    }
    if (!getIsMongoConnected()) {
      const updated = fallbackStore.updateClient(id, { activo: true, estado: 'Activo' });
      return updated ? res.json(updated) : res.status(404).json({ message: 'No encontrado' });
    }
    const updated = await Client.findOneAndUpdate(
      buildClientIdQuery(id),
      { activo: true, estado: 'Activo' },
      { new: true }
    ).lean();
    return updated ? res.json(updated) : res.status(404).json({ message: 'No encontrado' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

// Modificar estado de Lista Negra (poner o quitar)
router.patch('/:id/lista-negra', async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidClientIdParam(id)) {
      return res.status(400).json({ message: 'Identificador de cliente no válido' });
    }

    const { listaNegra, motivoListaNegra } = req.body;
    const isBlacklisted = listaNegra === true || listaNegra === 'true';

    const updateFields = {
      listaNegra: isBlacklisted,
      motivoListaNegra: isBlacklisted ? String(motivoListaNegra || '').trim() : '',
      fechaListaNegra: isBlacklisted ? new Date().toISOString().slice(0, 10) : ''
    };

    if (!getIsMongoConnected()) {
      const updated = fallbackStore.updateClient(id, updateFields);
      return updated ? res.json(updated) : res.status(404).json({ message: 'Cliente no encontrado' });
    }

    const updated = await Client.findOneAndUpdate(
      buildClientIdQuery(id),
      { $set: updateFields },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ message: 'Cliente no encontrado' });
    }

    return res.json({
      message: isBlacklisted
        ? 'Cliente incluido en la Lista Negra (No atender).'
        : 'Cliente retirado de la Lista Negra.',
      client: updated
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

export default router;
