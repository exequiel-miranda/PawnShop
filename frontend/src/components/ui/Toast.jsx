import React, { useEffect } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

const configs = {
  success: { Icon: CheckCircle2,  cls: 'bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]' },
  error:   { Icon: XCircle,       cls: 'bg-[#fff1f2] text-[#be123c] border border-[#fecdd3]' },
  warning: { Icon: AlertTriangle, cls: 'bg-[#fffbeb] text-[#b45309] border border-[#fde68a]' },
  info:    { Icon: Info,          cls: 'bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]' },
};

const BASE = 'fixed bottom-6 right-6 z-9999 py-3 px-5 rounded-(--r-xl) text-sm font-semibold shadow-(--shadow-lg) flex items-center gap-[0.6rem] max-w-[380px] animate-[toastIn_0.25s_ease]';

export const Toast = ({ message, type = 'success', onClose, duration = 4000 }) => {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, duration);
    return () => clearTimeout(t);
  }, [message, duration, onClose]);

  if (!message) return null;

  const { Icon, cls } = configs[type] || configs.success;

  return (
    <div className={`${BASE} ${cls}`}>
      <Icon size={18} strokeWidth={2} />
      <span className="flex-1 text-sm font-semibold">{message}</span>
      <button
        onClick={onClose}
        className="bg-transparent border-none cursor-pointer p-0.5 flex opacity-60"
      >
        <X size={14} />
      </button>
    </div>
  );
};
