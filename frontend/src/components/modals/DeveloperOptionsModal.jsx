import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { devApi } from '../../services/apiClient';
import {
  Terminal, Server, Cloud, AlertTriangle, CheckCircle2, XCircle,
  RefreshCw, UploadCloud, FolderOpen, Copy, Check, Download, Trash2, X
} from 'lucide-react';

export const DeveloperOptionsModal = ({ isOpen, onClose, onNotify }) => {
  const isElectron = typeof window !== 'undefined' && !!window.electronAPI;
  const fallbackVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';

  const [appInfo, setAppInfo] = useState({
    version: fallbackVersion,
    isPackaged: false,
    platform: typeof navigator !== 'undefined' ? navigator.platform : 'web',
    electronVersion: null,
    nodeVersion: null,
    userDataPath: null,
    logPath: null,
    backendError: null,
  });

  const [backendStatus, setBackendStatus] = useState(null);
  const [checkingBackend, setCheckingBackend] = useState(false);

  const [cloudinaryStatus, setCloudinaryStatus] = useState(null);
  const [testingCloudinary, setTestingCloudinary] = useState(false);

  const [migratingDuis, setMigratingDuis] = useState(false);
  const [migrationResult, setMigrationResult] = useState(null);
  const [duiFolderPath, setDuiFolderPath] = useState('');
  const [customDuiFolder, setCustomDuiFolder] = useState('');
  const [folderStatus, setFolderStatus] = useState(null);
  const [loadingFolderStatus, setLoadingFolderStatus] = useState(false);
  const [deletingLocalDuis, setDeletingLocalDuis] = useState(false);

  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [showOnlyErrors, setShowOnlyErrors] = useState(true);
  const [copiedReport, setCopiedReport] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (isElectron && window.electronAPI.getAppInfo) {
      window.electronAPI.getAppInfo()
        .then((info) => { if (info) setAppInfo(prev => ({ ...prev, ...info })); })
        .catch(() => {});
    }
    (async () => {
      if (isElectron && window.electronAPI.getCustomDuiFolder) {
        try {
          const folder = await window.electronAPI.getCustomDuiFolder();
          if (folder) {
            setCustomDuiFolder(folder);
            return;
          }
        } catch (_) {}
      }
      try {
        const res = await devApi.getCustomDuiDir();
        if (res?.folderPath) setCustomDuiFolder(res.folderPath);
      } catch (_) {}
    })();
  }, [isOpen, isElectron]);

  const handleSelectCustomDuiFolder = async () => {
    if (isElectron && window.electronAPI.selectCustomDuiFolder) {
      try {
        const res = await window.electronAPI.selectCustomDuiFolder();
        if (res && !res.canceled && res.path) {
          setCustomDuiFolder(res.path);
          onNotify?.({ message: `Carpeta local de DUIs configurada: ${res.path}`, type: 'success' });
        }
      } catch (err) {
        onNotify?.({ message: 'No se pudo seleccionar la carpeta: ' + err.message, type: 'error' });
      }
    }
  };

  const handleSaveManualDuiFolder = async () => {
    try {
      const res = await devApi.setCustomDuiDir(customDuiFolder.trim());
      setCustomDuiFolder(res.folderPath || '');
      onNotify?.({
        message: res.folderPath
          ? `Carpeta local de DUIs configurada: ${res.folderPath}`
          : 'Se restableció la carpeta predeterminada de DUIs.',
        type: 'success'
      });
    } catch (err) {
      onNotify?.({ message: err.message || 'Carpeta inválida.', type: 'error' });
    }
  };

  const handleClearCustomDuiFolder = async () => {
    try {
      if (isElectron && window.electronAPI.clearCustomDuiFolder) {
        await window.electronAPI.clearCustomDuiFolder();
      } else {
        await devApi.setCustomDuiDir('');
      }
      setCustomDuiFolder('');
      onNotify?.({ message: 'Se restableció la carpeta predeterminada de DUIs.', type: 'success' });
    } catch (err) {
      onNotify?.({ message: 'No se pudo limpiar la carpeta: ' + err.message, type: 'error' });
    }
  };

  const handleCheckBackend = async () => {
    setCheckingBackend(true);
    const start = performance.now();
    try {
      const diag = await devApi.getDiagnostics();
      const latencyMs = Math.round(performance.now() - start);
      setBackendStatus({
        ok: true,
        latencyMs,
        data: diag,
        error: null,
      });
    } catch (err) {
      const latencyMs = Math.round(performance.now() - start);
      setBackendStatus({
        ok: false,
        latencyMs,
        data: null,
        error: err?.message || 'No se pudo conectar con el servidor backend.',
      });
    } finally {
      setCheckingBackend(false);
    }
  };

  const handleTestCloudinary = async () => {
    setTestingCloudinary(true);
    try {
      const res = await devApi.testCloudinary();
      setCloudinaryStatus(res);
    } catch (err) {
      setCloudinaryStatus({
        ok: false,
        configured: false,
        error: err?.message || 'Error al probar conexión con Cloudinary.',
      });
    } finally {
      setTestingCloudinary(false);
    }
  };

  const refreshFolderStatus = async (folder = duiFolderPath) => {
    setLoadingFolderStatus(true);
    try {
      const res = await devApi.getDuiFolderStatus((folder || '').trim());
      setFolderStatus(res);
    } catch (err) {
      setFolderStatus({ ok: false, error: err?.message || 'Error al verificar carpeta.' });
    } finally {
      setLoadingFolderStatus(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    refreshFolderStatus(duiFolderPath);
  }, [isOpen]);

  const handleSelectDuiFolder = async () => {
    if (!isElectron || !window.electronAPI?.selectFolder) return;
    try {
      const res = await window.electronAPI.selectFolder();
      if (res && !res.canceled && res.path) {
        setDuiFolderPath(res.path);
        refreshFolderStatus(res.path);
      }
    } catch (_) {}
  };

  const handleMigrateDuis = async () => {
    setMigratingDuis(true);
    setMigrationResult(null);
    try {
      const res = await devApi.migrateDuisToCloudinary(duiFolderPath.trim());
      setMigrationResult(res);
      onNotify?.({
        message: `Migración a Cloudinary finalizada: ${res.uploaded || 0} imagen(es) subida(s).`,
        type: res.failed > 0 ? 'warning' : 'success',
      });
      await refreshFolderStatus(duiFolderPath);
      if (backendStatus?.ok) handleCheckBackend();
    } catch (err) {
      setMigrationResult({ ok: false, error: err?.message || 'Error al migrar DUIs.' });
      onNotify?.({ message: 'Error al migrar DUIs: ' + err.message, type: 'error' });
    } finally {
      setMigratingDuis(false);
    }
  };

  const handleDeleteLocalDuis = async () => {
    if (!folderStatus?.canDeleteLocal) return;
    const count = folderStatus.totalImagesInFolder || 0;
    const confirmed = window.confirm(
      `¿Está seguro de eliminar permanentemente ${count} imagen(es) local(es) de la carpeta?\n\nTodas las referencias de clientes ya están verificadas y enlazadas a Cloudinary en MongoDB.`
    );
    if (!confirmed) return;

    setDeletingLocalDuis(true);
    try {
      const res = await devApi.deleteLocalDuis(duiFolderPath.trim());
      onNotify?.({
        message: `Se eliminaron ${res.deletedCount} imagen(es) local(es). Ahora todo carga desde Cloudinary.`,
        type: 'success',
      });
      await refreshFolderStatus(duiFolderPath);
      if (backendStatus?.ok) handleCheckBackend();
    } catch (err) {
      onNotify?.({ message: 'No se pudieron borrar las imágenes locales: ' + err.message, type: 'error' });
    } finally {
      setDeletingLocalDuis(false);
    }
  };

  const handleLoadErrors = async () => {
    setLoadingLogs(true);
    const combined = [];

    // 1. Backend diagnostics errors
    try {
      const diag = await devApi.getDiagnostics();
      setBackendStatus({ ok: true, latencyMs: null, data: diag, error: null });
      if (Array.isArray(diag.recentErrors)) {
        for (const e of diag.recentErrors) {
          combined.push(`[BACKEND ${e.timestamp}] (${e.source}): ${e.message}`);
        }
      }
      if (!diag.mongodb?.connected) {
        combined.push(`[MONGODB ERROR] MongoDB no está conectado (Estado: ${diag.mongodb?.state}).`);
      }
      if (!diag.cloudinary?.configured) {
        combined.push(`[CLOUDINARY WARN] Faltan credenciales de Cloudinary en el servidor.`);
      }
      if (diag.duiSummary?.localMissing > 0) {
        combined.push(`[DUI WARN] Hay ${diag.duiSummary.localMissing} referencia(s) de DUI local cuyo archivo no se encuentra en disco.`);
      }
    } catch (err) {
      combined.push(`[CONEXIÓN BACKEND ERROR] No se pudo contactar a ${devApi.baseUrl}: ${err.message}`);
    }

    // 2. Electron log file
    if (isElectron && window.electronAPI.getLogs) {
      try {
        const res = await window.electronAPI.getLogs();
        if (res?.lines?.length) {
          combined.push(...res.lines);
        }
      } catch (err) {
        combined.push(`[ELECTRON LOG ERROR] ${err.message}`);
      }
    }

    setLogs(combined);
    setLoadingLogs(false);
  };

  const handleCheckUpdates = async () => {
    if (!isElectron || !window.electronAPI.checkForUpdates) {
      onNotify?.({ message: 'La comprobación de actualizaciones solo está disponible en la app de escritorio (Electron).', type: 'warning' });
      return;
    }
    try {
      const res = await window.electronAPI.checkForUpdates();
      if (res?.status === 'error') {
        onNotify?.({ message: 'Error al buscar actualizaciones: ' + res.message, type: 'error' });
      } else if (res?.status === 'downloading') {
        onNotify?.({ message: 'Ya hay una descarga de actualización en curso.', type: 'info' });
      } else if (res?.status === 'downloaded') {
        onNotify?.({ message: 'Ya hay una actualización descargada lista para instalar al reiniciar.', type: 'success' });
      } else {
        onNotify?.({ message: `Comprobación completada (versión remota: ${res?.version || 'actualizada'}).`, type: 'success' });
      }
    } catch (err) {
      onNotify?.({ message: 'No se pudo comprobar actualizaciones: ' + err.message, type: 'error' });
    }
  };

  const handleCopyReport = async () => {
    const report = {
      timestamp: new Date().toISOString(),
      appVersion: `v${appInfo.version}`,
      environment: isElectron ? (appInfo.isPackaged ? 'Electron Producción' : 'Electron Desarrollo') : 'Navegador Web',
      apiBaseUrl: devApi.baseUrl,
      appInfo,
      backendStatus,
      cloudinaryStatus,
      migrationResult,
      logsCount: logs.length,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch (_) {}
  };

  const handleClearUiCache = () => {
    const preservedUser = localStorage.getItem('PAWNSHOP_LOGGED_USER');
    localStorage.clear();
    if (preservedUser) localStorage.setItem('PAWNSHOP_LOGGED_USER', preservedUser);
    onNotify?.({ message: 'Caché local de interfaz limpiada (se conservó tu sesión activa).', type: 'success' });
  };

  const filteredLogs = showOnlyErrors
    ? logs.filter(l => /error|warn|fail|fallo|desconectado|no se pudo|exception/i.test(l))
    : logs;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Opciones de Desarrollador"
      subtitle={`PawnShop Release v${appInfo.version} · Diagnóstico del sistema, conexiones y migración`}
      maxWidth="min(1280px, 95vw)"
    >
      <div className="flex flex-col gap-5 text-sm">
        {/* Release & Environment Info Banner */}
        <div className="bg-slate-900 text-slate-100 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-emerald-400 shrink-0">
              <Terminal size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-sm">PawnShop Desktop</span>
                <span className="px-2 py-0.5 rounded-full text-[0.7rem] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  v{appInfo.version}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[0.68rem] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                  {isElectron ? (appInfo.isPackaged ? 'Electron Empaquetado' : 'Electron Dev') : 'Modo Web'}
                </span>
              </div>
              <div className="text-[0.72rem] text-slate-400 mt-0.5 font-mono">
                API: {devApi.baseUrl}
                {appInfo.electronVersion ? ` · Electron ${appInfo.electronVersion}` : ''}
                {appInfo.nodeVersion ? ` · Node ${appInfo.nodeVersion}` : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer transition-colors"
          >
            {copiedReport ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
            {copiedReport ? 'Copiado' : 'Copiar diagnóstico'}
          </button>
        </div>

        {/* Action Grid: Backend & Cloudinary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Backend Connection */}
          <div className="bg-(--bg-muted) border border-(--border) rounded-2xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-bold text-slate-800 flex items-center gap-1.5 text-sm">
                  <Server size={16} className="text-blue-600" /> Conexión con Backend
                </span>
                {backendStatus && (
                  backendStatus.ok ? (
                    <span className="inline-flex items-center gap-1 text-[0.7rem] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      <CheckCircle2 size={12} /> En línea ({backendStatus.latencyMs} ms)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[0.7rem] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                      <XCircle size={12} /> Error
                    </span>
                  )
                )}
              </div>
              <p className="text-xs text-slate-500">
                Verifica comunicación HTTP, puerto, estado de MongoDB y salud del servidor Express.
              </p>

              {backendStatus && (
                <div className="mt-3 p-2.5 rounded-xl bg-white border border-slate-200 text-xs space-y-1">
                  {backendStatus.ok ? (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-500">MongoDB:</span>
                        <span className={`font-bold ${backendStatus.data?.mongodb?.connected ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {backendStatus.data?.mongodb?.state} {backendStatus.data?.mongodb?.dbName ? `(${backendStatus.data.mongodb.dbName})` : ''}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Puerto / Entorno:</span>
                        <span className="font-semibold text-slate-700">
                          {backendStatus.data?.port} · {backendStatus.data?.env}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Tiempo activo:</span>
                        <span className="font-semibold text-slate-700">{backendStatus.data?.uptimeSeconds}s</span>
                      </div>
                    </>
                  ) : (
                    <div className="text-rose-700 font-medium break-words">
                      <strong>Error detectado:</strong> {backendStatus.error}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleCheckBackend}
              disabled={checkingBackend}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer transition-colors disabled:opacity-60"
            >
              <RefreshCw size={14} className={checkingBackend ? 'animate-spin' : ''} />
              {checkingBackend ? 'Comprobando...' : 'Comprobar Backend y BD'}
            </button>
          </div>

          {/* Cloudinary Connection */}
          <div className="bg-(--bg-muted) border border-(--border) rounded-2xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-bold text-slate-800 flex items-center gap-1.5 text-sm">
                  <Cloud size={16} className="text-indigo-600" /> Conexión con Cloudinary
                </span>
                {cloudinaryStatus && (
                  cloudinaryStatus.ok ? (
                    <span className="inline-flex items-center gap-1 text-[0.7rem] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      <CheckCircle2 size={12} /> Conectado ({cloudinaryStatus.latencyMs} ms)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[0.7rem] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                      <XCircle size={12} /> Fallo
                    </span>
                  )
                )}
              </div>
              <p className="text-xs text-slate-500">
                Valida credenciales (Cloud Name, API Key, Secret) haciendo ping real a la API de Cloudinary.
              </p>

              {cloudinaryStatus && (
                <div className="mt-3 p-2.5 rounded-xl bg-white border border-slate-200 text-xs space-y-1">
                  {cloudinaryStatus.ok ? (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Cloud Name:</span>
                        <span className="font-bold text-indigo-700">{cloudinaryStatus.cloudName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Estado API:</span>
                        <span className="font-bold text-emerald-700">Autenticación correcta</span>
                      </div>
                    </>
                  ) : (
                    <div className="text-rose-700 font-medium break-words">
                      <strong>Error:</strong> {cloudinaryStatus.error}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleTestCloudinary}
              disabled={testingCloudinary}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer transition-colors disabled:opacity-60"
            >
              <Cloud size={14} className={testingCloudinary ? 'animate-pulse' : ''} />
              {testingCloudinary ? 'Probando Cloudinary...' : 'Probar Conexión Cloudinary'}
            </button>
          </div>
        </div>

        {/* DUI Migration to Cloudinary */}
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-bold text-slate-900 flex items-center gap-1.5 text-sm">
                <UploadCloud size={17} className="text-emerald-700" />
                Migración de Imágenes DUI a Cloudinary
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Sube a Cloudinary todas las fotos de DUI locales o en Base64 que aún no estén en la nube y actualiza sus URLs en MongoDB.
              </p>
            </div>
            <button
              type="button"
              onClick={handleMigrateDuis}
              disabled={migratingDuis}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer transition-colors disabled:opacity-60 shrink-0"
            >
              <UploadCloud size={14} className={migratingDuis ? 'animate-bounce' : ''} />
              {migratingDuis ? 'Subiendo imágenes...' : 'Subir DUIs locales a Cloudinary'}
            </button>
          </div>

          {/* Selector de carpeta origen */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={duiFolderPath}
              onChange={(e) => setDuiFolderPath(e.target.value)}
              placeholder="Carpeta predeterminada del sistema (o pega/elige una ruta local, ej. C:\Respaldo\dui)"
              disabled={migratingDuis}
              className="flex-1 min-w-[220px] py-1.5 px-3 bg-white border border-emerald-300 rounded-xl text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-emerald-600 disabled:opacity-60"
            />
            {isElectron && (
              <button
                type="button"
                onClick={handleSelectDuiFolder}
                disabled={migratingDuis}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 cursor-pointer transition-colors disabled:opacity-60"
              >
                <FolderOpen size={14} /> Elegir carpeta...
              </button>
            )}
            {duiFolderPath && (
              <button
                type="button"
                onClick={() => {
                  setDuiFolderPath('');
                  refreshFolderStatus('');
                }}
                disabled={migratingDuis}
                className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"
                title="Volver a carpeta predeterminada"
              >
                Limpiar
              </button>
            )}
          </div>

          {backendStatus?.data?.duiSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
              <div className="bg-white p-2 rounded-xl border border-emerald-200/70">
                <div className="text-slate-500 text-[0.68rem]">Clientes</div>
                <div className="font-extrabold text-slate-800">{backendStatus.data.duiSummary.totalClients}</div>
              </div>
              <div className="bg-white p-2 rounded-xl border border-emerald-200/70">
                <div className="text-slate-500 text-[0.68rem]">En Cloudinary</div>
                <div className="font-extrabold text-emerald-700">{backendStatus.data.duiSummary.cloudinary}</div>
              </div>
              <div className="bg-white p-2 rounded-xl border border-emerald-200/70">
                <div className="text-slate-500 text-[0.68rem]">Locales listos</div>
                <div className="font-extrabold text-blue-700">{backendStatus.data.duiSummary.localFound}</div>
              </div>
              <div className="bg-white p-2 rounded-xl border border-emerald-200/70">
                <div className="text-slate-500 text-[0.68rem]">Faltantes disco</div>
                <div className="font-extrabold text-rose-600">{backendStatus.data.duiSummary.localMissing}</div>
              </div>
              <div className="bg-white p-2 rounded-xl border border-emerald-200/70">
                <div className="text-slate-500 text-[0.68rem]">Base64</div>
                <div className="font-extrabold text-amber-600">{backendStatus.data.duiSummary.base64}</div>
              </div>
            </div>
          )}

          {migrationResult && (
            <div className={`p-3 rounded-xl border text-xs ${migrationResult.ok ? 'bg-white border-emerald-300 text-slate-800' : 'bg-rose-50 border-rose-300 text-rose-800'}`}>
              {migrationResult.ok ? (
                <div className="flex flex-wrap gap-4 font-semibold">
                  <span>Clientes revisados: <strong>{migrationResult.clientsChecked}</strong></span>
                  <span className="text-emerald-700">Subidos: <strong>{migrationResult.uploaded}</strong></span>
                  <span className="text-slate-500">Ya en nube: <strong>{migrationResult.alreadyCloud}</strong></span>
                  <span className="text-amber-700">Archivo no hallado: <strong>{migrationResult.missingFiles}</strong></span>
                  <span className="text-rose-700">Fallidos: <strong>{migrationResult.failed}</strong></span>
                </div>
              ) : (
                <div><strong>Error:</strong> {migrationResult.error || migrationResult.message}</div>
              )}
              {migrationResult.errors?.length > 0 && (
                <div className="mt-2 text-[0.7rem] text-rose-700 font-mono max-h-24 overflow-y-auto">
                  {migrationResult.errors.map((e, idx) => <div key={idx}>{e}</div>)}
                </div>
              )}
            </div>
          )}

          {/* Estado de la carpeta vs Cloudinary y borrado seguro */}
          {folderStatus && (
            <div className="bg-white border border-emerald-200 rounded-xl p-3 text-xs flex flex-col gap-2.5">
              {folderStatus.ok ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3 text-slate-700 font-semibold">
                      <span>En carpeta: <strong className="text-slate-900">{folderStatus.totalImagesInFolder}</strong> imagen(es)</span>
                      <span>Enlazadas en Cloudinary: <strong className="text-emerald-700">{folderStatus.linkedCloudinary}</strong> / {folderStatus.linkedCloudinary + folderStatus.pendingInDb}</span>
                      <span>Pendientes en BD: <strong className={folderStatus.pendingInDb > 0 ? 'text-amber-600' : 'text-emerald-700'}>{folderStatus.pendingInDb}</strong></span>
                    </div>
                    <button
                      type="button"
                      onClick={() => refreshFolderStatus(duiFolderPath)}
                      disabled={loadingFolderStatus}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[0.7rem] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      <RefreshCw size={11} className={loadingFolderStatus ? 'animate-spin' : ''} /> Verificar
                    </button>
                  </div>

                  {/* Barra de progreso */}
                  {(folderStatus.linkedCloudinary + folderStatus.pendingInDb) > 0 && (
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-300"
                        style={{
                          width: `${Math.round((folderStatus.linkedCloudinary / (folderStatus.linkedCloudinary + folderStatus.pendingInDb)) * 100)}%`
                        }}
                      />
                    </div>
                  )}

                  {/* Opción de borrado: SOLO cuando TODAS están subidas y enlazadas */}
                  {folderStatus.canDeleteLocal ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-100">
                      <span className="text-emerald-800 font-semibold flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                        Todas las imágenes están subidas y enlazadas en Cloudinary. Ya puedes liberar el espacio local.
                      </span>
                      <button
                        type="button"
                        onClick={handleDeleteLocalDuis}
                        disabled={deletingLocalDuis}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer transition-colors disabled:opacity-60 shrink-0"
                      >
                        <Trash2 size={13} />
                        {deletingLocalDuis ? 'Eliminando...' : `Borrar ${folderStatus.totalImagesInFolder} imágenes locales`}
                      </button>
                    </div>
                  ) : folderStatus.totalImagesInFolder > 0 && folderStatus.pendingInDb > 0 ? (
                    <div className="text-[0.72rem] text-amber-700 font-medium">
                      Aún hay {folderStatus.pendingInDb} referencia(s) en MongoDB sin subir o enlazar a Cloudinary. Sube todas primero para habilitar el borrado seguro de los archivos locales.
                    </div>
                  ) : null}
                </>
              ) : (
                <div className="text-rose-700 font-medium">{folderStatus.error}</div>
              )}
            </div>
          )}
        </div>

        {/* Carpeta Local Persistente de Imágenes DUI (Lectura en Electron) */}
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 flex flex-col gap-3">
          <div>
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5 text-sm">
              <FolderOpen size={17} className="text-amber-600" />
              Carpeta Local de Imágenes DUI (Lectura directa)
            </h4>
            <p className="text-xs text-slate-600 mt-0.5">
              Configura una carpeta persistente de tu equipo (con fotos en raíz o en <code className="bg-white px-1 py-0.5 rounded border border-amber-200">duiFrente</code> / <code className="bg-white px-1 py-0.5 rounded border border-amber-200">duiVuelto</code>) para que la app cargue las imágenes locales desde ahí al instante.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customDuiFolder}
              onChange={(e) => setCustomDuiFolder(e.target.value)}
              readOnly={isElectron}
              placeholder="Carpeta predeterminada del sistema (sin carpeta externa configurada)"
              className="flex-1 min-w-[220px] py-1.5 px-3 bg-white border border-amber-300 rounded-xl text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-amber-600"
            />
            {isElectron ? (
              <button
                type="button"
                onClick={handleSelectCustomDuiFolder}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer transition-colors"
              >
                <FolderOpen size={14} /> Seleccionar Carpeta
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveManualDuiFolder}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer transition-colors"
              >
                <FolderOpen size={14} /> Guardar Ruta
              </button>
            )}
            {customDuiFolder && (
              <button
                type="button"
                onClick={handleClearCustomDuiFolder}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"
                title="Quitar carpeta personalizada"
              >
                <X size={13} /> Quitar
              </button>
            )}
          </div>
        </div>

        {/* Error Checker & Logs */}
        <div className="bg-(--bg-muted) border border-(--border) rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-600" />
              <span className="font-bold text-slate-800 text-sm">Comprobador de Errores y Logs</span>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showOnlyErrors}
                  onChange={(e) => setShowOnlyErrors(e.target.checked)}
                  className="accent-amber-600"
                />
                Solo errores/alertas
              </label>
              <button
                type="button"
                onClick={handleLoadErrors}
                disabled={loadingLogs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white cursor-pointer transition-colors disabled:opacity-60"
              >
                <RefreshCw size={13} className={loadingLogs ? 'animate-spin' : ''} />
                {loadingLogs ? 'Analizando...' : 'Comprobar errores'}
              </button>
            </div>
          </div>

          {logs.length > 0 ? (
            <div className="bg-slate-950 text-slate-200 rounded-xl p-3 font-mono text-[0.7rem] max-h-48 overflow-y-auto space-y-1">
              {filteredLogs.length === 0 ? (
                <div className="text-emerald-400">✓ No se detectaron errores ni advertencias en los registros recientes.</div>
              ) : (
                filteredLogs.map((line, i) => (
                  <div
                    key={i}
                    className={
                      /error|fallo|desconectado|exception/i.test(line)
                        ? 'text-rose-400'
                        : /warn/i.test(line)
                          ? 'text-amber-300'
                          : 'text-slate-300'
                    }
                  >
                    {line}
                  </div>
                ))
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 italic">
              Haz clic en &ldquo;Comprobar errores&rdquo; para inspeccionar el estado del backend, MongoDB, Cloudinary y los logs de Electron.
            </p>
          )}
        </div>

        {/* Extra Developer Utilities */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-(--border-light)">
          <div className="flex flex-wrap items-center gap-2">
            {isElectron && (
              <>
                <button
                  type="button"
                  onClick={handleCheckUpdates}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <Download size={13} /> Buscar actualizaciones
                </button>
                <button
                  type="button"
                  onClick={() => window.electronAPI.openUserData?.()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <FolderOpen size={13} /> Abrir carpeta UserData / Logs
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleClearUiCache}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors"
            >
              <Trash2 size={13} /> Limpiar caché UI
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-full text-xs font-bold bg-slate-800 text-white hover:bg-slate-900 cursor-pointer transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  );
};
