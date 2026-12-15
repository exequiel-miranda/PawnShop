import React, { useState } from 'react';
import { AlertTriangle, X, Database, Users, FileText, ShoppingBag, ShieldCheck, RefreshCw, ArrowRight, ArrowLeft, Package, Tag } from 'lucide-react';

export const RestoreBackupModal = ({
  isOpen,
  onClose,
  backupInfo,
  onConfirmRestore,
  isRestoring
}) => {
  const [step, setStep] = useState(1);

  if (!isOpen || !backupInfo) return null;

  const handleClose = () => {
    if (isRestoring) return;
    setStep(1);
    onClose();
  };

  const handleProceedToFinal = () => {
    setStep(2);
  };

  const handleBackToPreview = () => {
    setStep(1);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'Fecha no especificada';
    try {
      const d = new Date(dateStr);
      return isNaN(d.getTime()) ? dateStr : d.toLocaleString('es-SV', {
        dateStyle: 'long',
        timeStyle: 'medium'
      });
    } catch {
      return dateStr;
    }
  };

  const btnCommon =
    'inline-flex items-center justify-center gap-[0.45rem] py-[0.65rem] px-5 text-sm rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold disabled:opacity-50 disabled:cursor-not-allowed';

  return (
    <div
      className="fixed inset-0 bg-[rgba(15,23,42,0.55)] backdrop-blur-[6px] z-500 flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease]"
      onClick={handleClose}
    >
      <div
        className="bg-(--bg-surface) rounded-3xl border border-(--border-light) shadow-[0_24px_64px_rgba(0,0,0,0.2),0_4px_16px_rgba(0,0,0,0.06)] w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-[modalIn_0.2s_ease]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex justify-between items-center pt-6 px-7 pb-3 border-b border-(--border-light) shrink-0">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                step === 1 ? 'bg-[#fef3c7] text-[#d97706]' : 'bg-[#ffe4e6] text-[#e11d48]'
              }`}
            >
              <AlertTriangle size={22} strokeWidth={2.2} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0f172a]">
                {step === 1 ? 'Revisión del Respaldo Seleccionado' : 'Confirmación Definitiva de Restauración'}
              </h3>
              <p className="text-xs text-[#64748b]">
                {step === 1 ? 'Paso 1 de 2: Inspección del estado' : 'Paso 2 de 2: Reemplazo integral'}
              </p>
            </div>
          </div>
          {!isRestoring && (
            <button
              className="w-8 h-8 rounded-xl border border-(--border) bg-transparent cursor-pointer flex items-center justify-center text-[#64748b] transition-all hover:bg-[#fee2e2] hover:text-[#ef4444]"
              onClick={handleClose}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {step === 1 ? (
            <>
              {/* Card de Información del Backup */}
              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3 border-b border-[#e2e8f0] pb-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#475569]">
                    <Database size={15} className="text-[#3b82f6]" />
                    <span>Versión de Respaldo: <strong>{backupInfo.backupVersion}</strong></span>
                  </div>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#ecfdf5] text-[#059669] font-medium border border-[#a7f3d0]">
                    Archivo Válido
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[#64748b] block mb-0.5">Fecha de Creación:</span>
                    <strong className="text-[#0f172a] text-sm">{formatDate(backupInfo.createdAt)}</strong>
                  </div>
                  <div>
                    <span className="text-[#64748b] block mb-0.5">Exportado por:</span>
                    <strong className="text-[#0f172a] text-sm">
                      {backupInfo.exportedBy?.nombreEmpleado || 'Administrador'}
                      {backupInfo.exportedBy?.alias && ` (${backupInfo.exportedBy.alias})`}
                    </strong>
                  </div>
                </div>

                {/* Desglose de Registros */}
                <div className="mt-4 pt-3 border-t border-[#e2e8f0]">
                  <span className="text-xs font-semibold text-[#475569] block mb-2">
                    Contenido exacto que será restaurado:
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div className="bg-white border border-[#cbd5e1] rounded-xl p-2.5 text-center shadow-xs">
                      <Users size={16} className="text-[#2563eb] mx-auto mb-1" />
                      <span className="text-base font-bold text-[#0f172a] block">
                        {backupInfo.summary.clientes}
                      </span>
                      <span className="text-[0.72rem] text-[#64748b]">Clientes</span>
                    </div>

                    <div className="bg-white border border-[#cbd5e1] rounded-xl p-2.5 text-center shadow-xs">
                      <FileText size={16} className="text-[#059669] mx-auto mb-1" />
                      <span className="text-base font-bold text-[#0f172a] block">
                        {backupInfo.summary.contratos}
                      </span>
                      <span className="text-[0.72rem] text-[#64748b]">Contratos</span>
                    </div>

                    <div className="bg-white border border-[#cbd5e1] rounded-xl p-2.5 text-center shadow-xs">
                      <Package size={16} className="text-[#0d9488] mx-auto mb-1" />
                      <span className="text-base font-bold text-[#0f172a] block">
                        {backupInfo.summary.inventario ?? 0}
                      </span>
                      <span className="text-[0.72rem] text-[#64748b]">Inventario</span>
                    </div>

                    <div className="bg-white border border-[#cbd5e1] rounded-xl p-2.5 text-center shadow-xs">
                      <Tag size={16} className="text-[#d97706] mx-auto mb-1" />
                      <span className="text-base font-bold text-[#0f172a] block">
                        {backupInfo.summary.apartados ?? 0}
                      </span>
                      <span className="text-[0.72rem] text-[#64748b]">Reservas</span>
                    </div>

                    <div className="bg-white border border-[#cbd5e1] rounded-xl p-2.5 text-center shadow-xs">
                      <ShoppingBag size={16} className="text-[#7c3aed] mx-auto mb-1" />
                      <span className="text-base font-bold text-[#0f172a] block">
                        {backupInfo.summary.compras}
                      </span>
                      <span className="text-[0.72rem] text-[#64748b]">Compras</span>
                    </div>

                    <div className="bg-white border border-[#cbd5e1] rounded-xl p-2.5 text-center shadow-xs">
                      <ShieldCheck size={16} className="text-[#ea580c] mx-auto mb-1" />
                      <span className="text-base font-bold text-[#0f172a] block">
                        {backupInfo.summary.empleados}
                      </span>
                      <span className="text-[0.72rem] text-[#64748b]">Empleados</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Advertencia de Reemplazo Total de Estado */}
              <div className="bg-[#fffbeb] border border-[#fef3c7] rounded-2xl p-4 text-xs text-[#92400e] leading-relaxed">
                <p className="font-bold text-sm text-[#78350f] mb-1">
                  Restauración de Estado Completa:
                </p>
                Esta operación reemplazará los datos actuales de la aplicación por los datos contenidos en el respaldo.
                Cualquier registro (cliente, contrato o compra) creado, modificado o eliminado con fecha posterior al respaldo
                <strong> volverá exactamente al estado que tenía en esa fecha</strong>.
              </div>

              {/* Nota sobre imágenes en Cloudinary */}
              <div className="text-[0.78rem] text-[#64748b] bg-[#f1f5f9] rounded-xl p-3 border border-[#e2e8f0]">
                <strong>Archivos y Fotografías:</strong> Las imágenes del DUI y fotografías de prendas respaldadas apuntan a sus enlaces seguros de Cloudinary y permanecerán accesibles.
              </div>
            </>
          ) : (
            <>
              {/* Paso 2: Doble Confirmación */}
              <div className="bg-[#fff1f2] border border-[#fecdd3] rounded-2xl p-5 text-center">
                <div className="w-12 h-12 rounded-full bg-[#ffe4e6] text-[#e11d48] flex items-center justify-center mx-auto mb-3">
                  <AlertTriangle size={24} />
                </div>
                <h4 className="text-base font-extrabold text-[#9f1239] mb-2">
                  ¿Confirmas que deseas reemplazar los datos actuales con este respaldo?
                </h4>
                <p className="text-xs text-[#881337] leading-relaxed max-w-md mx-auto">
                  Se descartará cualquier cambio no respaldado realizado después del{' '}
                  <strong>{formatDate(backupInfo.createdAt)}</strong> para dejar el sistema en el punto temporal exacto del archivo.
                </p>
              </div>

              <div className="bg-[#ecfdf5] border border-[#a7f3d0] rounded-2xl p-4 text-xs text-[#065f46] flex items-start gap-3">
                <ShieldCheck size={20} className="text-[#059669] shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold block mb-0.5">Respaldo Automático Preventivo:</strong>
                  Antes de proceder, el sistema descargará automáticamente en tu equipo un respaldo de seguridad del estado actual
                  (<code className="bg-[#d1fae5] px-1 py-0.5 rounded text-[0.75rem]">backup_pre_restauracion_...json</code>) para que puedas recuperarlo en cualquier momento.
                </div>
              </div>

              {isRestoring && (
                <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-2xl p-4 flex items-center gap-3 text-xs text-[#1e40af]">
                  <RefreshCw size={20} className="animate-spin text-[#2563eb] shrink-0" />
                  <div>
                    <strong className="block font-semibold">Restaurando respaldo en el servidor...</strong>
                    Sincronizando colecciones y base de datos. Por favor espera.
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-4 px-7 pb-6 border-t border-(--border-light) flex justify-between items-center gap-3 shrink-0">
          {step === 1 ? (
            <>
              <button
                type="button"
                className={`${btnCommon} bg-(--bg-surface) text-[#64748b] border-(--border) hover:bg-(--bg-hover)`}
                onClick={handleClose}
                disabled={isRestoring}
              >
                Cancelar
              </button>

              <button
                type="button"
                className={`${btnCommon} border-transparent bg-[#d97706] text-white hover:bg-[#b45309] shadow-[0_4px_14px_rgba(217,119,6,0.25)]`}
                onClick={handleProceedToFinal}
              >
                Continuar a Confirmación Final
                <ArrowRight size={16} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`${btnCommon} bg-(--bg-surface) text-[#64748b] border-(--border) hover:bg-(--bg-hover)`}
                onClick={handleBackToPreview}
                disabled={isRestoring}
              >
                <ArrowLeft size={16} />
                Volver
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  className={`${btnCommon} bg-(--bg-surface) text-[#64748b] border-(--border) hover:bg-(--bg-hover)`}
                  onClick={handleClose}
                  disabled={isRestoring}
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  className={`${btnCommon} border-transparent bg-[#e11d48] text-white hover:bg-[#be123c] shadow-[0_4px_14px_rgba(225,29,72,0.3)]`}
                  onClick={onConfirmRestore}
                  disabled={isRestoring}
                >
                  {isRestoring ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Restaurando respaldo...
                    </>
                  ) : (
                    'Sí, Restaurar Todo el Sistema'
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
