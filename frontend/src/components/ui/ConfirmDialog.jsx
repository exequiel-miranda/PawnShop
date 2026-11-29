import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export const ConfirmDialog = ({ isOpen, onClose, onConfirm, title, message, danger = false, confirmLabel }) => {
  if (!isOpen) return null;

  const handleConfirm = () => { onConfirm(); onClose(); };

  const btnCommon = 'inline-flex items-center justify-center gap-[0.4rem] py-[0.6rem] px-5 text-sm rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold';

  return (
    <div className="fixed inset-0 bg-[rgba(15,23,42,0.4)] backdrop-blur-[6px] z-500 flex items-center justify-center p-6 animate-[fadeIn_0.15s_ease]" onClick={onClose}>
      <div
        className="bg-(--bg-surface) rounded-(--r-3xl) border border-(--border-light) shadow-[0_24px_64px_rgba(0,0,0,0.16),0_4px_16px_rgba(0,0,0,0.06)] w-full max-w-105 max-h-[90vh] flex flex-col overflow-hidden animate-[modalIn_0.2s_ease]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center pt-6 px-7 pb-2 shrink-0">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-(--r-lg) flex items-center justify-center shrink-0 ${danger ? 'bg-(--rose-light)' : 'bg-(--amber-light)'}`}
            >
              <AlertTriangle size={20} color={danger ? 'var(--rose)' : 'var(--amber)'} strokeWidth={2} />
            </div>
            <h3 className="text-[1.05rem] font-bold text-(--text-primary)">{title}</h3>
          </div>
          <button className="w-8 h-8 rounded-(--r-sm) border-[1.5px] border-(--border) bg-transparent cursor-pointer flex items-center justify-center text-(--text-muted) transition-all duration-150 hover:bg-(--rose-light) hover:border-(--rose-border) hover:text-(--rose)" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="flex-1 overflow-y-auto pt-3 px-7 pb-2">
          <p className="text-sm text-(--text-secondary) leading-[1.6]">{message}</p>
        </div>

        <div className="pt-5 px-7 pb-6 border-t border-(--border-light) flex justify-end gap-[0.65rem] shrink-0">
          <button
            className={`${btnCommon} bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1]`}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            className={danger
              ? `${btnCommon} border-transparent bg-(--rose) text-white shadow-[0_4px_14px_rgba(225,29,72,0.2)] hover:bg-[#be123c]`
              : `${btnCommon} border-transparent bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]`}
            onClick={handleConfirm}
          >
            {confirmLabel ?? (danger ? 'Sí, eliminar' : 'Confirmar')}
          </button>
        </div>
      </div>
    </div>
  );
};
