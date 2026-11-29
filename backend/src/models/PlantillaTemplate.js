import mongoose from 'mongoose';

const PlantillaTemplateSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, unique: true, trim: true },
    descripcion: { type: String, default: '' },
    clave: { type: String, required: true, unique: true, trim: true },
    cloudinaryPublicId: { type: String, required: true },
    cloudinaryUrl: { type: String, required: true },
    tamanioBytes: { type: Number, default: 0 },
    activa: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const PlantillaTemplate = mongoose.model('PlantillaTemplate', PlantillaTemplateSchema);

