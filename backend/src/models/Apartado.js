import mongoose from 'mongoose';

const ApartadoSchema = new mongoose.Schema(
  {
    idApartado: { type: Number, required: true, unique: true, index: true },
    idOriginal: { type: Number, default: null, index: true },
    numeroRecibo: { type: String, default: '', index: true },

    // Client info
    idCliente: { type: Number, default: null, index: true },
    nombreCliente: { type: String, default: '', index: true },
    telefonoCliente: { type: String, default: '' },

    // Product info
    descripcionProducto: { type: String, required: true },
    marca: { type: String, default: '' },

    // Financials
    precioVenta: { type: Number, required: true, default: 0 },
    saldoAnterior: { type: Number, default: 0 },
    abono: { type: Number, default: null },
    saldoActual: { type: Number, default: 0 },
    cobroPorDesistir: { type: Number, default: 0 },

    // Dates
    fechaApartado: { type: String, required: true },
    fechaVencimientoReserva: { type: String, default: '' },

    // Employee
    idEmpleado: { type: Number, default: 1 },
    nombreEmpleado: { type: String, default: 'Administrador' },

    // Status
    estado: {
      type: String,
      enum: ['Activo', 'Pagado', 'Cancelado', 'Desistido', 'Vencido', 'Abonado'],
      default: 'Activo',
      index: true
    },
    activo: { type: Boolean, default: true, index: true },
    notas: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Apartado = mongoose.model('Apartado', ApartadoSchema);
