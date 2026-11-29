import mongoose from 'mongoose';

const PurchaseSchema = new mongoose.Schema(
  {
    idCompra: { type: Number, required: true, unique: true, index: true },
    numeroRecibo: { type: String, default: '', index: true },
    idEmpleado: { type: Number, required: true },
    nombreEmpleado: { type: String, default: '' },
    idCliente: { type: Number, default: null, index: true },
    nombreCliente: { type: String, default: '', index: true },
    duiCliente: { type: String, default: '', index: true },
    fechaExpedicionDocCliente: { type: String, default: '' },
    nitCliente: { type: String, default: '' },
    direccionCliente: { type: String, default: '' },
    telefonoCliente: { type: String, default: '' },
    fotoDocumento: { type: String, default: '' },
    duiFrente: { type: String, default: '' },
    duiVuelto: { type: String, default: '' },
    prenda: { type: String, default: '', index: true },
    descripcion: { type: String, default: '' },
    precio: { type: Number, default: 0 },
    precioCompra: { type: Number, default: 0 },
    fechaCompra: { type: String, default: '' },
    valorVenta: { type: Number, default: null },
    fechaVenta: { type: String, default: '' },
    activo: { type: Boolean, default: true, index: true },
    estado: { type: String, default: 'Activo', index: true }
  },
  { timestamps: true }
);

export const Purchase = mongoose.model('Purchase', PurchaseSchema);
