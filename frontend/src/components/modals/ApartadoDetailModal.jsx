import React from 'react';
import {
  X, Tag, DollarSign, Printer, FileDown, Pencil,
  Trash2, RotateCcw, Calendar, User, Phone, Clock, AlertCircle
} from 'lucide-react';
import { formatDate } from '../../utils/formatDate';
import { formatCurrency } from '../../utils/formatCurrency';

export const ApartadoDetailModal = ({
  isOpen,
  onClose,
  apartado: item,
  onEdit,
  onAbonar,
  onPrintRecibo,
  onDownloadWord,
  onCancel,
  onReactivate
}) => {
  if (!isOpen || !item) return null;

  const inactive = item.activo === false || item.estado === 'Cancelado';
  const precio = parseFloat(item.precioVenta) || 0;
  const abono = parseFloat(item.abono) || 0;
  const saldoAct = item.saldoActual !== undefined ? parseFloat(item.saldoActual) : Math.max(0, precio - abono);
  const totalAbonadoPrenda = Math.max(0, precio - (item.estado === 'Pagado' ? 0 : saldoAct));
  const desistir = parseFloat(item.cobroPorDesistir) || 5;

  const getStatusBadge = (estado) => {
    switch (estado) {
      case 'Activo':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">Activo</span>;
      case 'Pagado':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-200">Pagado</span>;
      case 'Abonado':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200">Abonado</span>;
      case 'Vencido':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">Vencido</span>;
      case 'Cancelado':
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">Cancelado</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200">{estado}</span>;
    }
  };

  const Field = ({ label, value, highlight }) => (
    value != null && value !== '' && value !== '—' ? (
      <div className="flex flex-col gap-0.5">
        <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">{label}</span>
        <span className="text-sm font-semibold leading-snug break-words" style={{ color: highlight || 'var(--text-primary)' }}>
          {value}
        </span>
      </div>
    ) : null
  );

  const SectionTitle = ({ children, icon: Icon }) => (
    <div className="flex items-center gap-1.5 mb-2.5 pb-1 border-b border-(--border-light)">
      {Icon && <Icon size={14} className="text-emerald-700" />}
      <span className="text-[0.72rem] font-extrabold uppercase tracking-wider text-emerald-800">
        {children}
      </span>
    </div>
  );

  return (
    <div
      className="fixed inset-0 bg-[rgba(15,23,42,0.5)] backdrop-blur-xs z-500 flex items-center justify-center p-0 sm:p-3 md:p-4 animate-[fadeIn_0.15s_ease]"
      onClick={onClose}
    >
      <div
        className="bg-(--bg-surface) rounded-none sm:rounded-(--r-2xl) md:rounded-(--r-3xl) border-0 sm:border border-(--border-light) shadow-[0_24px_64px_rgba(0,0,0,0.2)] w-full max-w-[96vw] h-dvh sm:h-auto max-h-dvh sm:max-h-[94vh] flex flex-col overflow-hidden animate-[modalIn_0.2s_ease]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="py-4 px-6 border-b border-(--border-light) flex items-center justify-between shrink-0 bg-(--bg-muted)">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 shadow-xs">
              <Tag size={20} />
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[0.7rem] font-bold uppercase tracking-wider text-(--text-muted)">
                  {item.numeroRecibo ? `Recibo ${item.numeroRecibo}` : `Apartado ${item.idApartado}`}
                </span>
                {item.idOriginal && (
                  <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[0.65rem] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    Original {item.idOriginal}
                  </span>
                )}
              </div>
              <div className="text-lg font-extrabold text-[#0f172a] leading-tight">
                {item.descripcionProducto}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {getStatusBadge(item.estado)}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-(--text-muted) hover:text-(--text-primary) hover:bg-(--bg-surface) transition border border-transparent hover:border-(--border) cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 2-Column Responsive Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Columna Izquierda: Información del Apartado (8-9 cols) */}
          <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-5">
            {/* SECCIÓN: Financiero / Saldo */}
            <div>
              <SectionTitle icon={DollarSign}>Estado de Cuenta y Saldos</SectionTitle>
              <div className="bg-(--bg-muted) rounded-xl p-4 border border-(--border-light) grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">Precio de Venta</span>
                  <span className="text-lg font-bold text-(--text-primary)">
                    {formatCurrency(precio)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">Saldo Anterior</span>
                  <span className="text-base font-semibold text-(--text-secondary)">
                    {formatCurrency(item.saldoAnterior !== undefined ? item.saldoAnterior : precio)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">Abono de este Recibo</span>
                  <span className={`text-lg font-bold ${abono > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {abono > 0 ? `+${formatCurrency(abono)}` : formatCurrency(0)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[0.68rem] font-bold uppercase tracking-wider text-[#0f172a]">Saldo Pendiente</span>
                  <span className="text-xl font-black text-rose-600">
                    {formatCurrency(saldoAct)}
                  </span>
                </div>
                {item.idOriginal && totalAbonadoPrenda > abono && (
                  <div className="col-span-2 sm:col-span-4 flex justify-between items-center text-sm pt-2.5 border-t border-(--border-light)">
                    <span className="text-(--text-secondary) font-medium">Total Abonado Acumulado</span>
                    <span className="text-base font-extrabold text-emerald-700">
                      {formatCurrency(totalAbonadoPrenda)}
                    </span>
                  </div>
                )}
              </div>

              <div className="text-xs text-slate-600 bg-amber-50/80 p-3 rounded-xl border border-amber-200 mt-3 flex items-center gap-2">
                <AlertCircle size={15} className="text-amber-700 shrink-0" />
                <span>
                  Si el cliente desiste de la compra se le descontará <strong className="text-slate-900">{formatCurrency(desistir)}</strong> del anticipo.
                </span>
              </div>
            </div>

            {/* Fila 2: Producto, Cliente, Plazos y Fechas */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              {/* SECCIÓN: Producto */}
              <div className="flex flex-col">
                <SectionTitle icon={Tag}>Prenda / Producto Reservado</SectionTitle>
                <div className="grid grid-cols-1 gap-3.5 bg-(--bg-surface) p-4 rounded-xl border border-(--border-light) flex-1">
                  <Field label="Descripción de Producto" value={item.descripcionProducto} />
                  <Field label="Marca" value={item.marca || '—'} />
                </div>
              </div>

              {/* SECCIÓN: Cliente */}
              <div className="flex flex-col">
                <SectionTitle icon={User}>Cliente</SectionTitle>
                <div className="grid grid-cols-1 gap-3.5 bg-(--bg-surface) p-4 rounded-xl border border-(--border-light) flex-1">
                  <Field label="Nombre Completo" value={item.nombreCliente} />
                  <Field label="Teléfono de Contacto" value={item.telefonoCliente || '—'} />
                </div>
              </div>

              {/* SECCIÓN: Fechas */}
              <div className="flex flex-col">
                <SectionTitle icon={Calendar}>Plazos y Fechas</SectionTitle>
                <div className="grid grid-cols-1 gap-3.5 bg-(--bg-surface) p-4 rounded-xl border border-(--border-light) flex-1">
                  <Field label="Fecha de Apartado" value={formatDate(item.fechaApartado)} />
                  <Field label="Vencimiento de la Reserva" value={formatDate(item.fechaVencimientoReserva)} highlight="#d97706" />
                </div>
              </div>
            </div>

            {/* Notas */}
            {item.notas && (
              <div>
                <div className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) mb-1">
                  Notas / Observaciones
                </div>
                <div className="text-xs text-(--text-secondary) italic bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  {item.notas}
                </div>
              </div>
            )}
          </div>

          {/* Columna Derecha: Panel Lateral de Acciones */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4 lg:sticky lg:top-0">
            <div className="bg-(--bg-muted) border border-(--border-light) rounded-2xl p-5 flex flex-col gap-3 shadow-sm">
              <div className="flex items-center justify-between pb-2 border-b border-(--border-light)">
                <span className="text-xs font-black uppercase tracking-wider text-[#0f172a]">
                  Acciones Rápidas
                </span>
                <span className="text-[0.7rem] text-(--text-muted)">
                  {item.numeroRecibo ? `Recibo ${item.numeroRecibo}` : `Apartado ${item.idApartado}`}
                </span>
              </div>

              {!inactive && onAbonar && saldoAct > 0 && item.estado !== 'Abonado' && (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer shadow-md shadow-emerald-600/20 transition border-none"
                  onClick={() => { onClose(); onAbonar(item); }}
                >
                  <DollarSign size={14} /> Registrar Abono
                </button>
              )}

              {onPrintRecibo && (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer shadow-xs transition border-none"
                  onClick={() => { onClose(); onPrintRecibo(item); }}
                >
                  <Printer size={14} /> Ver / Imprimir Recibo
                </button>
              )}

              {onDownloadWord && (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer transition"
                  onClick={() => onDownloadWord(item)}
                >
                  <FileDown size={14} /> Descargar Word (.docx)
                </button>
              )}

              {onEdit && (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 cursor-pointer transition"
                  onClick={() => { onClose(); onEdit(item); }}
                >
                  <Pencil size={14} /> Editar
                </button>
              )}

              {!inactive && onCancel ? (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer transition"
                  onClick={() => { onClose(); onCancel(item.idApartado); }}
                >
                  <Trash2 size={14} /> Cancelar Reserva
                </button>
              ) : inactive && onReactivate ? (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 cursor-pointer transition"
                  onClick={() => { onClose(); onReactivate(item.idApartado); }}
                >
                  <RotateCcw size={14} /> Reactivar Apartado
                </button>
              ) : null}

              <button
                type="button"
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 bg-(--bg-surface) hover:bg-(--bg-hover) border border-(--border) cursor-pointer transition mt-1"
                onClick={onClose}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
