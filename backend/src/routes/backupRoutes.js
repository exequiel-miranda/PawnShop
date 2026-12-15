import { Router } from 'express';
import mongoose from 'mongoose';
import { Client } from '../models/Client.js';
import { Contract } from '../models/Contract.js';
import { Employee } from '../models/Employee.js';
import { Purchase } from '../models/Purchase.js';
import { Apartado } from '../models/Apartado.js';
import { InventoryItem } from '../models/InventoryItem.js';
import { AuditLog } from '../models/AuditLog.js';
import { Config } from '../models/Config.js';
import { PlantillaTemplate } from '../models/PlantillaTemplate.js';
import { getIsMongoConnected } from '../config/db.js';
import { fallbackStore } from '../services/fallbackStore.js';
import { downloadRawFile, uploadRawFile, isCloudinaryConfigured } from '../config/cloudinary.js';
import { syncTemplateUrls } from '../controllers/plantillaController.js';

const router = Router();

/**
 * Middleware para validar que la solicitud provenga de un usuario/empleado
 * autenticado y activo en el sistema.
 */
const requireAuth = async (req, res, next) => {
  try {
    const userIdHeader = req.headers['x-user-id'];
    const userAliasHeader = req.headers['x-user-alias'];
    const authHeader = req.headers['authorization'];

    let searchId = userIdHeader ? Number(userIdHeader) : null;
    let searchAlias = userAliasHeader ? String(userAliasHeader).trim().toLowerCase() : null;

    if (!searchId && !searchAlias && authHeader && authHeader.startsWith('Bearer ')) {
      const tokenVal = authHeader.split(' ')[1];
      if (!isNaN(Number(tokenVal))) {
        searchId = Number(tokenVal);
      } else {
        searchAlias = tokenVal.trim().toLowerCase();
      }
    }

    if (!searchId && !searchAlias) {
      return res.status(401).json({
        message: 'Acceso no autorizado: Debe iniciar sesión para generar o restaurar respaldos.'
      });
    }

    let user = null;

    if (getIsMongoConnected()) {
      const query = [];
      if (searchId) query.push({ idEmpleado: searchId });
      if (searchAlias) query.push({ alias: new RegExp(`^${searchAlias}$`, 'i') });

      user = await Employee.findOne({ $or: query }).lean();
    } else {
      const employees = fallbackStore.getEmployees();
      user = employees.find(
        (e) => (searchId && e.idEmpleado === searchId) || (searchAlias && e.alias && e.alias.toLowerCase() === searchAlias)
      );
    }

    if (!user) {
      return res.status(401).json({
        message: 'Usuario no encontrado en la base de datos de empleados.'
      });
    }

    if (user.estado === false) {
      return res.status(403).json({
        message: 'Acceso denegado: El usuario se encuentra inactivo.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Error en validación de autenticación de respaldo:', error);
    return res.status(500).json({ message: 'Error al verificar autenticación: ' + error.message });
  }
};

/**
 * GET /api/backup
 * Genera una copia completa de todos los datos del sistema.
 * Es una operación de solo lectura, no altera ni elimina datos.
 */
router.get('/', requireAuth, async (req, res) => {
  try {
    let clients = [];
    let contracts = [];
    let employees = [];
    let purchases = [];
    let apartados = [];
    let inventario = [];
    let auditoria = [];
    let plantillas = [];
    let configData = { interesPredeterminado: 9.4, nombreEmpresa: 'PawnShop', moneda: '$' };

    if (getIsMongoConnected()) {
      [clients, contracts, employees, purchases, apartados, inventario, auditoria, plantillas, configData] = await Promise.all([
        Client.find().sort({ idCliente: 1 }).lean(),
        Contract.find().sort({ idContrato: 1 }).lean(),
        Employee.find().sort({ idEmpleado: 1 }).lean(),
        Purchase.find().sort({ idCompra: 1 }).lean(),
        Apartado.find().sort({ idApartado: 1 }).lean(),
        InventoryItem.find().sort({ idInventario: 1 }).lean(),
        AuditLog.find().sort({ createdAt: 1 }).lean(),
        PlantillaTemplate.find().sort({ nombre: 1 }).lean(),
        Config.findOne().lean()
      ]);

      if (!configData) {
        configData = { interesPredeterminado: 9.4, nombreEmpresa: 'PawnShop', moneda: '$' };
      }
    } else {
      const all = fallbackStore.getAllData();
      clients = all.clientes || [];
      contracts = all.contratos || [];
      employees = all.empleados || [];
      purchases = all.compras || [];
      apartados = all.apartados || [];
      inventario = all.inventario || [];
      auditoria = all.auditoria || [];
      plantillas = fallbackStore.getPlantillas() || [];
      configData = all.config || configData;
    }

    // Normalizar eliminando propiedades internas de Mongo (_id, __v) para un JSON limpio y portable
    const cleanDoc = (doc) => {
      if (!doc) return doc;
      const { _id, __v, ...rest } = doc;
      return rest;
    };

    const cleanClients = clients.map(cleanDoc);
    const cleanContracts = contracts.map(cleanDoc);
    const cleanEmployees = employees.map(cleanDoc);
    const cleanPurchases = purchases.map(cleanDoc);
    const cleanApartados = apartados.map(cleanDoc);
    const cleanInventario = inventario.map(cleanDoc);
    const cleanAuditoria = auditoria.map(cleanDoc);
    const cleanConfig = cleanDoc(configData);

    // Descargar archivos .docx de Cloudinary para que el respaldo JSON sea autocontenido
    const cleanPlantillas = await Promise.all(
      plantillas.map(async (p) => {
        const cleaned = cleanDoc(p);
        let archivoBase64 = null;
        if (cleaned.cloudinaryUrl) {
          try {
            const buffer = await downloadRawFile(cleaned.cloudinaryUrl);
            archivoBase64 = buffer.toString('base64');
          } catch (dlErr) {
            console.warn(`[BACKUP] No se pudo descargar plantilla "${cleaned.clave}" de Cloudinary:`, dlErr.message);
          }
        }
        return {
          ...cleaned,
          archivoBase64
        };
      })
    );

    const backupPayload = {
      backupVersion: '1.0',
      appName: 'PawnShop',
      createdAt: new Date().toISOString(),
      exportedBy: {
        idEmpleado: req.user.idEmpleado,
        alias: req.user.alias,
        nombreEmpleado: req.user.nombreEmpleado
      },
      summary: {
        totalClientes: cleanClients.length,
        totalContratos: cleanContracts.length,
        totalCompras: cleanPurchases.length,
        totalEmpleados: cleanEmployees.length,
        totalApartados: cleanApartados.length,
        totalInventario: cleanInventario.length,
        totalAuditoria: cleanAuditoria.length,
        totalPlantillas: cleanPlantillas.length
      },
      config: cleanConfig,
      clientes: cleanClients,
      contratos: cleanContracts,
      empleados: cleanEmployees,
      compras: cleanPurchases,
      apartados: cleanApartados,
      inventario: cleanInventario,
      auditoria: cleanAuditoria,
      plantillas: cleanPlantillas
    };

    return res.json(backupPayload);
  } catch (error) {
    console.error('Error al generar respaldo JSON en el backend:', error);
    return res.status(500).json({
      message: 'Error interno al generar el respaldo de datos: ' + error.message
    });
  }
});

/**
 * POST /api/backup/restore
 * Restaura el estado exacto de la base de datos a partir de un archivo JSON de respaldo.
 * Realiza un wipe-and-replace completo: los registros posteriores que no estén en el backup
 * se eliminan para que el estado final coincida exactamente con el momento del respaldo.
 */
router.post('/restore', requireAuth, async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ message: 'Cuerpo de solicitud inválido para restaurar datos.' });
    }

    // Validación de compatibilidad de versión
    const backupVersion = String(body.backupVersion || '1.0').trim();
    if (!backupVersion.startsWith('1.')) {
      return res.status(400).json({
        message: `Versión de respaldo "${backupVersion}" no compatible. El sistema actualmente soporta formatos versión 1.x.`
      });
    }

    // Identificar colecciones
    const clientes = Array.isArray(body.clientes) ? body.clientes : [];
    const contratos = Array.isArray(body.contratos) ? body.contratos : [];
    const compras = Array.isArray(body.compras) ? body.compras : [];
    const empleados = Array.isArray(body.empleados) ? body.empleados : [];
    const apartados = Array.isArray(body.apartados) ? body.apartados : [];
    const inventario = Array.isArray(body.inventario) ? body.inventario : [];
    const auditoria = Array.isArray(body.auditoria) ? body.auditoria : [];
    const plantillas = Array.isArray(body.plantillas) ? body.plantillas : [];
    const config = body.config || { interesPredeterminado: 9.4 };

    const hasApartados = Object.prototype.hasOwnProperty.call(body, 'apartados');
    const hasInventario = Object.prototype.hasOwnProperty.call(body, 'inventario');
    const hasAuditoria = Object.prototype.hasOwnProperty.call(body, 'auditoria');

    if (
      clientes.length === 0 &&
      contratos.length === 0 &&
      compras.length === 0 &&
      apartados.length === 0 &&
      inventario.length === 0 &&
      plantillas.length === 0
    ) {
      return res.status(400).json({
        message: 'El archivo de respaldo no contiene colecciones válidas de clientes, contratos, compras, reservas, inventario o plantillas para restaurar.'
      });
    }

    console.log(`[RESTORE] Iniciando restauración: ${clientes.length} clientes, ${contratos.length} contratos, ${compras.length} compras, ${apartados.length} reservas, ${inventario.length} inventario, ${auditoria.length} auditoría, ${empleados.length} empleados, ${plantillas.length} plantillas`);

    // Función para sanear documentos preservando IDs y eliminando campos internos de Mongoose
    const sanitizeDocs = (arr) =>
      arr.map((item) => {
        const { _id, __v, ...rest } = item;
        return rest;
      });

    const cleanClients = sanitizeDocs(clientes);
    const cleanContracts = sanitizeDocs(contratos);
    const cleanPurchases = sanitizeDocs(compras);
    const cleanEmployees = sanitizeDocs(empleados);
    const cleanApartados = sanitizeDocs(apartados);
    const cleanInventario = sanitizeDocs(inventario);
    const cleanAuditoria = sanitizeDocs(auditoria);
    const { _id: _cid, __v: _cv, ...cleanConfig } = config;

    // Restaurar archivos .docx de plantillas en Cloudinary si el respaldo incluye archivoBase64
    const cleanPlantillas = await Promise.all(
      plantillas.map(async (item) => {
        const { _id, __v, archivoBase64, ...rest } = item;
        if (archivoBase64 && rest.clave && isCloudinaryConfigured()) {
          try {
            const buffer = Buffer.from(archivoBase64, 'base64');
            const uploaded = await uploadRawFile(buffer, rest.clave, 'plantillas');
            return {
              ...rest,
              cloudinaryPublicId: uploaded.public_id,
              cloudinaryUrl: uploaded.secure_url,
              tamanioBytes: buffer.length
            };
          } catch (upErr) {
            console.warn(`[RESTORE] No se pudo subir plantilla "${rest.clave}" a Cloudinary, conservando referencia original:`, upErr.message);
          }
        }
        return rest;
      })
    );

    // Restauración en MongoDB si está conectado
    if (getIsMongoConnected()) {
      // Verificar si el entorno soporta transacciones (replica set / Atlas)
      // En MongoDB standalone local, las transacciones no están disponibles.
      let supportsTransactions = false;
      try {
        const topology = mongoose.connection.db.client.topology;
        if (topology && typeof topology.description === 'object') {
          const serverType = topology.description.type;
          // Solo replica sets y sharded clusters soportan transacciones
          supportsTransactions = serverType === 'ReplicaSetWithPrimary' ||
                                 serverType === 'Sharded' ||
                                 serverType === 'ReplicaSet';
        }
      } catch {
        supportsTransactions = false;
      }

      console.log(`[RESTORE] Modo de restauración: ${supportsTransactions ? 'Transaccional (Replica Set)' : 'Standalone (Snapshot)'}`);

      if (supportsTransactions) {
        // Ejecución transaccional atómica (Atlas / Replica Set local)
        const session = await mongoose.startSession();
        try {
          session.startTransaction();

          console.log('[RESTORE][TX] Eliminando clientes...');
          await Client.deleteMany({}, { session });
          if (cleanClients.length > 0) {
            console.log(`[RESTORE][TX] Insertando ${cleanClients.length} clientes...`);
            await Client.insertMany(cleanClients, { session, ordered: false });
          }

          console.log('[RESTORE][TX] Eliminando contratos...');
          await Contract.deleteMany({}, { session });
          if (cleanContracts.length > 0) {
            console.log(`[RESTORE][TX] Insertando ${cleanContracts.length} contratos...`);
            await Contract.insertMany(cleanContracts, { session, ordered: false });
          }

          console.log('[RESTORE][TX] Eliminando compras...');
          await Purchase.deleteMany({}, { session });
          if (cleanPurchases.length > 0) {
            console.log(`[RESTORE][TX] Insertando ${cleanPurchases.length} compras...`);
            await Purchase.insertMany(cleanPurchases, { session, ordered: false });
          }

          if (hasApartados) {
            console.log('[RESTORE][TX] Eliminando reservas/apartados...');
            await Apartado.deleteMany({}, { session });
            if (cleanApartados.length > 0) {
              console.log(`[RESTORE][TX] Insertando ${cleanApartados.length} reservas/apartados...`);
              await Apartado.insertMany(cleanApartados, { session, ordered: false });
            }
          }

          if (hasInventario) {
            console.log('[RESTORE][TX] Eliminando inventario...');
            await InventoryItem.deleteMany({}, { session });
            if (cleanInventario.length > 0) {
              console.log(`[RESTORE][TX] Insertando ${cleanInventario.length} prendas de inventario...`);
              await InventoryItem.insertMany(cleanInventario, { session, ordered: false });
            }
          }

          if (hasAuditoria) {
            console.log('[RESTORE][TX] Eliminando auditoría...');
            await AuditLog.deleteMany({}, { session });
            if (cleanAuditoria.length > 0) {
              console.log(`[RESTORE][TX] Insertando ${cleanAuditoria.length} registros de auditoría...`);
              await AuditLog.insertMany(cleanAuditoria, { session, ordered: false });
            }
          }

          if (cleanEmployees.length > 0) {
            console.log(`[RESTORE][TX] Reemplazando ${cleanEmployees.length} empleados...`);
            await Employee.deleteMany({}, { session });
            await Employee.insertMany(cleanEmployees, { session, ordered: false });
          }

          if (cleanPlantillas.length > 0) {
            console.log(`[RESTORE][TX] Reemplazando ${cleanPlantillas.length} plantillas...`);
            await PlantillaTemplate.deleteMany({}, { session });
            await PlantillaTemplate.insertMany(cleanPlantillas, { session, ordered: false });
          }

          console.log('[RESTORE][TX] Reemplazando configuración...');
          await Config.deleteMany({}, { session });
          await Config.create([cleanConfig], { session });

          await session.commitTransaction();
          await session.endSession();
          console.log('[RESTORE][TX] Transacción confirmada exitosamente.');
        } catch (transError) {
          console.error('[RESTORE][TX] Error en transacción, revirtiendo:', transError.message);
          try { await session.abortTransaction(); } catch {}
          try { await session.endSession(); } catch {}
          return res.status(500).json({
            message: 'Error al ejecutar restauración atómica en la base de datos: ' + transError.message
          });
        }
      } else {
        // Entorno Standalone (sin replica set): Usar snapshot en memoria para rollback seguro
        let snapshot = null;
        try {
          snapshot = {
            clients: await Client.find().lean(),
            contracts: await Contract.find().lean(),
            purchases: await Purchase.find().lean(),
            apartados: await Apartado.find().lean(),
            inventario: await InventoryItem.find().lean(),
            auditoria: await AuditLog.find().lean(),
            employees: await Employee.find().lean(),
            plantillas: await PlantillaTemplate.find().lean(),
            config: await Config.findOne().lean()
          };
          console.log('[RESTORE][STANDALONE] Snapshot creado.');
        } catch (snapErr) {
          console.warn('[RESTORE][STANDALONE] No se pudo generar snapshot:', snapErr.message);
        }

        try {
          console.log('[RESTORE][STANDALONE] Eliminando clientes...');
          await Client.deleteMany({});
          if (cleanClients.length > 0) {
            console.log(`[RESTORE][STANDALONE] Insertando ${cleanClients.length} clientes...`);
            await Client.insertMany(cleanClients, { ordered: false });
          }

          console.log('[RESTORE][STANDALONE] Eliminando contratos...');
          await Contract.deleteMany({});
          if (cleanContracts.length > 0) {
            console.log(`[RESTORE][STANDALONE] Insertando ${cleanContracts.length} contratos...`);
            await Contract.insertMany(cleanContracts, { ordered: false });
          }

          console.log('[RESTORE][STANDALONE] Eliminando compras...');
          await Purchase.deleteMany({});
          if (cleanPurchases.length > 0) {
            console.log(`[RESTORE][STANDALONE] Insertando ${cleanPurchases.length} compras...`);
            await Purchase.insertMany(cleanPurchases, { ordered: false });
          }

          if (hasApartados) {
            console.log('[RESTORE][STANDALONE] Eliminando reservas/apartados...');
            await Apartado.deleteMany({});
            if (cleanApartados.length > 0) {
              console.log(`[RESTORE][STANDALONE] Insertando ${cleanApartados.length} reservas/apartados...`);
              await Apartado.insertMany(cleanApartados, { ordered: false });
            }
          }

          if (hasInventario) {
            console.log('[RESTORE][STANDALONE] Eliminando inventario...');
            await InventoryItem.deleteMany({});
            if (cleanInventario.length > 0) {
              console.log(`[RESTORE][STANDALONE] Insertando ${cleanInventario.length} prendas de inventario...`);
              await InventoryItem.insertMany(cleanInventario, { ordered: false });
            }
          }

          if (hasAuditoria) {
            console.log('[RESTORE][STANDALONE] Eliminando auditoría...');
            await AuditLog.deleteMany({});
            if (cleanAuditoria.length > 0) {
              console.log(`[RESTORE][STANDALONE] Insertando ${cleanAuditoria.length} registros de auditoría...`);
              await AuditLog.insertMany(cleanAuditoria, { ordered: false });
            }
          }

          if (cleanEmployees.length > 0) {
            console.log(`[RESTORE][STANDALONE] Reemplazando ${cleanEmployees.length} empleados...`);
            await Employee.deleteMany({});
            await Employee.insertMany(cleanEmployees, { ordered: false });
          }

          if (cleanPlantillas.length > 0) {
            console.log(`[RESTORE][STANDALONE] Reemplazando ${cleanPlantillas.length} plantillas...`);
            await PlantillaTemplate.deleteMany({});
            await PlantillaTemplate.insertMany(cleanPlantillas, { ordered: false });
          }

          console.log('[RESTORE][STANDALONE] Reemplazando configuración...');
          await Config.deleteMany({});
          await Config.create([cleanConfig]);

          console.log('[RESTORE][STANDALONE] Restauración completada.');
        } catch (execError) {
          console.error('[RESTORE][STANDALONE] Fallo durante restauración, ejecutando rollback:', execError.message, execError.stack);
          if (snapshot) {
            try {
              await Client.deleteMany({});
              if (snapshot.clients?.length > 0) await Client.insertMany(snapshot.clients, { ordered: false });
              await Contract.deleteMany({});
              if (snapshot.contracts?.length > 0) await Contract.insertMany(snapshot.contracts, { ordered: false });
              await Purchase.deleteMany({});
              if (snapshot.purchases?.length > 0) await Purchase.insertMany(snapshot.purchases, { ordered: false });
              await Apartado.deleteMany({});
              if (snapshot.apartados?.length > 0) await Apartado.insertMany(snapshot.apartados, { ordered: false });
              await InventoryItem.deleteMany({});
              if (snapshot.inventario?.length > 0) await InventoryItem.insertMany(snapshot.inventario, { ordered: false });
              await AuditLog.deleteMany({});
              if (snapshot.auditoria?.length > 0) await AuditLog.insertMany(snapshot.auditoria, { ordered: false });
              await Employee.deleteMany({});
              if (snapshot.employees?.length > 0) await Employee.insertMany(snapshot.employees, { ordered: false });
              await PlantillaTemplate.deleteMany({});
              if (snapshot.plantillas?.length > 0) await PlantillaTemplate.insertMany(snapshot.plantillas, { ordered: false });
              await Config.deleteMany({});
              if (snapshot.config) await Config.create([snapshot.config]);
              console.log('[RESTORE][STANDALONE] Rollback completado exitosamente.');
            } catch (rbErr) {
              console.error('[RESTORE][STANDALONE] Fallo crítico al aplicar rollback:', rbErr.message);
            }
          }
          return res.status(500).json({
            message: 'Error al restaurar base de datos: ' + execError.message
          });
        }
      }
    }

    // Sincronizar fallbackStore para consistencia total en memoria
    fallbackStore.restoreAll({
      clientes: cleanClients,
      contratos: cleanContracts,
      compras: cleanPurchases,
      apartados: hasApartados ? cleanApartados : undefined,
      inventario: hasInventario ? cleanInventario : undefined,
      auditoria: hasAuditoria ? cleanAuditoria : undefined,
      empleados: cleanEmployees.length > 0 ? cleanEmployees : undefined,
      plantillas: cleanPlantillas.length > 0 ? cleanPlantillas : undefined,
      config: cleanConfig
    });

    if (cleanPlantillas.length > 0) {
      await syncTemplateUrls();
    }

    console.log('[RESTORE] Restauración completada. Respuesta enviada.');
    return res.json({
      success: true,
      message: 'Base de datos restaurada completamente al estado del respaldo.',
      restored: {
        clientes: cleanClients.length,
        contratos: cleanContracts.length,
        compras: cleanPurchases.length,
        apartados: cleanApartados.length,
        inventario: cleanInventario.length,
        auditoria: cleanAuditoria.length,
        empleados: cleanEmployees.length,
        plantillas: cleanPlantillas.length
      }
    });
  } catch (fatalError) {
    console.error('[RESTORE][FATAL] Error no capturado en /restore:', fatalError.message, fatalError.stack);
    return res.status(500).json({
      message: 'Error interno inesperado durante la restauración: ' + fatalError.message
    });
  }
});

export default router;
