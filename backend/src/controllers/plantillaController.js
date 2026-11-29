import { PlantillaTemplate } from '../models/PlantillaTemplate.js';
import { friendlyError } from '../utils/errorHandler.js';
import cloudinary, { uploadRawFile, downloadRawFile, isCloudinaryConfigured } from '../config/cloudinary.js';
import { getIsMongoConnected } from '../config/db.js';
import { fallbackStore } from '../services/fallbackStore.js';
import { DEFAULT_TEMPLATES } from '../config/defaultTemplates.js';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { writeFileSync, readFileSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const templateUrlsPath = resolve(__dirname, '../config/templateUrls.json');

// â”€â”€â”€ Sync templateUrls.json from MongoDB / Defaults â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function syncTemplateUrls() {
  try {
    let urls = {};
    if (getIsMongoConnected()) {
      const all = await PlantillaTemplate.find({ activa: true }).lean();
      for (const p of all) {
        urls[p.clave] = p.cloudinaryUrl;
      }
    } else {
      const all = fallbackStore.getPlantillas();
      for (const p of all) {
        urls[p.clave] = p.cloudinaryUrl;
      }
    }
    // Only write if we have URLs so we don't accidentally wipe out the file
    if (Object.keys(urls).length > 0) {
      writeFileSync(templateUrlsPath, JSON.stringify(urls, null, 2), 'utf-8');
    }
  } catch (err) {
    console.warn('No se pudo sincronizar templateUrls.json:', err.message);
  }
}

// â”€â”€â”€ GET /api/plantillas â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const listarPlantillas = async (req, res) => {
  try {
    if (!getIsMongoConnected()) {
      return res.json(fallbackStore.getPlantillas());
    }

    let plantillas = await PlantillaTemplate.find({}).sort({ nombre: 1 }).lean();

    // Si MongoDB no tiene plantillas registradas (ej. primer arranque en producciÃ³n),
    // se auto-siembran con las oficiales de Cloudinary.
    if (!plantillas || plantillas.length === 0) {
      try {
        await PlantillaTemplate.insertMany(DEFAULT_TEMPLATES);
        plantillas = await PlantillaTemplate.find({}).sort({ nombre: 1 }).lean();
        await syncTemplateUrls();
      } catch (seedErr) {
        console.warn('No se pudieron sembrar plantillas por defecto en MongoDB:', seedErr.message);
        return res.json(fallbackStore.getPlantillas());
      }
    }

    return res.json(plantillas);
  } catch (err) {
    console.error('Error al listar plantillas desde MongoDB, usando respaldo:', err.message);
    // Como respaldo resiliente para no quebrar la UI en producciÃ³n, retornamos las predeterminadas
    return res.json(fallbackStore.getPlantillas());
  }
};

// â”€â”€â”€ POST /api/plantillas/upload â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const subirPlantilla = async (req, res) => {
  try {
    if (!isCloudinaryConfigured()) {
      return res.status(503).json({ message: 'Cloudinary no estÃ¡ configurado en el servidor.' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No se recibiÃ³ ningÃºn archivo .docx.' });
    }

    const { nombre, descripcion, clave } = req.body;

    if (!nombre || !nombre.trim()) {
      return res.status(400).json({ message: 'El nombre de la plantilla es requerido.' });
    }
    if (!clave || !clave.trim()) {
      return res.status(400).json({ message: 'La clave de la plantilla es requerida.' });
    }

    const publicId = `plantillas/${clave.trim()}`;
    const result = await uploadRawFile(req.file.buffer, clave.trim(), 'plantillas');

    const templateData = {
      nombre: nombre.trim(),
      descripcion: (descripcion || '').trim(),
      clave: clave.trim(),
      cloudinaryPublicId: result.public_id,
      cloudinaryUrl: result.secure_url,
      tamanioBytes: req.file.size,
      activa: true
    };

    if (!getIsMongoConnected()) {
      const created = fallbackStore.createPlantilla(templateData);
      await syncTemplateUrls();
      return res.status(201).json(created);
    }

    // Check for duplicate name or key
    const existente = await PlantillaTemplate.findOne({
      $or: [
        { nombre: nombre.trim() },
        { clave: clave.trim() }
      ]
    });

    if (existente) {
      return res.status(409).json({
        message: `Ya existe una plantilla con ese nombre o clave: "${existente.nombre}" (clave: ${existente.clave}). ElimÃ­nela primero o use un nombre/clave distintos.`
      });
    }

    const nueva = await PlantillaTemplate.create(templateData);
    await syncTemplateUrls();

    return res.status(201).json(nueva);
  } catch (err) {
    console.error('Error al subir plantilla:', err);
    return res.status(500).json({ message: 'Error al subir plantilla: ' + err.message });
  }
};

// â”€â”€â”€ PUT /api/plantillas/:id â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Replaces the file and/or updates metadata

export const actualizarPlantilla = async (req, res) => {
  try {
    const { nombre, descripcion } = req.body;

    if (!getIsMongoConnected()) {
      const updatedFields = {};
      if (nombre) updatedFields.nombre = nombre.trim();
      if (descripcion !== undefined) updatedFields.descripcion = descripcion.trim();

      if (req.file) {
        if (!isCloudinaryConfigured()) {
          return res.status(503).json({ message: 'Cloudinary no estÃ¡ configurado en el servidor.' });
        }
        const existing = fallbackStore.getPlantillas().find(p => String(p._id) === String(req.params.id) || p.clave === req.params.id);
        const clave = existing?.clave || 'plantilla_custom';
        const result = await uploadRawFile(req.file.buffer, clave, 'plantillas');
        updatedFields.cloudinaryPublicId = result.public_id;
        updatedFields.cloudinaryUrl = result.secure_url;
        updatedFields.tamanioBytes = req.file.size;
      }

      const updated = fallbackStore.updatePlantilla(req.params.id, updatedFields);
      if (!updated) return res.status(404).json({ message: 'Plantilla no encontrada.' });
      await syncTemplateUrls();
      return res.json(updated);
    }

    const plantilla = await PlantillaTemplate.findById(req.params.id);
    if (!plantilla) {
      return res.status(404).json({ message: 'Plantilla no encontrada.' });
    }

    if (nombre) plantilla.nombre = nombre.trim();
    if (descripcion !== undefined) plantilla.descripcion = descripcion.trim();

    // If a new file was uploaded, replace it in Cloudinary
    if (req.file) {
      if (!isCloudinaryConfigured()) {
        return res.status(503).json({ message: 'Cloudinary no estÃ¡ configurado en el servidor.' });
      }
      const result = await uploadRawFile(req.file.buffer, plantilla.clave, 'plantillas');
      plantilla.cloudinaryPublicId = result.public_id;
      plantilla.cloudinaryUrl = result.secure_url;
      plantilla.tamanioBytes = req.file.size;
    }

    await plantilla.save();
    await syncTemplateUrls();

    return res.json(plantilla);
  } catch (err) {
    console.error('Error al actualizar plantilla:', err);
    return res.status(500).json({ message: 'Error al actualizar plantilla: ' + err.message });
  }
};

// â”€â”€â”€ DELETE /api/plantillas/:id â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const eliminarPlantilla = async (req, res) => {
  try {
    if (!getIsMongoConnected()) {
      fallbackStore.deletePlantilla(req.params.id);
      await syncTemplateUrls();
      return res.json({ message: 'Plantilla eliminada correctamente.' });
    }

    const plantilla = await PlantillaTemplate.findById(req.params.id);
    if (!plantilla) {
      return res.status(404).json({ message: 'Plantilla no encontrada.' });
    }

    // Delete from Cloudinary
    if (isCloudinaryConfigured() && plantilla.cloudinaryPublicId) {
      try {
        await cloudinary.uploader.destroy(plantilla.cloudinaryPublicId, { resource_type: 'raw' });
      } catch (err) {
        console.warn('No se pudo eliminar de Cloudinary:', err.message);
        // Continue â€” still delete from DB to avoid orphans
      }
    }

    await PlantillaTemplate.findByIdAndDelete(req.params.id);
    await syncTemplateUrls();

    return res.json({ message: 'Plantilla eliminada correctamente.' });
  } catch (err) {
    console.error('Error al eliminar plantilla:', err);
    return res.status(500).json({ message: 'Error al eliminar plantilla: ' + err.message });
  }
};

// â”€â”€â”€ GET /api/plantillas/:id/descargar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const descargarPlantilla = async (req, res) => {
  try {
    let plantilla = null;
    if (getIsMongoConnected()) {
      plantilla = await PlantillaTemplate.findById(req.params.id).lean();
    }
    if (!plantilla) {
      plantilla = (fallbackStore.getPlantillas() || []).find(
        p => String(p._id) === String(req.params.id) || p.clave === req.params.id
      );
    }
    if (!plantilla) {
      return res.status(404).json({ message: 'Plantilla no encontrada.' });
    }

    const buffer = await downloadRawFile(plantilla.cloudinaryUrl);

    const safeName = plantilla.clave.replace(/[^a-z0-9_-]/gi, '_');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.docx"`);
    res.setHeader('Content-Length', buffer.length);
    return res.send(buffer);
  } catch (err) {
    console.error('Error al descargar plantilla:', err);
    return res.status(500).json({ message: 'Error al descargar plantilla: ' + err.message });
  }
};



