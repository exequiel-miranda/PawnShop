/**
 * sync_dui_images.mjs
 * 
 * Lee el mapeo idCliente -> duiFrente, duiVuelto del SQL exportado de MySQL
 * y actualiza los documentos en MongoDB para que coincidan exactamente.
 * 
 * Uso: node backend/scripts/sync_dui_images.mjs
 */

import { readFileSync } from 'fs';
import { createConnection } from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SQL_PATH = path.resolve(
  __dirname,
  '../../..',
  'C:/Users/Estudiante/.gemini/antigravity/brain/8f1579f5-1f6c-4884-8d0f-3dddff4f9273/.user_uploaded/media_1794257877658_c4947f7b.sql'
);

const MONGO_URI = 'mongodb://127.0.0.1:27017/PawnShop';

// ─── 1. Parsear el SQL ────────────────────────────────────────────────────────
console.log('📄 Leyendo SQL...');
const sql = readFileSync(SQL_PATH, 'utf8');

// Patrón: (idCliente, nombre, genero, fechaNac, tipoDoc, dui, nit, oficio, domicilio, tel, duiFrente, duiVuelto, comentarios, direccion)
const pattern = /\((\d+),'([^']*)',[^,]*,'[^']*','[^']*','[^']*',[^,]*,'[^']*','[^']*','[^']*','([^']*)','([^']*)'/g;

const mapping = {}; // { idCliente: { duiFrente, duiVuelto } }
let m;
while ((m = pattern.exec(sql)) !== null) {
  const id = parseInt(m[1]);
  const frente = m[3].trim();
  const vuelto = m[4].trim();
  mapping[id] = { duiFrente: frente, duiVuelto: vuelto };
}

const total = Object.keys(mapping).length;
console.log(`✅ Encontrados ${total} clientes en el SQL`);
console.log('Muestra:', Object.entries(mapping).slice(0, 3));

// ─── 2. Conectar a MongoDB ────────────────────────────────────────────────────
console.log('\n🔌 Conectando a MongoDB...');
const conn = await createConnection(MONGO_URI).asPromise();
const db = conn.db;
const collection = db.collection('clients');

// ─── 3. Actualizar documentos ─────────────────────────────────────────────────
console.log('🔄 Actualizando imágenes DUI en MongoDB...\n');

let updated = 0;
let skipped = 0;
let notFound = 0;
let noChange = 0;

for (const [idStr, { duiFrente, duiVuelto }] of Object.entries(mapping)) {
  const idCliente = parseInt(idStr);
  
  // Solo actualizar si hay al menos un archivo de imagen
  if (!duiFrente && !duiVuelto) {
    skipped++;
    continue;
  }

  // Buscar el cliente actual
  const existing = await collection.findOne({ idCliente });
  if (!existing) {
    console.warn(`  ⚠️  Cliente ID ${idCliente} no encontrado en MongoDB`);
    notFound++;
    continue;
  }

  // Solo actualizar si hay diferencia
  if (existing.duiFrente === duiFrente && existing.duiVuelto === duiVuelto) {
    noChange++;
    continue;
  }

  const setFields = {};
  if (duiFrente) setFields.duiFrente = duiFrente;
  if (duiVuelto) setFields.duiVuelto = duiVuelto;

  await collection.updateOne({ idCliente }, { $set: setFields });
  console.log(`  ✓ ID ${idCliente.toString().padStart(3)} | ${duiFrente} | ${duiVuelto}`);
  updated++;
}

console.log(`
════════════════════════════════════
 Resumen de sincronización DUI
════════════════════════════════════
 ✅ Actualizados:   ${updated}
 🔁 Sin cambio:     ${noChange}
 ⏭️  Sin imagen:    ${skipped}
 ❌ No encontrado:  ${notFound}
════════════════════════════════════
`);

await conn.close();
console.log('✅ Conexión cerrada. ¡Listo!');

