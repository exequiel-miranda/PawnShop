import mongoose from 'mongoose';

const ClientSchema = new mongoose.Schema(
  {
    idCliente: { type: Number, required: true, unique: true, index: true },
    nombreCliente: { type: String, required: true, index: true },
    tipoDocumento: { type: String, default: '1' },
    duiCliente: { type: String, default: '', index: true },
    nitCliente: { type: String, default: '' },
    telefonoCliente: { type: String, default: '' },
    generoCliente: { type: Boolean, default: true },
    fechaNacimientoCliente: { type: String, default: '' },
    edadCliente: { type: Number, default: 0 },
    oficioCliente: { type: String, default: '' },
    domicilioCliente: { type: String, default: '' },
    direccionCliente: { type: String, default: '' },
    fechaExpedicionDocCliente: { type: String, default: '' },
    emailCliente: { type: String, default: '' },
    ciudadaniaCliente: { type: String, default: '' },
    ocupacionActualCliente: { type: String, default: '' },
    lugarTrabajo: { type: String, default: '' },
    origenIngresosCliente: { type: String, default: '' },
    fechaEsperadaPago: { type: String, default: '' },
    frecuenciaPago: { type: String, default: '' },
    duiFrente: { type: String, default: '' },
    duiVuelto: { type: String, default: '' },
    comentarios: { type: String, default: '' },
    listaNegra: { type: Boolean, default: false, index: true },
    motivoListaNegra: { type: String, default: '' },
    fechaListaNegra: { type: String, default: '' },
    activo: { type: Boolean, default: true, index: true },
    estado: { type: String, default: 'Activo', index: true }
  },
  { timestamps: true }
);

export const Client = mongoose.model('Client', ClientSchema);
