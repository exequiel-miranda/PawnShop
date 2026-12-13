import React, { useState, useEffect, useRef } from 'react';
import { friendlyError } from '../utils/friendlyError';
import { useZoom } from '../context/ZoomContext';

import { configService } from '../services/configService';
import { authService } from '../services/authService';
import { clientService } from '../services/clientService';
import { RestoreBackupModal } from '../components/modals/RestoreBackupModal';
import { DepuracionModal } from '../components/modals/DepuracionModal';
import { WordTemplatesManager } from '../components/settings/WordTemplatesManager';
import { ImportSQLModal } from '../components/modals/ImportSQLModal';
import { DeveloperOptionsModal } from '../components/modals/DeveloperOptionsModal';
import { KycModal } from '../components/modals/KycModal';
import { AuthDatosModal } from '../components/modals/AuthDatosModal';
import { Toast } from '../components/ui/Toast';
import { RefreshCw, Download, Upload, UserX, ShieldAlert, FileCode2, ZoomIn, ZoomOut, Monitor, UserCheck, ShieldCheck } from 'lucide-react';

export const SettingsPage = () => {
  const { zoom, zoomIn, zoomOut, zoomReset, setZoom, minZoom, maxZoom } = useZoom();
  const [interes, setInteres] = useState(9.4);
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [backupFile, setBackupFile] = useState(null);

  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [backupValidationInfo, setBackupValidationInfo] = useState(null);
  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
  const [isImportSQLOpen, setIsImportSQLOpen] = useState(false);
  const [isDepuracionModalOpen, setIsDepuracionModalOpen] = useState(false);
  const [isDevModalOpen, setIsDevModalOpen] = useState(false);
  const [isKycModalOpen, setIsKycModalOpen] = useState(false);
  const [isAuthDatosModalOpen, setIsAuthDatosModalOpen] = useState(false);
  const [allClients, setAllClients] = useState([]);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const loadConfig = async () => {
      const cfg = await configService.getConfig();
      if (cfg && cfg.interesPredeterminado != null) {
        setInteres(cfg.interesPredeterminado);
      }
    };
    loadConfig();
  }, []);

  const handleSaveInterest = async (e) => {
    e.preventDefault();
    try {
      await configService.updateDefaultInterest(interes);
      setToast({ message: 'Tasa de interés predeterminada actualizada.', type: 'success' });
    } catch (e) {
      setToast({ message: e.message, type: 'error' });
    }
  };

  const handleDownloadBackup = async () => {
    try {
      setIsExporting(true);
      const user = authService.getCurrentUser();
      const result = await configService.exportDatabaseBackup(user);
      setToast({
        message: `Copia de seguridad descargada exitosamente (${result.filename}).`,
        type: 'success'
      });
    } catch (e) {
      setToast({ message: 'Error al generar respaldo: ' + e.message, type: 'error' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setBackupFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const validated = configService.validateBackupFile(event.target.result);
        setBackupValidationInfo(validated);
        setIsRestoreModalOpen(true);
      } catch (err) {
        setToast({ message: friendlyError(err, 'Respaldo inválido'), type: 'error' });
        if (fileInputRef.current) fileInputRef.current.value = '';
        setBackupFile(null);
      }
    };
    reader.onerror = () => {
      setToast({ message: 'Error al leer el archivo de respaldo seleccionado.', type: 'error' });
      if (fileInputRef.current) fileInputRef.current.value = '';
      setBackupFile(null);
    };
    reader.readAsText(file);
  };

  const handleOpenFileDialog = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleExecuteRestore = async () => {
    if (!backupValidationInfo || !backupValidationInfo.data) return;
    const user = authService.getCurrentUser();
    if (!user) {
      setToast({ message: 'Debe iniciar sesión para restaurar un respaldo.', type: 'error' });
      return;
    }

    try {
      setIsRestoring(true);

      // 1. Descargar respaldo preventivo del estado actual antes de sobrescribir
      await configService.createPreRestoreBackup(user);

      // 2. Ejecutar la restauración de estado completa
      const res = await configService.importDatabaseBackup(backupValidationInfo.data, user);

      // 3. Manejo de sesión: Verificar si el usuario actual sigue existiendo en el respaldo restaurado
      const currentAlias = String(user.alias || '').toLowerCase();
      const currentId = user.idEmpleado;
      const matchedEmployee = (res.empleadosList || []).find(
        (e) => (currentId && e.idEmpleado === currentId) || (currentAlias && e.alias && e.alias.toLowerCase() === currentAlias)
      );

      if (!matchedEmployee || matchedEmployee.estado === false) {
        authService.logout();
        setToast({
          message: 'Base de datos restaurada. Tu usuario anterior no existe o está inactivo en este respaldo. Redirigiendo a inicio de sesión...',
          type: 'warning'
        });
        setTimeout(() => {
          window.location.href = '/login';
        }, 2200);
        return;
      }

      // Actualizar sesión activa con los datos restaurados del empleado
      localStorage.setItem('PAWNSHOP_LOGGED_USER', JSON.stringify(matchedEmployee));

      setToast({
        message: `¡Restauración completa exitosa! (${res.clientesCount} clientes, ${res.contratosCount} contratos, ${res.comprasCount} compras). Actualizando aplicación...`,
        type: 'success'
      });

      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err) {
      setToast({ message: friendlyError(err, 'Restaurar respaldo'), type: 'error' });
      setIsRestoring(false);
    }
  };



  return (
    <div className="w-full">
      <div className="mb-8">
        <h1 className="text-[1.75rem] font-extrabold text-[#0f172a]">Configuración General</h1>
        <p className="text-sm text-[#64748b] mt-[0.1rem]">
          Parámetros del sistema, reportes y gestión de base de datos
        </p>
      </div>



      {/* ── Apariencia: Zoom ── */}
      <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-6 shadow-(--shadow-xs) mb-8">
        <div className="flex items-center gap-2 mb-1">
          <span className="w-8 h-8 rounded-lg bg-[#f0f9ff] text-[#0ea5e9] flex items-center justify-center">
            <Monitor size={18} />
          </span>
          <h2 className="text-[1.1rem] text-[#0f172a]">Apariencia y Zoom</h2>
        </div>
        <p className="text-[0.85rem] text-[#64748b] mb-5">
          Ajusta el tamaño de la interfaz. Los cambios se aplican inmediatamente y se recuerdan al reabrir la aplicación.
        </p>

        <div className="flex flex-wrap items-center gap-4">
          {/* Zoom out */}
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoom <= minZoom}
            title="Reducir zoom"
            className="w-9 h-9 rounded-full border border-(--border) bg-(--bg-surface) flex items-center justify-center text-(--text-secondary) hover:bg-(--bg-hover) disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <ZoomOut size={16} />
          </button>

          {/* Slider */}
          <div className="flex flex-col items-center gap-1 flex-1 min-w-[180px] max-w-xs">
            <input
              type="range"
              min={Math.round(minZoom * 100)}
              max={Math.round(maxZoom * 100)}
              step={5}
              value={Math.round(zoom * 100)}
              onChange={(e) => setZoom(Number(e.target.value) / 100)}
              className="w-full accent-[#059669] cursor-pointer"
            />
            <span className="text-[0.78rem] font-semibold text-(--text-secondary) tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          {/* Zoom in */}
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoom >= maxZoom}
            title="Aumentar zoom"
            className="w-9 h-9 rounded-full border border-(--border) bg-(--bg-surface) flex items-center justify-center text-(--text-secondary) hover:bg-(--bg-hover) disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <ZoomIn size={16} />
          </button>

          {/* Reset */}
          <button
            type="button"
            onClick={zoomReset}
            title="Restablecer zoom al 100%"
            className="inline-flex items-center gap-1.5 rounded-full border border-(--border) bg-(--bg-surface) px-3 py-1.5 text-xs font-semibold text-(--text-secondary) hover:bg-(--bg-hover) transition-all"
          >
            100%
          </button>
        </div>
      </div>

      {/* Interés Predeterminado */}
      <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-6 shadow-(--shadow-xs) mb-8">
        <h2 className="text-[1.1rem] text-[#0f172a] mb-[0.35rem]">
          Interés Predeterminado de Empeño
        </h2>
        <p className="text-[0.85rem] text-[#64748b] mb-5">
          Tasa porcentual que se aplicará automáticamente al crear un nuevo contrato.
        </p>

        <form onSubmit={handleSaveInterest} className="flex gap-4 items-end">
          <div className="flex flex-col gap-[0.4rem] w-50">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Tasa (%)</label>
            <input
              type="number"
              step="0.01"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              value={interes}
              onChange={(e) => setInteres(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.6rem] px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]">
            Guardar Cambio
          </button>
        </form>
      </div>

      {/* Gestión de Plantillas de Word (Cloudinary) */}
      <WordTemplatesManager onNotify={(n) => setToast(n)} />

      {/* Conoce a tu cliente */}
      <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-6 shadow-(--shadow-xs) mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <UserCheck size={19} />
          </span>
          <div>
            <h3 className="text-base font-bold text-[#0f172a] leading-tight">Conoce a tu cliente</h3>
            <p className="text-[0.825rem] text-[#64748b] mt-0.5">
              Complete el perfil del cliente (datos generales, ingresos, ocupación, lugar de trabajo, monto y frecuencia de pago) y genere el formulario en Word listo para firmar.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsKycModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.65rem] px-6 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) shrink-0"
        >
          <UserCheck size={16} />
          Conoce a tu cliente
        </button>
      </div>

      {/* Autorización de manejo de datos personales */}
      <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-6 shadow-(--shadow-xs) mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <ShieldCheck size={19} />
          </span>
          <div>
            <h3 className="text-base font-bold text-[#0f172a] leading-tight">Autorización de manejo de datos personales</h3>
            <p className="text-[0.825rem] text-[#64748b] mt-0.5">
              Seleccione un cliente para descargar en Word o imprimir el documento de consentimiento y autorización del tratamiento de sus datos personales.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsAuthDatosModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.65rem] px-6 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) shrink-0"
        >
          <ShieldCheck size={16} />
          Autorización de datos personales
        </button>
      </div>


      {/* Copia de Seguridad DB */}
      <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(320px,1fr))]">
        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-6 shadow-(--shadow-xs) flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-8 h-8 rounded-lg bg-[#f0fdf4] text-[#16a34a] flex items-center justify-center">
                <Upload size={18} />
              </span>
              <h3 className="text-base font-bold text-[#0f172a]">Subir y Restaurar Copia de Datos</h3>
            </div>
            <p className="text-[0.825rem] text-[#64748b] mb-4">
              Seleccione un archivo de respaldo JSON para restaurar completamente el estado de la aplicación. Se realizará una revisión detallada previa y doble confirmación antes de aplicar cualquier cambio.
            </p>
          </div>

          <div>
            <input
              type="file"
              ref={fileInputRef}
              accept=".json"
              className="hidden"
              onChange={handleFileSelected}
              disabled={isRestoring}
            />

            <button
              type="button"
              onClick={handleOpenFileDialog}
              disabled={isRestoring}
              className="inline-flex items-center justify-center gap-[0.5rem] rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.65rem] px-5 text-sm bg-(--bg-surface) text-[#0f172a] border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#94a3b8] w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isRestoring ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  Restaurando respaldo...
                </>
              ) : (
                <>
                  <Upload size={16} />
                  Subir y restaurar archivo
                </>
              )}
            </button>
          </div>
        </div>

        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-6 shadow-(--shadow-xs) flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-8 h-8 rounded-lg bg-[#eff6ff] text-[#2563eb] flex items-center justify-center">
                <Download size={18} />
              </span>
              <h3 className="text-base font-bold text-[#0f172a]">Descargar Copia de Datos</h3>
            </div>
            <p className="text-[0.825rem] text-[#64748b] mb-4">
              Descargue un archivo de respaldo completo en formato JSON con todos los datos y registros del sistema (clientes, contratos, compras, empleados y configuración).
            </p>
          </div>

          <button
            className="inline-flex items-center justify-center gap-[0.5rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.65rem] px-5 text-sm bg-(--text-primary) text-white hover:bg-[#1e293b] w-full disabled:opacity-60 disabled:cursor-not-allowed"
            onClick={handleDownloadBackup}
            disabled={isExporting}
          >
            {isExporting ? (
              <>
                <RefreshCw size={16} className="animate-spin" />
                Generando respaldo...
              </>
            ) : (
              <>
                <Download size={16} />
                Descargar Respaldo JSON
              </>
            )}
          </button>
        </div>

        {/* Depuración de Clientes en Lista Negra */}
        <div className="bg-(--bg-surface) border border-rose-200 rounded-(--r-2xl) p-6 shadow-(--shadow-xs) flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <UserX size={18} />
              </span>
              <h3 className="text-base font-bold text-[#0f172a]">Depuración de Lista Negra</h3>
            </div>
            <p className="text-[0.825rem] text-[#64748b] mb-4">
              Desactiva masivamente a todos los clientes marcados en la lista negra que continúen activos. Sus expedientes pasarán a estado inactivo y quedarán archivados sin permitir nuevos contratos.
            </p>
          </div>

          <button
            type="button"
            onClick={async () => {
              try {
                const list = await clientService.getAll();
                setAllClients(list);
                setIsDepuracionModalOpen(true);
              } catch (err) {
                setToast({ message: friendlyError(err, 'Consultar clientes'), type: 'error' });
              }
            }}
            className="inline-flex items-center justify-center gap-[0.5rem] rounded-full border border-rose-300 cursor-pointer transition-all duration-180 ease-in-out font-sans font-semibold py-[0.65rem] px-5 text-sm bg-rose-50 text-rose-700 hover:bg-rose-100 shadow-xs w-full"
          >
            <ShieldAlert size={16} className="text-rose-600" />
            Depurar Clientes en Lista Negra
          </button>
        </div>

        {/* Importar Script SQL */}
        <div className="bg-(--bg-surface) border border-[#c7d2fe] rounded-(--r-2xl) p-6 shadow-(--shadow-xs) flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-8 h-8 rounded-lg bg-[#eef2ff] text-[#6366f1] flex items-center justify-center">
                <FileCode2 size={18} />
              </span>
              <h3 className="text-base font-bold text-[#0f172a]">Importar desde MySQL</h3>
            </div>
            <p className="text-[0.825rem] text-[#64748b] mb-4">
              Sube un script <code className="bg-[#f1f5f9] px-1 py-0.5 rounded text-[0.78rem]">.sql</code> de MySQL para importar clientes, contratos, compras o empleados. El sistema detecta y mapea automáticamente las tablas y columnas, con vista previa antes de insertar.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsImportSQLOpen(true)}
            className="inline-flex items-center justify-center gap-[0.5rem] rounded-full border border-[#c7d2fe] cursor-pointer transition-all duration-180 ease-in-out font-sans font-semibold py-[0.65rem] px-5 text-sm bg-[#eef2ff] text-[#4f46e5] hover:bg-[#e0e7ff] shadow-xs w-full"
          >
            <FileCode2 size={16} />
            Importar Script SQL
          </button>
        </div>
      </div>

      <RestoreBackupModal
        isOpen={isRestoreModalOpen}
        onClose={() => {
          setIsRestoreModalOpen(false);
          setBackupFile(null);
          setBackupValidationInfo(null);
        }}
        backupInfo={backupValidationInfo}
        onConfirmRestore={handleExecuteRestore}
        isRestoring={isRestoring}
      />

      <DepuracionModal
        isOpen={isDepuracionModalOpen}
        onClose={() => setIsDepuracionModalOpen(false)}
        clients={allClients}
        onSuccess={(res) => {
          setToast({
            message: res.message || `Depuración exitosa: ${res.deactivatedCount} cliente(s) desactivado(s).`,
            type: 'success'
          });
        }}
      />

      <ImportSQLModal
        isOpen={isImportSQLOpen}
        onClose={() => setIsImportSQLOpen(false)}
        onSuccess={(res) => {
          const ins = res.inserted || {};
          const total = (ins.clientes || 0) + (ins.contratos || 0) + (ins.empleados || 0) + (ins.compras || 0);
          setToast({
            message: `Importación exitosa: ${total} registro${total !== 1 ? 's' : ''} cargado${total !== 1 ? 's' : ''} desde MySQL.`,
            type: 'success'
          });
        }}
      />

      {/* Enlace sutil a Opciones de Desarrollador */}
      <div className="mt-10 pt-4 flex justify-center">
        <button
          type="button"
          onClick={() => setIsDevModalOpen(true)}
          className="text-[0.75rem] text-[#94a3b8] hover:text-[#475569] transition-colors cursor-pointer bg-transparent border-none"
        >
          Opciones de desarrollador
        </button>
      </div>

      <DeveloperOptionsModal
        isOpen={isDevModalOpen}
        onClose={() => setIsDevModalOpen(false)}
        onNotify={(n) => setToast(n)}
      />

      <KycModal
        isOpen={isKycModalOpen}
        onClose={() => setIsKycModalOpen(false)}
        onNotify={(n) => setToast(n)}
      />

      <AuthDatosModal
        isOpen={isAuthDatosModalOpen}
        onClose={() => setIsAuthDatosModalOpen(false)}
        onNotify={(n) => setToast(n)}
      />

      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'success' })} />
    </div>
  );
};
