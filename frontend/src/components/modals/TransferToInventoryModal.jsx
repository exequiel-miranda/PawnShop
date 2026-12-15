import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { DatePicker } from '../ui/DatePicker';
import { contractService } from '../../services/contractService';
import { clientService } from '../../services/clientService';
import { inventoryService } from '../../services/inventoryService';
import {
  PackagePlus, PackageCheck, AlertTriangle, Check, Plus, Trash2, Loader2, Sparkles
} from 'lucide-react';

const getTodayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const indexToAlpha = (index) => {
  let n = Math.max(0, Number(index) || 0);
  let suffix = '';
  do {
    suffix = String.fromCharCode(65 + (n % 26)) + suffix;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return suffix;
};

const formatCorrelative = (val) => {
  const raw = String(val ?? '').trim();
  if (!raw) return '0';
  return raw.replace(/^0+(?=\d)/, '');
};

const calcOverdueText = (fechaVencimiento) => {
  if (!fechaVencimiento) return 'Sin fecha de vencimiento';
  const d = new Date(String(fechaVencimiento).replace(' ', 'T'));
  if (isNaN(d.getTime())) return '—';
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((now - d) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Al día';
  const months = Math.floor(diffDays / 30);
  const remDays = diffDays % 30;
  if (months >= 1) {
    return `${months} ${months === 1 ? 'mes' : 'meses'}${remDays > 0 ? ` y ${remDays} d` : ''} vencido`;
  }
  return `${diffDays} ${diffDays === 1 ? 'día' : 'días'} vencido`;
};

export const TransferToInventoryModal = ({
  isOpen,
  onClose,
  contract,
  clientName = '',
  onSuccess,
  onError
}) => {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [converting, setConverting] = useState(false);

  const [resolvedClientName, setResolvedClientName] = useState('');
  const [originalDescription, setOriginalDescription] = useState('');
  const [prendas, setPrendas] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [costs, setCosts] = useState({});
  const [fechaTraslado, setFechaTraslado] = useState(getTodayStr);

  // Legacy conversion proposal state
  const [needsConversion, setNeedsConversion] = useState(false);
  const [legacyInfo, setLegacyInfo] = useState(null);
  const [proposalRows, setProposalRows] = useState([]);

  useEffect(() => {
    if (!isOpen || !contract?.idContrato) return;
    setFechaTraslado(getTodayStr());
    setLoading(true);
    setNeedsConversion(false);
    setLegacyInfo(null);
    setOriginalDescription(contract.prendaOriginalRespaldo || contract.prenda || '');

    const initialName = clientName || (contract.nombreCliente && isNaN(Number(contract.nombreCliente)) ? contract.nombreCliente : '');
    setResolvedClientName(initialName);
    if (!initialName && contract.idCliente) {
      clientService
        .getById(contract.idCliente)
        .then((cli) => {
          if (cli?.nombreCliente) setResolvedClientName(cli.nombreCliente);
        })
        .catch(() => {});
    }

    contractService
      .analyzePrendas(contract.idContrato)
      .then((res) => {
        if (res.original) {
          setOriginalDescription(res.original);
        }
        if (res.alreadyStructured && Array.isArray(res.prendas) && res.prendas.length > 0) {
          setPrendas(res.prendas);
          const pending = res.prendas.filter((p) => !p.trasladadaAInventario).map((p) => p.idPrenda);
          setSelectedIds(pending);
          setCosts({});
          setNeedsConversion(false);
        } else {
          const analysis = res.analysis || { status: 'single', proposals: [res.original] };
          if (analysis.status === 'single' && (analysis.proposals?.length || 0) <= 1) {
            // Single item legacy contract -> ready immediately without blocking step
            const singleDesc = analysis.proposals?.[0] || res.original || contract.prenda || '';
            const singleList = [
              {
                idPrenda: 'P1',
                descripcion: singleDesc,
                orden: 1,
                trasladadaAInventario: false
              }
            ];
            setPrendas(singleList);
            setSelectedIds(['P1']);
            setCosts({});
            setNeedsConversion(false);
          } else {
            // Multiple or ambiguous items -> let user review & confirm split first
            setNeedsConversion(true);
            setLegacyInfo({ original: res.original, analysis });
            setProposalRows(analysis.proposals || [res.original]);
          }
        }
      })
      .catch((err) => {
        onError?.(err.message || 'No se pudo analizar las prendas del contrato.');
        onClose();
      })
      .finally(() => setLoading(false));
  }, [isOpen, contract?.idContrato]);

  if (!isOpen || !contract) return null;

  const baseCode = formatCorrelative(contract.idOriginal || contract.idContrato);
  const pendingCount = prendas.filter((p) => !p.trasladadaAInventario).length;

  const toggleSelect = (idPrenda) => {
    setSelectedIds((prev) =>
      prev.includes(idPrenda) ? prev.filter((id) => id !== idPrenda) : [...prev, idPrenda]
    );
  };

  const handleConfirmLegacySplit = async () => {
    const cleaned = proposalRows.map((r) => String(r || '').trim()).filter(Boolean);
    if (cleaned.length === 0) {
      onError?.('Debe conservar al menos una prenda.');
      return;
    }
    setConverting(true);
    try {
      const updated = await contractService.convertPrendas(contract.idContrato, cleaned);
      const list = updated.prendas || [];
      setPrendas(list);
      setSelectedIds(list.filter((p) => !p.trasladadaAInventario).map((p) => p.idPrenda));
      setNeedsConversion(false);
    } catch (err) {
      onError?.(err.message || 'Error al convertir prendas del contrato.');
    } finally {
      setConverting(false);
    }
  };

  const handleConfirmTransfer = async (e) => {
    e.preventDefault();
    const toTransfer = prendas.filter((p) => !p.trasladadaAInventario && selectedIds.includes(p.idPrenda));
    if (toTransfer.length === 0) {
      onError?.('Seleccione al menos una prenda pendiente para trasladar.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await inventoryService.transferFromContract({
        idContrato: contract.idContrato,
        fechaTraslado,
        items: toTransfer.map((p) => ({
          idPrenda: p.idPrenda,
          costo: Math.max(0, parseFloat(costs[p.idPrenda]) || 0)
        }))
      });
      onSuccess?.(result?.message || `Se trasladaron ${toTransfer.length} prenda(s) al inventario.`);
      onClose();
    } catch (err) {
      onError?.(err.message || 'No se pudo completar el traslado al inventario.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : onClose}
      title="Trasladar prendas al Inventario"
      subtitle="Confirme las prendas que pasarán del contrato en mora al inventario disponible"
      maxWidth="min(980px, 95vw)"
      disableBackdropClose={true}
    >
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-(--text-muted)">
          <Loader2 size={28} className="animate-spin text-(--accent)" />
          <span className="text-sm font-medium">Analizando prendas del contrato...</span>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Resumen del contrato */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs">
            <div>
              <span className="text-(--text-muted) uppercase font-bold tracking-wider text-[0.65rem] block">Cliente</span>
              <span className="text-sm font-bold text-slate-900">{resolvedClientName || contract.nombreCliente || 'Cargando...'}</span>
            </div>
            <div>
              <span className="text-(--text-muted) uppercase font-bold tracking-wider text-[0.65rem] block">Número de contrato</span>
              <span className="text-sm font-bold text-slate-900">
                {formatCorrelative(contract.idContrato)}
                {contract.idOriginal ? ` (Original: ${formatCorrelative(contract.idOriginal)})` : ''}
              </span>
            </div>
            <div>
              <span className="text-(--text-muted) uppercase font-bold tracking-wider text-[0.65rem] block">Antigüedad vencimiento</span>
              <span className="text-sm font-bold text-rose-600">{calcOverdueText(contract.fechaVencimiento)}</span>
            </div>
            <div>
              <span className="text-(--text-muted) uppercase font-bold tracking-wider text-[0.65rem] block">Estado del contrato</span>
              <span className="text-sm font-bold text-slate-900">{contract.estado}</span>
            </div>
          </div>

          {/* Descripción original del contrato (siempre visible) */}
          <div className="bg-slate-50/70 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-700">
            <span className="text-[0.68rem] font-bold uppercase tracking-wider text-slate-500 block mb-0.5">
              Descripción original del contrato
            </span>
            <span className="text-sm font-medium text-slate-900">
              {originalDescription || contract.prendaOriginalRespaldo || contract.prenda || '—'}
            </span>
          </div>

          {/* Paso previo si es contrato antiguo con múltiples prendas detectadas */}
          {needsConversion && legacyInfo ? (
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 flex flex-col gap-3">
              <div className="flex items-start gap-2.5">
                <Sparkles size={18} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-amber-950 m-0">
                    Contrato antiguo: confirmar separación de prendas
                  </h4>
                  <p className="text-xs text-amber-900 mt-1 mb-0">
                    {legacyInfo.analysis?.reason} La descripción original se conservará intacta como respaldo.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {proposalRows.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="text-xs font-bold text-amber-900 w-20 shrink-0">
                      {baseCode}-{indexToAlpha(idx)}
                    </span>
                    <input
                      type="text"
                      value={row}
                      onChange={(e) => {
                        const next = [...proposalRows];
                        next[idx] = e.target.value;
                        setProposalRows(next);
                      }}
                      className="flex-1 py-1.5 px-3 bg-white border border-amber-300 rounded-full text-sm text-slate-900 outline-none focus:border-emerald-600"
                    />
                    <button
                      type="button"
                      disabled={proposalRows.length <= 1}
                      onClick={() => setProposalRows(proposalRows.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded-full text-rose-600 hover:bg-rose-100 border-none bg-transparent cursor-pointer disabled:opacity-40"
                      title="Quitar fila"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setProposalRows([...proposalRows, ''])}
                  className="inline-flex items-center gap-1.5 py-1.5 px-3.5 rounded-full text-xs font-bold bg-white text-amber-900 border border-amber-300 hover:bg-amber-100 cursor-pointer"
                >
                  <Plus size={14} /> Agregar prenda
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="py-2 px-4 rounded-full text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={converting}
                    onClick={handleConfirmLegacySplit}
                    className="inline-flex items-center gap-1.5 py-2 px-5 rounded-full text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white border-none cursor-pointer disabled:opacity-60"
                  >
                    {converting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    Confirmar separación y continuar
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConfirmTransfer} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-(--text-secondary)">
                    Fecha de traslado al inventario
                  </label>
                  <DatePicker
                    name="fechaTraslado"
                    value={fechaTraslado}
                    onChange={(e) => setFechaTraslado(e?.target?.value || getTodayStr())}
                    allowClear={false}
                  />
                </div>
                <div className="text-xs text-(--text-muted) sm:text-right">
                  Seleccionadas: <strong className="text-(--text-primary)">{selectedIds.length}</strong> de{' '}
                  <strong>{pendingCount}</strong> pendientes
                </div>
              </div>

              <div className="border border-(--border) rounded-2xl overflow-hidden bg-(--bg-surface)">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-(--bg-muted) text-(--text-muted) uppercase tracking-wider text-[0.68rem]">
                      <th className="py-2.5 px-3 w-10 text-center border-b border-(--border-light)">Sel.</th>
                      <th className="py-2.5 px-3 w-32 border-b border-(--border-light)">Artículo</th>
                      <th className="py-2.5 px-3 border-b border-(--border-light)">Descripción</th>
                      <th className="py-2.5 px-3 w-36 border-b border-(--border-light)">Costo ($)</th>
                      <th className="py-2.5 px-3 w-32 text-right border-b border-(--border-light)">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prendas.map((p, idx) => {
                      const code = p.codigoArticulo || `${baseCode}-${indexToAlpha((Number(p.orden) || idx + 1) - 1)}`;
                      const isTransferred = Boolean(p.trasladadaAInventario);
                      const isChecked = !isTransferred && selectedIds.includes(p.idPrenda);
                      return (
                        <tr
                          key={p.idPrenda || idx}
                          className={`border-b border-(--border-light) last:border-b-0 ${isTransferred ? 'bg-slate-50/70 opacity-75' : ''}`}
                        >
                          <td className="py-2.5 px-3 text-center align-middle">
                            <input
                              type="checkbox"
                              disabled={isTransferred}
                              checked={isChecked}
                              onChange={() => toggleSelect(p.idPrenda)}
                              className="w-4 h-4 rounded accent-(--accent) cursor-pointer disabled:cursor-not-allowed"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900 align-middle">
                            {code}
                          </td>
                          <td className="py-2.5 px-3 text-sm text-slate-800 align-middle">
                            {p.descripcion}
                          </td>
                          <td className="py-2.5 px-3 align-middle">
                            {isTransferred ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="0.00"
                                value={costs[p.idPrenda] ?? ''}
                                onChange={(e) => setCosts((prev) => ({ ...prev, [p.idPrenda]: e.target.value }))}
                                className="w-full py-1 px-2.5 bg-(--bg-input) border border-(--border) rounded-lg text-xs text-slate-900 outline-none focus:border-(--accent)"
                              />
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right align-middle">
                            {isTransferred ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[0.68rem] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <PackageCheck size={12} /> Ya trasladada
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[0.68rem] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                Pendiente
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {pendingCount === 0 && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <PackageCheck size={16} />
                  Todas las prendas de este contrato ya fueron trasladadas al inventario.
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-(--border-light) flex-wrap">
                <span className="text-[0.72rem] text-(--text-muted) flex items-center gap-1.5">
                  <AlertTriangle size={13} className="text-amber-600" />
                  El historial y los saldos financieros del contrato no se modificarán.
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={submitting}
                    className="py-2 px-5 rounded-full text-sm font-semibold border border-(--border) bg-(--bg-surface) text-(--text-secondary) hover:bg-(--bg-hover) cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || selectedIds.length === 0 || pendingCount === 0}
                    className="inline-flex items-center gap-2 py-2 px-6 rounded-full text-sm font-bold bg-(--accent) hover:bg-(--accent-hover) text-white border-none cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submitting ? <Loader2 size={15} className="animate-spin" /> : <PackagePlus size={15} />}
                    Confirmar traslado ({selectedIds.length})
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
};
