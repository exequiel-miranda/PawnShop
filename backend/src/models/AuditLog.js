import mongoose from 'mongoose';

const AuditLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, index: true },
    entity: { type: String, default: 'Employee' },
    targetId: { type: Number, default: null },
    targetAlias: { type: String, default: '' },
    performedById: { type: Number, default: null },
    performedByAlias: { type: String, default: '' },
    ip: { type: String, default: '' },
    status: { type: String, enum: ['success', 'failure', 'blocked'], default: 'success' },
    detail: { type: String, default: '' }
  },
  { timestamps: true }
);

export const AuditLog = mongoose.model('AuditLog', AuditLogSchema);
