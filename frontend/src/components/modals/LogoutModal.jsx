import React, { useEffect } from 'react';
import { LogOut, X, User } from 'lucide-react';
import { authService } from '../../services/authService';

export const LogoutModal = ({ isOpen, onClose, onConfirm }) => {
  const currentUser = authService.getCurrentUser();

  useEffect(() => {
    const handleKey = (e) => {
      if (!isOpen) return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'Enter') onConfirm();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, onConfirm]);

  if (!isOpen) return null;

  const getInitials = (name = '') =>
    name
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'U';

  return (
    <div
      className="fixed inset-0 bg-slate-950/50 backdrop-blur-[6px] z-500 flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease]"
      onClick={onClose}
    >
      <div
        className="bg-(--bg-surface) rounded-(--r-3xl) border border-(--border-light) shadow-[0_24px_64px_rgba(0,0,0,0.2),0_4px_16px_rgba(0,0,0,0.08)] w-full max-w-[420px] overflow-hidden animate-[modalIn_0.2s_ease] relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full border border-(--border) bg-transparent cursor-pointer flex items-center justify-center text-(--text-muted) hover:bg-(--rose-light) hover:border-(--rose-border) hover:text-(--rose) transition-all duration-150"
          title="Cerrar"
        >
          <X size={15} />
        </button>

        <div className="pt-8 px-7 pb-6 flex flex-col items-center text-center">
          {/* Glowing Icon Badge */}
          <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mb-4 shadow-sm ring-8 ring-rose-50/60">
            <LogOut size={28} className="translate-x-0.5" />
          </div>

          <h3 className="text-[1.25rem] font-extrabold text-(--text-primary) tracking-[-0.02em] mb-2">
            ¿Cerrar Sesión?
          </h3>

          <p className="text-sm text-(--text-muted) leading-relaxed mb-5">
            ¿Estás seguro de que deseas salir del sistema? Deberás ingresar tus credenciales nuevamente para acceder.
          </p>

          {/* Current User Pill/Card */}
          {currentUser && (
            <div className="w-full bg-(--bg-muted) border border-(--border-light) rounded-2xl p-3 flex items-center gap-3 mb-6 text-left">
              <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-sm shrink-0 shadow-xs">
                {getInitials(currentUser.nombreEmpleado || currentUser.alias)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-(--text-primary) truncate">
                  {currentUser.nombreEmpleado || currentUser.alias}
                </div>
                <div className="text-[0.72rem] text-(--text-muted) flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Usuario: <strong>{currentUser.alias || 'ADMIN'}</strong></span>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-3 w-full">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-full border border-(--border) bg-(--bg-surface) text-sm font-semibold text-(--text-secondary) hover:bg-(--bg-hover) hover:border-slate-300 transition-all cursor-pointer shadow-xs"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="flex-1 py-2.5 px-4 rounded-full border border-transparent bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_4px_14px_rgba(225,29,72,0.3)] hover:shadow-[0_6px_20px_rgba(225,29,72,0.4)] hover:-translate-y-px active:translate-y-0"
            >
              <LogOut size={16} />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

