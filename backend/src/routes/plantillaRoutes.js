import express from 'express';
import multer from 'multer';
import {
  listarPlantillas,
  subirPlantilla,
  actualizarPlantilla,
  eliminarPlantilla,
  descargarPlantilla
} from '../controllers/plantillaController.js';

const router = express.Router();

// Multer for .docx files — memory storage, 10 MB max
const uploadDocx = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/octet-stream',
      'application/zip'
    ];
    // Also allow by extension if mimetype is generic
    if (allowed.includes(file.mimetype) || file.originalname.endsWith('.docx')) {
      cb(null, true);
    } else {
      cb(new Error('Solo se aceptan archivos .docx'));
    }
  }
});

router.get('/', listarPlantillas);
router.post('/upload', uploadDocx.single('archivo'), subirPlantilla);
router.put('/:id', uploadDocx.single('archivo'), actualizarPlantilla);
router.delete('/:id', eliminarPlantilla);
router.get('/:id/descargar', descargarPlantilla);

export default router;

