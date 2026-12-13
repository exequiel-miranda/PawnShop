import React from 'react';

const BASE = 'inline-flex items-center justify-center text-center min-w-[132px] whitespace-nowrap py-[0.22rem] px-[0.65rem] text-[0.72rem] font-bold rounded-full tracking-[0.02em] border';

const VARIANTS = {
  activo:              'bg-[#ecfdf5] text-[#047857] border-[#a7f3d0]',
  'activo con retraso': 'bg-[#fffbeb] text-[#b45309] border-[#fde68a]',
  mora:                'bg-[#fff1f2] text-[#be123c] border-[#fecdd3]',
  liquidado:           'bg-[#ecfdf5] text-[#065f46] border-[#6ee7b7]',
  cancelado:           'bg-[#f1f5f9] text-[#475569] border-[#e2e8f0]',
  renovado:            'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]',
  vencido:             'bg-[#fef2f2] text-[#991b1b] border-[#fecaca]',
  vendido:             'bg-[#f5f3ff] text-[#6d28d9] border-[#ddd6fe]',
  inactivo:            'bg-[#f1f5f9] text-[#64748b] border-[#cbd5e1]',
};

export const Badge = ({ status }) => {
  if (!status) return null;

  const variantClass = VARIANTS[status.toLowerCase()] || VARIANTS.activo;

  return <span className={`${BASE} ${variantClass}`}>{status}</span>;
};
