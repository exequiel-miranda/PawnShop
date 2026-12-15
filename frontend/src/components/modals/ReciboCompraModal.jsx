import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Download, X, FileText, Loader2 } from 'lucide-react';
import { renderAsync } from 'docx-preview';
import { documentApi } from '../../services/apiClient';
import { AlertModal } from '../ui/AlertModal';

export const ReciboCompraModal = ({ isOpen, onClose, purchase }) => {
  const [downloading, setDownloading] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [docxBlob, setDocxBlob] = useState(null);
  const [alertModal, setAlertModal] = useState({ isOpen: false, title: '', message: '', variant: 'danger' });
  const previewRef = useRef(null);

  const loadDocx = async () => {
    if (!purchase) return;
    setLoadingPreview(true);
    setPreviewError('');
    setDocxBlob(null);
    try {
      const blob = await documentApi.getReciboCompraBlob(purchase);
      setDocxBlob(blob);
    } catch (err) {
      const isNetworkErr = /Failed to fetch|NetworkError|ERR_CONNECTION_REFUSED/i.test(err?.message || '');
      setPreviewError(
        isNetworkErr
          ? 'No se pudo conectar con el servidor backend (http://localhost:5000). Verifica que el servidor esté iniciado.'
          : err?.message || 'Error al cargar la plantilla de Word.'
      );
    } finally {
      setLoadingPreview(false);
    }
  };

  useEffect(() => {
    if (isOpen && purchase) {
      loadDocx();
    } else {
      setDocxBlob(null);
      setPreviewError('');
    }
  }, [isOpen, purchase?.idCompra, purchase?.numeroRecibo, purchase?.precioCompra, purchase?.precio, purchase?.descripcion, purchase?.prenda]);

  useEffect(() => {
    if (!isOpen || !docxBlob || !previewRef.current) return;
    let cancelled = false;
    const container = previewRef.current;
    container.innerHTML = '';
    renderAsync(docxBlob, container, undefined, {
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: true,
      ignoreFonts: false,
      breakPages: false,
      useBase64URL: true
    }).catch((err) => {
      if (!cancelled) {
        setPreviewError(err?.message || 'No se pudo renderizar la vista previa del documento.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, docxBlob]);

  if (!isOpen || !purchase) return null;

  const numeroRecibo = purchase.numeroRecibo || (purchase.idCompra ? `REC-${String(purchase.idCompra).padStart(5, '0')}` : 'REC-00001');

  const handleDownloadWord = async () => {
    try {
      setDownloading(true);
      if (docxBlob) {
        const url = URL.createObjectURL(docxBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `recibo_compra_${purchase.numeroRecibo || purchase.idCompra || 'nuevo'}.docx`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
      } else {
        await documentApi.downloadReciboCompra(purchase);
      }
    } catch (err) {
      setAlertModal({
        isOpen: true,
        title: 'Error al descargar documento',
        message: 'Error al descargar documento: ' + err.message,
        variant: 'danger'
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <AnimatePresence>
        <div key="recibo-compra-backdrop" className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-[fadeIn_0.15s_ease]">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]"
        >
          {/* Header */}
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200">
                <FileText size={18} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#0f172a]">
                  Recibo de Compra {numeroRecibo}
                </h3>
                <p className="text-xs text-[#64748b]">
                  Formato idéntico a la plantilla oficial de Word
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* Receipt Preview Area - Renderizado directo del documento Word (.docx) */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-100/80 flex flex-col items-center justify-start">
            {loadingPreview ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500 text-sm">
                <Loader2 size={24} className="animate-spin text-emerald-600" />
                <span>Generando vista previa exacta de Word...</span>
              </div>
            ) : previewError ? (
              <div className="my-10 max-w-md bg-rose-50 border border-rose-200 rounded-2xl p-5 text-center space-y-3">
                <p className="text-xs text-rose-700 font-medium">{previewError}</p>
                <button
                  type="button"
                  onClick={loadDocx}
                  className="px-4 py-1.5 rounded-full text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer transition"
                >
                  Reintentar
                </button>
              </div>
            ) : (
              <div
                ref={previewRef}
                className="w-full flex justify-center [&_.docx-wrapper]:bg-transparent! [&_.docx-wrapper]:p-0! [&_.docx]:shadow-md! [&_.docx]:border! [&_.docx]:border-slate-300!"
              />
            )}
          </div>

          {/* Footer Controls */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-200/70 border border-slate-300 transition cursor-pointer"
            >
              Cerrar
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadWord}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 px-6 py-2 text-xs font-bold rounded-full bg-(--accent) text-white shadow-md hover:bg-(--accent-hover) transition-all cursor-pointer disabled:opacity-50"
              >
                <Download size={14} />
                {downloading ? 'Descargando...' : 'Descargar Word (.docx)'}
              </button>
            </div>
          </div>
        </motion.div>
        </div>
      </AnimatePresence>
      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
        message={alertModal.message}
        variant={alertModal.variant}
      />
    </>
  );
};
