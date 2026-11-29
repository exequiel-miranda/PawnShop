import React from 'react';
import {
  X, User, Pencil, Trash2, RotateCcw,
  UserCheck, CreditCard, FileText, Briefcase,
  Calendar, Phone, Mail, Clock, ShieldCheck
} from 'lucide-react';
import { formatDate } from '../../utils/formatDate';

export const EmployeeDetailModal = ({
  isOpen,
  onClose,
  employee: emp,
  isCurrentUser = false,
  onEdit,
  onDelete,
  onReactivate
}) => {
  if (!isOpen || !emp) return null;

  const inactive = emp.estado === false || emp.estado === 'Inactivo';

  const getInitials = (name = '') =>
    name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();

  const avatarColors = ['#059669', '#2563eb', '#7c3aed', '#d97706', '#0891b2'];
  const avatarBg = avatarColors[(emp.idEmpleado || 1) % avatarColors.length];

  const calculateAge = (dateStr) => {
    if (!dateStr) return null;
    const birth = new Date(dateStr);
    if (isNaN(birth.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age >= 0 ? age : null;
  };

  const isMale = emp.generoEmpleado === true || emp.generoEmpleado === 'true' || emp.generoEmpleado === 1 || emp.generoEmpleado === '1';
  const generoText = isMale ? 'Masculino' : 'Femenino';
  const age = calculateAge(emp.fechaNacimientoEmpleado);

  return (
    <div
      className="fixed inset-0 bg-[rgba(15,23,42,0.5)] backdrop-blur-xs z-500 flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease]"
      onClick={onClose}
    >
      <div
        className="bg-(--bg-surface) rounded-2xl border border-(--border-light) shadow-[0_24px_64px_rgba(0,0,0,0.2)] w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden animate-[modalIn_0.2s_ease]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="py-4 px-6 border-b border-(--border-light) flex items-center justify-between shrink-0 bg-(--bg-muted)">
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-full shrink-0 flex items-center justify-center text-base font-bold text-white shadow-xs"
              style={{ background: avatarBg }}
            >
              {getInitials(emp.nombreEmpleado)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[0.7rem] font-bold uppercase tracking-wider text-(--text-muted)">
                  Empleado #{emp.idEmpleado}
                </span>
                {isCurrentUser && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[0.65rem] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Sesión actual
                  </span>
                )}
              </div>
              <div className="text-lg font-extrabold text-[#0f172a] leading-tight">
                {emp.nombreEmpleado}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {inactive ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">
                Inactivo
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                Activo
              </span>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-(--text-muted) hover:text-(--text-primary) hover:bg-(--bg-surface) transition border border-transparent hover:border-(--border) cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Tarjetas de Documentos Principales (DUI y NIT) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-(--bg-muted) rounded-xl p-3.5 border border-(--border-light) flex flex-col gap-1">
              <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) flex items-center gap-1.5">
                <CreditCard size={13} className="text-emerald-700" /> Documento Único (DUI)
              </span>
              <span className="text-sm font-bold font-mono text-[#0f172a]">
                {emp.duiEmpleado || '—'}
              </span>
            </div>

            <div className="bg-(--bg-muted) rounded-xl p-3.5 border border-(--border-light) flex flex-col gap-1">
              <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) flex items-center gap-1.5">
                <FileText size={13} className="text-blue-700" /> Número de NIT
              </span>
              <span className="text-sm font-bold font-mono text-[#0f172a]">
                {emp.nitEmpleado || '—'}
              </span>
            </div>
          </div>

          {/* Información del Sistema y Cuenta */}
          <div className="bg-(--bg-surface) rounded-xl border border-(--border-light) p-4 space-y-3">
            <div className="text-[0.72rem] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 pb-2 border-b border-(--border-light)">
              <ShieldCheck size={14} className="text-emerald-700" /> Datos de Acceso y Sistema
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) flex items-center gap-1.5">
                  <UserCheck size={12} className="text-blue-600" /> Usuario / Alias
                </span>
                <div>
                  <span className="inline-flex items-center py-0.5 px-2.5 text-xs font-bold rounded-full border bg-blue-50 text-blue-700 border-blue-200">
                    {emp.alias}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) flex items-center gap-1.5">
                  <Briefcase size={12} className="text-slate-600" /> Cargo / Puesto
                </span>
                <span className="text-sm font-semibold text-(--text-primary)">
                  {emp.oficioEmpleado || 'Cajero'}
                </span>
              </div>
            </div>
          </div>

          {/* Información Personal */}
          <div className="bg-(--bg-surface) rounded-xl border border-(--border-light) p-4 space-y-3">
            <div className="text-[0.72rem] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 pb-2 border-b border-(--border-light)">
              <User size={14} className="text-emerald-700" /> Información Personal
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">
                  Género
                </span>
                <span className="text-sm font-semibold text-(--text-primary)">
                  {generoText}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) flex items-center gap-1.5">
                  <Calendar size={12} className="text-emerald-700" /> Fecha Nacimiento
                </span>
                <span className="text-sm font-semibold text-(--text-primary)">
                  {formatDate(emp.fechaNacimientoEmpleado)}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">
                  Edad
                </span>
                <span className="text-sm font-semibold text-(--text-primary)">
                  {age !== null ? `${age} años` : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Información de Contacto y Fechas (si existen) */}
          <div className="bg-(--bg-surface) rounded-xl border border-(--border-light) p-4 space-y-3">
            <div className="text-[0.72rem] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 pb-2 border-b border-(--border-light)">
              <Phone size={14} className="text-emerald-700" /> Contacto y Registro
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) flex items-center gap-1.5">
                  <Phone size={12} className="text-emerald-700" /> Teléfono
                </span>
                <span className="text-sm font-semibold text-(--text-primary)">
                  {emp.telefonoEmpleado || 'No registrado'}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) flex items-center gap-1.5">
                  <Mail size={12} className="text-emerald-700" /> Correo
                </span>
                <span className="text-sm font-semibold text-(--text-primary) break-all">
                  {emp.correoEmpleado || 'No registrado'}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) flex items-center gap-1.5">
                  <Clock size={12} className="text-emerald-700" /> Registro en Sistema
                </span>
                <span className="text-sm font-semibold text-(--text-primary)">
                  {emp.createdAt ? formatDate(emp.createdAt) : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 px-6 border-t border-(--border-light) bg-(--bg-muted) flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            {!inactive && onEdit && (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 cursor-pointer shadow-xs transition"
                onClick={() => { onClose(); onEdit(emp); }}
              >
                <Pencil size={13} /> Editar Empleado
              </button>
            )}

            {inactive && onReactivate ? (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-full text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 cursor-pointer transition"
                onClick={() => { onClose(); onReactivate(emp.idEmpleado); }}
              >
                <RotateCcw size={13} /> Reactivar Empleado
              </button>
            ) : isCurrentUser ? (
              <span
                className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-full text-xs font-semibold text-slate-500 bg-slate-100 border border-slate-200"
                title="No puede desactivar su propio usuario de sesión actual"
              >
                Sesión actual (No se puede desactivar)
              </span>
            ) : onDelete ? (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-full text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer transition"
                onClick={() => { onClose(); onDelete(emp); }}
              >
                <Trash2 size={13} /> Desactivar Empleado
              </button>
            ) : null}
          </div>

          <button
            type="button"
            className="py-2 px-4 rounded-full text-xs font-semibold text-slate-700 bg-(--bg-surface) hover:bg-(--bg-hover) border border-(--border) cursor-pointer transition"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
