/**
 * Generates and downloads a .docx file containing ONLY the DUI images
 * (Frente and Reverso) for a given client, without extra text or labels.
 *
 * Uses the `docx` library for document creation and `file-saver` for download.
 */
import {
  Document,
  Packer,
  Paragraph,
  ImageRun,
  AlignmentType,
} from 'docx';
import { saveAs } from 'file-saver';
import { getDuiUrl } from './duiUrl';

/**
 * Fetches an image URL and converts it to an ArrayBuffer.
 * Works with both absolute URLs and base64 data URIs.
 */
async function urlToArrayBuffer(url) {
  if (url.startsWith('data:')) {
    const [, base64] = url.split(',');
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
  const response = await fetch(url);
  return await response.arrayBuffer();
}

/**
 * Converts an ArrayBuffer to a base64 string.
 */
function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Returns the image dimensions from an ArrayBuffer.
 * Decodes PNG or JPEG headers.
 */
function getImageDimensions(buffer, mimeType) {
  const view = new DataView(buffer);
  try {
    if (mimeType === 'image/png') {
      return {
        width: view.getUint32(16, false),
        height: view.getUint32(20, false),
      };
    }
    if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
      let offset = 2;
      while (offset < view.byteLength) {
        const marker = view.getUint16(offset, false);
        offset += 2;
        if (marker === 0xffc0 || marker === 0xffc2) {
          return {
            height: view.getUint16(offset + 3, false),
            width: view.getUint16(offset + 5, false),
          };
        }
        offset += view.getUint16(offset, false);
      }
    }
  } catch (_) {
    // fall through to defaults
  }
  return { width: 600, height: 380 };
}

/**
 * Detects the MIME type from a URL or data URI.
 */
function detectMimeType(url) {
  if (url.startsWith('data:')) {
    const mime = url.split(';')[0].split(':')[1];
    return mime || 'image/jpeg';
  }
  const ext = url.split('?')[0].split('.').pop().toLowerCase();
  const map = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
  return map[ext] || 'image/jpeg';
}

/**
 * Maps MIME type to docx ImageRun type string.
 */
function mimeToDocxType(mime) {
  const map = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/gif': 'gif',
    'image/webp': 'jpg',
  };
  return map[mime] || 'jpg';
}

/**
 * Scales or adapts dimensions for standard DUI card printing on Letter page.
 * Standard DUI card (ID-1) is 85.6mm x 53.98mm (ratio ~1.586).
 * At 96 DPI: 320px x 204px.
 * Two cards side-by-side = 640px wide, taking ~2.12 inches of height (~1/4 of letter page height with top margin).
 */
function calculateDuiDimensions(width, height, targetW = 312, targetH = 198) {
  if (!width || !height) return { width: targetW, height: targetH };
  const aspect = width / height;
  // If cropped close to standard card ratio (between 1.35 and 1.85), use exact target dims
  // so both front and reverse align perfectly in width and height.
  if (aspect >= 1.35 && aspect <= 1.85) {
    return { width: targetW, height: targetH };
  }
  const scaleW = targetW / width;
  const scaleH = targetH / height;
  const scale = Math.min(scaleW, scaleH);
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}

/**
 * Builds a docx ImageRun from a URL.
 */
async function buildImageRun(url) {
  try {
    const buffer = await urlToArrayBuffer(url);
    const mime = detectMimeType(url);
    const rawDims = getImageDimensions(buffer, mime);
    const dims = calculateDuiDimensions(rawDims.width, rawDims.height);
    const base64 = arrayBufferToBase64(buffer);
    return new ImageRun({
      data: base64,
      transformation: {
        width: dims.width,
        height: dims.height,
      },
      type: mimeToDocxType(mime),
    });
  } catch (err) {
    console.error('[generateDuiDocx] Failed to load image:', url, err);
    return null;
  }
}

/**
 * Generates and downloads a .docx file containing ONLY the DUI images
 * side-by-side at the top of a Letter page, centered horizontally.
 *
 * @param {object} client - Client object with duiFrente and/or duiVuelto fields
 */
export async function generateDuiDocx(client) {
  if (!client) throw new Error('No client provided');

  const frente = getDuiUrl(client.duiFrente);
  const vuelto = getDuiUrl(client.duiVuelto);

  if (!frente && !vuelto) throw new Error('El cliente no tiene fotografías del DUI registradas.');

  const runs = [];

  // Frente
  if (frente) {
    const frenteRun = await buildImageRun(frente);
    if (frenteRun) {
      runs.push(frenteRun);
    }
  }

  // Reverso
  if (vuelto) {
    const vueltoRun = await buildImageRun(vuelto);
    if (vueltoRun) {
      runs.push(vueltoRun);
    }
  }

  if (runs.length === 0) {
    throw new Error('No se pudieron procesar las fotografías del DUI.');
  }

  // Place both images side-by-side on the same line at the top, centered horizontally
  const children = [
    new Paragraph({
      children: runs,
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 0, line: 240 },
    }),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 12240,  // 8.5 in (Letter size)
              height: 15840, // 11.0 in (Letter size)
            },
            margin: {
              top: 1080,     // 0.75 in (~19.05 mm / 3/4 de pulgada)
              bottom: 1080,
              left: 1150,    // ~20.3 mm margin izquierdo
              right: 1150,   // ~20.3 mm margin derecho
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = (client.nombreCliente || 'Cliente').replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '');
  saveAs(blob, `DUI_${safeName}.docx`);
}
