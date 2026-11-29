import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Home } from 'lucide-react';

export const NotFoundPage = () => {
  return (
    <div className="text-center py-16 px-6">
      <AlertCircle size={64} color="#f43f5e" className="mb-4" />
      <h1 className="text-[2.5rem] font-extrabold">404 - Página no encontrada</h1>
      <p className="text-slate-400 mt-2 mb-6">
        La sección que estás buscando no existe o ha sido movida.
      </p>
      <Link to="/" className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-[0.6rem] px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]">
        <Home size={18} /> Volver al Inicio
      </Link>
    </div>
  );
};
