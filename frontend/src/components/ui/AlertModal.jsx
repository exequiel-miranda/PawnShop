import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const VARIANT_STYLES = {
  warning: {
    icon: AlertTriangle,
    box: 'bg-amber-50 text-amber-600 border-amber-200',
    btn: 'bg-amber-600 hover:bg-amber-700'
  },
  danger: {
    icon: AlertCircle,
    box: 'bg-rose-50 text-rose-600 border-rose-200',
    btn: 'bg-rose-600 hover:bg-rose-700'
  },
  success: {
    icon: CheckCircle2,
    box: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    btn: 'bg-emerald-600 hover:bg-emerald-700'
  },
  info: {
    icon: Info,
    box: 'bg-blue-50 text-blue-600 border-blue-200',
    btn: 'bg-blue-600 hover:bg-blue-700'
  }
};

export const AlertModal = ({
  isOpen,
  onClose,
  title = 'Aviso',
  message = '',
  variant = 'warning',
  buttonText = 'Entendido'
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cfg = VARIANT_STYLES[variant] || VARIANT_STYLES.warning;
  const IconComponent = cfg.icon;

  return (
    <div
      className="fixed inset-0 z-[10050] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease]"
      onClick={onClose}
    >
      <div
        className="bg-(--bg-surface) rounded-2xl border border-(--border-light) shadow-2xl w-full max-w-[460px] overflow-hidden animate-[modalIn_0.18s_ease]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-(--border-light)">
          <h3 className="text-base font-bold text-(--text-primary) m-0">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-(--border) bg-transparent text-(--text-muted) hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="flex items-start gap-3.5">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${cfg.box}`}>
              <IconComponent size={20} />
            </div>
            <p className="text-sm text-(--text-secondary) leading-relaxed m-0 pt-1 whitespace-pre-line">
              {message}
            </p>
          </div>

          <div className="flex justify-end pt-3 border-t border-(--border-light)">
            <button
              type="button"
              onClick={onClose}
              className={`inline-flex items-center justify-center rounded-full border-none cursor-pointer transition-all font-semibold py-2 px-6 text-sm text-white shadow-xs ${cfg.btn}`}
            >
              {buttonText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
