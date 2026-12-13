import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../ui/Modal';
import { Badge } from '../ui/Badge';
import { contractService } from '../../services/contractService';
import { formatCurrency } from '../../utils/formatCurrency';
import { 
  CheckCircle2, 
  DollarSign, 
  Receipt, 
  AlertCircle, 
  Layers, 
  Coins, 
  CreditCard, 
  Check, 
  Clock,
  Printer
} from 'lucide-react';

export const FinalizeProcessModal = ({ 
  isOpen, 
  onClose, 
  client, 
  contracts = [], 
  employees = [],
  initialSelectedIds = null,
  onSuccess 
}) => {
  // Pending contracts that can be liquidated
  const pendingContracts = useMemo(() => {
    return (contracts || []).filter((c) => 
      ['Activo', 'Activo con Retraso', 'Mora'].includes(c.estado)
    );
  }, [contracts]);

  const [selectedIds, setSelectedIds] = useState([]);
  const [metodoPago, setMetodoPago] = useState('Efectivo');
  const [montoRecibido, setMontoRecibido] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [generarTicket, setGenerarTicket] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Reset state when opening
  useEffect(() => {
    if (isOpen) {
      if (initialSelectedIds && initialSelectedIds.length > 0) {
        setSelectedIds(initialSelectedIds.filter(id => pendingContracts.some(p => p.idContrato === id)));
      } else {
        setSelectedIds(pendingContracts.map((c) => c.idContrato));
      }
      setMetodoPago('Efectivo');
      setMontoRecibido('');
      setObservaciones('');
      setGenerarTicket(true);
      setError('');
      setIsSubmitting(false);
    }
  }, [isOpen, pendingContracts, initialSelectedIds]);

  // Selected contracts calculation
  const selectedContracts = useMemo(() => {
    return pendingContracts.filter((c) => selectedIds.includes(c.idContrato));
  }, [pendingContracts, selectedIds]);

  const totalAmount = useMemo(() => {
    return selectedContracts.reduce((sum, c) => sum + (parseFloat(c.cantidadPagar) || 0), 0);
  }, [selectedContracts]);

  // Quick fill exact amount
  const handleExactAmount = () => {
    setMontoRecibido(totalAmount.toFixed(2));
  };

  const parsedRecibido = parseFloat(montoRecibido) || 0;
  const cambio = Math.max(0, parsedRecibido - totalAmount);
  const falta = Math.max(0, totalAmount - parsedRecibido);

  const toggleSelectAll = () => {
    if (selectedIds.length === pendingContracts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingContracts.map((c) => c.idContrato));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => 
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (selectedContracts.length === 0) {
      setError('Debe seleccionar al menos un contrato para liquidar.');
      return;
    }

    if (metodoPago === 'Efectivo' && montoRecibido !== '' && parsedRecibido < totalAmount) {
      setError(`El monto recibido (${formatCurrency(parsedRecibido)}) es menor que el total requerido (${formatCurrency(totalAmount)}).`);
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');

      const now = new Date();
      const nowFormatted = now.toISOString().slice(0, 10) + ' ' + now.toTimeString().slice(0, 8);

      // Liquidate each selected contract
      for (const c of selectedContracts) {
        const commentNote = observaciones.trim()
          ? `${c.comentarios ? c.comentarios + ' | ' : ''}Liquidación (${metodoPago}): $${(parseFloat(c.cantidadPagar) || 0).toFixed(2)}. ${observaciones.trim()}`
          : `${c.comentarios ? c.comentarios + ' | ' : ''}Liquidación final en caja (${metodoPago}): $${(parseFloat(c.cantidadPagar) || 0).toFixed(2)}`;

        await contractService.update(c.idContrato, {
          estado: 'Liquidado',
          fechaLiquidacion: nowFormatted,
          comentarios: commentNote
        });
      }

      // Generate receipt/ticket if requested
      if (generarTicket && selectedContracts.length > 0) {
        try {
          const emp = employees?.[0] || { nombreEmpleado: 'Cajero / Administrador' };
          // Generate ticket for the first selected contract (or main one)
          await contractService.generateDocument('ticket', selectedContracts[0], client, emp);
        } catch (docErr) {
          console.warn('No se pudo generar el ticket automáticamente:', docErr.message);
        }
      }

      const msg = `Proceso finalizado exitosamente. Se liquidaron ${selectedContracts.length} contrato(s) por un total de ${formatCurrency(totalAmount)}.`;
      if (onSuccess) {
        onSuccess(msg);
      }
      onClose();
    } catch (err) {
      setError('Error al liquidar contratos: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Finalizar Proceso de Cobro"
      subtitle={client ? `Liquidación de contratos para ${client.nombreCliente} (DUI: ${client.duiCliente || 'N/A'})` : ''}
      maxWidth="min(1260px, 95vw)"
      disableBackdropClose={isSubmitting}
    >
      {pendingContracts.length === 0 ? (
        <div className="py-10 px-4 text-center flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
            <CheckCircle2 size={36} />
          </div>
          <h4 className="text-lg font-bold text-slate-800">¡Al día!</h4>
          <p className="text-sm text-slate-500 max-w-sm mt-1 mb-6">
            Este cliente no tiene ningún contrato activo, con retraso o en mora pendiente de cobro.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-2 rounded-full font-semibold py-2.5 px-6 text-sm bg-slate-800 text-white hover:bg-slate-900 transition-colors"
          >
            Entendido
          </button>
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="flex flex-col gap-5">
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl flex items-center gap-2.5">
              <AlertCircle size={18} className="shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Section: Contract selection */}
          <div>
            <div className="flex justify-between items-center mb-2.5">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Layers size={14} className="text-emerald-600" /> 
                Contratos a Liquidar ({selectedContracts.length} de {pendingContracts.length})
              </span>
              <button
                type="button"
                onClick={toggleSelectAll}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-800 transition cursor-pointer border-none bg-transparent"
              >
                {selectedIds.length === pendingContracts.length ? 'Deseleccionar todos' : 'Seleccionar todos'}
              </button>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-56 overflow-y-auto divide-y divide-slate-100 bg-slate-50/50">
              {pendingContracts.map((c) => {
                const isSelected = selectedIds.includes(c.idContrato);
                const amount = parseFloat(c.cantidadPagar) || 0;
                return (
                  <div
                    key={c.idContrato}
                    onClick={() => toggleSelectOne(c.idContrato)}
                    className={`flex items-center justify-between p-3.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-emerald-50/40 hover:bg-emerald-50/70' : 'bg-white hover:bg-slate-50 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}} // Controlled by row click
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 cursor-pointer"
                      />
                      <div className="truncate">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-900">
                            {c.idContrato}
                          </span>
                          <span className="text-xs text-slate-700 font-medium truncate">
                            {c.prenda}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[0.72rem] text-slate-500">
                          <span className="flex items-center gap-1">
                            <Clock size={11} /> Vence: {c.fechaVencimiento ? c.fechaVencimiento.slice(0, 10) : 'N/A'}
                          </span>
                          <span>•</span>
                          <span>Prestado: {formatCurrency(parseFloat(c.cantidadPrestada || 0))}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <Badge status={c.estado} />
                      <div className="text-right">
                        <span className="text-xs text-slate-500 block text-[0.68rem] uppercase font-semibold">
                          A Pagar
                        </span>
                        <span className="text-sm font-extrabold text-emerald-700">
                          {formatCurrency(amount)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section: Payment calculation card */}
          <div className="bg-emerald-950/5 border border-emerald-200/80 rounded-2xl p-4.5 flex flex-col gap-4">
            <div className="flex justify-between items-center border-b border-emerald-200/60 pb-3">
              <span className="text-sm font-bold text-slate-700">
                Total a Cobrar ({selectedContracts.length} contrato{selectedContracts.length !== 1 ? 's' : ''}):
              </span>
              <span className="text-2xl font-black text-emerald-700 tracking-tight">
                {formatCurrency(totalAmount)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Payment method */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                  <CreditCard size={13} className="text-emerald-600" /> Método de Pago
                </label>
                <select
                  value={metodoPago}
                  onChange={(e) => setMetodoPago(e.target.value)}
                  className="py-2 px-3.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="Efectivo">Efectivo</option>
                  <option value="Transferencia Bancaria">Transferencia Bancaria</option>
                  <option value="Tarjeta de Débito">Tarjeta de Débito</option>
                  <option value="Tarjeta de Crédito">Tarjeta de Crédito</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>

              {/* Cash received & change */}
              {metodoPago === 'Efectivo' ? (
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                      <Coins size={13} className="text-emerald-600" /> Monto Recibido ($)
                    </label>
                    <button
                      type="button"
                      onClick={handleExactAmount}
                      className="text-[0.7rem] font-bold text-emerald-700 hover:text-emerald-900 transition underline cursor-pointer bg-transparent border-none p-0"
                    >
                      Exacto ({formatCurrency(totalAmount)})
                    </button>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder={totalAmount.toFixed(2)}
                      value={montoRecibido}
                      onChange={(e) => setMontoRecibido(e.target.value)}
                      className="w-full pl-7 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center">
                  <p className="text-xs text-slate-500 italic">
                    Pago mediante {metodoPago}. No aplica cálculo de cambio en efectivo.
                  </p>
                </div>
              )}
            </div>

            {/* Change banner for cash */}
            {metodoPago === 'Efectivo' && montoRecibido !== '' && (
              <div className={`p-3 rounded-xl flex justify-between items-center text-xs font-bold ${
                parsedRecibido >= totalAmount
                  ? 'bg-emerald-100/70 border border-emerald-300 text-emerald-900'
                  : 'bg-amber-100/70 border border-amber-300 text-amber-900'
              }`}>
                <span>
                  {parsedRecibido >= totalAmount ? 'Cambio a entregar al cliente:' : 'Monto pendiente de cubrir:'}
                </span>
                <span className="text-base font-extrabold">
                  {formatCurrency(parsedRecibido >= totalAmount ? cambio : falta)}
                </span>
              </div>
            )}
          </div>

          {/* Section: Notes & Ticket generation */}
          <div className="flex flex-col gap-3">
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Observaciones de Caja (Opcional)
              </label>
              <input
                type="text"
                placeholder="Ej. Cobro liquidado en ventanilla, cliente entregó efectivo"
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                className="w-full py-2 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 outline-none focus:bg-white focus:border-emerald-600"
              />
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs text-slate-700 font-medium pt-1">
              <input
                type="checkbox"
                checked={generarTicket}
                onChange={(e) => setGenerarTicket(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 cursor-pointer"
              />
              <span className="flex items-center gap-1.5">
                <Printer size={14} className="text-slate-500" />
                Descargar automáticamente Ticket / Comprobante de Liquidación (.docx)
              </span>
            </label>
          </div>

          {/* Modal Actions */}
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center rounded-full border border-slate-300 font-semibold py-2 px-5 text-sm bg-white text-slate-700 hover:bg-slate-50 cursor-pointer transition disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || selectedContracts.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-full font-semibold py-2 px-6 text-sm bg-emerald-600 text-white shadow-md hover:bg-emerald-700 cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <span>Procesando...</span>
              ) : (
                <>
                  <Check size={16} />
                  <span>Confirmar Liquidación ({formatCurrency(totalAmount)})</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
