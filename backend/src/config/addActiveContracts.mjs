/**
 * Script: addActiveContracts.mjs
 * Agrega contratos Activos a los clientes que solo tienen contratos
 * Cancelados / Renovados en la BD, para que los totales se vean correctamente.
 *
 * Uso: node src/config/addActiveContracts.mjs
 */

import mongoose from 'mongoose';

const MONGO_URI = 'mongodb://127.0.0.1:27017/PawnShop';

// ── Esquemas mínimos ──────────────────────────────────────────────────────────
const ContractSchema = new mongoose.Schema({
  idContrato:       { type: Number, required: true, unique: true },
  idEmpleado:       { type: Number },
  idCliente:        { type: Number },
  idOriginal:       { type: Number, default: null },
  fechaExpedicion:  { type: String },
  fechaVencimiento: { type: String },
  fechaTramite:     { type: String, default: null },
  fechaMora:        { type: String, default: null },
  fechaVenta:       { type: String, default: null },
  factura:          { type: Number, default: null },
  cantidadPrestada: { type: Number },
  cantidadPagar:    { type: Number },
  plazo:            { type: Number, default: 30 },
  interes:          { type: Number, default: 9.4 },
  prenda:           { type: String },
  estado:           { type: String, default: 'Activo' },
  motivo:           { type: String, default: '' },
  notas:            { type: String, default: '' },
  abono:            { type: Number, default: 0 },
  sobreprestamo:    { type: Number, default: 0 },
  activo:           { type: Boolean, default: true }
}, { collection: 'contracts', versionKey: false });

const Contract = mongoose.model('Contract', ContractSchema);

// ── Helpers ───────────────────────────────────────────────────────────────────
const calcPagar = (prestamo, interes = 9.4) =>
  Number((prestamo * (1 + interes / 100)).toFixed(2));

// Fecha de expedición: hoy menos N días
const fechaHaceDias = (n = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10) + ' ' + d.toTimeString().slice(0, 8);
};

// Fecha de vencimiento: hoy más N días
const fechaEnDias = (n = 30) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10) + ' ' + d.toTimeString().slice(0, 8);
};

// ── Datos de contratos activos nuevos ─────────────────────────────────────────
// (uno por cliente que no tiene contratos activos)
const newActiveContracts = [
  // Cliente 11 - José Manuel Calderón Guardado
  { idCliente: 11, idEmpleado: 1, cantidadPrestada: 550, prenda: 'Tablet Samsung Galaxy Tab S9 con funda teclado y stylus S-Pen', motivo: 'Gastos escolares urgentes', diasAtras: 10, diasVencer: 20 },
  // Cliente 12 - Sandra Elizabeth Henríquez Velásquez
  { idCliente: 12, idEmpleado: 2, cantidadPrestada: 340, prenda: 'Anillos de oro 18K con piedras preciosas semi-preciosas (lote de 4)', motivo: 'Pago de renta mensual', diasAtras: 5, diasVencer: 25 },
  // Cliente 15 - Mario Antonio Benítez Carranza
  { idCliente: 15, idEmpleado: 3, cantidadPrestada: 680, prenda: 'Laptop HP Pavilion 15 i5-12va gen 8GB RAM 512GB SSD', motivo: 'Compra de repuestos automotrices', diasAtras: 8, diasVencer: 22 },
  // Cliente 17 - Jaime René Valencia Coto
  { idCliente: 17, idEmpleado: 4, cantidadPrestada: 920, prenda: 'Sistema de sonido JBL Bar 5.1 Surround con subwoofer inalámbrico', motivo: 'Liquidación de deudas personales', diasAtras: 3, diasVencer: 27 },
  // Cliente 19 - Oscar Armando Figueroa Lemus
  { idCliente: 19, idEmpleado: 1, cantidadPrestada: 460, prenda: 'Carabina de aire comprimido Walther LGV Master Ultra cal .177 con mira telescópica', motivo: 'Gastos médicos familiares', diasAtras: 12, diasVencer: 18 },
  // Cliente 23 - Nelson Geovanny Cruz Vásquez
  { idCliente: 23, idEmpleado: 2, cantidadPrestada: 390, prenda: 'Reloj Casio G-Shock GW-9400 Rangeman triple sensor solar', motivo: 'Capital para negocio temporal', diasAtras: 6, diasVencer: 24 },
  // Cliente 27 - Manuel Antonio Rivas Calderón
  { idCliente: 27, idEmpleado: 3, cantidadPrestada: 810, prenda: 'Motosierra Husqvarna 450 Rancher 50.2cc con barras 18 pulgadas y cadena', motivo: 'Pago de nómina empleados', diasAtras: 7, diasVencer: 23 },
  // Cliente 31 - Julio César Marroquín Solano
  { idCliente: 31, idEmpleado: 4, cantidadPrestada: 475, prenda: 'Compresora de aire portátil 50L Campbell Hausfeld con manguera y accesorios', motivo: 'Compra de materiales de plomería', diasAtras: 4, diasVencer: 26 },
  // Cliente 32 - Marcela Alejandra Guevara Lemus
  { idCliente: 32, idEmpleado: 1, cantidadPrestada: 620, prenda: 'Apple Watch Ultra 2 titanio 49mm GPS+Cellular con banda alpine', motivo: 'Gastos universitarios', diasAtras: 9, diasVencer: 21 },
  // Cliente 33 - Cristian Alexander Pineda Guardado
  { idCliente: 33, idEmpleado: 2, cantidadPrestada: 1100, prenda: 'DJI Mini 4 Pro Fly More Combo con mando RC 2 y bolsa de viaje', motivo: 'Inversión en equipo de producción', diasAtras: 2, diasVencer: 28 },
  // Cliente 34 - Vilma Yamileth Barillas de Zavaleta
  { idCliente: 34, idEmpleado: 3, cantidadPrestada: 730, prenda: 'Cadena de oro 18K 24gr tejido esclava + pulsera oro 14K 8gr', motivo: 'Capital de trabajo para inventario de ropa', diasAtras: 11, diasVencer: 19 },
  // Cliente 35 - Gerardo Antonio Flores Melgar
  { idCliente: 35, idEmpleado: 4, cantidadPrestada: 880, prenda: 'MacBook Air M2 13 pulgadas 8GB RAM 256GB SSD color medianoche', motivo: 'Pago anticipado de alquiler de local', diasAtras: 14, diasVencer: 16 },
];

async function main() {
  await mongoose.connect(MONGO_URI);
  console.log('✓ Conectado a MongoDB:', MONGO_URI);

  // Obtener el idContrato más alto actual
  const last = await Contract.findOne().sort({ idContrato: -1 }).lean();
  let nextId = (last?.idContrato || 162) + 1;
  console.log('Próximo idContrato:', nextId);

  // Verificar qué clientes ya tienen contratos activos
  const existing = await Contract.find({
    idCliente: { $in: newActiveContracts.map(c => c.idCliente) },
    estado: { $in: ['Activo', 'Activo con Retraso'] }
  }).lean();

  const clientsWithActive = new Set(existing.map(c => c.idCliente));
  console.log('Clientes que YA tienen contratos activos:', [...clientsWithActive]);

  const toInsert = [];
  for (const template of newActiveContracts) {
    if (clientsWithActive.has(template.idCliente)) {
      console.log(`  → Cliente ${template.idCliente}: ya tiene contrato activo, omitiendo.`);
      continue;
    }

    const prestado = template.cantidadPrestada;
    const interes = 9.4;
    const pagar = calcPagar(prestado, interes);

    toInsert.push({
      idContrato: nextId++,
      idEmpleado: template.idEmpleado,
      idCliente: template.idCliente,
      idOriginal: null,
      fechaExpedicion: fechaHaceDias(template.diasAtras),
      fechaVencimiento: fechaEnDias(template.diasVencer),
      fechaTramite: null,
      fechaMora: null,
      fechaVenta: null,
      factura: null,
      cantidadPrestada: prestado,
      cantidadPagar: pagar,
      plazo: 30,
      interes: interes,
      prenda: template.prenda,
      estado: 'Activo',
      motivo: template.motivo,
      notas: 'Contrato activo vigente.',
      abono: 0,
      sobreprestamo: 0,
      activo: true
    });
  }

  if (toInsert.length === 0) {
    console.log('\n✓ Todos los clientes ya tienen contratos activos. Nada que insertar.');
    await mongoose.disconnect();
    return;
  }

  console.log(`\nInsertando ${toInsert.length} contratos activos...`);
  await Contract.insertMany(toInsert);

  // Verificar resultado
  for (const c of toInsert) {
    console.log(`  ✓ Contrato ${c.idContrato} → Cliente ${c.idCliente} | $${c.cantidadPrestada} | ${c.prenda.slice(0, 50)}...`);
  }

  const total = await Contract.countDocuments();
  const activos = await Contract.countDocuments({ estado: { $in: ['Activo', 'Activo con Retraso'] } });
  console.log(`\n✓ Total contratos en DB: ${total} (${activos} activos/con retraso)`);
  console.log('✓ Seeder completado exitosamente.');

  await mongoose.disconnect();
}

main().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
