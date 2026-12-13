import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { clientService } from '../../services/clientService';
import { ShieldAlert, AlertTriangle, UserX, Check, Loader2 } from 'lucide-react';

export const DepuracionModal = ({ isOpen, onClose, clients = [], onSuccess }) => {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  // Clientes en lista negra que se encuentran actualmente activos
  const activeBlacklist = (clients || []).filter(
    (c) => c.listaNegra && c.activo !== false && c.estado !== 'Inactivo'
  );

  const handleExecute = async () => {
    setProcessing(true);
    setError('');
    try {
      const res = await clientService.depurarListaNegra();
      if (onSuccess) onSuccess(res);
      onClose();
    } catch (err) {
      console.error('Error durante la depuración:', err);
      setError(err.message || 'Error al ejecutar la depuración.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Depuración de Clientes en Lista Negra"
      subtitle="Desactivación masiva y archivado de expedientes no deseados"
      maxWidth="min(960px, 95vw)"
    >
      <div className="flex flex-col gap-5">
        {/* Banner descriptivo */}
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <AlertTriangle size={22} />
          </div>
          <div className="text-xs leading-relaxed">
            <strong className="block text-sm font-bold text-amber-900 mb-0.5">
              ¿En qué consiste la depuración?
            </strong>
            Esta acción buscará a todos los clientes marcados como <strong>Lista Negra</strong> que actualmente figuren como <strong>Activos</strong> y cambiará su estado a <strong>Inactivo</strong>. Sus expedientes quedarán archivados en modo de solo lectura para impedir que se les emitan nuevos contratos o préstamos.
          </div>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold">
            {error}
          </div>
        )}

        {/* Resumen de clientes afectados */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <UserX size={15} className="text-rose-600" /> Clientes a desactivar ({activeBlacklist.length})
            </span>
            <span className="text-xs text-slate-500">
              Total en lista negra: {clients.filter((c) => c.listaNegra).length}
            </span>
          </div>

          {activeBlacklist.length === 0 ? (
            <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50">
              <span className="inline-flex w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 items-center justify-center mb-2">
                <Check size={20} />
              </span>
              <p className="text-sm font-bold text-slate-700 m-0">
                No hay clientes activos en la lista negra
              </p>
              <p className="text-xs text-slate-500 mt-1 m-0">
                Todos los clientes registrados en la lista negra ya se encuentran desactivados o no hay ninguno marcado.
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto divide-y divide-slate-100 bg-white">
              {activeBlacklist.map((c) => (
                <div key={c.idCliente} className="p-3 px-4 flex items-center justify-between text-xs hover:bg-slate-50">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-slate-900">
                      {c.idCliente} — {c.nombreCliente}
                    </span>
                    <span className="text-slate-500 text-[0.72rem]">
                      DUI: {c.duiCliente || 'Sin DUI'} • Tel: {c.telefonoCliente || 'N/A'}
                    </span>
                    {c.motivoListaNegra && (
                      <span className="text-rose-700 font-medium text-[0.7rem] italic">
                        Motivo: "{c.motivoListaNegra}"
                      </span>
                    )}
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[0.65rem] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-200 shrink-0">
                    Activo en Lista Negra
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Botones de acción */}
        <div className="flex justify-end items-center gap-3 pt-3 border-t border-(--border-light)">
          <button
            type="button"
            onClick={onClose}
            disabled={processing}
            className="inline-flex items-center justify-center px-4 py-2 rounded-full border border-(--border) text-xs font-semibold text-(--text-secondary) hover:bg-(--bg-hover) transition cursor-pointer"
          >
            {activeBlacklist.length === 0 ? 'Cerrar' : 'Cancelar'}
          </button>

          {activeBlacklist.length > 0 && (
            <button
              type="button"
              onClick={handleExecute}
              disabled={processing}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition cursor-pointer shadow-xs disabled:opacity-50"
            >
              {processing ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Depurando clientes...
                </>
              ) : (
                <>
                  <UserX size={15} />
                  Desactivar {activeBlacklist.length} Cliente(s)
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};

