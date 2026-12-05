import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'stream';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

export const isCloudinaryConfigured = () => {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
};

export const uploadImageBuffer = (fileBuffer, folder = 'clientes/dui') => {
  return new Promise((resolve, reject) => {
    if (!isCloudinaryConfigured()) {
      return reject(
        new Error(
          'Cloudinary no está configurado. Por favor, agregue CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET en el archivo .env del backend.'
        )
      );
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image'
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }
        resolve(result);
      }
    );

    uploadStream.end(fileBuffer);
  });
};

/**
 * Uploads a Buffer as a raw file to Cloudinary (used for .docx templates).
 * @param {Buffer} fileBuffer - The file buffer to upload
 * @param {string} publicId - Public ID (path) within Cloudinary (without extension)
 * @param {string} folder - Cloudinary folder
 */
export const uploadRawFile = (fileBuffer, publicId, folder = 'plantillas') => {
  return new Promise((resolve, reject) => {
    if (!isCloudinaryConfigured()) {
      return reject(new Error('Cloudinary no está configurado.'));
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: 'raw',
        overwrite: true
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    Readable.from(fileBuffer).pipe(uploadStream);
  });
};

/**
 * Downloads a raw resource from Cloudinary by URL and returns a Buffer.
 * @param {string} url - Cloudinary URL of the raw resource
 */
export const downloadRawFile = async (url) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Error al descargar plantilla: ${response.status} ${response.statusText}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
};

export const testCloudinaryConnection = async () => {
  if (!isCloudinaryConfigured()) {
    return {
      ok: false,
      configured: false,
      error: 'Faltan variables de entorno: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY o CLOUDINARY_API_SECRET.'
    };
  }
  const start = Date.now();
  try {
    const res = await cloudinary.api.ping();
    return {
      ok: res?.status === 'ok',
      configured: true,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      status: res?.status || 'ok',
      latencyMs: Date.now() - start
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      error: err?.message || String(err),
      latencyMs: Date.now() - start
    };
  }
};

export default cloudinary;
