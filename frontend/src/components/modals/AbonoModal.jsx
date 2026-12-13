import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, DollarSign, Calendar, CheckCircle2, AlertCircle } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';

export const AbonoModal = ({ isOpen, onClose, onSave, apartado }) => {
  const [abonoMonto, setAbonoMonto] = useState('');
  const [fechaAbono, setFechaAbono] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState('');

  if (!isOpen || !apartado) return null;

  const precioVenta = Number(apartado.precioVenta || 0);
  const saldoActual = Number(
    apartado.saldoActual !== undefined
      ? apartado.saldoActual
      : Math.max(0, precioVenta - Number(apartado.abono || 0))
  );
  const abonoNum = parseFloat(String(abonoMonto || '').replace(',', '.')) || 0;
  const nuevoSaldo = Math.max(0, saldoActual - abonoNum);
  const willBePaid = abonoNum >= saldoActual && saldoActual > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isNaN(abonoNum) || abonoNum <= 0) {
      setError('Ingrese un monto de abono válido mayor a 0');
      return;
    }
    if (abonoNum > saldoActual) {
      if (
        !window.confirm(
          `El abono (${formatCurrency(abonoNum)}) es mayor al saldo pendiente (${formatCurrency(saldoActual)}). ¿Desea registrarlo y liquidar la prenda?`
        )
      ) {
        return;
      }
    }
    onSave(apartado.idApartado, {
      abono: abonoNum,
      fechaAbono,
    });
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-none sm:rounded-2xl shadow-2xl border-0 sm:border border-slate-200 w-full max-w-[min(860px,95vw)] max-h-dvh sm:max-h-[94vh] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-[#ecfdf5] text-[#059669] rounded-xl border border-[#a7f3d0]">
                <DollarSign size={18} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#0f172a]">
                  Registrar Abono
                </h3>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs text-[#64748b]">
                    Recibo {apartado.numeroRecibo || apartado.idApartado}
                  </span>
                  <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[0.65rem] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    {apartado.idOriginal ? `Orig: ${apartado.idOriginal}` : `Reserva Original ${apartado.idApartado}`}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto overscroll-contain">
            {/* Summary card */}
            <div className="p-3 bg-(--bg-muted) rounded-xl border border-(--border-light) space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Cliente:</span>
                <span className="font-semibold text-slate-900">{apartado.nombreCliente}</span>
              </div>
              <div className="flex justify-between">
                <span>Prenda:</span>
                <span className="font-semibold text-slate-900">{apartado.descripcionProducto}</span>
              </div>
              <div className="flex justify-between">
                <span>Precio Venta:</span>
                <span className="font-semibold">{formatCurrency(precioVenta)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-(--border-light)">
                <span className="font-bold text-slate-800">Saldo Pendiente Actual:</span>
                <span className="font-extrabold text-[#e11d48] text-sm">
                  {formatCurrency(saldoActual)}
                </span>
              </div>
              <div className="text-[0.68rem] text-blue-700 bg-blue-50/80 p-2 rounded-lg border border-blue-200 mt-1">
                Al registrar este abono se generará un <strong>nuevo registro correlativo</strong> vinculado a la reserva original {apartado.idOriginal || apartado.idApartado}.
              </div>
            </div>

            {/* Input abono */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Monto a Abonar ($) *
                </label>
                <span className="text-[0.68rem] text-slate-400">
                  Punto (.) o coma (,)
                </span>
              </div>
              <div className="relative">
                <DollarSign size={15} className="text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={abonoMonto}
                  onChange={(e) => {
                    let clean = e.target.value.replace(/[^0-9.,]/g, '');
                    const matches = clean.match(/[.,]/g);
                    if (matches && matches.length > 1) {
                      const firstIndex = clean.search(/[.,]/);
                      clean = clean.slice(0, firstIndex + 1) + clean.slice(firstIndex + 1).replace(/[.,]/g, '');
                    }
                    setAbonoMonto(clean);
                    setError('');
                  }}
                  placeholder="Ej: 50.00 ó 50,00"
                  className="w-full pl-9 pr-3 py-2 text-base font-bold rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                />
              </div>
              {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
            </div>

            {/* Fecha */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fecha del Abono
              </label>
              <div className="relative">
                <Calendar size={14} className="text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="date"
                  value={fechaAbono}
                  onChange={(e) => setFechaAbono(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                />
              </div>
            </div>

            {/* Calculation summary */}
            <div className="p-3 bg-[#ecfdf5] rounded-xl border border-[#a7f3d0] flex justify-between items-center text-xs">
              <span className="text-[#065f46] font-medium">Nuevo Saldo Restante:</span>
              <span className="font-extrabold text-[#059669] text-sm">
                {formatCurrency(nuevoSaldo)}
              </span>
            </div>

            {willBePaid && (
              <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-2 text-xs text-blue-700">
                <AlertCircle size={14} className="shrink-0" />
                <span>¡Con este abono la prenda quedará totalmente pagada!</span>
              </div>
            )}

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 text-xs font-semibold rounded-full border border-slate-300 text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-6 py-2 text-xs font-bold rounded-full bg-(--accent) text-white shadow-md hover:bg-(--accent-hover) transition-all cursor-pointer"
              >
                <CheckCircle2 size={14} />
                Registrar Abono
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
