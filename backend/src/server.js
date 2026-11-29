import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import contractRoutes from './routes/contractRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import employeeRoutes from './routes/employeeRoutes.js';
import configRoutes from './routes/configRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import purchaseRoutes from './routes/purchaseRoutes.js';
import backupRoutes from './routes/backupRoutes.js';
import apartadoRoutes from './routes/apartadoRoutes.js';
import importSqlRoute from './routes/importSqlRoute.js';
import plantillaRoutes from './routes/plantillaRoutes.js';
import { ensureAllPasswordsHashed } from './routes/employeeRoutes.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DUI_FOLDER = path.resolve(__dirname, '../../frontend/public/dui');
const DUI_DIST_FOLDER = path.resolve(__dirname, '../../frontend/dist/dui');

// Load environment variables from backend/.env and current working directory
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use('/dui', express.static(DUI_FOLDER));
app.use('/dui', express.static(path.join(DUI_FOLDER, 'duiFrente')));
app.use('/dui', express.static(path.join(DUI_FOLDER, 'duiVuelto')));
app.use('/dui', express.static(DUI_DIST_FOLDER));

// Health check route
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/contratos', contractRoutes);
app.use('/api/clientes', clientRoutes);
app.use('/api/empleados', employeeRoutes);
app.use('/api/config', configRoutes);
app.use('/api/documentos', documentRoutes);
app.use('/api/compras', purchaseRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/backup', importSqlRoute);
app.use('/api/apartados', apartadoRoutes);
app.use('/api/plantillas', plantillaRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err);
  res.status(500).json({ message: 'Error interno del servidor: ' + err.message });
});

// Start Server
app.listen(PORT, () => {
  console.log(`=========================================`);
  console.log(` Servidor PawnShop activo en puerto ${PORT}`);
  console.log(` URL API: http://localhost:${PORT}/api`);
  console.log(`=========================================`);
  connectDB()
    .then(() => ensureAllPasswordsHashed())
    .catch((e) => console.warn('Aviso de conexión MongoDB:', e.message));
});
