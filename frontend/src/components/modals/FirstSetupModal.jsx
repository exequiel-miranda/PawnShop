import React, { useState } from 'react';
import { KeyRound, UserPlus } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { authService } from '../../services/authService';
import { friendlyError } from '../../utils/friendlyError';
import { formatDui } from '../../utils/formatDui';

export const FirstSetupModal = ({ isOpen, onClose, onSetupSuccess }) => {
  const [form, setForm] = useState({
    alias: '',
    nombreEmpleado: '',
    duiEmpleado: '',
    nitEmpleado: '',
    fechaNacimientoEmpleado: '1990-01-01',
    clave: '',
    confirmClave: '',
    recoveryPin: '',
    confirmRecoveryPin: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanAlias = form.alias.trim();
    const cleanNombre = form.nombreEmpleado.trim();
    const cleanDui = form.duiEmpleado.trim();
    const cleanNit = form.nitEmpleado.trim();

    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanAlias)) {
      setError('El usuario debe tener entre 3 y 30 caracteres (letras, números, punto, guion o guion bajo).');
      return;
    }
    if (form.clave.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (form.clave !== form.confirmClave) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    const pin = form.recoveryPin.trim();
    const confirmPin = form.confirmRecoveryPin.trim();
    if (pin || confirmPin) {
      if (!/^\d{4,6}$/.test(pin)) {
        setError('El PIN de recuperación debe ser numérico de 4 a 6 dígitos.');
        return;
      }
      if (pin !== confirmPin) {
        setError('Los PIN de recuperación no coinciden.');
        return;
      }
    }

    setLoading(true);
    try {
      const user = await authService.setupFirstUser({
        alias: cleanAlias,
        nombreEmpleado: cleanNombre,
        duiEmpleado: cleanDui,
        nitEmpleado: cleanNit,
        fechaNacimientoEmpleado: form.fechaNacimientoEmpleado || '1990-01-01',
        clave: form.clave,
        confirmClave: form.confirmClave,
        ...(pin ? { recoveryPin: pin, confirmRecoveryPin: confirmPin } : {}),
      });
      onSetupSuccess(user);
    } catch (err) {
      setError(friendlyError(err, 'No se pudo completar la configuración inicial.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Configuración inicial (Primer uso)"
      subtitle="No hay empleados registrados. Crea el primer usuario Administrador del sistema."
      maxWidth="min(960px, 95vw)"
      disableBackdropClose={loading}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-(--text-secondary) mb-1">
              Usuario (Alias) *
            </label>
            <input
              type="text"
              value={form.alias}
              onChange={(e) => updateField('alias', e.target.value)}
              placeholder="Ej. ADMIN"
              required
              autoFocus
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-(--surface-muted) border border-(--border) text-(--text-primary) outline-none focus:border-(--accent)"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-(--text-secondary) mb-1">
              Nombre completo
            </label>
            <input
              type="text"
              value={form.nombreEmpleado}
              onChange={(e) => updateField('nombreEmpleado', e.target.value)}
              placeholder="Nombre y apellido (opcional)"
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-(--surface-muted) border border-(--border) text-(--text-primary) outline-none focus:border-(--accent)"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-(--text-secondary) mb-1">
              DUI
            </label>
            <input
              type="text"
              value={form.duiEmpleado}
              onChange={(e) => updateField('duiEmpleado', formatDui(e.target.value))}
              maxLength={10}
              inputMode="numeric"
              placeholder="00000000-0 (opcional)"
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-(--surface-muted) border border-(--border) text-(--text-primary) outline-none focus:border-(--accent)"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-(--text-secondary) mb-1">
              NIT
            </label>
            <input
              type="text"
              value={form.nitEmpleado}
              onChange={(e) => updateField('nitEmpleado', e.target.value)}
              placeholder="0000-000000-000-0 (opcional)"
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-(--surface-muted) border border-(--border) text-(--text-primary) outline-none focus:border-(--accent)"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-(--text-secondary) mb-1">
              Fecha de nacimiento
            </label>
            <input
              type="date"
              value={form.fechaNacimientoEmpleado}
              onChange={(e) => updateField('fechaNacimientoEmpleado', e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-(--surface-muted) border border-(--border) text-(--text-primary) outline-none focus:border-(--accent)"
            />
          </div>

          <div className="hidden sm:block" />

          <div>
            <label className="block text-xs font-semibold text-(--text-secondary) mb-1">
              Contraseña (mín. 6 caracteres) *
            </label>
            <input
              type="password"
              value={form.clave}
              onChange={(e) => updateField('clave', e.target.value)}
              placeholder="••••••••"
              required
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-(--surface-muted) border border-(--border) text-(--text-primary) outline-none focus:border-(--accent)"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-(--text-secondary) mb-1">
              Confirmar contraseña *
            </label>
            <input
              type="password"
              value={form.confirmClave}
              onChange={(e) => updateField('confirmClave', e.target.value)}
              placeholder="••••••••"
              required
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-(--surface-muted) border border-(--border) text-(--text-primary) outline-none focus:border-(--accent)"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-(--border)">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-(--text-secondary) mb-2">
            <KeyRound className="w-3.5 h-3.5 text-(--accent)" />
            <span>PIN de recuperación (opcional, 4 a 6 dígitos)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={form.recoveryPin}
              onChange={(e) => updateField('recoveryPin', e.target.value.replace(/\D/g, ''))}
              placeholder="PIN (opcional)"
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-(--surface-muted) border border-(--border) text-(--text-primary) outline-none focus:border-(--accent)"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={form.confirmRecoveryPin}
              onChange={(e) => updateField('confirmRecoveryPin', e.target.value.replace(/\D/g, ''))}
              placeholder="Confirmar PIN (opcional)"
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-(--surface-muted) border border-(--border) text-(--text-primary) outline-none focus:border-(--accent)"
            />
          </div>
        </div>

        {error && (
          <div className="text-xs font-medium text-(--danger) bg-(--danger)/10 border border-(--danger)/30 rounded-xl px-3.5 py-2.5">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-(--text-secondary) hover:bg-(--surface-muted) border border-(--border) bg-transparent cursor-pointer transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-(--accent) hover:bg-(--accent-hover) border-none cursor-pointer transition-colors disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            {loading ? 'Creando...' : 'Crear Administrador'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
