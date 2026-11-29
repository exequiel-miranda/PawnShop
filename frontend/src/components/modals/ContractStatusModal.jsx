import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Check } from 'lucide-react';

export const ContractStatusModal = ({ isOpen, onClose, contract, onSaveStatus }) => {
  const [status, setStatus] = useState('Activo');

  useEffect(() => {
    if (contract) {
      setStatus(contract.estado || 'Activo');
    }
  }, [contract]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (contract) {
      onSaveStatus(contract.idContrato, status);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cambiar Estado de Contrato #${contract?.idContrato || ''}`}
      maxWidth="480px"
      disableBackdropClose={true}
    >
      <form onSubmit={handleSubmit}>
        <div className="flex flex-col gap-[0.4rem] mb-6">
          <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Nuevo Estado del Contrato</label>
          <select
            className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            required
          >
            <option value="Activo">Activo</option>
            <option value="Activo con Retraso">Activo con Retraso</option>
            <option value="Mora">Mora</option>
            <option value="Vencido">Vencido</option>
            <option value="Vendido">Vendido</option>
            <option value="Cancelado">Cancelado</option>
            <option value="Renovado">Renovado</option>
          </select>
        </div>

        <div className="flex justify-end gap-3">
 <button type="button" className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.6rem] px-5 text-sm bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1]" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.6rem] px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]">
            <Check size={18} /> Actualizar Estado
          </button>
        </div>
      </form>
    </Modal>
  );
};
