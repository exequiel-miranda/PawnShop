import React, { useState, useMemo } from 'react';
import { Modal } from '../ui/Modal';
import { Printer, X, SlidersHorizontal, Eye } from 'lucide-react';
import { generateReportHtml, printReportDocument } from '../../utils/printReport';

export const PrintReportModal = ({
  isOpen,
  onClose,
  activeTab,
  startDate,
  endDate,
  rows = [],
  stats = {}
}) => {
  const [orientation, setOrientation] = useState('landscape');
  const [fontSize, setFontSize] = useState('normal');

  const previewHtml = useMemo(() => {
    if (!isOpen || !rows || rows.length === 0) return '';
    return generateReportHtml({
      activeTab,
      startDate,
      endDate,
      rows,
      stats,
      orientation,
      fontSize
    });
  }, [isOpen, activeTab, startDate, endDate, rows, stats, orientation, fontSize]);

  if (!isOpen) return null;

  const handlePrint = () => {
    printReportDocument({
      activeTab,
      startDate,
      endDate,
      rows,
      stats,
      orientation,
      fontSize
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Vista Previa de Impresión — Tamaño Carta"
      subtitle="Verifica cómo se adaptará el reporte en hoja tamaño Carta (8.5 × 11 pulg.) antes de imprimir"
      maxWidth="1050px"
      disableBackdropClose={false}
    >
      <div className="flex flex-col gap-4">
        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-(--bg-muted) rounded-xl border border-(--border-light)">
          <div className="flex items-center gap-4 flex-wrap">
            {/* Orientación */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-(--text-secondary) uppercase tracking-wide mr-1">
                Orientación:
              </span>
              <div className="flex gap-1 bg-(--bg-surface) p-1 rounded-lg border border-(--border)">
                <button
                  type="button"
                  onClick={() => setOrientation('landscape')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    orientation === 'landscape'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-(--text-secondary) hover:text-(--text-primary)'
                  }`}
                >
                  Horizontal (Apaisado)
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('portrait')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    orientation === 'portrait'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-(--text-secondary) hover:text-(--text-primary)'
                  }`}
                >
                  Vertical (Retrato)
                </button>
              </div>
            </div>

            {/* Densidad */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-(--text-secondary) uppercase tracking-wide mr-1">
                Texto:
              </span>
              <div className="flex gap-1 bg-(--bg-surface) p-1 rounded-lg border border-(--border)">
                <button
                  type="button"
                  onClick={() => setFontSize('normal')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    fontSize === 'normal'
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'text-(--text-secondary) hover:text-(--text-primary)'
                  }`}
                >
                  Normal (8.5pt)
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize('compact')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    fontSize === 'compact'
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'text-(--text-secondary) hover:text-(--text-primary)'
                  }`}
                >
                  Compacto (7.5pt)
                </button>
              </div>
            </div>
          </div>

          {/* Action button */}
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition-all"
          >
            <Printer size={16} /> Imprimir Ahora
          </button>
        </div>

        {/* Paper Sheet Preview Container */}
        <div className="bg-slate-200/80 p-4 sm:p-6 rounded-2xl flex justify-center items-start overflow-auto max-h-[62vh] border border-slate-300">
          <div
            className="bg-white rounded-sm shadow-[0_8px_30px_rgba(0,0,0,0.18)] transition-all overflow-hidden border border-slate-300"
            style={{
              width: orientation === 'landscape' ? '100%' : '85%',
              maxWidth: orientation === 'landscape' ? '920px' : '650px',
              minHeight: orientation === 'landscape' ? '560px' : '720px'
            }}
          >
            <iframe
              title="Vista Previa de Impresión Carta"
              srcDoc={previewHtml}
              className="w-full border-0"
              style={{
                height: orientation === 'landscape' ? '560px' : '720px',
                display: 'block'
              }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-(--text-muted) px-1">
          <span>* El reporte ha sido ajustado con anchos de columna fijos para evitar cortes en hoja Carta.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-(--border) text-(--text-secondary) hover:bg-(--bg-hover) font-semibold"
          >
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  );
};
