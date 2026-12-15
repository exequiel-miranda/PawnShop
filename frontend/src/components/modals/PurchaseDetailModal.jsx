import React from 'react';
import {
  X, ShoppingBag, Pencil, Trash2, RotateCcw,
  Calendar, DollarSign, User, Tag, Phone, MapPin, ZoomIn, Printer
} from 'lucide-react';
import { formatDate } from '../../utils/formatDate';
import { formatCurrency } from '../../utils/formatCurrency';
import { getDuiUrl } from '../../utils/duiUrl';

export const PurchaseDetailModal = ({
  isOpen,
  onClose,
  purchase: p,
  clients = [],
  onEdit,
  onDelete,
  onReactivate,
  onOpenDocImage,
  onPrintRecibo
}) => {
  if (!isOpen || !p) return null;

  const inactive = p.activo === false || p.estado === 'Inactivo' || p.estado === 'Cancelado';
  const pMonto = parseFloat(p.precioCompra || p.precio) || 0;
  const pVenta = p.valorVenta !== undefined && p.valorVenta !== null && p.valorVenta !== '' ? parseFloat(p.valorVenta) : null;
  const ganancia = pVenta !== null ? pVenta - pMonto : null;

  const Field = ({ label, value, highlight }) => (
    value != null && value !== '' && value !== '—' ? (
      <div className="flex flex-col gap-0.5">
        <span className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">{label}</span>
        <span className="text-sm font-semibold leading-snug break-words" style={{ color: highlight || 'var(--text-primary)' }}>
          {value}
        </span>
      </div>
    ) : null
  );

  const SectionTitle = ({ children, icon: Icon }) => (
    <div className="flex items-center gap-1.5 mb-2.5 pb-1 border-b border-(--border-light)">
      {Icon && <Icon size={14} className="text-emerald-700" />}
      <span className="text-[0.72rem] font-extrabold uppercase tracking-wider text-emerald-800">
        {children}
      </span>
    </div>
  );

  const docFrente = getDuiUrl(p.duiFrente || p.fotoDocumento);
  const docVuelto = getDuiUrl(p.duiVuelto);
  const matchedClient = Array.isArray(clients)
    ? clients.find(
        (c) =>
          (p.idCliente != null && p.idCliente !== '' && String(c.idCliente) === String(p.idCliente)) ||
          (p.duiCliente && c.duiCliente && String(c.duiCliente).trim() === String(p.duiCliente).trim())
      )
    : null;
  const nitDisplay = (p.nitCliente && String(p.nitCliente).trim()) ||
    (matchedClient?.nitCliente && String(matchedClient.nitCliente).trim()) ||
    'N/A';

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
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 shadow-xs">
              <ShoppingBag size={20} />
            </div>
            <div>
              <div className="text-[0.7rem] font-bold uppercase tracking-wider text-(--text-muted)">
                {p.numeroRecibo ? `Recibo ${p.numeroRecibo}` : `Compra ${p.idCompra}`}
              </div>
              <div className="text-lg font-extrabold text-[#0f172a] leading-tight">
                {p.descripcionProducto || p.descripcion || p.prenda}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {inactive ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200">
                Inactivo / Cancelado
              </span>
            ) : pVenta !== null ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-200">
                Vendido
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                En Inventario
              </span>
            )}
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
          {/* Columna Izquierda: Detalles de la Compra (8-9 cols) */}
          <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-5">
            {/* SECCIÓN: Información Financiera */}
            <div>
              <SectionTitle icon={DollarSign}>Información Financiera y Precios</SectionTitle>
              <div className="bg-(--bg-muted) rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 border border-(--border-light)">
                <div>
                  <span className="text-[0.7rem] text-(--text-muted) font-semibold block uppercase">Precio Compra</span>
                  <span className="text-xl font-black text-(--text-primary)">
                    {formatCurrency(pMonto)}
                  </span>
                </div>
                <div>
                  <span className="text-[0.7rem] text-(--text-muted) font-semibold block uppercase">Estado de Venta</span>
                  {pVenta !== null ? (
                    <span className="text-xl font-black text-sky-600">
                      {formatCurrency(pVenta)}
                    </span>
                  ) : (
                    <span className="text-sm font-bold text-slate-500">Disponible</span>
                  )}
                </div>
                {ganancia !== null && (
                  <div>
                    <span className="text-[0.7rem] text-(--text-muted) font-semibold block uppercase">Margen / Ganancia</span>
                    <span className={`text-xl font-black ${ganancia >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {ganancia >= 0 ? `+${formatCurrency(ganancia)}` : formatCurrency(ganancia)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Fila 2: Bien / Producto + Cliente Vendedor */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
              {/* SECCIÓN: Bien / Producto */}
              <div className="flex flex-col">
                <SectionTitle icon={Tag}>Detalles del Producto</SectionTitle>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 bg-(--bg-surface) p-4 rounded-xl border border-(--border-light) flex-1">
                  <Field label="Producto" value={p.descripcion || p.prenda} />
                  <Field label="Marca" value={p.marca || '—'} />
                  <Field label="Modelo" value={p.modelo || '—'} />
                  <Field label="Número de Serie / IMEI" value={p.numeroSerie || '—'} />
                  <Field label="Categoría" value={p.categoria || '—'} />
                  <Field label="Estado Físico" value={p.estadoFisico || '—'} />
                </div>
              </div>

              {/* SECCIÓN: Cliente Vendedor */}
              <div className="flex flex-col">
                <SectionTitle icon={User}>Cliente Vendedor</SectionTitle>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-(--bg-surface) p-4 rounded-xl border border-(--border-light) flex-1">
                  <Field label="Nombre del Cliente" value={p.nombreCliente || 'Cliente'} />
                  <Field label="DUI" value={p.duiCliente || '—'} />
                  <Field label="NIT" value={nitDisplay} />
                  <Field label="Teléfono" value={p.telefonoCliente || '—'} />
                  <div className="sm:col-span-2">
                    <Field label="Dirección" value={p.direccionCliente || '—'} />
                  </div>
                </div>
              </div>
            </div>

            {/* Fila 3: Registro y Fechas + Documento DUI */}
            <div className={`grid grid-cols-1 ${(docFrente || docVuelto) ? 'xl:grid-cols-2' : ''} gap-5 items-stretch`}>
              {/* SECCIÓN: Fechas y Registro */}
              <div className="flex flex-col gap-4">
                <div className="flex-1 flex flex-col">
                  <SectionTitle icon={Calendar}>Registro y Fechas</SectionTitle>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-(--bg-surface) p-4 rounded-xl border border-(--border-light) flex-1">
                    <Field label="Fecha de Compra" value={formatDate(p.fechaCompra)} />
                    {p.fechaVenta && <Field label="Fecha de Venta" value={formatDate(p.fechaVenta)} highlight="#0284c7" />}
                    <Field label="Empleado Responsable" value={p.nombreEmpleado || p.idEmpleado || '—'} />
                  </div>
                </div>

                {/* Observaciones */}
                {p.notas && (
                  <div>
                    <div className="text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted) mb-1">
                      Notas y Observaciones
                    </div>
                    <div className="text-xs text-(--text-secondary) italic bg-amber-50/60 p-3 rounded-xl border border-amber-100/80">
                      {p.notas}
                    </div>
                  </div>
                )}
              </div>

              {/* SECCIÓN: Fotografías del Documento DUI */}
              {(docFrente || docVuelto) && (
                <div className="flex flex-col">
                  <SectionTitle icon={Tag}>Documento de Identidad (DUI)</SectionTitle>
                  <div className="bg-(--bg-muted) p-4 rounded-xl border border-(--border-light) flex-1 flex items-center">
                    <div className="flex items-center gap-5 flex-wrap">
                      {docFrente && (
                        <div className="flex items-center gap-3">
                          <div
                            className="relative w-28 h-20 rounded-lg overflow-hidden border border-(--border) shadow-xs cursor-pointer group shrink-0"
                            onClick={() => onOpenDocImage && onOpenDocImage({ src: docFrente, title: `DUI Frente - Compra ${p.idCompra}` })}
                          >
                            <img src={docFrente} alt="DUI Frente" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                              <ZoomIn size={16} color="white" />
                            </div>
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-800">DUI Frente</div>
                            <div className="text-[0.72rem] text-(--text-muted)">Clic para ampliar</div>
                          </div>
                        </div>
                      )}

                      {docVuelto && (
                        <div className="flex items-center gap-3">
                          <div
                            className="relative w-28 h-20 rounded-lg overflow-hidden border border-(--border) shadow-xs cursor-pointer group shrink-0"
                            onClick={() => onOpenDocImage && onOpenDocImage({ src: docVuelto, title: `DUI Reverso - Compra ${p.idCompra}` })}
                          >
                            <img src={docVuelto} alt="DUI Reverso" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                              <ZoomIn size={16} color="white" />
                            </div>
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-800">DUI Reverso</div>
                            <div className="text-[0.72rem] text-(--text-muted)">Clic para ampliar</div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Columna Derecha: Panel Lateral de Acciones */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4 lg:sticky lg:top-0">
            <div className="bg-(--bg-muted) border border-(--border-light) rounded-2xl p-5 flex flex-col gap-3 shadow-sm">
              <div className="flex items-center justify-between pb-2 border-b border-(--border-light)">
                <span className="text-xs font-black uppercase tracking-wider text-[#0f172a]">
                  Acciones Rápidas
                </span>
                <span className="text-[0.7rem] text-(--text-muted)">
                  {p.numeroRecibo ? `Recibo ${p.numeroRecibo}` : `Compra ${p.idCompra}`}
                </span>
              </div>

              {onPrintRecibo && (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 cursor-pointer shadow-xs transition"
                  onClick={() => { onClose(); onPrintRecibo(p); }}
                >
                  <Printer size={14} className="text-emerald-700" /> Recibo de Compra
                </button>
              )}

              {!inactive && onEdit && (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 cursor-pointer shadow-xs transition border-none"
                  onClick={() => { onClose(); onEdit(p); }}
                >
                  <Pencil size={14} /> Editar Compra
                </button>
              )}

              {inactive && onReactivate ? (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 cursor-pointer transition"
                  onClick={() => { onClose(); onReactivate(p.idCompra); }}
                >
                  <RotateCcw size={14} /> Reactivar Registro
                </button>
              ) : onDelete ? (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer transition"
                  onClick={() => { onClose(); onDelete(p.idCompra); }}
                >
                  <Trash2 size={14} /> Desactivar Compra
                </button>
              ) : null}

              <button
                type="button"
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 bg-(--bg-surface) hover:bg-(--bg-hover) border border-(--border) cursor-pointer transition mt-1"
                onClick={onClose}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
