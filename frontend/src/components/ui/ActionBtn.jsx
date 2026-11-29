/**
 * ActionBtn — Botón de acción estandarizado para tablas y tarjetas.
 *
 * Uso:
 *   <ActionBtn variant="view" tip="Ver detalle" onClick={...}><Eye size={17} /></ActionBtn>
 *
 * Variantes disponibles:
 *   view     → azul   (ver / detalle)
 *   edit     → verde  (editar / modificar)
 *   print    → gris   (imprimir / recibo)
 *   doc      → azul   (descargar documento)
 *   status   → ámbar  (cambiar estado / etiqueta)
 *   special  → ámbar  (acciones especiales: renovar, abonar, etc.) — alias de status
 *   danger   → rojo   (eliminar / desactivar)
 *   restore  → verde  (reactivar)
 *   disabled → gris apagado (no permitido)
 *
 * Props:
 *   variant   string    — nombre de la variante (default: 'view')
 *   tip       string    — texto del tooltip (data-tip + title)
 *   onClick   function  — manejador del clic
 *   disabled  boolean   — desactiva el botón
 *   type      string    — tipo HTML (default: 'button')
 *   className string    — clases adicionales opcionales
 *   children  node      — icono o contenido interno
 */

import React from 'react';

const TOOLTIP_CLASSES =
  'relative after:content-none hover:after:content-[attr(data-tip)] ' +
  'after:absolute after:bottom-[calc(100%+7px)] after:left-1/2 after:-translate-x-1/2 ' +
  'after:bg-(--text-primary) after:text-white after:text-[0.68rem] after:font-semibold ' +
  'after:py-[3px] after:px-[9px] after:rounded-(--r-sm) after:whitespace-nowrap ' +
  'after:pointer-events-none after:z-[400]';

const BASE_CLASSES =
  'inline-flex items-center justify-center w-9 h-9 rounded-lg border cursor-pointer ' +
  'p-0 shrink-0 transition-all duration-150 ease-in-out ' +
  'hover:scale-110 active:scale-95 focus:outline-none focus:ring-2 shadow-xs ' +
  TOOLTIP_CLASSES;

const DISABLED_CLASSES =
  'inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 ' +
  'bg-slate-100 text-slate-400 p-0 shrink-0 cursor-not-allowed opacity-60 shadow-xs';

const VARIANTS = {
  view:     'border-(--blue-border)  bg-(--blue-light)   text-(--blue)   hover:bg-blue-100   hover:border-blue-300   focus:ring-(--blue-border)',
  edit:     'border-(--accent-border) bg-(--accent-light) text-(--accent) hover:bg-emerald-100 hover:border-emerald-300 focus:ring-(--accent-border)',
  print:    'border-slate-200        bg-slate-100        text-slate-700  hover:bg-slate-200  hover:border-slate-300  focus:ring-slate-300',
  doc:      'border-(--blue-border)  bg-(--blue-light)   text-(--blue)   hover:bg-blue-100   hover:border-blue-300   focus:ring-(--blue-border)',
  status:   'border-(--amber-border) bg-(--amber-light)  text-(--amber)  hover:bg-amber-100  hover:border-amber-300  focus:ring-(--amber-border)',
  special:  'border-(--accent-border) bg-(--accent-light) text-(--accent) hover:bg-emerald-100 hover:border-emerald-300 focus:ring-(--accent-border)',
  cancel:   'border-red-300          bg-red-50           text-red-700    hover:bg-red-100    hover:border-red-400    focus:ring-red-300',
  danger:   'border-(--rose-border)  bg-(--rose-light)   text-(--rose)   hover:bg-rose-100   hover:border-rose-300   focus:ring-(--rose-border)',
  restore:  'border-(--accent-border) bg-(--accent-light) text-(--accent) hover:bg-emerald-100 hover:border-emerald-300 focus:ring-(--accent-border)',
  blacklist:'border-rose-300         bg-rose-100         text-rose-700   hover:bg-rose-200   hover:border-rose-400   focus:ring-rose-300',
};

export const ActionBtn = ({
  variant = 'view',
  tip,
  onClick,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...rest
}) => {
  if (disabled) {
    return (
      <button
        type={type}
        disabled
        className={`${DISABLED_CLASSES} ${className}`}
        title={tip}
        {...rest}
      >
        {children}
      </button>
    );
  }

  const variantClasses = VARIANTS[variant] ?? VARIANTS.view;

  return (
    <button
      type={type}
      className={`${BASE_CLASSES} ${variantClasses} ${className}`}
      data-tip={tip}
      title={tip}
      onClick={onClick}
      {...rest}
    >
      {children}
    </button>
  );
};

