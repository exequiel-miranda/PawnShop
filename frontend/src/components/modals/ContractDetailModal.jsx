import React, { useState } from 'react';
import {
  X, FileText, Pencil, XCircle, RefreshCw,
  Copy, Loader2, Calendar, DollarSign, User, Clock,
  FileCheck, Phone, CreditCard, MapPin, Tag, ShieldCheck,
  Image as ImageIcon, ZoomIn, Hash, PackagePlus
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { formatDate } from '../../utils/formatDate';
import { formatCurrency } from '../../utils/formatCurrency';
import { getLiveContractFinancials } from '../../services/contractService';

export const ContractDetailModal = ({
  isOpen,
  onClose,
  contract: c,
  client,
  onEdit,
  onCancel,
  onRenew,
  onDuplicate,
  onDownloadDoc,
  downloadingDoc,
  onTransferToInventory = null
}) => {
  const [selectedImage, setSelectedImage] = useState(null);

  if (!isOpen || !c) return null;

  const live = getLiveContractFinancials(c);
  const prestamoNum = live.capitalNum;
  const isClosed = live.isClosed;
  const interesRate = parseFloat(c.interes ?? c.porcentajeInteres ?? 9.4);

  // Sistema 2 Centralized Financials:
  // For active contracts: calculated live prorated from initial contract date.
  // For closed contracts: uses stored historical settlement values.
  const cantRenovar = live.aPagarRenovarNum;
  const ivaCalculado = live.ivaNum;
  const renovarSinIva = live.renovarNum;
  const totalCantidadPagar = live.cantidadPagarNum;
  const daysPassed = live.daysPassed;

  const fallbackName = c.nombreCliente && !/^\d+$/.test(String(c.nombreCliente).trim()) ? c.nombreCliente : '';
  const clientName = client?.nombreCliente || fallbackName || 'Cliente';
  const clientDui = client?.duiCliente || c.duiCliente || '';
  const clientPhone = client?.telefonoCliente || c.telefonoCliente || '';
  const clientAddress = client?.direccionCliente || c.direccionCliente || '';

  const Field = ({ label, value, highlight, emptyText = '—' }) => {
    const hasValue = value != null && String(value).trim() !== '' && value !== '—';
    return (
      <div className="flex flex-col gap-0.5">
        <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">{label}</span>
        <span
          className={`text-sm leading-snug break-words ${hasValue ? 'font-semibold text-(--text-primary)' : 'text-slate-400 italic font-normal text-xs'}`}
          style={{ color: hasValue && highlight ? highlight : undefined }}
        >
          {hasValue ? value : emptyText}
        </span>
      </div>
    );
  };

  const SectionTitle = ({ children, icon: Icon }) => (
    <div className="flex items-center gap-1.5 mb-2.5 pb-1 border-b border-(--border-light)">
      {Icon && <Icon size={14} className="text-emerald-700" />}
      <span className="text-[0.72rem] font-extrabold uppercase tracking-wider text-emerald-800">
        {children}
      </span>
    </div>
  );

  return (
    <div
      className="fixed inset-0 bg-[rgba(15,23,42,0.5)] backdrop-blur-xs z-500 flex items-center justify-center p-0 sm:p-3 md:p-4 animate-[fadeIn_0.15s_ease]"
      onClick={onClose}
    >
      <div
        className="bg-(--bg-surface) rounded-none sm:rounded-(--r-2xl) md:rounded-(--r-3xl) border-0 sm:border border-(--border-light) shadow-[0_24px_64px_rgba(0,0,0,0.2)] w-full max-w-[96vw] h-dvh sm:h-auto max-h-dvh sm:max-h-[94vh] flex flex-col overflow-hidden animate-[modalIn_0.2s_ease]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="py-4 px-6 border-b border-(--border-light) flex items-center justify-between shrink-0 bg-(--bg-muted)">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-(--accent-light) text-(--accent) flex items-center justify-center shrink-0 shadow-xs">
              <FileText size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[0.7rem] font-bold uppercase tracking-wider text-(--text-muted)">
                  Contrato {c.idContrato}
                </span>
                {c.idOriginal && (
                  <span className="text-[0.65rem] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 border border-blue-200">
                    Renovación de {c.idOriginal}
                  </span>
                )}
              </div>
              <div className="text-lg font-extrabold text-[#0f172a] leading-tight">
                {clientName}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge status={c.estado} />
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-(--text-muted) hover:text-(--text-primary) hover:bg-(--bg-surface) transition border border-transparent hover:border-(--border) cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 2-Column Responsive Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Columna Izquierda: Información del Contrato (8-9 cols) */}
          <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-5">
            {/* Fila 1: Cliente + Información Financiera */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
              {/* SECCIÓN 1: Datos del Cliente */}
              <div className="flex flex-col">
                <SectionTitle icon={User}>Información del Cliente</SectionTitle>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-(--bg-surface) p-4 rounded-xl border border-(--border-light) flex-1">
                  <Field label="Nombre Completo" value={clientName} />
                  <Field label="ID Cliente" value={c.idCliente ? `${c.idCliente}` : null} />
                  <Field label="DUI" value={clientDui} />
                  <Field label="Teléfono" value={clientPhone} />
                  <div className="sm:col-span-2">
                    <Field label="Dirección" value={clientAddress} />
                  </div>
                </div>
              </div>

              {/* SECCIÓN 2: Información Financiera */}
              <div className="flex flex-col">
                <SectionTitle icon={DollarSign}>Información Financiera</SectionTitle>
                <div className="bg-(--bg-muted) rounded-xl p-4 flex flex-col justify-between gap-2.5 border border-(--border-light) flex-1">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pb-2.5 border-b border-(--border-light)">
                  <div className="flex flex-col">
                    <span className="text-[0.68rem] text-(--text-muted) font-bold uppercase tracking-wider">Capital Prestado</span>
                    <span className="text-base font-black text-(--text-primary)">
                      {formatCurrency(prestamoNum)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[0.68rem] text-(--text-muted) font-bold uppercase tracking-wider">Tasa de Interés</span>
                    <span className="text-base font-bold text-slate-700">
                      {interesRate}%
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[0.68rem] text-(--text-muted) font-bold uppercase tracking-wider">A pagar por renovar</span>
                    <span className="text-base font-extrabold text-blue-700">
                      {formatCurrency(cantRenovar)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-1">
                  <div className="flex flex-col">
                    <span className="text-[0.68rem] text-slate-500 font-semibold">Renovar (Subtotal sin IVA):</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {formatCurrency(renovarSinIva)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[0.68rem] text-slate-500 font-semibold">IVA (13%):</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {formatCurrency(ivaCalculado)}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[0.68rem] text-slate-500 font-semibold">Plazo del Contrato:</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {c.plazo || 30} días
                    </span>
                  </div>
                </div>

                {/* Abonos y Sobrepréstamos si existen */}
                {Number(c.abono) > 0 && (
                  <div className="flex justify-between items-center text-xs bg-emerald-50 text-emerald-800 p-2.5 rounded-lg border border-emerald-200 mt-1">
                    <span className="font-semibold">Abono al Capital Realizado:</span>
                    <span className="font-extrabold text-sm">
                      -{formatCurrency(c.abono)}
                      {(c.nombreEmpleadoAbono || c.nombreEmpleadoTransaccion) && (
                        <span className="text-[0.7rem] font-normal text-emerald-700 ml-2">
                          (por {c.nombreEmpleadoAbono || c.nombreEmpleadoTransaccion})
                        </span>
                      )}
                    </span>
                  </div>
                )}

                {Number(c.sobreprestamo) > 0 && (
                  <div className="flex justify-between items-center text-xs bg-indigo-50 text-indigo-800 p-2.5 rounded-lg border border-indigo-200 mt-1">
                    <span className="font-semibold">Sobrepréstamo Adicional Realizado:</span>
                    <span className="font-extrabold text-sm">
                      +{formatCurrency(c.sobreprestamo)}
                      {(c.nombreEmpleadoSobreprestamo || c.nombreEmpleadoTransaccion) && (
                        <span className="text-[0.7rem] font-normal text-indigo-700 ml-2">
                          (por {c.nombreEmpleadoSobreprestamo || c.nombreEmpleadoTransaccion})
                        </span>
                      )}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-center pt-2.5 border-t border-(--border-light) mt-1">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#0f172a]">
                    Total a Pagar con Capital
                  </span>
                  <span className="text-xl font-black text-emerald-600">
                    {formatCurrency(totalCantidadPagar)}
                  </span>
                </div>
              </div>
            </div>
            </div>

            {/* Fila 2: Fechas + Datos Administrativos */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
              {/* SECCIÓN 3: Fechas y Plazos (Muestra todas las fechas existentes en la BD) */}
              <div className="flex flex-col">
                <SectionTitle icon={Calendar}>Fechas y Plazos del Contrato</SectionTitle>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-(--bg-surface) p-4 rounded-xl border border-(--border-light) flex-1">
                  <Field label="Fecha de Contrato" value={formatDate(c.fechaExpedicion)} />
                  <Field label="Fecha de Vencimiento" value={formatDate(c.fechaVencimiento)} highlight="#e11d48" />
                  <Field label="Fecha Estimada" value={formatDate(c.fechaEstimada)} highlight="#2563eb" />
                  <Field label="Fecha de Trámite" value={formatDate(c.fechaTramite)} />
                  <Field label="Fecha Renovado" value={formatDate(c.fechaRenovado)} highlight={c.fechaRenovado ? "#059669" : undefined} />
                  <Field label="Fecha Liquidación" value={formatDate(c.fechaLiquidacion)} highlight={c.fechaLiquidacion ? "#059669" : undefined} />
                  <Field label="Fecha Mora" value={formatDate(c.fechaMora)} highlight={c.fechaMora ? "#e11d48" : undefined} />
                  <Field label="Fecha Venta" value={formatDate(c.fechaVenta)} />
                  <Field label="Plazo Pactado" value={c.plazo ? `${c.plazo} días` : '30 días'} />
                  <Field label="Días Transcurridos" value={`${daysPassed} días`} highlight="#2563eb" />
                </div>
              </div>

              {/* SECCIÓN 4: Datos Administrativos y Auditoría */}
              <div className="flex flex-col">
                <SectionTitle icon={Clock}>Datos Administrativos y de Registro</SectionTitle>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 bg-(--bg-surface) p-4 rounded-xl border border-(--border-light) flex-1">
                  <Field label="Empleado Elaboró" value={c.nombreEmpleado ? `${c.nombreEmpleado} (ID: ${c.idEmpleado || 1})` : `Empleado ${c.idEmpleado || 1}`} />
                  <Field label="Contrato Original" value={c.idOriginal ? `${c.idOriginal}` : 'Ninguno (Base)'} highlight={c.idOriginal ? "#2563eb" : undefined} />
                  <Field label="No. Factura" value={c.factura} />
                  <Field
                    label="Tipo de Transacción"
                    value={c.abono > 0 ? 'Abono al Capital' : c.sobreprestamo > 0 ? 'Sobrepréstamo' : (c.tipoTransaccion || 'Original / Estándar')}
                  />
                  <Field
                    label="Empleado Transacción"
                    value={c.nombreEmpleadoTransaccion || c.nombreEmpleadoSobreprestamo || c.nombreEmpleadoAbono || null}
                  />
                  <Field label="Estado en BD" value={c.estado} highlight={c.estado === 'Activo' ? '#059669' : c.estado === 'Renovado' ? '#2563eb' : '#dc2626'} />
                  <Field label="Activo en Sistema" value={c.activo !== false ? 'Sí' : 'No'} />
                  <Field label="Fecha Registro Sistema" value={c.createdAt ? formatDate(c.createdAt) : null} />
                  <Field label="Última Actualización" value={c.updatedAt ? formatDate(c.updatedAt) : null} />
                </div>
              </div>
            </div>

            {/* SECCIÓN 5: Prenda, Motivo, Comentarios y Notas */}
            <div>
              <SectionTitle icon={FileCheck}>Descripción de Prenda y Observaciones</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
                {/* Prenda */}
                <div className="md:col-span-6 flex flex-col">
                  <div className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) mb-1">
                    Descripción de la Prenda
                  </div>
                  <div className="text-sm text-slate-800 bg-(--bg-muted) rounded-xl p-3.5 border border-(--border-light) font-medium leading-relaxed flex-1">
                    {c.prenda || 'Sin descripción'}
                  </div>
                </div>

                {/* Motivo */}
                <div className="md:col-span-3 flex flex-col">
                  <div className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) mb-1">
                    Motivo del Préstamo
                  </div>
                  <div className="text-xs text-slate-700 bg-(--bg-surface) rounded-xl p-3.5 border border-(--border-light) flex-1">
                    {c.motivo || 'No especificado'}
                  </div>
                </div>

                {/* Notas */}
                <div className="md:col-span-3 flex flex-col">
                  <div className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) mb-1">
                    Notas
                  </div>
                  <div className="text-xs text-slate-600 bg-(--bg-surface) rounded-xl p-3.5 border border-(--border-light) flex-1">
                    {(c.notas && c.notas.trim() !== '')
                      ? c.notas
                      : (c.comentarios && c.comentarios.trim() !== ''
                          ? c.comentarios
                          : <span className="text-slate-400 italic">Sin notas adicionales</span>)}
                  </div>
                </div>
              </div>

              <div className="space-y-3 mt-3">

                {/* Galería de imágenes si existen */}
                {Array.isArray(c.imagenes) && c.imagenes.length > 0 && (
                  <div>
                    <div className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) mb-1.5 flex items-center gap-1">
                      <ImageIcon size={12} /> Imágenes Adjuntas ({c.imagenes.length})
                    </div>
                    <div className="flex flex-wrap gap-2.5 p-3 bg-(--bg-muted) rounded-xl border border-(--border-light)">
                      {c.imagenes.map((imgUrl, idx) => (
                        <div
                          key={idx}
                          className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 shadow-xs hover:scale-105 transition cursor-pointer group"
                          onClick={() => setSelectedImage(imgUrl)}
                        >
                          <img src={imgUrl} alt={`Foto prenda ${idx + 1}`} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                            <ZoomIn size={16} color="white" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Columna Derecha: Panel Lateral de Acciones Inmediatas (3-4 cols) */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4 lg:sticky lg:top-0">
            {/* Tarjeta de Acciones Principales */}
            <div className="bg-(--bg-muted) border border-(--border-light) rounded-2xl p-5 flex flex-col gap-3.5 shadow-sm">
              <div className="flex items-center justify-between pb-2 border-b border-(--border-light)">
                <span className="text-xs font-black uppercase tracking-wider text-[#0f172a]">
                  Acciones Rápidas
                </span>
                <span className="text-[0.7rem] text-(--text-muted)">Contrato {c.idContrato}</span>
              </div>

              {/* Botón Renovar Destacado en Grande arriba a la derecha (solo si no está finalizado) */}
              {!isClosed && onRenew && (
                <button
                  type="button"
                  className="w-full py-3.5 px-4 rounded-xl text-sm font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] cursor-pointer shadow-md shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 border-none"
                  onClick={() => { onClose(); onRenew(c); }}
                >
                  <RefreshCw size={17} /> Renovar Contrato
                </button>
              )}

              {/* Botón Editar Contrato */}
              {onEdit && (
                <button
                  type="button"
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] cursor-pointer shadow-xs transition-all flex items-center justify-center gap-2 border-none"
                  onClick={() => { onClose(); onEdit(c); }}
                >
                  <Pencil size={14} /> Editar Contrato
                </button>
              )}

              {/* Botón Trasladar prendas a Inventario */}
              {!isClosed && onTransferToInventory && ['Mora', 'Activo con Retraso'].includes(c.estado) && (
                <button
                  type="button"
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 active:scale-[0.99] cursor-pointer transition-all flex items-center justify-center gap-2"
                  onClick={() => { onClose(); onTransferToInventory(c); }}
                >
                  <PackagePlus size={14} /> Trasladar prendas a Inventario
                </button>
              )}

              {/* Botones secundarios (Duplicar y Cancelar) */}
              <div className={`grid ${!isClosed && onCancel ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-1`}>
                {onDuplicate && (
                  <button
                    type="button"
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 cursor-pointer transition shadow-2xs"
                    onClick={() => { onClose(); onDuplicate(c); }}
                    title="Duplicar contrato"
                  >
                    <Copy size={13} /> Duplicar
                  </button>
                )}

                {!isClosed && onCancel && (
                  <button
                    type="button"
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer transition"
                    onClick={() => { onClose(); onCancel(c); }}
                  >
                    <XCircle size={13} /> Cancelar
                  </button>
                )}
              </div>

              {isClosed && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center text-xs font-semibold text-slate-500">
                  Este contrato se encuentra <span className="font-bold text-slate-700">{c.estado}</span> (Registro cerrado)
                </div>
              )}
            </div>

            {/* Tarjeta de Documentos Word */}
            {onDownloadDoc && (
              <div className="bg-(--bg-surface) border border-(--border-light) rounded-2xl p-4.5 flex flex-col gap-2.5 shadow-xs">
                <span className="text-[0.72rem] font-extrabold uppercase tracking-wider text-slate-700">
                  Generar Documentos Word
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={downloadingDoc === `${c.idContrato}_ticket`}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer transition disabled:opacity-60 shadow-2xs border-none"
                    onClick={() => onDownloadDoc('ticket', c)}
                  >
                    {downloadingDoc === `${c.idContrato}_ticket` ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                    Ticket
                  </button>

                  <button
                    type="button"
                    disabled={downloadingDoc === `${c.idContrato}_declaracion`}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer transition disabled:opacity-60 shadow-2xs border-none"
                    onClick={() => onDownloadDoc('declaracion', c)}
                  >
                    {downloadingDoc === `${c.idContrato}_declaracion` ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                    Declaración
                  </button>

                  <button
                    type="button"
                    disabled={downloadingDoc === `${c.idContrato}_mutuo`}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-700 cursor-pointer transition disabled:opacity-60 shadow-2xs border-none"
                    onClick={() => onDownloadDoc('mutuo', c)}
                  >
                    {downloadingDoc === `${c.idContrato}_mutuo` ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                    Mutuo
                  </button>

                  <button
                    type="button"
                    disabled={downloadingDoc === `${c.idContrato}_dacion`}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold bg-amber-500 text-white hover:bg-amber-600 cursor-pointer transition disabled:opacity-60 shadow-2xs border-none"
                    onClick={() => onDownloadDoc('dacion', c)}
                  >
                    {downloadingDoc === `${c.idContrato}_dacion` ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                    Dación
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal para ampliar foto si hay imágenes */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-600 bg-slate-950/80 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl bg-white p-2" onClick={e => e.stopPropagation()}>
            <img src={selectedImage} alt="Foto ampliada" className="max-w-full max-h-[85vh] object-contain rounded-xl" />
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-900/70 text-white flex items-center justify-center hover:bg-slate-900 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
