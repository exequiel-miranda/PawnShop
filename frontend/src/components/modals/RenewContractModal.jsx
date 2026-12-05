import React, { useState } from 'react';
import { RefreshCw, X, Check, Loader2 } from 'lucide-react';
import { calculateProratedInterest } from '../../services/contractService';
import { formatCurrency } from '../../utils/formatCurrency';

export const RenewContractModal = ({
  contract,
  employees = [],
  defaultInterest = 9.4,
  onClose,
  onConfirm,
  initialTipo = 'Ninguno',
  initialMonto = '',
  initialIntsRenovar = null,
  confirmLabel = 'Confirmar Renovación',
  submitting = false
}) => {
  const mapTipo = (t) => {
    if (t === 'Abono') return 'Abono';
    if (t === 'Sobreprestamo') return 'Sobreprestamo';
    return 'Ninguno';
  };

  const [tipoTransaccion, setTipoTransaccion] = useState(mapTipo(initialTipo));
  const [montoTransaccion, setMontoTransaccion] = useState(initialMonto ?? '');
  const savedLastEmpId = typeof window !== 'undefined' ? localStorage.getItem('lastEmployee') : '';
  const [idEmpleado, setIdEmpleado] = useState(savedLastEmpId || employees?.[0]?.idEmpleado || '');
  const [error, setError] = useState('');

  if (!contract) return null;

  const parseNum = (val) => {
    if (val == null || val === '') return 0;
    const normalized = String(val).replace(',', '.');
    const n = parseFloat(normalized);
    return isNaN(n) ? 0 : n;
  };

  const prestado = parseFloat(contract.cantidadPrestada || 0);
  const interesRate = parseFloat(contract.interes ?? contract.porcentajeInteres ?? defaultInterest ?? 9.4) || 9.4;

  let intsRenovar = initialIntsRenovar != null ? parseFloat(initialIntsRenovar) : null;
  if (intsRenovar == null) {
    if (contract.fechaExpedicion) {
      try {
        const targetDate = contract.fechaTramite || new Date().toISOString().slice(0, 10);
        const prorated = calculateProratedInterest(prestado, interesRate, contract.fechaExpedicion, targetDate);
        if (prorated && !isNaN(parseFloat(prorated.suma))) {
          intsRenovar = parseFloat(prorated.suma);
        }
      } catch (_) {}
    }
    if (intsRenovar == null) {
      intsRenovar = (prestado * interesRate) / 100;
    }
  }

  const montoNum = parseNum(montoTransaccion);

  let nuevoCapital = prestado;
  let totalAPagar = intsRenovar;

  if (tipoTransaccion === 'Abono') {
    nuevoCapital = Math.max(0, prestado - montoNum);
    totalAPagar = intsRenovar + montoNum;
  } else if (tipoTransaccion === 'Sobreprestamo') {
    nuevoCapital = prestado + montoNum;
    totalAPagar = intsRenovar - montoNum;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (tipoTransaccion !== 'Ninguno' && montoNum <= 0) {
      setError('Por favor ingrese un monto mayor a $0 para el ' + (tipoTransaccion === 'Abono' ? 'abono' : 'sobrepréstamo') + '.');
      return;
    }
    if (tipoTransaccion === 'Abono' && montoNum >= prestado) {
      setError('El abono no puede ser igual o mayor al total del capital prestado (' + formatCurrency(prestado) + '). Para liquidar el contrato completo, cambie el estado a Cancelado/Liquidado.');
      return;
    }
    if (idEmpleado && typeof window !== 'undefined') {
      localStorage.setItem('lastEmployee', String(idEmpleado));
    }
    onConfirm({
      idContrato: contract.idContrato,
      contract,
      tipoTransaccion,
      montoTransaccion: montoNum,
      nuevoCapital,
      montoRenovar: intsRenovar,
      idEmpleado,
      totalAPagar
    });
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-[fadeIn_0.15s_ease]"
      onClick={submitting ? undefined : onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden animate-[modalIn_0.2s_ease]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 px-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
              <RefreshCw size={20} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-800 leading-tight">
                Renovar Contrato #{contract.idContrato}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[280px]">
                {contract.prenda || 'Sin descripción'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4 max-h-[82vh] overflow-y-auto overscroll-contain">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Info actual */}
          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
            <div>
              <span className="text-[0.68rem] font-bold uppercase tracking-wider text-slate-400 block">Capital Prestado</span>
              <span className="text-base font-extrabold text-slate-800">{formatCurrency(prestado)}</span>
            </div>
            <div>
              <span className="text-[0.68rem] font-bold uppercase tracking-wider text-slate-400 block">Interés por Renovar</span>
              <span className="text-base font-extrabold text-blue-600">{formatCurrency(intsRenovar)}</span>
            </div>
          </div>

          {/* Opciones de Transacción */}
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
              Tipo de Renovación
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => { setTipoTransaccion('Ninguno'); setMontoTransaccion(''); setError(''); }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 ${
                  tipoTransaccion === 'Ninguno'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>Solo Renovar</span>
                <span className="text-[0.65rem] opacity-80 font-normal">Mismo capital</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => { setTipoTransaccion('Abono'); setError(''); }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 ${
                  tipoTransaccion === 'Abono'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>Con Abono</span>
                <span className="text-[0.65rem] opacity-80 font-normal">Amortiza capital</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => { setTipoTransaccion('Sobreprestamo'); setError(''); }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 ${
                  tipoTransaccion === 'Sobreprestamo'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>Sobrepréstamo</span>
                <span className="text-[0.65rem] opacity-80 font-normal">Aumenta capital</span>
              </button>
            </div>
          </div>

          {/* Monto de transacción si aplica */}
          {tipoTransaccion !== 'Ninguno' && (
            <div className={`p-4 rounded-2xl border transition-all ${
              tipoTransaccion === 'Abono'
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-indigo-50/70 border-indigo-200'
            }`}>
              <label className="text-xs font-bold text-slate-800 block mb-1">
                Monto del {tipoTransaccion === 'Abono' ? 'Abono al Capital' : 'Sobrepréstamo Adicional'} ($)
              </label>
              <input
                type="text"
                inputMode="decimal"
                autoFocus
                disabled={submitting}
                placeholder="0.00"
                value={montoTransaccion}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9.,]/g, '');
                  setMontoTransaccion(val);
                }}
                className="w-full py-2 px-3.5 bg-white border border-slate-300 rounded-xl text-base font-extrabold text-slate-900 outline-none focus:border-blue-600 focus:shadow-xs transition"
              />
              <span className="text-[0.7rem] text-slate-500 block mt-1">
                Punto (.) o coma (,) para decimales
              </span>

              {/* Impacto en nuevo capital */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/80 text-xs flex flex-col gap-1">
                <div className="flex justify-between text-slate-600">
                  <span>Capital actual:</span>
                  <span>{formatCurrency(prestado)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-800">
                  <span>{tipoTransaccion === 'Abono' ? '− Abono aplicado:' : '+ Sobrepréstamo:'}</span>
                  <span className={tipoTransaccion === 'Abono' ? 'text-emerald-700' : 'text-indigo-700'}>
                    {tipoTransaccion === 'Abono' ? '-' : '+'}{formatCurrency(montoNum)}
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-300/60 text-xs font-extrabold text-slate-900">
                  <span>Nuevo capital del contrato:</span>
                  <span className="text-sm font-black">{formatCurrency(nuevoCapital)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Empleado */}
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              Empleado Responsable
            </label>
            <select
              value={idEmpleado}
              onChange={(e) => setIdEmpleado(e.target.value)}
              disabled={submitting}
              className="w-full py-2 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-blue-600 transition"
              required
            >
              {employees.map((emp) => (
                <option key={emp.idEmpleado} value={emp.idEmpleado}>
                  {emp.nombreEmpleado} ({emp.alias})
                </option>
              ))}
            </select>
          </div>

          {/* Total a pagar */}
          <div className="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between mt-1">
            <div>
              <span className="text-[0.7rem] uppercase tracking-wider text-slate-400 font-bold block">
                Total a Cobrar en Caja
              </span>
              <span className="text-xs text-slate-300">
                {tipoTransaccion === 'Abono' ? 'Interés + Abono' : tipoTransaccion === 'Sobreprestamo' ? 'Interés − Sobrepréstamo' : 'Solo Interés'}
              </span>
            </div>
            <div className="text-2xl font-black text-emerald-400">
              {formatCurrency(totalAPagar)}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer transition disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-md shadow-amber-500/25 cursor-pointer transition flex items-center justify-center gap-1.5 border-none disabled:opacity-60"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              {submitting ? 'Renovando...' : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
