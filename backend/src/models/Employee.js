import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const EmployeeSchema = new mongoose.Schema(
  {
    idEmpleado: { type: Number, required: true, unique: true, index: true },
    alias: { type: String, required: true, unique: true },
    clave: { type: String, required: true, default: '$2b$10$wT8K8U1yZ1oG7VdE9pQzXe8g7h6j5k4l3m2n1o0p9q8r7s6t5u4v' },
    nombreEmpleado: { type: String, required: true },
    generoEmpleado: { type: Boolean, required: true, default: true },
    fechaNacimientoEmpleado: { type: String, required: true },
    duiEmpleado: { type: String, required: true },
    nitEmpleado: { type: String, required: true },
    oficioEmpleado: { type: String, default: 'Cajero' },
    correoEmpleado: { type: String, default: '' },
    telefonoEmpleado: { type: String, default: '' },
    estado: { type: Boolean, default: true },

    // Seguridad y recuperación mediante PIN
    recoveryPinHash: { type: String, default: null },
    recoveryAttempts: { type: Number, default: 0 },
    recoveryLockedUntil: { type: Date, default: null },
    recoveryTokenHash: { type: String, default: null },
    recoveryTokenExpiresAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    sessionVersion: { type: Number, default: 1 }
  },
  { timestamps: true }
);

// Helper method to check password
EmployeeSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.clave || !candidatePassword) return false;
  if (/^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$/.test(this.clave)) {
    return await bcrypt.compare(candidatePassword, this.clave);
  }
  return this.clave === candidatePassword;
};

export const Employee = mongoose.model('Employee', EmployeeSchema);
