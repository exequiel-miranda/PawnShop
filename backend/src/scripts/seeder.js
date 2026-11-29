import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { getSeedDatabase } from '../config/seedData.js';
import { Contract } from '../models/Contract.js';
import { Client } from '../models/Client.js';
import { Employee } from '../models/Employee.js';
import { Purchase } from '../models/Purchase.js';
import { Config } from '../models/Config.js';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cargar variables de entorno desde el archivo .env del backend
dotenv.config({ path: path.join(__dirname, '../../.env') });

const seedDB = async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/PawnShop';
    
    console.log('⏳ Conectando a MongoDB...');
    mongoose.set('strictQuery', false);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000
    });
    console.log(`✓ Conectado a MongoDB: ${uri}`);

    console.log('⏳ Limpiando colecciones existentes...');
    await Contract.deleteMany({});
    await Client.deleteMany({});
    await Employee.deleteMany({});
    await Purchase.deleteMany({});
    await Config.deleteMany({});
    console.log('✓ Colecciones limpiadas.');

    console.log('⏳ Obteniendo datos de prueba...');
    const dbData = getSeedDatabase();

    // 1. Empleados
    if (dbData.empleados && dbData.empleados.length > 0) {
      await Employee.insertMany(dbData.empleados);
      console.log(`✓ ${dbData.empleados.length} empleados importados.`);
    }

    // 2. Clientes
    if (dbData.clientes && dbData.clientes.length > 0) {
      await Client.insertMany(dbData.clientes);
      console.log(`✓ ${dbData.clientes.length} clientes importados.`);
    }

    // 3. Contratos
    if (dbData.contratos && dbData.contratos.length > 0) {
      const clientMap = new Map((dbData.clientes || []).map((c) => [c.idCliente, c.nombreCliente]));
      const employeeMap = new Map();
      (dbData.empleados || []).forEach((e) => {
        employeeMap.set(e.idEmpleado, e.nombreEmpleado);
        employeeMap.set(String(e.idEmpleado), e.nombreEmpleado);
      });

      const enrichedContracts = dbData.contratos.map((c) => ({
        ...c,
        nombreCliente: c.nombreCliente || clientMap.get(c.idCliente) || `Cliente #${c.idCliente}`,
        nombreEmpleado: c.nombreEmpleado || employeeMap.get(c.idEmpleado) || 'Administrador'
      }));
      await Contract.insertMany(enrichedContracts);
      console.log(`✓ ${enrichedContracts.length} contratos importados.`);
    }

    // 4. Compras
    if (dbData.compras && dbData.compras.length > 0) {
      await Purchase.insertMany(dbData.compras);
      console.log(`✓ ${dbData.compras.length} compras importadas.`);
    }

    // 5. Configuración
    if (dbData.config) {
      await Config.create(dbData.config);
      console.log(`✓ Configuración importada.`);
    }

    console.log('🎉 ¡Base de datos sembrada con éxito!');
    process.exit(0);

  } catch (error) {
    console.error('❌ Error al sembrar la base de datos:', error);
    process.exit(1);
  }
};

seedDB();
