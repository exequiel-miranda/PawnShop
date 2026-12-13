import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  headerCenter = null,
  children,
  maxWidth = '96vw',
  disableBackdropClose = false
}) => {
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape' && isOpen) onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-[rgba(15,23,42,0.45)] backdrop-blur-[6px] z-500 flex items-center justify-center p-0 sm:p-3 md:p-4 animate-[fadeIn_0.15s_ease]"
      onClick={disableBackdropClose ? undefined : onClose}
    >
      <div
        className="bg-(--bg-surface) rounded-none sm:rounded-(--r-2xl) md:rounded-(--r-3xl) border-0 sm:border border-(--border-light) shadow-[0_24px_64px_rgba(0,0,0,0.18),0_4px_16px_rgba(0,0,0,0.06)] w-full h-dvh sm:h-auto max-h-dvh sm:max-h-[94vh] flex flex-col overflow-hidden animate-[modalIn_0.2s_ease]"
        style={{ maxWidth }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-center gap-3 flex-wrap sm:flex-nowrap pt-4 px-4 pb-3.5 sm:pt-5 sm:px-6 sm:pb-4 border-b border-(--border-light) shrink-0">
          <div className="min-w-0 flex-1 sm:flex-initial">
            <h3 className="text-[1.02rem] sm:text-[1.08rem] font-bold text-(--text-primary) leading-snug">{title}</h3>
            {subtitle && (
              <p className="text-[0.78rem] text-(--text-muted) mt-0.5 leading-snug">{subtitle}</p>
            )}
          </div>
          {headerCenter && (
            <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 flex justify-center pt-1 sm:pt-0">
              {headerCenter}
            </div>
          )}
          <button
            type="button"
            className="order-2 sm:order-3 w-8 h-8 rounded-(--r-sm) border-[1.5px] border-(--border) bg-transparent cursor-pointer flex items-center justify-center text-(--text-muted) transition-all duration-150 hover:bg-(--rose-light) hover:border-(--rose-border) hover:text-(--rose) shrink-0"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:py-5 sm:px-6">
          {children}
        </div>
      </div>
    </div>
  );
};
