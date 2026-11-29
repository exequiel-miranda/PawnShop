import mongoose from 'mongoose';

const ConfigSchema = new mongoose.Schema(
  {
    interesPredeterminado: { type: Number, default: 9.4 },
    nombreEmpresa: { type: String, default: 'PawnShop' },
    moneda: { type: String, default: '$' }
  },
  { timestamps: true }
);

export const Config = mongoose.model('Config', ConfigSchema);
