import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Printer, Download, Loader2, FileText } from 'lucide-react';
import { contractService } from '../../services/contractService';
import { formatDate } from '../../utils/formatDate';

export const DocumentPreviewModal = ({ isOpen, onClose, docType, contract, client, employee }) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  if (!isOpen || !contract) return null;

  const getDocTitle = () => {
    switch (docType) {
      case 'declaracion': return 'DECLARACIÓN JURADA DE PROPIEDAD';
      case 'mutuo':       return 'CONTRATO DE MUTUO PRENDARIO';
      case 'dacion':      return 'ACTA DE DACIÓN EN PAGO';
      case 'ticket':      return 'TICKET DE COMPROBANTE DE EMPEÑO';
      default:            return 'DOCUMENTO LEGAL';
    }
  };

  const getDocColor = () => {
    switch (docType) {
      case 'declaracion': return { bg: '#1e293b', text: '#fff' };
      case 'mutuo':       return { bg: '#0e7490', text: '#fff' };
      case 'dacion':      return { bg: '#92400e', text: '#fff' };
      case 'ticket':      return { bg: '#4f46e5', text: '#fff' };
      default:            return { bg: '#334155', text: '#fff' };
    }
  };

  const colors = getDocColor();
  const clientName    = client?.nombreCliente    || contract?.nombreCliente || 'CLIENTE';
  const clientDui     = client?.duiCliente        || '00000000-0';
  const clientAddress = client?.direccionCliente  || client?.domicilioCliente || 'San Salvador, El Salvador';

  const handleDownload = async () => {
    setIsDownloading(true);
    setDownloadError('');
    try {
      await contractService.generateDocument(docType, contract, client || {}, employee || {});
    } catch (err) {
      setDownloadError(err.message || 'Error al generar el documento.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => window.print();

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={getDocTitle()} maxWidth="750px">
      {/* Doc type banner */}
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: '0.6rem',
          background: colors.bg, color: colors.text,
          borderRadius: 10, padding: '0.7rem 1rem', marginBottom: '1.2rem'
        }}
      >
        <FileText size={18} />
        <div>
          <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>{getDocTitle()}</div>
          <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>
            Contrato #{contract.idContrato} · {formatDate(contract.fechaExpedicion)}
          </div>
        </div>
      </div>

      {/* Preview */}
      <div className="p-4 bg-white text-black rounded-lg font-serif border border-gray-200">
        <div className="text-center mb-6 border-b-2 border-black pb-3">
          <h2 className="text-[1.4rem] font-bold text-black">MONEY PAWNSHOP EL SALVADOR</h2>
          <p className="text-[0.85rem] uppercase tracking-wider">{getDocTitle()}</p>
          <p className="text-[0.8rem]">Nº CONTRATO: <strong>#{contract.idContrato}</strong> | FECHA: {formatDate(contract.fechaExpedicion)}</p>
        </div>

        {/* Declaracion Jurada */}
        {docType === 'declaracion' && (
          <div className="text-[0.9rem] leading-[1.8] indent-6">
            <p>
              Yo, <strong>{clientName}</strong>, mayor de edad, del domicilio de {clientAddress},
              con Documento Único de Identidad número <strong>{clientDui}</strong>,
              bajo la gravedad de juramento <strong>DECLARO:</strong>
            </p>
            <p className="mt-3">
              Que soy el legítimo y único dueño y poseedor del bien objeto de empeño que se describe a continuación:
              <br />
              <strong className="block p-2 bg-[#f1f5f9] my-2 font-mono">"{contract.prenda}"</strong>
            </p>
            <p>
              Declaro asimismo que el referido bien no tiene gravamen, embargo, ni prohibición de enajenar,
              y que su procedencia es completamente lícita y transparente.
            </p>
          </div>
        )}

        {/* Mutuo Prendario */}
        {docType === 'mutuo' && (
          <div className="text-sm leading-[1.7]">
            <p>
              Entre <strong>MONEY PAWNSHOP</strong> (El Acreedor) y <strong>{clientName}</strong> (El Deudor),
              con DUI N° <strong>{clientDui}</strong>, acuerdan:
            </p>
            <ol className="pl-5 mt-2 list-decimal">
              <li><strong>MONTO PRESTADO:</strong> El Acreedor entrega la suma de <strong>${contract.cantidadPrestada} USD</strong>.</li>
              <li><strong>TASA DE INTERÉS Y PLAZO:</strong> Interés mensual de <strong>{contract.interes}%</strong> por un plazo de <strong>{contract.plazo} días</strong> (Vencimiento: {formatDate(contract.fechaVencimiento)}).</li>
              <li><strong>PRENDA EN GARANTÍA:</strong> En respaldo de la obligación, el Deudor entrega en prenda con desplazamiento el bien: <em>{contract.prenda}</em>.</li>
            </ol>
          </div>
        )}

        {/* Dacion en Pago */}
        {docType === 'dacion' && (
          <div className="text-[0.9rem] leading-[1.7]">
            <p>
              Por medio del presente instrumento, <strong>{clientName}</strong> con DUI N° <strong>{clientDui}</strong>,
              libre y voluntariamente traslada la propiedad absoluta de la prenda descrita como{' '}
              <strong>"{contract.prenda}"</strong> a favor de <strong>MONEY PAWNSHOP</strong>,
              para dar por cancelada totalmente la deuda acumulada del contrato N° #{contract.idContrato}.
            </p>
          </div>
        )}

        {/* Ticket */}
        {docType === 'ticket' && (
          <div className="font-mono text-[0.85rem] leading-normal max-w-80 mx-auto border border-dashed border-black p-4">
            <div className="text-center border-b border-dashed border-black pb-2 mb-2">
              <strong>*** MONEY PAWNSHOP ***</strong><br />
              COMPROBANTE DE EMPEÑO<br />
              CONTRATO #{contract.idContrato}
            </div>
            <div>FECHA: {formatDate(contract.fechaExpedicion)}</div>
            <div>CLIENTE: {clientName}</div>
            <div>DUI: {clientDui}</div>
            <div className="my-2 border-t border-dashed border-black pt-2">
              PRENDA: {contract.prenda}<br />
              PRESTADO: ${contract.cantidadPrestada}<br />
              TASA: {contract.interes}% | VENCE: {formatDate(contract.fechaVencimiento)}
            </div>
            <div className="text-center mt-4 text-xs">¡GRACIAS POR SU PREFERENCIA!</div>
          </div>
        )}

        {/* Signatures */}
        <div className="flex justify-around mt-10 pt-4 border-t border-[#ccc] text-[0.8rem] text-center">
          <div>
            ____________________________________<br />
            <strong>F. {clientName}</strong><br />
            CLIENTE / DEUDOR
          </div>
          <div>
            ____________________________________<br />
            <strong>F. REPRESENTANTE MONEY PAWNSHOP</strong><br />
            RECEPTOR AUTORIZADO
          </div>
        </div>
      </div>

      {/* Error message */}
      {downloadError && (
        <div style={{
          marginTop: '0.75rem', padding: '0.6rem 0.9rem',
          background: '#fee2e2', border: '1px solid #fca5a5',
          borderRadius: 8, color: '#991b1b', fontSize: '0.82rem'
        }}>
          ⚠ {downloadError}
        </div>
      )}

      {/* Info: docx from backend */}
      <div style={{
        marginTop: '0.75rem', padding: '0.55rem 0.9rem',
        background: '#eff6ff', border: '1px solid #bfdbfe',
        borderRadius: 8, color: '#1e40af', fontSize: '0.78rem',
        display: 'flex', alignItems: 'center', gap: '0.4rem'
      }}>
        <FileText size={13} />
        El documento <strong>.docx</strong> se generará con los datos reales del contrato y podrá editarse en Word o LibreOffice.
      </div>

      {/* Action buttons */}
      <div className="flex justify-end gap-3 mt-5">
        <button
          type="button"
          className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out font-semibold py-[0.6rem] px-5 text-sm bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1]"
          onClick={onClose}
        >
          Cerrar
        </button>
        <button
          type="button"
          className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out font-semibold py-[0.6rem] px-5 text-sm bg-gray-700 text-white hover:bg-gray-900"
          onClick={handlePrint}
        >
          <Printer size={16} /> Imprimir vista
        </button>
        <button
          type="button"
          disabled={isDownloading}
          className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out font-semibold py-[0.6rem] px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)] disabled:opacity-60 disabled:cursor-not-allowed"
          onClick={handleDownload}
        >
          {isDownloading
            ? <><Loader2 size={16} className="animate-spin" /> Generando...</>
            : <><Download size={16} /> Descargar .docx</>
          }
        </button>
      </div>
    </Modal>
  );
};
