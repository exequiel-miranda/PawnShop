import React, { useState, useRef, useCallback } from 'react';
import {
  X, Database, FileCode2, Upload, AlertTriangle, CheckCircle2,
  RefreshCw, Info, ChevronRight, ArrowLeft, Users, FileText,
  ShoppingBag, ShieldCheck, ChevronDown, ChevronUp, Eye
} from 'lucide-react';
import { authService } from '../../services/authService';
import { AlertModal } from '../ui/AlertModal';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/* ─── tiny helpers ─── */
const btnBase =
  'inline-flex items-center justify-center gap-[0.45rem] py-[0.65rem] px-5 text-sm rounded-full border-[1.5px] cursor-pointer transition-all duration-150 font-semibold whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed';

function StatCard({ icon: Icon, color, label, value, sub }) {
  return (
    <div className="bg-white border border-[#e2e8f0] rounded-2xl p-3 flex flex-col items-center text-center shadow-xs">
      <Icon size={18} className={`mb-1 ${color}`} />
      <span className="text-xl font-extrabold text-[#0f172a]">{value ?? 0}</span>
      <span className="text-[0.72rem] text-[#64748b]">{label}</span>
      {sub != null && sub > 0 && (
        <span className="text-[0.66rem] text-[#94a3b8] mt-0.5">({sub} omitidos)</span>
      )}
    </div>
  );
}

/* ─── Sample records table ─── */
function SampleTable({ title, rows, columns }) {
  const [expanded, setExpanded] = useState(false);
  if (!rows || rows.length === 0) return null;

  return (
    <div className="border border-[#e2e8f0] rounded-xl overflow-hidden">
      <button
        type="button"
        className="w-full flex items-center justify-between px-3 py-2 bg-[#f8fafc] text-xs font-semibold text-[#475569] hover:bg-[#f1f5f9] transition-colors"
        onClick={() => setExpanded(v => !v)}
      >
        <span className="flex items-center gap-1.5">
          <Eye size={12} />
          {title} — muestra ({rows.length} registro{rows.length > 1 ? 's' : ''})
        </span>
        {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>
      {expanded && (
        <div className="overflow-x-auto">
          <table className="w-full text-[0.7rem] border-collapse">
            <thead>
              <tr className="bg-[#f1f5f9]">
                {columns.map(col => (
                  <th key={col.key} className="px-2 py-1.5 text-left font-semibold text-[#64748b] border-b border-[#e2e8f0] whitespace-nowrap">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-[#f8fafc]'}>
                  {columns.map(col => (
                    <td key={col.key} className="px-2 py-1.5 text-[#0f172a] border-b border-[#f1f5f9] max-w-[120px] truncate">
                      {row[col.key] != null ? String(row[col.key]) : <span className="text-[#cbd5e1] italic">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ─── STEP 1: file drop zone ─── */
function DropZone({ onFileSelected, onInvalidFile }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = (file) => {
    if (!file) return;
    if (!file.name.match(/\.sql$/i)) {
      onInvalidFile?.('Solo se aceptan archivos con extensión .sql');
      return;
    }
    onFileSelected(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  return (
    <div
      className={`border-2 border-dashed rounded-2xl p-8 flex flex-col items-center gap-3 transition-colors cursor-pointer select-none
        ${dragging ? 'border-[#6366f1] bg-[#eef2ff]' : 'border-[#cbd5e1] bg-[#f8fafc] hover:border-[#94a3b8] hover:bg-[#f1f5f9]'}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <div className="w-14 h-14 rounded-2xl bg-[#eef2ff] text-[#6366f1] flex items-center justify-center">
        <FileCode2 size={28} />
      </div>
      <div className="text-center">
        <p className="font-bold text-[#0f172a] text-sm">Arrastra tu script MySQL aquí</p>
        <p className="text-xs text-[#64748b] mt-1">o haz clic para seleccionar un archivo <code className="bg-[#e2e8f0] px-1 py-0.5 rounded">.sql</code></p>
        <p className="text-xs text-[#94a3b8] mt-2">Máx. 50 MB · MySQL 5.x / 8.x compatible</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".sql"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
    </div>
  );
}

/* ─── STEP 2: preview & mode ─── */
function PreviewStep({ file, preview, mode, onModeChange, onBack, onProceed }) {
  const { clientes = 0, contratos = 0, empleados = 0, compras = 0 } = preview?.parsedTotal || {};
  const total = clientes + contratos + empleados + compras;
  const sample = preview?.sample || {};

  const clienteCols = [
    { key: 'id', label: 'ID' },
    { key: 'nombre', label: 'Nombre' },
    { key: 'dui', label: 'DUI' },
    { key: 'telefono', label: 'Teléfono' },
    { key: 'estado', label: 'Estado' },
  ];
  const contratoCols = [
    { key: 'id', label: 'ID' },
    { key: 'cliente', label: 'Cliente' },
    { key: 'prenda', label: 'Prenda' },
    { key: 'monto', label: 'Monto $' },
    { key: 'estado', label: 'Estado' },
  ];
  const empleadoCols = [
    { key: 'id', label: 'ID' },
    { key: 'alias', label: 'Alias' },
    { key: 'nombre', label: 'Nombre' },
    { key: 'oficio', label: 'Cargo' },
    { key: 'activo', label: 'Activo' },
  ];
  const compraCols = [
    { key: 'id', label: 'ID' },
    { key: 'cliente', label: 'Cliente' },
    { key: 'prenda', label: 'Prenda' },
    { key: 'precio', label: 'Precio $' },
    { key: 'fecha', label: 'Fecha' },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* File info */}
      <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#eef2ff] text-[#6366f1] flex items-center justify-center shrink-0">
          <FileCode2 size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm text-[#0f172a] truncate">{file?.name}</p>
          <p className="text-xs text-[#64748b]">{file ? `${(file.size / 1024).toFixed(1)} KB` : ''} · Script MySQL</p>
        </div>
        <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium border shrink-0 ${total > 0 ? 'bg-[#ecfdf5] text-[#059669] border-[#a7f3d0]' : 'bg-[#fef2f2] text-[#dc2626] border-[#fecaca]'}`}>
          {total} registro{total !== 1 ? 's' : ''} detectado{total !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Tablas detectadas */}
      {preview?.detectedTables?.length > 0 && (
        <div className="text-xs text-[#475569] bg-[#f1f5f9] rounded-xl px-4 py-2.5 border border-[#e2e8f0] flex items-start gap-2">
          <Database size={12} className="mt-0.5 shrink-0 text-[#6366f1]" />
          <span><span className="font-semibold">Tablas detectadas: </span>{preview.detectedTables.join(', ')}</span>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatCard icon={Users} color="text-[#2563eb]" label="Clientes" value={clientes} />
        <StatCard icon={FileText} color="text-[#059669]" label="Contratos" value={contratos} />
        <StatCard icon={ShoppingBag} color="text-[#7c3aed]" label="Compras" value={compras} />
        <StatCard icon={ShieldCheck} color="text-[#ea580c]" label="Empleados" value={empleados} />
      </div>

      {total === 0 && (
        <div className="bg-[#fffbeb] border border-[#fef3c7] rounded-2xl p-4 text-xs text-[#92400e]">
          <p className="font-bold mb-1">Sin registros reconocibles</p>
          El parser no encontró tablas de clientes, contratos, compras ni empleados en el script.
          Verifica que el archivo contenga sentencias <code className="bg-[#fef3c7] px-1 rounded">INSERT INTO</code> con nombres de columnas.
          {preview?.skippedStatements > 0 && (
            <p className="mt-1 text-[#78350f]">({preview.skippedStatements} sentencias no reconocidas omitidas)</p>
          )}
        </div>
      )}

      {/* Sample records (expandable) */}
      {total > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold text-[#475569]">Vista previa de registros:</p>
          <SampleTable title="Clientes" rows={sample.clientes} columns={clienteCols} />
          <SampleTable title="Contratos" rows={sample.contratos} columns={contratoCols} />
          <SampleTable title="Compras" rows={sample.compras} columns={compraCols} />
          <SampleTable title="Empleados" rows={sample.empleados} columns={empleadoCols} />
        </div>
      )}

      {/* Mode selector */}
      {total > 0 && (
        <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl p-4 flex flex-col gap-2">
          <p className="text-xs font-semibold text-[#475569] mb-1">Modo de importación:</p>

          <label className={`flex items-start gap-3 p-3 rounded-xl border-[1.5px] cursor-pointer transition-colors
            ${mode === 'replace' ? 'border-[#e11d48] bg-[#fff1f2]' : 'border-[#e2e8f0] hover:bg-[#f1f5f9]'}`}>
            <input type="radio" className="mt-0.5 accent-[#e11d48]" value="replace" checked={mode === 'replace'} onChange={() => onModeChange('replace')} />
            <div>
              <span className="font-semibold text-sm text-[#0f172a]">Reemplazar colecciones (recomendado)</span>
              <p className="text-[0.75rem] text-[#64748b] mt-0.5">Borra los registros actuales de cada colección importada y los sustituye por los del script. ¡Irreversible!</p>
            </div>
          </label>

          <label className={`flex items-start gap-3 p-3 rounded-xl border-[1.5px] cursor-pointer transition-colors
            ${mode === 'merge' ? 'border-[#6366f1] bg-[#eef2ff]' : 'border-[#e2e8f0] hover:bg-[#f1f5f9]'}`}>
            <input type="radio" className="mt-0.5 accent-[#6366f1]" value="merge" checked={mode === 'merge'} onChange={() => onModeChange('merge')} />
            <div>
              <span className="font-semibold text-sm text-[#0f172a]">Combinar</span>
              <p className="text-[0.75rem] text-[#64748b] mt-0.5">Añade sólo los registros cuyo ID no exista aún. Los datos actuales se conservan intactos.</p>
            </div>
          </label>
        </div>
      )}

      {/* Warning replace */}
      {mode === 'replace' && (
        <div className="bg-[#fff1f2] border border-[#fecdd3] rounded-2xl p-3 text-xs text-[#9f1239] flex gap-2">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span>Modo <strong>Reemplazar</strong>: los datos actuales de las colecciones importadas serán eliminados permanentemente.</span>
        </div>
      )}

      <div className="flex justify-between gap-3 pt-1">
        <button type="button" className={`${btnBase} border-(--border) bg-white text-[#64748b] hover:bg-[#f1f5f9]`} onClick={onBack}>
          <ArrowLeft size={16} /> Volver
        </button>
        {total > 0 && (
          <button type="button" className={`${btnBase} border-transparent text-white ${mode === 'replace' ? 'bg-[#e11d48] hover:bg-[#be123c] shadow-[0_4px_14px_rgba(225,29,72,0.3)]' : 'bg-[#6366f1] hover:bg-[#4f46e5] shadow-[0_4px_14px_rgba(99,102,241,0.3)]'}`} onClick={onProceed}>
            Continuar <ChevronRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

/* ─── STEP 3: confirm & import ─── */
function ConfirmStep({ file, preview, mode, onBack, onConfirm, isImporting, result }) {
  const { clientes = 0, contratos = 0, empleados = 0, compras = 0 } = preview?.parsedTotal || {};

  if (result) {
    const ins = result.inserted || {};
    const skp = result.skipped || {};
    const totalInserted = (ins.clientes || 0) + (ins.contratos || 0) + (ins.empleados || 0) + (ins.compras || 0);
    return (
      <div className="flex flex-col gap-4">
        <div className="bg-[#ecfdf5] border border-[#a7f3d0] rounded-2xl p-5 flex flex-col items-center text-center gap-2">
          <CheckCircle2 size={36} className="text-[#059669]" />
          <h4 className="font-extrabold text-[#065f46] text-base">¡Importación completada!</h4>
          <p className="text-xs text-[#047857]">{totalInserted} registro{totalInserted !== 1 ? 's' : ''} cargado{totalInserted !== 1 ? 's' : ''} exitosamente en MongoDB.</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <StatCard icon={Users} color="text-[#2563eb]" label="Clientes" value={ins.clientes} sub={skp.clientes} />
          <StatCard icon={FileText} color="text-[#059669]" label="Contratos" value={ins.contratos} sub={skp.contratos} />
          <StatCard icon={ShoppingBag} color="text-[#7c3aed]" label="Compras" value={ins.compras} sub={skp.compras} />
          <StatCard icon={ShieldCheck} color="text-[#ea580c]" label="Empleados" value={ins.empleados} sub={skp.empleados} />
        </div>
        {result.mode === 'merge' && (
          <p className="text-xs text-[#64748b] text-center">Los registros «omitidos» ya existían en la base de datos y se conservaron.</p>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={`rounded-2xl p-5 text-center border ${mode === 'replace' ? 'bg-[#fff1f2] border-[#fecdd3]' : 'bg-[#eef2ff] border-[#c7d2fe]'}`}>
        <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3 ${mode === 'replace' ? 'bg-[#ffe4e6] text-[#e11d48]' : 'bg-[#e0e7ff] text-[#6366f1]'}`}>
          <AlertTriangle size={24} />
        </div>
        <h4 className={`font-extrabold text-base mb-2 ${mode === 'replace' ? 'text-[#9f1239]' : 'text-[#3730a3]'}`}>
          {mode === 'replace' ? 'Confirmar reemplazo de datos' : 'Confirmar importación combinada'}
        </h4>
        <p className={`text-xs leading-relaxed ${mode === 'replace' ? 'text-[#881337]' : 'text-[#3730a3]'}`}>
          {mode === 'replace'
            ? `Se eliminarán los registros actuales de las colecciones afectadas y se sustituirán por los ${clientes + contratos + empleados + compras} registros del script «${file?.name}».`
            : `Se añadirán hasta ${clientes + contratos + empleados + compras} registros nuevos desde «${file?.name}». Los que ya existan por ID se omitirán sin alterar.`}
        </p>
      </div>

      {/* Summary of what will be imported */}
      <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-4 py-3 text-xs text-[#475569] flex flex-col gap-1">
        <p className="font-semibold text-[#0f172a] mb-1">Resumen de importación:</p>
        {clientes > 0 && <p>• <strong>{clientes}</strong> cliente{clientes !== 1 ? 's' : ''}</p>}
        {contratos > 0 && <p>• <strong>{contratos}</strong> contrato{contratos !== 1 ? 's' : ''}</p>}
        {compras > 0 && <p>• <strong>{compras}</strong> compra{compras !== 1 ? 's' : ''}</p>}
        {empleados > 0 && <p>• <strong>{empleados}</strong> empleado{empleados !== 1 ? 's' : ''}</p>}
      </div>

      {isImporting && (
        <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-2xl p-4 flex items-center gap-3 text-xs text-[#1e40af]">
          <RefreshCw size={20} className="animate-spin text-[#2563eb] shrink-0" />
          <div>
            <strong className="block font-semibold">Importando datos al servidor...</strong>
            Insertando registros en MongoDB. Por favor espera.
          </div>
        </div>
      )}

      <div className="flex justify-between gap-3">
        <button type="button" className={`${btnBase} border-[#e2e8f0] bg-white text-[#64748b] hover:bg-[#f1f5f9]`} onClick={onBack} disabled={isImporting}>
          <ArrowLeft size={16} /> Volver
        </button>
        <button
          type="button"
          className={`${btnBase} border-transparent text-white ${mode === 'replace' ? 'bg-[#e11d48] hover:bg-[#be123c] shadow-[0_4px_14px_rgba(225,29,72,0.3)]' : 'bg-[#6366f1] hover:bg-[#4f46e5] shadow-[0_4px_14px_rgba(99,102,241,0.3)]'}`}
          onClick={onConfirm}
          disabled={isImporting}
        >
          {isImporting ? (
            <><RefreshCw size={16} className="animate-spin" /> Importando...</>
          ) : (
            mode === 'replace' ? 'Sí, reemplazar y cargar' : 'Sí, importar datos'
          )}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   MAIN MODAL
───────────────────────────────────────────────────────────── */
export function ImportSQLModal({ isOpen, onClose, onSuccess }) {
  const [sqlAlert, setSqlAlert] = useState({ isOpen: false, message: "" });
  const [step, setStep] = useState(1); // 1=drop, 2=preview, 3=confirm
  const [file, setFile] = useState(null);
  const [mode, setMode] = useState('replace');
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const reset = () => {
    setStep(1);
    setFile(null);
    setMode('replace');
    setIsParsing(false);
    setIsImporting(false);
    setPreview(null);
    setResult(null);
    setError('');
  };

  const handleClose = () => {
    if (isImporting) return;
    reset();
    onClose();
  };

  // Called when a file is selected
  const handleFileSelected = useCallback(async (f) => {
    setFile(f);
    setError('');
    setIsParsing(true);

    try {
      const text = await f.text();
      const user = authService.getCurrentUser();
      const headers = {
        'Content-Type': 'application/json',
        ...(user?.idEmpleado ? { 'x-user-id': String(user.idEmpleado) } : {}),
        ...(user?.alias ? { 'x-user-alias': user.alias } : {})
      };

      const res = await fetch(`${API_BASE}/backup/sql-preview`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ sql: text })
      });

      let data;
      if (res.ok) {
        data = await res.json();
      } else {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Error del servidor (${res.status})`);
      }

      // Store SQL text for the actual import step
      f._sqlText = text;
      setPreview(data);
      setStep(2);
    } catch (err) {
      setError('Error al analizar el archivo: ' + err.message);
    } finally {
      setIsParsing(false);
    }
  }, []);

  const handleProceed = () => setStep(3);
  const handleBack = () => setStep(step - 1);

  const handleImport = async () => {
    setIsImporting(true);
    setError('');
    try {
      const user = authService.getCurrentUser();
      const headers = {
        'Content-Type': 'application/json',
        ...(user?.idEmpleado ? { 'x-user-id': String(user.idEmpleado) } : {}),
        ...(user?.alias ? { 'x-user-alias': user.alias } : {})
      };

      const sqlText = file?._sqlText || (await file.text());

      const res = await fetch(`${API_BASE}/backup/import-sql`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ sql: sqlText, mode })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error desconocido');

      setResult(data);
      if (onSuccess) onSuccess(data);
    } catch (err) {
      setError('Error al importar: ' + err.message);
    } finally {
      setIsImporting(false);
    }
  };

  if (!isOpen) return null;

  const titles = [
    'Importar Script MySQL',
    'Previsualización del Script',
    result ? 'Importación Finalizada' : 'Confirmación de Importación'
  ];

  const stepColors = [
    'bg-[#eef2ff] text-[#6366f1]',
    'bg-[#eef2ff] text-[#6366f1]',
    result ? 'bg-[#ecfdf5] text-[#059669]' : mode === 'replace' ? 'bg-[#ffe4e6] text-[#e11d48]' : 'bg-[#eef2ff] text-[#6366f1]'
  ];

  /* Step indicator */
  const steps = ['Subir archivo', 'Vista previa', 'Confirmar'];

  return (
    <div
      className="fixed inset-0 bg-[rgba(15,23,42,0.55)] backdrop-blur-[6px] z-500 flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease]"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-3xl border border-[#e2e8f0] shadow-[0_24px_64px_rgba(0,0,0,0.2)] w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden animate-[modalIn_0.2s_ease]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-center pt-6 px-7 pb-4 border-b border-[#f1f5f9] shrink-0">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${stepColors[step - 1]}`}>
              {result ? <CheckCircle2 size={22} /> : <Database size={22} />}
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0f172a]">{titles[step - 1]}</h3>
              <p className="text-xs text-[#64748b]">
                {result ? 'Proceso completado exitosamente' : `Paso ${step} de 3`}
              </p>
            </div>
          </div>
          {!isImporting && (
            <button
              className="w-8 h-8 rounded-xl border border-[#e2e8f0] bg-transparent cursor-pointer flex items-center justify-center text-[#64748b] hover:bg-[#fee2e2] hover:text-[#ef4444] transition-all"
              onClick={handleClose}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Step progress */}
        {!result && (
          <div className="px-7 py-3 flex items-center gap-2 border-b border-[#f1f5f9] shrink-0">
            {steps.map((s, i) => (
              <React.Fragment key={i}>
                <div className="flex items-center gap-1.5">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[0.6rem] font-bold transition-colors
                    ${i + 1 < step ? 'bg-[#059669] text-white' : i + 1 === step ? 'bg-[#6366f1] text-white' : 'bg-[#e2e8f0] text-[#94a3b8]'}`}>
                    {i + 1 < step ? '✓' : i + 1}
                  </div>
                  <span className={`text-xs font-medium ${i + 1 === step ? 'text-[#0f172a]' : 'text-[#94a3b8]'}`}>{s}</span>
                </div>
                {i < steps.length - 1 && (
                  <div className={`flex-1 h-px ${i + 1 < step ? 'bg-[#059669]' : 'bg-[#e2e8f0]'}`} />
                )}
              </React.Fragment>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Info banner (step 1 only) */}
          {step === 1 && (
            <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-2xl p-4 flex gap-3 mb-5 text-xs text-[#475569]">
              <Info size={16} className="text-[#6366f1] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#0f172a] mb-1">¿Cómo funciona?</p>
                Sube tu script <code className="bg-[#e2e8f0] px-1 rounded">.sql</code> de MySQL. El sistema detectará automáticamente las tablas de <strong>clientes, contratos, compras</strong> y <strong>empleados</strong>, mapeará las columnas a los campos del sistema y mostrará una vista previa antes de insertar cualquier dato.
              </div>
            </div>
          )}

          {error && (
            <div className="bg-[#fff1f2] border border-[#fecdd3] rounded-xl p-3 text-xs text-[#9f1239] flex gap-2 mb-4">
              <AlertTriangle size={15} className="shrink-0" />
              {error}
            </div>
          )}

          {isParsing && (
            <div className="flex flex-col items-center gap-3 py-10">
              <RefreshCw size={32} className="animate-spin text-[#6366f1]" />
              <p className="text-sm text-[#64748b] font-medium">Analizando script SQL...</p>
              <p className="text-xs text-[#94a3b8]">Detectando tablas y mapeando columnas</p>
            </div>
          )}

          {!isParsing && step === 1 && (
            <DropZone onFileSelected={handleFileSelected} onInvalidFile={(msg) => setSqlAlert({ isOpen: true, message: msg })} />
          )}

          {!isParsing && step === 2 && preview && (
            <PreviewStep
              file={file}
              preview={preview}
              mode={mode}
              onModeChange={setMode}
              onBack={handleBack}
              onProceed={handleProceed}
            />
          )}

          {!isParsing && step === 3 && (
            <ConfirmStep
              file={file}
              preview={preview}
              mode={mode}
              onBack={handleBack}
              onConfirm={handleImport}
              isImporting={isImporting}
              result={result}
            />
          )}
        </div>

        {/* Footer: close after success */}
        {result && (
          <div className="px-7 pb-6 border-t border-[#f1f5f9] pt-4 flex justify-between items-center shrink-0">
            <p className="text-xs text-[#64748b]">Recarga la aplicación para ver los nuevos datos.</p>
            <button
              type="button"
              className={`${btnBase} border-transparent bg-[#6366f1] text-white hover:bg-[#4f46e5]`}
              onClick={handleClose}
            >
              Cerrar
            </button>
          </div>
        )}
      </div>
      <AlertModal
        isOpen={sqlAlert.isOpen}
        onClose={() => setSqlAlert({ isOpen: false, message: "" })}
        title="Archivo no válido"
        message={sqlAlert.message}
        variant="warning"
      />
    </div>
  );
}
