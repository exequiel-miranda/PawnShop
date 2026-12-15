import mongoose from 'mongoose';

const InventoryItemSchema = new mongoose.Schema(
  {
    idInventario: { type: Number, required: true, unique: true, index: true },
    codigoArticulo: { type: String, required: true, unique: true, index: true },
    origen: { type: String, enum: ['contrato', 'manual'], required: true, default: 'manual', index: true },
    idContrato: { type: Number, default: null, index: true },
    idOriginalContrato: { type: Number, default: null },
    idPrenda: { type: String, default: null },
    idCliente: { type: Number, default: null, index: true },
    nombreCliente: { type: String, default: '' },
    descripcion: { type: String, required: true },
    costo: { type: Number, default: 0 },
    fechaTraslado: { type: String, required: true, index: true },
    fechaVenta: { type: String, default: null },
    estado: {
      type: String,
      enum: ['Disponible', 'Vendido', 'Inactivo'],
      default: 'Disponible',
      index: true
    },
    activo: { type: Boolean, default: true, index: true },
    trasladadoPorId: { type: Number, default: null },
    trasladadoPorNombre: { type: String, default: '' },
    notas: { type: String, default: '' }
  },
  { timestamps: true }
);

// Prevent the same contract prenda from being transferred twice into active inventory
InventoryItemSchema.index(
  { idContrato: 1, idPrenda: 1 },
  {
    unique: true,
    partialFilterExpression: {
      idContrato: { $type: 'number' },
      idPrenda: { $type: 'string' },
      activo: true
    }
  }
);

InventoryItemSchema.index({ codigoArticulo: 'text', descripcion: 'text', nombreCliente: 'text' });

export const InventoryItem = mongoose.model('InventoryItem', InventoryItemSchema);
