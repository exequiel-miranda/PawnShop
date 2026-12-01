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
      className="fixed inset-0 bg-[rgba(15,23,42,0.5)] backdrop-blur-xs z-500 flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease]"
      onClick={onClose}
    >
      <div
        className="bg-(--bg-surface) rounded-2xl border border-(--border-light) shadow-[0_24px_64px_rgba(0,0,0,0.2)] w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-[modalIn_0.2s_ease]"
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
                  {item.numeroRecibo ? `Recibo #${item.numeroRecibo}` : `Apartado #${item.idApartado}`}
                </span>
                {item.idOriginal && (
                  <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[0.65rem] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    Original #{item.idOriginal}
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

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* SECCIÓN: Financiero / Saldo */}
          <div>
            <SectionTitle icon={DollarSign}>Estado de Cuenta y Saldos</SectionTitle>
            <div className="bg-(--bg-muted) rounded-xl p-4 flex flex-col gap-2.5 border border-(--border-light)">
              <div className="flex justify-between items-center text-sm">
                <span className="text-(--text-secondary) font-medium">Precio de Venta</span>
                <span className="text-base font-bold text-(--text-primary)">
                  {formatCurrency(precio)}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-(--text-secondary) font-medium">Saldo Anterior</span>
                <span className="font-semibold text-(--text-secondary)">
                  {formatCurrency(item.saldoAnterior !== undefined ? item.saldoAnterior : precio)}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-(--text-secondary) font-medium">Abono de este Recibo</span>
                <span className={`text-base font-bold ${abono > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                  {abono > 0 ? `+${formatCurrency(abono)}` : formatCurrency(0)}
                </span>
              </div>
              {item.idOriginal && totalAbonadoPrenda > abono && (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-(--text-secondary) font-medium">Total Abonado Acumulado</span>
                  <span className="text-base font-extrabold text-emerald-700">
                    {formatCurrency(totalAbonadoPrenda)}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2.5 border-t border-(--border-light) mt-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#0f172a]">
                  Saldo Actual Pendiente
                </span>
                <span className="text-xl font-black text-rose-600">
                  {formatCurrency(saldoAct)}
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-amber-50/80 p-3 rounded-xl border border-amber-200 mt-2.5 flex items-center gap-2">
              <AlertCircle size={15} className="text-amber-700 shrink-0" />
              <span>
                Si el cliente desiste de la compra se le descontará <strong className="text-slate-900">{formatCurrency(desistir)}</strong> del anticipo.
              </span>
            </div>
          </div>

          {/* SECCIÓN: Producto */}
          <div>
            <SectionTitle icon={Tag}>Prenda / Producto Reservado</SectionTitle>
            <div className="grid grid-cols-2 gap-3.5 bg-(--bg-surface) p-3 rounded-xl border border-(--border-light)">
              <Field label="Descripción de Producto" value={item.descripcionProducto} />
              <Field label="Marca" value={item.marca || '—'} />
            </div>
          </div>

          {/* SECCIÓN: Cliente */}
          <div>
            <SectionTitle icon={User}>Cliente</SectionTitle>
            <div className="grid grid-cols-2 gap-3.5 bg-(--bg-surface) p-3 rounded-xl border border-(--border-light)">
              <Field label="Nombre Completo" value={item.nombreCliente} />
              <Field label="Teléfono de Contacto" value={item.telefonoCliente || '—'} />
            </div>
          </div>

          {/* SECCIÓN: Fechas */}
          <div>
            <SectionTitle icon={Calendar}>Plazos y Fechas</SectionTitle>
            <div className="grid grid-cols-2 gap-3 bg-(--bg-surface) p-3 rounded-xl border border-(--border-light)">
              <Field label="Fecha de Apartado" value={formatDate(item.fechaApartado)} />
              <Field label="Vencimiento de la Reserva" value={formatDate(item.fechaVencimientoReserva)} highlight="#d97706" />
            </div>
          </div>

          {/* Notas */}
          {item.notas && (
            <div>
              <div className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) mb-1">
                Notas / Observaciones
              </div>
              <div className="text-xs text-(--text-secondary) italic bg-slate-50 p-3 rounded-xl border border-slate-200">
                {item.notas}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 px-6 border-t border-(--border-light) bg-(--bg-muted) flex flex-col gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {!inactive && onAbonar && saldoAct > 0 && item.estado !== 'Abonado' && (
              <button
                type="button"
                className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer shadow-xs transition"
                onClick={() => { onClose(); onAbonar(item); }}
              >
                <DollarSign size={13} /> Registrar Abono
              </button>
            )}

            {onPrintRecibo && (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer shadow-xs transition"
                onClick={() => { onClose(); onPrintRecibo(item); }}
              >
                <Printer size={13} /> Ver / Imprimir Recibo
              </button>
            )}

            {onDownloadWord && (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer transition"
                onClick={() => onDownloadWord(item)}
              >
                <FileDown size={13} /> Descargar Word (.docx)
              </button>
            )}

            {onEdit && (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 cursor-pointer transition"
                onClick={() => { onClose(); onEdit(item); }}
              >
                <Pencil size={13} /> Editar
              </button>
            )}

            {!inactive && onCancel ? (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer transition"
                onClick={() => { onClose(); onCancel(item.idApartado); }}
              >
                <Trash2 size={13} /> Cancelar Reserva
              </button>
            ) : inactive && onReactivate ? (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 cursor-pointer transition"
                onClick={() => { onClose(); onReactivate(item.idApartado); }}
              >
                <RotateCcw size={13} /> Reactivar Apartado
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
