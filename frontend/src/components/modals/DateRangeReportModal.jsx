import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { DatePicker } from '../ui/DatePicker';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { configService } from '../../services/configService';
import { formatDate } from '../../utils/formatDate';
import { formatCurrency } from '../../utils/formatCurrency';

export const DateRangeReportModal = ({ isOpen, onClose, reportType = 'contratos' }) => {
  const [startDate, setStartDate] = useState('2026-01-01');
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [statuses, setStatuses] = useState({
    Activo: true,
    'Activo con Retraso': true,
    Mora: true,
    Cancelado: true,
    Renovado: true,
    Vencido: true,
    Vendido: true
  });

  const [reportResult, setReportResult] = useState(null);

  const toggleStatus = (statusName) => {
    setStatuses((prev) => ({ ...prev, [statusName]: !prev[statusName] }));
  };

  const handleGenerate = async () => {
    const selectedList = Object.keys(statuses).filter((s) => statuses[s]);
    const results = await configService.generateContractReport(startDate, endDate, selectedList);
    setReportResult(results);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setReportResult(null);
        onClose();
      }}
      title={`Generar Reporte de ${reportType === 'contratos' ? 'Contratos' : 'Compras'}`}
      subtitle="Filtre el período y los estados deseados para la exportación"
      maxWidth="min(1180px, 95vw)"
      disableBackdropClose={true}
    >
      <div>
        {!reportResult ? (
          <div>
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(320px,1fr))] mb-5">
              <div className="flex flex-col gap-[0.4rem] mb-[1.1rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Fecha de Inicio</label>
                <DatePicker
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-[0.4rem] mb-[1.1rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Fecha de Fin</label>
                <DatePicker
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary) mb-2 block">
              Filtrar por Estados de Contrato
            </label>
            <div className="flex gap-2 flex-wrap mb-6">
              {Object.keys(statuses).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => toggleStatus(st)}
                  className={`inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-[0.4rem] px-[0.9rem] text-[0.8rem] ${statuses[st] ? 'bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]' : 'bg-(--text-primary) text-white hover:bg-[#1e293b]'}`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex justify-end gap-3">
 <button type="button" className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-[0.6rem] px-5 text-sm bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1]" onClick={onClose}>
                Cancelar
              </button>
              <button type="button" className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-[0.6rem] px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]" onClick={handleGenerate}>
                <FileSpreadsheet size={18} /> Generar Reporte
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-(--border-light)">
              <div>
                <h4 className="text-[#10b981]">Reporte Generado ({reportResult.length} registros)</h4>
                <p className="text-[0.8rem] text-[#94a3b8]">
                  Período: {startDate} al {endDate}
                </p>
              </div>
              <div className="flex gap-2">
 <button className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-[0.4rem] px-[0.9rem] text-[0.8rem] bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1]" onClick={() => setReportResult(null)}>
                  Modificar Filtros
                </button>
                <button className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-[0.4rem] px-[0.9rem] text-[0.8rem] bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]" onClick={handlePrint}>
                  <Printer size={16} /> Imprimir / PDF
                </button>
              </div>
            </div>

            <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) overflow-hidden shadow-(--shadow-xs) max-h-87.5">
              <table className="w-full text-left text-sm [border-collapse:collapse]">
                <thead>
                  <tr className="bg-(--bg-muted)">
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">ID</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Fecha</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Cliente</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Prenda</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Prestado</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {reportResult.map((row) => (
                    <tr key={row.idContrato} className="transition-[background] duration-100 ease-in-out hover:bg-(--bg-muted) last:[&>td]:border-b-0">
                      <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">{row.idContrato}</td>
                      <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">{formatDate(row.fechaExpedicion)}</td>
                      <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">{row.nombreCliente}</td>
                      <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">{row.prenda}</td>
                      <td className="py-4 px-5 border-b border-(--border-light) align-middle font-bold text-[#10b981]">{formatCurrency(row.cantidadPrestada)}</td>
                      <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">{row.estado}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
