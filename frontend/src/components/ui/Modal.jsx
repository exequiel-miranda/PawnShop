import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export const Modal = ({ isOpen, onClose, title, subtitle, headerCenter = null, children, maxWidth = '760px', disableBackdropClose = false }) => {
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape' && isOpen) onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-[rgba(15,23,42,0.4)] backdrop-blur-[6px] z-500 flex items-center justify-center p-6 animate-[fadeIn_0.15s_ease]"
      onClick={disableBackdropClose ? undefined : onClose}
    >
      <div
        className="bg-(--bg-surface) rounded-(--r-3xl) border border-(--border-light) shadow-[0_24px_64px_rgba(0,0,0,0.16),0_4px_16px_rgba(0,0,0,0.06)] w-full max-h-[90vh] flex flex-col overflow-hidden animate-[modalIn_0.2s_ease]"
        style={{ maxWidth }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-center gap-4 pt-6 px-7 pb-5 border-b border-(--border-light) shrink-0">
          <div className="min-w-0">
            <h3 className="text-[1.05rem] font-bold text-(--text-primary)">{title}</h3>
            {subtitle && (
              <p className="text-[0.8rem] text-(--text-muted) mt-0.5">{subtitle}</p>
            )}
          </div>
          {headerCenter && (
            <div className="flex-1 flex justify-center">
              {headerCenter}
            </div>
          )}
          <button className="w-8 h-8 rounded-(--r-sm) border-[1.5px] border-(--border) bg-transparent cursor-pointer flex items-center justify-center text-(--text-muted) transition-all duration-150 hover:bg-(--rose-light) hover:border-(--rose-border) hover:text-(--rose) shrink-0" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain py-6 px-7">
          {children}
        </div>
      </div>
    </div>
  );
};
