import multer from 'multer';

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        `Tipo de archivo no permitido (${file.mimetype}). Solo se aceptan imágenes en formato JPEG, PNG o WEBP.`
      ),
      false
    );
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5 MB
  },
  fileFilter
});

export const uploadDuiImages = (req, res, next) => {
  const multerFields = upload.fields([
    { name: 'duiFrente', maxCount: 1 },
    { name: 'duiVuelto', maxCount: 1 }
  ]);

  multerFields(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res
            .status(400)
            .json({ message: 'La imagen excede el tamaño máximo permitido de 5 MB.' });
        }
        return res.status(400).json({ message: `Error al procesar el archivo: ${err.message}` });
      }
      return res.status(400).json({ message: err.message });
    }
    next();
  });
};

export const uploadPurchaseDoc = (req, res, next) => {
  const multerFields = upload.fields([
    { name: 'fotoDocumento', maxCount: 1 },
    { name: 'fotoDui', maxCount: 1 },
    { name: 'duiFrente', maxCount: 1 },
    { name: 'duiVuelto', maxCount: 1 }
  ]);

  multerFields(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res
            .status(400)
            .json({ message: 'La imagen excede el tamaño máximo permitido de 5 MB.' });
        }
        return res.status(400).json({ message: `Error al procesar el archivo: ${err.message}` });
      }
      return res.status(400).json({ message: err.message });
    }
    next();
  });
};

