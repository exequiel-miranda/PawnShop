/**
 * Script de migración: sube todas las plantillas .docx a Cloudinary
 * y las registra en MongoDB (PlantillaTemplate).
 *
 * Ejecutar con: node src/scripts/uploadTemplates.js
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve, join, dirname } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { uploadRawFile } from '../config/cloudinary.js';
import { PlantillaTemplate } from '../models/PlantillaTemplate.js';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));

const templates = [
  {
    file: 'declaracion_jurada_base.docx',
    clave: 'declaracion_jurada_base',
    nombre: 'Declaración Jurada',
    descripcion: 'Documento de declaración jurada para contratos de empeño'
  },
  {
    file: 'mutuo_base.docx',
    clave: 'mutuo_base',
    nombre: 'Contrato de Mutuo',
    descripcion: 'Contrato de mutuo para préstamos con garantía prendaria'
  },
  {
    file: 'dacion_base.docx',
    clave: 'dacion_base',
    nombre: 'Contrato de Dación en Pago',
    descripcion: 'Contrato de dación en pago'
  },
  {
    file: 'ticket_base.docx',
    clave: 'ticket_base',
    nombre: 'Ticket de Contrato',
    descripcion: 'Ticket de recibo para contratos de empeño'
  },
  {
    file: 'recibo_apartado.docx',
    clave: 'recibo_apartado',
    nombre: 'Recibo de Apartado',
    descripcion: 'Recibo para prendas en apartado/reserva'
  },
  {
    file: 'recibo_compra.docx',
    clave: 'recibo_compra',
    nombre: 'Recibo de Compra',
    descripcion: 'Recibo para compra directa de artículos'
  },
  {
    file: 'conoce_tu_cliente.docx',
    clave: 'conoce_tu_cliente',
    nombre: 'Conoce a tu cliente',
    descripcion: 'Formulario de perfil general y declaración del cliente (KYC)'
  },
  {
    file: 'autorizacion_datos.docx',
    clave: 'autorizacion_datos',
    nombre: 'Autorización de Datos Personales',
    descripcion: 'Consentimiento informado para el manejo de datos personales del cliente'
  }
];

const plantillasDir = resolve(__dirname, '../../../plantillas');
const outputFile = resolve(__dirname, '../config/templateUrls.json');

async function main() {
  console.log('=== Migración de plantillas a Cloudinary + MongoDB ===\n');

  // Connect to MongoDB
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB conectado.\n');
  } catch (err) {
    console.error('Error al conectar MongoDB:', err.message);
    process.exit(1);
  }

  const urls = {};
  let skipped = 0;
  let uploaded = 0;
  let errors = 0;

  for (const tpl of templates) {
    const filePath = join(plantillasDir, tpl.file);

    if (!existsSync(filePath)) {
      console.warn(`[OMITIDO] Archivo no encontrado localmente: ${filePath}`);
      // Check if already in DB
      const existing = await PlantillaTemplate.findOne({ clave: tpl.clave });
      if (existing) {
        urls[tpl.clave] = existing.cloudinaryUrl;
        console.log(`  -> Usando URL existente en MongoDB: ${existing.cloudinaryUrl}\n`);
        skipped++;
      }
      continue;
    }

    // Check if already registered in MongoDB
    const existing = await PlantillaTemplate.findOne({ clave: tpl.clave });
    if (existing) {
      console.log(`[OMITIDO] "${tpl.nombre}" ya existe en MongoDB. Usando URL existente.`);
      urls[tpl.clave] = existing.cloudinaryUrl;
      skipped++;
      continue;
    }

    console.log(`Subiendo ${tpl.file} ...`);
    const buffer = readFileSync(filePath);

    try {
      const result = await uploadRawFile(buffer, tpl.clave, 'plantillas');
      urls[tpl.clave] = result.secure_url;

      await PlantillaTemplate.create({
        nombre: tpl.nombre,
        descripcion: tpl.descripcion,
        clave: tpl.clave,
        cloudinaryPublicId: result.public_id,
        cloudinaryUrl: result.secure_url,
        tamanioBytes: buffer.length,
        activa: true
      });

      console.log(`  OK  ${result.secure_url}`);
      console.log(`  -> Registrado en MongoDB.\n`);
      uploaded++;
    } catch (err) {
      console.error(`  ERROR al subir ${tpl.file}:`, err.message);
      errors++;
    }
  }

  // Write templateUrls.json
  writeFileSync(outputFile, JSON.stringify(urls, null, 2), 'utf-8');
  console.log(`\n=== templateUrls.json actualizado: ${outputFile} ===`);
  console.log(`\nResumen: ${uploaded} subidas, ${skipped} omitidas, ${errors} errores.`);

  await mongoose.disconnect();
  process.exit(errors > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Error inesperado:', err);
  process.exit(1);
});
