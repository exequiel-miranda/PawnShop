import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { ShieldAlert, AlertCircle, Check, X, Ban } from 'lucide-react';

export const BlacklistModal = ({ isOpen, onClose, client, onSave }) => {
  const [listaNegra, setListaNegra] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (client) {
      setListaNegra(!!client.listaNegra);
      setMotivo(client.motivoListaNegra || '');
    } else {
      setListaNegra(false);
      setMotivo('');
    }
  }, [client, isOpen]);

  if (!client) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(client.idCliente, {
        listaNegra,
        motivoListaNegra: listaNegra ? motivo.trim() : ''
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    try {
      await onSave(client.idCliente, {
        listaNegra: false,
        motivoListaNegra: ''
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Gestión de Lista Negra"
      subtitle={`Cliente #${client.idCliente}: ${client.nombreCliente}`}
      maxWidth="540px"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Banner de estado actual */}
        <div className={`p-4 rounded-2xl border flex items-start gap-3.5 transition-all ${
          listaNegra
            ? 'bg-rose-50 border-rose-300 text-rose-950'
            : 'bg-slate-50 border-slate-200 text-slate-800'
        }`}>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            listaNegra ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-600'
          }`}>
            <ShieldAlert size={22} />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold">
                {listaNegra ? 'Cliente en Lista Negra (No Atender)' : 'Cliente en Estado Normal'}
              </span>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={listaNegra}
                  onChange={(e) => setListaNegra(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600"></div>
              </label>
            </div>
            <p className="text-xs text-slate-500 mt-1 m-0">
              {listaNegra
                ? 'El sistema mostrará una advertencia destacada en el expediente y al seleccionar al cliente para contratos.'
                : 'Active esta casilla para marcar que no se debe atender a este cliente.'}
            </p>
          </div>
        </div>

        {/* Motivo de inclusión */}
        {listaNegra && (
          <div className="flex flex-col gap-1.5 animate-[fadeIn_0.15s_ease]">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <AlertCircle size={14} className="text-rose-600" />
              Motivo o razón para no atender:
            </label>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Indique la causa: prenda dudosa, historial de impago, documentación no confiable, agresión..."
              rows={3}
              className="w-full p-3 bg-(--bg-input) border border-(--border) focus:border-rose-500 focus:ring-2 focus:ring-rose-100 rounded-xl text-xs text-slate-800 outline-none transition-all resize-y"
            />
            <span className="text-[0.7rem] text-slate-500 italic">
              Este motivo quedará visible para el resto del equipo en el expediente del cliente.
            </span>
          </div>
        )}

        <div className="flex justify-between items-center gap-2 pt-2 border-t border-(--border-light) mt-2">
          {client.listaNegra ? (
            <button
              type="button"
              onClick={handleRemove}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition cursor-pointer border border-slate-300"
            >
              <X size={14} /> Quitar de Lista Negra
            </button>
          ) : (
            <div></div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="inline-flex items-center justify-center px-4 py-2 rounded-full border border-(--border) text-xs font-semibold text-(--text-secondary) hover:bg-(--bg-hover) transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold text-white transition cursor-pointer shadow-xs ${
                listaNegra
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-(--accent) hover:bg-(--accent-hover)'
              }`}
            >
              <Check size={14} /> {saving ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

