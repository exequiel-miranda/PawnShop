import React, { useState, useEffect } from 'react';
import { friendlyError } from '../utils/friendlyError';

import { motion, AnimatePresence } from 'motion/react';
import { purchaseService } from '../services/purchaseService';
import { clientService } from '../services/clientService';
import { employeeService } from '../services/employeeService';
import { PurchaseModal } from '../components/modals/PurchaseModal';
import { PurchaseDetailModal } from '../components/modals/PurchaseDetailModal';
import { ReciboCompraModal } from '../components/modals/ReciboCompraModal';
import { Toast } from '../components/ui/Toast';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';
import { ActionBtn } from '../components/ui/ActionBtn';
import { formatDate } from '../utils/formatDate';
import { formatCurrency } from '../utils/formatCurrency';
import { getDuiUrl } from '../utils/duiUrl';
import { documentApi } from '../services/apiClient';

import {
  Pencil, Trash2, LayoutList, LayoutGrid,
  ShoppingBag, User, Calendar, DollarSign, RotateCcw,
  FileText, Image as ImageIcon, ZoomIn, X, Phone, MapPin,
  CreditCard, Tag, Eye, Printer, Check
} from 'lucide-react';

const cardHover = { type: "spring", damping: 10, stiffness: 100 };

const isInactive = (p) => p.activo === false || p.estado === 'Inactivo';

export const PurchasesPage = () => {
  const [purchases, setPurchases] = useState([]);
  const [filteredPurchases, setFilteredPurchases] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('activas');
  const [viewMode, setViewMode] = useState('table');
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [purchaseForDetail, setPurchaseForDetail] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [expandedDocImage, setExpandedDocImage] = useState(null);

  const [isReciboModalOpen, setIsReciboModalOpen] = useState(false);
  const [purchaseForRecibo, setPurchaseForRecibo] = useState(null);

  const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, id: null });
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [loading, setLoading] = useState(true);

  const loadAllData = async () => {
    try {
      setLoading(true);
      const [pData, cData, eData] = await Promise.all([
        purchaseService.getAll(),
        clientService.getAll(),
        employeeService.getAll()
      ]);
      setPurchases(pData || []);
      setClients(cData || []);
      setEmployees((eData || []).filter(e => e && e.estado !== false && e.activo !== false && e.estado !== 'Inactivo'));
    } catch (err) {
      setToast({ message: friendlyError(err, 'Cargar compras'), type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  useEffect(() => {
    let result = purchases;

    if (statusFilter === 'activas') {
      result = result.filter((p) => !isInactive(p));
    } else if (statusFilter === 'inactivas') {
      result = result.filter((p) => isInactive(p));
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (p) =>
          (p.numeroRecibo && p.numeroRecibo.toLowerCase().includes(term)) ||
          (p.nombreCliente && p.nombreCliente.toLowerCase().includes(term)) ||
          (p.duiCliente && p.duiCliente.toLowerCase().includes(term)) ||
          (p.descripcion && p.descripcion.toLowerCase().includes(term)) ||
          (p.prenda && p.prenda.toLowerCase().includes(term)) ||
          (p.nombreEmpleado && p.nombreEmpleado.toLowerCase().includes(term)) ||
          (p.telefonoCliente && p.telefonoCliente.toLowerCase().includes(term)) ||
          String(p.idCompra).includes(term)
      );
    }

    setFilteredPurchases(result);
  }, [purchases, searchTerm, statusFilter]);

  const countActivas = purchases.filter((p) => !isInactive(p)).length;
  const countInactivas = purchases.filter((p) => isInactive(p)).length;

  const handleSavePurchase = async (formData) => {
    try {
      let isUpdate = false;
      let targetId = null;

      if (formData instanceof FormData) {
        targetId = formData.get('idCompra');
        isUpdate = !!targetId;
      } else {
        targetId = formData.idCompra;
        isUpdate = !!targetId;
      }

      if (isUpdate) {
        await purchaseService.update(targetId, formData);
        setToast({ message: 'Compra actualizada correctamente.', type: 'success' });
      } else {
        const savedPurchase = await purchaseService.create(formData);
        setToast({ message: 'Compra registrada con éxito.', type: 'success' });
        // Abre el modal para que el usuario seleccione entre descargar o imprimir
        setPurchaseForRecibo(savedPurchase);
        setIsReciboModalOpen(true);
      }
      setIsModalOpen(false);
      setSelectedPurchase(null);
      loadAllData();
    } catch (e) {
      setToast({ message: e.message || 'Error al guardar compra.', type: 'error' });
    }
  };

  const handleDeletePurchase = async (idCompra) => {
    try {
      await purchaseService.delete(idCompra);
      setToast({ message: 'Compra desactivada correctamente.', type: 'success' });
      setConfirmDelete({ isOpen: false, id: null });
      loadAllData();
    } catch (e) {
      setToast({ message: e.message, type: 'error' });
    }
  };

  const [sellPurchase, setSellPurchase] = useState(null);
  const [sellAmount, setSellAmount] = useState('');
  const [sellDate, setSellDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [isSelling, setIsSelling] = useState(false);

  const isSold = (p) => (p?.valorVenta !== undefined && p?.valorVenta !== null && p?.valorVenta !== '') || p?.estado === 'Vendido';

  const handleOpenSellModal = (p) => {
    setSellPurchase(p);
    setSellAmount('');
    setSellDate(new Date().toISOString().slice(0, 10));
  };

  const handleConfirmSell = async (e) => {
    e.preventDefault();
    if (!sellPurchase) return;
    const normalized = String(sellAmount || '').replace(',', '.');
    const monto = parseFloat(normalized);
    if (isNaN(monto) || monto <= 0) {
      setToast({ message: 'Ingrese un monto de venta válido mayor a $0.', type: 'warning' });
      return;
    }
    setIsSelling(true);
    try {
      await purchaseService.update(sellPurchase.idCompra, {
        valorVenta: monto,
        fechaVenta: sellDate || new Date().toISOString().slice(0, 10),
        estado: 'Vendido'
      });
      setToast({ message: `Venta registrada para la compra #${sellPurchase.idCompra} (${formatCurrency(monto)}).`, type: 'success' });
      setSellPurchase(null);
      loadAllData();
    } catch (err) {
      setToast({ message: friendlyError(err, 'Registrar venta'), type: 'error' });
    } finally {
      setIsSelling(false);
    }
  };

  const handleReactivatePurchase = async (idCompra) => {
    try {
      await purchaseService.reactivate(idCompra);
      setToast({ message: 'Compra reactivada correctamente.', type: 'success' });
      loadAllData();
    } catch (e) {
      setToast({ message: e.message || 'Error al reactivar compra.', type: 'error' });
    }
  };

  const totalInvertido = filteredPurchases
    .filter((p) => !isInactive(p))
    .reduce((s, p) => s + (parseFloat(p.precioCompra || p.precio) || 0), 0);

  const totalVendido = filteredPurchases
    .filter((p) => !isInactive(p) && p.valorVenta)
    .reduce((s, p) => s + (parseFloat(p.valorVenta) || 0), 0);

  const RowActions = ({ p }) => {
    const inactive = isInactive(p);
    return (
      <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
        <ActionBtn
          variant="view"
          tip="Ver detalle completo"
          onClick={() => { setPurchaseForDetail(p); setIsDetailModalOpen(true); }}
        >
          <Eye size={17} />
        </ActionBtn>

        <ActionBtn
          variant="print"
          tip="Ver / Imprimir Recibo"
          onClick={() => { setPurchaseForRecibo(p); setIsReciboModalOpen(true); }}
        >
          <Printer size={17} />
        </ActionBtn>

        {!inactive && !isSold(p) && (
          <ActionBtn
            variant="special"
            tip="Vender artículo"
            onClick={() => handleOpenSellModal(p)}
          >
            <DollarSign size={16} />
          </ActionBtn>
        )}

        {!inactive && (
          <ActionBtn
            variant="edit"
            tip="Editar compra"
            onClick={() => { setSelectedPurchase(p); setIsModalOpen(true); }}
          >
            <Pencil size={16} />
          </ActionBtn>
        )}

        {inactive ? (
          <ActionBtn
            variant="restore"
            tip="Reactivar compra"
            onClick={() => handleReactivatePurchase(p.idCompra)}
          >
            <RotateCcw size={16} />
          </ActionBtn>
        ) : (
          <ActionBtn
            variant="danger"
            tip="Desactivar compra"
            onClick={() => setConfirmDelete({ isOpen: true, id: p.idCompra })}
          >
            <Trash2 size={16} />
          </ActionBtn>
        )}
      </div>
    );
  };

  const tabClass = (active) =>
    active
      ? 'inline-flex items-center gap-1.5 px-4 py-[0.45rem] rounded-full text-[0.8rem] font-bold cursor-pointer border-none transition-all duration-150 bg-(--text-primary) text-white shadow-(--shadow-xs)'
      : 'inline-flex items-center gap-1.5 px-4 py-[0.45rem] rounded-full text-[0.8rem] font-medium cursor-pointer border-none transition-all duration-150 bg-transparent text-(--text-muted) hover:text-(--text-primary) hover:bg-(--bg-hover)';

  return (
    <div>
      {/* Top Header */}
      <div className="flex justify-between items-center mb-7 flex-wrap gap-4">
        <div>
          <h1 className="text-[1.75rem] font-extrabold text-[#0f172a]">Compras Directas</h1>
          <p className="text-sm text-[#64748b] mt-[0.1rem]">
            Registro de compras con recibo, datos de cliente vendedor y fotografía de documento
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* View mode toggle */}
          <div className="inline-flex bg-(--bg-muted) rounded-full p-0.75 gap-0.5 border border-(--border-light)">
            <button
              onClick={() => setViewMode('table')}
              className={viewMode === 'table' ? 'inline-flex items-center justify-center w-8 h-7 rounded-full border-none cursor-pointer transition-all duration-150 ease-in-out bg-(--bg-surface) text-(--text-primary) shadow-(--shadow-xs)' : 'inline-flex items-center justify-center w-8 h-7 rounded-full border-none cursor-pointer bg-transparent transition-all duration-150 ease-in-out text-(--text-muted) hover:text-(--text-secondary)'}
              title="Vista en tabla"
            >
              <LayoutList size={16} />
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={viewMode === 'cards' ? 'inline-flex items-center justify-center w-8 h-7 rounded-full border-none cursor-pointer transition-all duration-150 ease-in-out bg-(--bg-surface) text-(--text-primary) shadow-(--shadow-xs)' : 'inline-flex items-center justify-center w-8 h-7 rounded-full border-none cursor-pointer bg-transparent transition-all duration-150 ease-in-out text-(--text-muted) hover:text-(--text-secondary)'}
              title="Vista en tarjetas"
            >
              <LayoutGrid size={16} />
            </button>
          </div>

          <button
            className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.6rem] px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]"
            onClick={() => { setSelectedPurchase(null); setIsModalOpen(true); }}
          >
            Nueva Compra
          </button>
        </div>
      </div>

      {/* Search + summary stats */}
      <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) shadow-(--shadow-xs) mb-7 py-5 px-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <input
            type="text"
            className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) max-w-md"
            placeholder="Buscar por recibo, cliente, DUI, bien o ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <div className="flex items-center gap-5 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#64748b] font-semibold uppercase tracking-wider">Total Invertido:</span>
              <span className="text-lg font-extrabold text-[#059669]">{formatCurrency(totalInvertido)}</span>
            </div>
            {totalVendido > 0 && (
              <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
                <span className="text-xs text-[#64748b] font-semibold uppercase tracking-wider">Total Recuperado:</span>
                <span className="text-lg font-extrabold text-[#0284c7]">{formatCurrency(totalVendido)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Status filter tabs */}
        <div className="flex items-center gap-1 bg-(--bg-muted) rounded-full p-1 self-start">
          <button className={tabClass(statusFilter === 'activas')} onClick={() => setStatusFilter('activas')}>
            Activas <span className="bg-white/20 rounded-full px-1.5 py-0 text-[0.7rem]">{countActivas}</span>
          </button>
          <button className={tabClass(statusFilter === 'inactivas')} onClick={() => setStatusFilter('inactivas')}>
            Inactivas <span className="bg-white/20 rounded-full px-1.5 py-0 text-[0.7rem]">{countInactivas}</span>
          </button>
          <button className={tabClass(statusFilter === 'todas')} onClick={() => setStatusFilter('todas')}>
            Todas <span className="bg-white/20 rounded-full px-1.5 py-0 text-[0.7rem]">{purchases.length}</span>
          </button>
        </div>
      </div>

      {/* Main container */}
      <div className="flex flex-col min-w-0">
        <div className="flex-1 min-w-0">
          {/* ── TABLE VIEW ── */}
          {viewMode === 'table' && (
            <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) overflow-x-auto shadow-(--shadow-xs) table-scroll-wrapper">
              <table className="w-full text-left text-sm [border-collapse:collapse]">
                <thead>
                  <tr className="bg-(--bg-muted)">
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Recibo / ID</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Fecha</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Cliente Vendedor</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Bien / Producto</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Precio Compra</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Venta</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap text-center">Doc. DUI</th>
                    <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap text-right pr-6">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPurchases.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center py-16 px-8 text-(--text-muted)">
                        No se encontraron compras registradas.
                      </td>
                    </tr>
                  ) : (
                    filteredPurchases.map((p) => {
                      const inactive = isInactive(p);
                      const pMonto = parseFloat(p.precioCompra || p.precio) || 0;
                      const pVenta = p.valorVenta !== undefined && p.valorVenta !== null && p.valorVenta !== '' ? parseFloat(p.valorVenta) : null;
                      const docFrente = getDuiUrl(p.duiFrente || p.fotoDocumento);
                      const docVuelto = getDuiUrl(p.duiVuelto);

                      return (
                        <tr
                          key={p.idCompra}
                          onClick={() => { setPurchaseForDetail(p); setIsDetailModalOpen(true); }}
                          className={`cursor-pointer transition-[background] duration-100 ease-in-out border-b border-(--border-light) last:border-b-0 ${
                            inactive
                              ? 'opacity-60 bg-(--bg-muted)'
                              : 'hover:bg-(--bg-muted)'
                          }`}
                        >
                          <td className="py-4 px-5 border-b border-(--border-light) align-middle font-bold text-[#0f172a]">
                            <div>#{p.idCompra}</div>
                            {p.numeroRecibo && (
                              <div className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-slate-100 text-[0.68rem] font-semibold text-slate-700 border border-slate-200">
                                {p.numeroRecibo}
                              </div>
                            )}
                          </td>

                          <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle text-xs whitespace-nowrap">
                            {formatDate(p.fechaCompra)}
                          </td>

                          <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">
                            <div className="font-bold text-slate-900 text-xs">{p.nombreCliente || 'Sin cliente'}</div>
                            {p.duiCliente ? (
                              <div className="text-[0.7rem] text-slate-500 font-mono">DUI: {p.duiCliente}</div>
                            ) : (
                              <div className="text-[0.7rem] text-slate-400">Sin DUI</div>
                            )}
                          </td>

                          <td className={`py-4 px-5 border-b border-(--border-light) align-middle font-medium text-slate-800 text-xs max-w-xs truncate ${inactive ? 'line-through' : ''}`}>
                            {p.descripcion || p.prenda}
                          </td>

                          <td className="py-4 px-5 border-b border-(--border-light) align-middle font-bold text-[#059669] text-xs whitespace-nowrap">
                            {formatCurrency(pMonto)}
                          </td>

                          <td className="py-4 px-5 border-b border-(--border-light) align-middle whitespace-nowrap">
                            {pVenta !== null ? (
                              <div>
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[0.7rem] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                                  Vendido: {formatCurrency(pVenta)}
                                </span>
                                {p.fechaVenta && (
                                  <div className="text-[0.65rem] text-slate-400 mt-0.5">{formatDate(p.fechaVenta)}</div>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[0.68rem] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                En inventario
                              </span>
                            )}
                          </td>

                          <td className="py-4 px-5 border-b border-(--border-light) align-middle text-center" onClick={(e) => e.stopPropagation()}>
                            {docFrente || docVuelto ? (
                              <div className="inline-flex items-center justify-center gap-1.5">
                                {docFrente && (
                                  <button
                                    type="button"
                                    onClick={() => setExpandedDocImage({ src: docFrente, title: `DUI Frente - Compra #${p.idCompra}` })}
                                    className="relative inline-block w-8 h-8 rounded-lg overflow-hidden border border-slate-200 shadow-xs hover:scale-105 transition cursor-pointer group"
                                    title="DUI Frente - Clic para ver fotografía ampliada"
                                  >
                                    <img src={docFrente} alt="DUI Frente" className="w-full h-full object-cover" />
                                    <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                                      <ZoomIn size={12} color="white" />
                                    </div>
                                  </button>
                                )}
                                {docVuelto && (
                                  <button
                                    type="button"
                                    onClick={() => setExpandedDocImage({ src: docVuelto, title: `DUI Reverso - Compra #${p.idCompra}` })}
                                    className="relative inline-block w-8 h-8 rounded-lg overflow-hidden border border-slate-200 shadow-xs hover:scale-105 transition cursor-pointer group"
                                    title="DUI Reverso - Clic para ver fotografía ampliada"
                                  >
                                    <img src={docVuelto} alt="DUI Reverso" className="w-full h-full object-cover" />
                                    <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                                      <ZoomIn size={12} color="white" />
                                    </div>
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[0.7rem] text-slate-400 italic">Sin foto</span>
                            )}
                          </td>

                          <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle text-right pr-6" onClick={(e) => e.stopPropagation()}>
                            <RowActions p={p} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ── CARDS VIEW ── */}
          {viewMode === 'cards' && (
            <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(310px,1fr))]">
              {filteredPurchases.length === 0 && (
                <div className="text-center text-(--text-muted) col-span-full py-12">
                  <p>No se encontraron compras registradas.</p>
                </div>
              )}

              {filteredPurchases.map((p) => {
                const inactive = isInactive(p);
                const pMonto = parseFloat(p.precioCompra || p.precio) || 0;
                const pVenta = p.valorVenta !== undefined && p.valorVenta !== null && p.valorVenta !== '' ? parseFloat(p.valorVenta) : null;
                const docFrente = getDuiUrl(p.duiFrente || p.fotoDocumento);
                const docVuelto = getDuiUrl(p.duiVuelto);

                return (
                  <motion.div
                    key={p.idCompra}
                    whileHover={{ y: inactive ? 0 : -4 }}
                    transition={cardHover}
                    onClick={() => { setPurchaseForDetail(p); setIsDetailModalOpen(true); }}
                    className={`cursor-pointer border rounded-2xl p-4.5 flex flex-col gap-3 shadow-(--shadow-xs) transition-all ${
                      inactive
                        ? 'opacity-65 bg-(--bg-muted) border-dashed border-[#cbd5e1]'
                        : 'bg-(--bg-surface) hover:shadow-md border-(--border-light)'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[0.7rem] font-bold text-slate-700">Compra #{p.idCompra}</span>
                          {p.numeroRecibo && (
                            <span className="text-[0.65rem] font-semibold px-2 py-0.5 bg-slate-100 border border-slate-200 rounded-full text-slate-600">
                              {p.numeroRecibo}
                            </span>
                          )}
                          {inactive && (
                            <span className="text-[0.65rem] font-bold px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600">
                              INACTIVO
                            </span>
                          )}
                        </div>
                        <div className={`text-sm font-bold text-slate-900 mt-1 line-clamp-2 ${inactive ? 'line-through opacity-70' : ''}`}>
                          {p.descripcion || p.prenda}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {p.nombreCliente} {p.duiCliente ? `· DUI: ${p.duiCliente}` : ''}
                        </div>
                      </div>

                      {docFrente || docVuelto ? (
                        <div className="flex items-center gap-1 shrink-0">
                          {docFrente && (
                            <div
                              className="relative w-11 h-11 rounded-xl overflow-hidden border border-slate-200 shrink-0 group cursor-pointer"
                              onClick={() => setExpandedDocImage({ src: docFrente, title: `DUI Frente - Compra #${p.idCompra}` })}
                              title="Ampliar DUI Frente"
                            >
                              <img src={docFrente} alt="DUI Frente" className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                                <ZoomIn size={14} color="white" />
                              </div>
                            </div>
                          )}
                          {docVuelto && (
                            <div
                              className="relative w-11 h-11 rounded-xl overflow-hidden border border-slate-200 shrink-0 group cursor-pointer"
                              onClick={() => setExpandedDocImage({ src: docVuelto, title: `DUI Reverso - Compra #${p.idCompra}` })}
                              title="Ampliar DUI Reverso"
                            >
                              <img src={docVuelto} alt="DUI Reverso" className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                                <ZoomIn size={14} color="white" />
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                          <ShoppingBag size={18} />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5 text-xs border-t border-slate-100 pt-2.5">
                      <div className="flex justify-between items-center text-slate-600">
                        <span className="flex items-center gap-1.5 text-slate-400"><Calendar size={13} /> Fecha:</span>
                        <span className="font-semibold text-slate-800">{formatDate(p.fechaCompra)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 font-medium">Precio Compra:</span>
                        <span className="text-sm font-extrabold text-[#059669]">{formatCurrency(pMonto)}</span>
                      </div>
                      {pVenta !== null && (
                        <div className="flex justify-between items-center text-sky-700 bg-sky-50 px-2 py-1 rounded-lg">
                          <span className="font-medium text-[0.72rem]">Valor Venta:</span>
                          <span className="font-bold text-xs">{formatCurrency(pVenta)}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1.5 mt-auto pt-2.5 border-t border-slate-100" onClick={(e) => e.stopPropagation()}>
                      {!inactive && !isSold(p) && (
                        <button
                          type="button"
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 cursor-pointer transition flex-1"
                          onClick={() => handleOpenSellModal(p)}
                        >
                          <DollarSign size={13} /> Vender
                        </button>
                      )}
                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer transition flex-1"
                        onClick={() => { setPurchaseForDetail(p); setIsDetailModalOpen(true); }}
                      >
                        <Eye size={13} /> Ver
                      </button>

                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-full text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer transition"
                        title="Ver / Imprimir Recibo"
                        onClick={() => { setPurchaseForRecibo(p); setIsReciboModalOpen(true); }}
                      >
                        <Printer size={13} /> Recibo
                      </button>

                      {inactive ? (
                        <button
                          type="button"
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-full border border-[#a7f3d0] py-1.5 px-3 text-xs font-semibold bg-emerald-50 text-[#059669] hover:bg-emerald-100 transition cursor-pointer"
                          onClick={() => handleReactivatePurchase(p.idCompra)}
                        >
                          <RotateCcw size={13} /> Reactivar
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-(--accent) bg-transparent hover:bg-(--accent-light) border border-(--accent-border) cursor-pointer transition flex-1"
                            onClick={() => { setSelectedPurchase(p); setIsModalOpen(true); }}
                          >
                            <Pencil size={13} /> Editar
                          </button>
                          <button
                            type="button"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-full border border-rose-200 text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer shrink-0"
                            onClick={() => setConfirmDelete({ isOpen: true, id: p.idCompra })}
                            title="Desactivar"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal para Ver Detalle Completo de Compra */}
      <PurchaseDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => { setIsDetailModalOpen(false); setPurchaseForDetail(null); }}
        purchase={purchaseForDetail}
        onEdit={(p) => { setSelectedPurchase(p); setIsModalOpen(true); }}
        onDelete={(id) => setConfirmDelete({ isOpen: true, id })}
        onReactivate={handleReactivatePurchase}
        onOpenDocImage={setExpandedDocImage}
        onPrintRecibo={(item) => { setPurchaseForRecibo(item); setIsReciboModalOpen(true); }}
      />

      {/* Modal para Agregar o Editar Compra */}
      <PurchaseModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setSelectedPurchase(null); }}
        purchase={selectedPurchase}
        clients={clients}
        employees={employees}
        onSave={handleSavePurchase}
        onClientCreated={(newCli) => {
          if (newCli) {
            setClients(prev => [newCli, ...prev.filter(c => c.idCliente !== newCli.idCliente)]);
          }
        }}
      />

      {/* Modal: Vista, Descarga e Impresión de Recibo de Compra */}
      <ReciboCompraModal
        isOpen={isReciboModalOpen}
        onClose={() => {
          setIsReciboModalOpen(false);
          setPurchaseForRecibo(null);
        }}
        purchase={purchaseForRecibo}
      />

      {/* Modal: Registrar Venta de Artículo */}
      <Modal
        isOpen={!!sellPurchase}
        onClose={() => { if (!isSelling) setSellPurchase(null); }}
        title={sellPurchase ? `Vender Artículo · Compra #${sellPurchase.idCompra}` : "Vender Artículo"}
        subtitle={sellPurchase?.descripcion || sellPurchase?.prenda || "Registrar monto y fecha de venta"}
        maxWidth="460px"
        disableBackdropClose={isSelling}
      >
        {sellPurchase && (() => {
          const compraMonto = parseFloat(sellPurchase.precioCompra || sellPurchase.precio) || 0;
          const parsedSell = parseFloat(String(sellAmount || '').replace(',', '.')) || 0;
          const ganancia = parsedSell > 0 ? parsedSell - compraMonto : null;
          return (
            <form onSubmit={handleConfirmSell} className="flex flex-col gap-4">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex justify-between items-center text-xs">
                <div>
                  <span className="text-slate-500 block">Precio de Compra</span>
                  <span className="text-base font-extrabold text-emerald-700">{formatCurrency(compraMonto)}</span>
                </div>
                {ganancia !== null && (
                  <div className="text-right">
                    <span className="text-slate-500 block">Utilidad estimada</span>
                    <span className={`text-base font-extrabold ${ganancia >= 0 ? 'text-sky-700' : 'text-rose-600'}`}>
                      {ganancia >= 0 ? '+' : ''}{formatCurrency(ganancia)}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-(--text-secondary)">
                  Valor de la Venta ($) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  required
                  disabled={isSelling}
                  placeholder="Ej. 250.00"
                  value={sellAmount}
                  onChange={(e) => setSellAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                  className="w-full py-2.5 px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm font-bold outline-none focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-(--text-secondary)">Fecha de Venta</label>
                <input
                  type="date"
                  disabled={isSelling}
                  value={sellDate}
                  onChange={(e) => setSellDate(e.target.value)}
                  className="w-full py-2.5 px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none focus:border-(--accent) focus:bg-(--bg-surface)"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSellPurchase(null)}
                  disabled={isSelling}
                  className="rounded-full border border-(--border) bg-(--bg-surface) text-(--text-secondary) font-semibold py-2 px-5 text-sm cursor-pointer hover:bg-(--bg-hover) disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSelling}
                  className="inline-flex items-center gap-1.5 rounded-full border border-transparent bg-(--accent) text-white font-semibold py-2 px-5 text-sm cursor-pointer shadow-md hover:bg-(--accent-hover) disabled:opacity-60"
                >
                  <Check size={15} />
                  {isSelling ? 'Guardando...' : 'Confirmar Venta'}
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Diálogo de Confirmación para Desactivar */}
      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ isOpen: false, id: null })}
        onConfirm={() => handleDeletePurchase(confirmDelete.id)}
        title="Desactivar Compra"
        message="¿Está seguro de desactivar este registro de compra? La información no será eliminada y quedará registrada como inactiva. Puede reactivarla en cualquier momento."
        danger={true}
      />

      {/* Lightbox para previsualización ampliada de Documento de Identidad */}
      {expandedDocImage && (
        <div
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-600 flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease]"
          onClick={() => setExpandedDocImage(null)}
        >
          <div
            className="bg-(--bg-surface) rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full flex flex-col overflow-hidden max-h-[90vh] animate-[modalIn_0.2s_ease]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 px-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <h3 className="text-base font-extrabold text-slate-800">{expandedDocImage.title}</h3>
              <button
                type="button"
                onClick={() => setExpandedDocImage(null)}
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-6 flex items-center justify-center overflow-auto max-h-[75vh] bg-slate-900/5">
              <img
                src={expandedDocImage.src}
                alt={expandedDocImage.title}
                className="max-w-full max-h-[70vh] object-contain rounded-xl shadow-md border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}

      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'success' })} />
    </div>
  );
};
