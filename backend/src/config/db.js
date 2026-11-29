import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { DEFAULT_TEMPLATES } from './defaultTemplates.js';
import { Employee } from '../models/Employee.js';
import { Config } from '../models/Config.js';
import { PlantillaTemplate } from '../models/PlantillaTemplate.js';

let isMongoConnected = false;

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/PawnShop';
  try {
    mongoose.set('strictQuery', false);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000
    });
    isMongoConnected = true;
    console.log(`✓ MongoDB conectado exitosamente a: ${uri}`);
    await ensureSystemBasics();
  } catch (err) {
    isMongoConnected = false;
    console.warn(`! MongoDB no disponible en ${uri} (${err.message}).`);
    console.log('→ Activando modo híbrido con persistencia en memoria/fallback para desarrollo local.');
  }
};

export const getIsMongoConnected = () => isMongoConnected;

/**
 * Asegura únicamente la configuración técnica indispensable:
 * - Plantillas oficiales de Word (para recibos/contratos).
 * - Configuración básica del sistema (interés predeterminado).
 * - Usuario ADMIN inicial si y sólo si no existe ningún empleado en el sistema.
 * 
 * NO inserta contratos, clientes ni compras de ejemplo (seeder deshabilitado).
 */
export const ensureSystemBasics = async () => {
  if (!isMongoConnected) return;
  try {
    // 1. Configuración del sistema
    const configCount = await Config.countDocuments();
    if (configCount === 0) {
      await Config.create({ interesPredeterminado: 9.4 });
      console.log('✓ Configuración del sistema inicializada.');
    }

    // 2. Plantillas oficiales de Word para impresión
    const plantillasCount = await PlantillaTemplate.countDocuments();
    if (plantillasCount === 0) {
      console.log('→ Inicializando plantillas de Word en MongoDB...');
      await PlantillaTemplate.insertMany(DEFAULT_TEMPLATES);
      console.log(`✓ ${DEFAULT_TEMPLATES.length} plantillas de Word registradas exitosamente.`);
    }

    // 3. Usuario administrador básico solo si la base de datos no tiene NINGÚN empleado
    const employeeCount = await Employee.countDocuments();
    if (employeeCount === 0) {
      const hashedClave = await bcrypt.hash('123456', 10);
      await Employee.create({
        idEmpleado: 1,
        alias: 'ADMIN',
        clave: hashedClave,
        nombreEmpleado: 'Administrador del Sistema',
        generoEmpleado: true,
        fechaNacimientoEmpleado: '1990-01-01',
        duiEmpleado: '00000000-0',
        nitEmpleado: '0000-000000-000-0',
        oficioEmpleado: 'Administrador',
        correoEmpleado: 'admin@pawnshop.local',
        telefonoEmpleado: '7000-0000',
        estado: true
      });
      console.log('✓ Usuario Administrador inicial creado (alias: ADMIN, clave: 123456).');
    }

    // 4. Asegurar campos financieros calculados en contratos existentes de MongoDB
    const { Contract } = await import('../models/Contract.js');
    const { computeContractFinancials } = await import('../utils/contractFinancials.js');
    const contractsToFix = await Contract.find({
      $or: [
        { iva: null },
        { iva: { $exists: false } },
        { iva: 0, aPagarRenovar: { $gt: 0 } },
        { renovar: "" },
        { renovar: { $exists: false } }
      ]
    }).lean();

    if (contractsToFix.length > 0) {
      console.log(`→ Sincronizando campos financieros en ${contractsToFix.length} contratos existentes en MongoDB...`);
      for (const c of contractsToFix) {
        const capital = Number(c.cantidadPrestada);
        const tasa = Number(c.interes);
        if (Number.isFinite(capital) && Number.isFinite(tasa) && capital > 0) {
          const fin = computeContractFinancials(capital, tasa);
          await Contract.updateOne(
            { _id: c._id },
            {
              $set: {
                aPagarRenovar: fin.aPagarRenovar,
                renovar: fin.renovar,
                iva: fin.iva,
                cantidadPagar: fin.cantidadPagar
              }
            }
          );
        }
      }
      console.log(`✓ Campos financieros sincronizados y persistidos en MongoDB.`);
    }
  } catch (error) {
    console.error('Error al verificar configuración técnica inicial:', error.message);
  }
};

/** Compatibilidad hacia atrás (no-op para evitar romper llamadas existentes) */
export const autoSeedIfEmpty = ensureSystemBasics;
