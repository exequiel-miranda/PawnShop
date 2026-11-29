import { Router } from 'express';
import { generateDocument } from '../controllers/documentController.js';

const router = Router();

// POST /api/documentos/generar
// Body: { docType, contrato, cliente, empleado }
router.post('/generar', generateDocument);

export default router;
