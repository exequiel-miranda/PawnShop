import mongoose from "mongoose";

const PrendaItemSchema = new mongoose.Schema(
  {
    idPrenda: { type: String, required: true },
    descripcion: { type: String, required: true },
    orden: { type: Number, default: 1 },
    trasladadaAInventario: { type: Boolean, default: false },
    idInventario: { type: Number, default: null },
    codigoArticulo: { type: String, default: "" },
    fechaTraslado: { type: String, default: null }
  },
  { _id: false }
);

const ContractSchema = new mongoose.Schema(
  {
    idContrato: { type: Number, required: true, unique: true, index: true },
    idCliente: { type: Number, required: true, index: true },
    nombreCliente: { type: String, default: "", index: true },
    idEmpleado: { type: Number, default: 1 },
    nombreEmpleado: { type: String, default: "Administrador" },
    idOriginal: { type: Number, default: null, index: true },
    prenda: { type: String, required: true },
    prendas: { type: [PrendaItemSchema], default: [] },
    prendaOriginalRespaldo: { type: String, default: "" },
    prendasConvertidas: { type: Boolean, default: false },
    cantidadPrestada: { type: Number, required: true },
    interes: { type: Number, default: 10 },
    aPagarRenovar: { type: Number, default: 0 },
    renovar: { type: String, default: "" },
    iva: { type: Number, default: 0 },
    cantidadPagar: { type: Number, required: true },
    plazo: { type: Number, default: 30 },
    fechaExpedicion: { type: String, required: true, index: true },
    fechaVencimiento: { type: String, default: "" },
    fechaTramite: { type: String, default: null },
    fechaEstimada: { type: String, default: null },
    fechaRenovado: { type: String, default: null },
    fechaLiquidacion: { type: String, default: null },
    fechaMora: { type: String, default: null },
    fechaVenta: { type: String, default: null },
    factura: { type: String, default: "" },
    motivo: { type: String, default: "" },
    notas: { type: String, default: "" },
    estado: {
      type: String,
      enum: [
        "Activo",
        "Activo con Retraso",
        "Liquidado",
        "En Espera",
        "Anulado",
        "Extraviado",
        "Devolución",
        "Renovado",
        "Cancelado",
        "Almoneda",
        "Mora",
        "Vendido",
        "Inactivo",
      ],
      default: "Activo",
      index: true,
    },
    activo: { type: Boolean, default: true, index: true },
    abono: { type: Number, default: 0 },
    sobreprestamo: { type: Number, default: 0 },
    idEmpleadoTransaccion: { type: Number, default: null },
    nombreEmpleadoTransaccion: { type: String, default: "" },
    idEmpleadoAbono: { type: Number, default: null },
    nombreEmpleadoAbono: { type: String, default: "" },
    idEmpleadoSobreprestamo: { type: Number, default: null },
    nombreEmpleadoSobreprestamo: { type: String, default: "" },
    comentarios: { type: String, default: "" },
    imagenes: [{ type: String }],
  },
  { timestamps: true },
);

// Compound text/search indices for ultra-fast query performance
ContractSchema.index({ nombreCliente: "text", prenda: "text" });

export const Contract = mongoose.model("Contract", ContractSchema);
