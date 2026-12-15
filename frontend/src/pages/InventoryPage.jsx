import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { inventoryService } from '../services/inventoryService';
import { formatDate } from '../utils/formatDate';
import { formatCurrency } from '../utils/formatCurrency';
import { Badge } from '../components/ui/Badge';
import { Pagination } from '../components/ui/Pagination';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { Toast } from '../components/ui/Toast';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ActionBtn } from '../components/ui/ActionBtn';
import {
  Package, PackageCheck, ShoppingBag, Plus, DollarSign, Pencil, Trash2, RotateCcw, FileText, Check
} from 'lucide-react';

const getTodayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const InventoryPage = () => {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [origenFilter, setOrigenFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 25,
    totalPages: 1,
    startRange: 0,
    endRange: 0
  });
  const [counts, setCounts] = useState({
    disponibles: 0,
    vendidas: 0,
    inactivos: 0,
    todos: 0
  });
  const [summary, setSummary] = useState({
    total: 0,
    disponibles: 0,
    vendidas: 0,
    costoTotalDisponible: 0,
    costoTotalVendido: 0
  });

  const [toast, setToast] = useState({ message: '', type: 'success' });

  // Modal: Agregar prenda manual / Editar prenda
  const [itemModal, setItemModal] = useState({
    isOpen: false,
    editingItem: null,
    codigoArticulo: '',
    descripcion: '',
    costo: '',
    fechaTraslado: getTodayStr(),
    notas: ''
  });
  const [savingItem, setSavingItem] = useState(false);

  // Modal: Registrar venta
  const [sellModal, setSellModal] = useState({
    isOpen: false,
    item: null,
    fechaVenta: getTodayStr()
  });
  const [savingSell, setSavingSell] = useState(false);

  // Confirmaciones
  const [confirmDeactivate, setConfirmDeactivate] = useState({ isOpen: false, id: null });

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setPage(1);
  }, [debouncedSearch, statusFilter, origenFilter, startDate, endDate]);

  const loadInventory = async (targetPage = page, targetLimit = limit) => {
    setLoading(true);
    try {
      const res = await inventoryService.getPaginated({
        page: targetPage,
        limit: targetLimit,
        search: debouncedSearch,
        estado: statusFilter,
        origen: origenFilter,
        startDate,
        endDate
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      if (res.pagination) setPagination(res.pagination);
      if (res.counts) setCounts(res.counts);
      if (res.summary) setSummary(res.summary);
    } catch (err) {
      setToast({ message: err.message || 'Error al cargar inventario.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventory(page, limit);
  }, [page, limit, debouncedSearch, statusFilter, origenFilter, startDate, endDate]);

  const getNextManualCode = () => {
    let maxNum = 0;
    for (const it of items || []) {
      const m = String(it?.codigoArticulo || '').match(/^M(\d+)$/i);
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
    return `M${maxNum + 1}`;
  };

  const openAddManual = () => {
    setItemModal({
      isOpen: true,
      editingItem: null,
      codigoArticulo: getNextManualCode(),
      descripcion: '',
      costo: '',
      fechaTraslado: getTodayStr(),
      notas: ''
    });
  };

  const openEditItem = (item) => {
    setItemModal({
      isOpen: true,
      editingItem: item,
      codigoArticulo: item.codigoArticulo || '',
      descripcion: item.descripcion || '',
      costo: item.costo != null ? String(item.costo) : '',
      fechaTraslado: item.fechaTraslado ? String(item.fechaTraslado).split(' ')[0] : getTodayStr(),
      notas: item.notas || ''
    });
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!itemModal.descripcion.trim()) return;
    setSavingItem(true);
    try {
      if (itemModal.editingItem) {
        await inventoryService.update(itemModal.editingItem.idInventario, {
          codigoArticulo: itemModal.codigoArticulo.trim(),
          descripcion: itemModal.descripcion.trim(),
          costo: Math.max(0, parseFloat(itemModal.costo) || 0),
          fechaTraslado: itemModal.fechaTraslado,
          notas: itemModal.notas.trim()
        });
        setToast({ message: 'Prenda actualizada correctamente.', type: 'success' });
      } else {
        await inventoryService.createManual({
          codigoArticulo: itemModal.codigoArticulo.trim(),
          descripcion: itemModal.descripcion.trim(),
          costo: Math.max(0, parseFloat(itemModal.costo) || 0),
          fechaTraslado: itemModal.fechaTraslado,
          notas: itemModal.notas.trim()
        });
        setToast({ message: 'Prenda agregada al inventario.', type: 'success' });
      }
      setItemModal((prev) => ({ ...prev, isOpen: false }));
      loadInventory(page, limit);
    } catch (err) {
      setToast({ message: err.message || 'Error al guardar prenda.', type: 'error' });
    } finally {
      setSavingItem(false);
    }
  };

  const handleConfirmSell = async (e) => {
    e.preventDefault();
    if (!sellModal.item) return;
    setSavingSell(true);
    try {
      await inventoryService.markSold(sellModal.item.idInventario, sellModal.fechaVenta || getTodayStr());
      setToast({ message: `Prenda ${sellModal.item.codigoArticulo} marcada como vendida.`, type: 'success' });
      setSellModal({ isOpen: false, item: null, fechaVenta: getTodayStr() });
      loadInventory(page, limit);
    } catch (err) {
      setToast({ message: err.message || 'Error al registrar venta.', type: 'error' });
    } finally {
      setSavingSell(false);
    }
  };

  const handleRevertToAvailable = async (item) => {
    try {
      await inventoryService.markAvailable(item.idInventario);
      setToast({ message: `Prenda ${item.codigoArticulo} marcada como disponible.`, type: 'success' });
      loadInventory(page, limit);
    } catch (err) {
      setToast({ message: err.message || 'Error al actualizar estado.', type: 'error' });
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!confirmDeactivate.id) return;
    try {
      await inventoryService.delete(confirmDeactivate.id);
      setToast({ message: 'Prenda desactivada del inventario.', type: 'success' });
      setConfirmDeactivate({ isOpen: false, id: null });
      loadInventory(page, limit);
    } catch (err) {
      setToast({ message: err.message || 'Error al desactivar prenda.', type: 'error' });
    }
  };

  const handleReactivate = async (idInventario) => {
    try {
      await inventoryService.reactivate(idInventario);
      setToast({ message: 'Prenda reactivada.', type: 'success' });
      loadInventory(page, limit);
    } catch (err) {
      setToast({ message: err.message || 'Error al reactivar prenda.', type: 'error' });
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-center mb-7 flex-wrap gap-4">
        <div>
          <h1 className="text-[1.75rem] font-extrabold text-[#0f172a]">Inventario</h1>
          <p className="text-sm text-[#64748b] mt-[0.1rem]">
            Administración de prendas trasladadas desde contratos en mora y registros manuales
          </p>
        </div>

        <button
          type="button"
          onClick={openAddManual}
          className="inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.65rem] px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover)"
        >
          <Plus size={17} />
          Agregar prenda
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-4 shadow-(--shadow-xs) flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
            <Package size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-[0.7rem] font-semibold text-(--text-muted) uppercase tracking-wide leading-tight">
              Total de prendas
            </div>
            <div className="text-xl font-extrabold text-(--text-primary) leading-tight mt-0.5">
              {summary.total}
            </div>
          </div>
        </div>

        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-4 shadow-(--shadow-xs) flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <PackageCheck size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-[0.7rem] font-semibold text-(--text-muted) uppercase tracking-wide leading-tight">
              Prendas disponibles
            </div>
            <div className="text-xl font-extrabold text-emerald-700 leading-tight mt-0.5">
              {summary.disponibles}
            </div>
            <div className="text-[0.68rem] text-(--text-muted) mt-0.5">
              Costo acumulado: {formatCurrency(summary.costoTotalDisponible)}
            </div>
          </div>
        </div>

        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-4 shadow-(--shadow-xs) flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
            <ShoppingBag size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-[0.7rem] font-semibold text-(--text-muted) uppercase tracking-wide leading-tight">
              Prendas vendidas
            </div>
            <div className="text-xl font-extrabold text-blue-700 leading-tight mt-0.5">
              {summary.vendidas}
            </div>
            <div className="text-[0.68rem] text-(--text-muted) mt-0.5">
              Costo vendido: {formatCurrency(summary.costoTotalVendido)}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div className="inline-flex bg-(--bg-muted) p-1 rounded-full border border-(--border-light) shrink-0 flex-wrap gap-1">
          <button
            type="button"
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
              statusFilter === ''
                ? 'bg-(--bg-surface) text-(--accent) shadow-(--shadow-xs)'
                : 'text-(--text-muted) hover:text-(--text-secondary)'
            }`}
            onClick={() => setStatusFilter('')}
          >
            Todas ({counts.todos})
          </button>
          <button
            type="button"
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
              statusFilter === 'Disponible'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-(--shadow-xs)'
                : 'text-(--text-muted) hover:text-(--text-secondary)'
            }`}
            onClick={() => setStatusFilter('Disponible')}
          >
            Disponibles ({counts.disponibles})
          </button>
          <button
            type="button"
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
              statusFilter === 'Vendido'
                ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-(--shadow-xs)'
                : 'text-(--text-muted) hover:text-(--text-secondary)'
            }`}
            onClick={() => setStatusFilter('Vendido')}
          >
            Vendidas ({counts.vendidas})
          </button>
          <button
            type="button"
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
              statusFilter === 'Inactivo'
                ? 'bg-rose-50 text-rose-700 border border-rose-200 shadow-(--shadow-xs)'
                : 'text-(--text-muted) hover:text-(--text-secondary)'
            }`}
            onClick={() => setStatusFilter('Inactivo')}
          >
            Inactivos ({counts.inactivos})
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) shadow-(--shadow-xs) mb-6 py-4 px-5">
        <div className="flex gap-4 flex-wrap items-end">
          <div className="flex-[2_1_280px]">
            <label className="text-[0.8rem] font-semibold text-(--text-secondary)">Buscar</label>
            <input
              type="text"
              className="w-full py-[0.58rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none focus:border-(--accent) focus:bg-(--bg-surface)"
              placeholder="Buscar por código, descripción, cliente o contrato..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex-[1_1_160px]">
            <label className="text-[0.8rem] font-semibold text-(--text-secondary)">Origen</label>
            <select
              className="w-full py-[0.58rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none focus:border-(--accent) focus:bg-(--bg-surface)"
              value={origenFilter}
              onChange={(e) => setOrigenFilter(e.target.value)}
            >
              <option value="">Todos los orígenes</option>
              <option value="contrato">De contrato en mora</option>
              <option value="manual">Manual</option>
            </select>
          </div>

          <div className="flex-[1_1_140px]">
            <label className="text-[0.8rem] font-semibold text-(--text-secondary)">Desde</label>
            <DatePicker value={startDate} onChange={(e) => setStartDate(e.target.value)} placeholder="DD/MM/AAAA" />
          </div>

          <div className="flex-[1_1_140px]">
            <label className="text-[0.8rem] font-semibold text-(--text-secondary)">Hasta</label>
            <DatePicker value={endDate} onChange={(e) => setEndDate(e.target.value)} placeholder="DD/MM/AAAA" />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) overflow-x-auto shadow-(--shadow-xs) table-scroll-wrapper">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="bg-(--bg-muted)">
              <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-4 border-b border-(--border-light) whitespace-nowrap">Fecha Traslado</th>
              <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-4 border-b border-(--border-light) whitespace-nowrap">Artículo</th>
              <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-4 border-b border-(--border-light)">Descripción del producto</th>
              <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-4 border-b border-(--border-light) whitespace-nowrap">Origen / Contrato</th>
              <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-4 border-b border-(--border-light) whitespace-nowrap">Costo</th>
              <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-4 border-b border-(--border-light) whitespace-nowrap">Fecha Venta</th>
              <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-4 border-b border-(--border-light) whitespace-nowrap text-center">Estado</th>
              <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-4 border-b border-(--border-light) whitespace-nowrap text-right pr-6">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="8" className="text-center py-12 text-(--text-muted)">Cargando inventario...</td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan="8" className="text-center py-14 text-(--text-muted)">
                  No hay prendas registradas en inventario con estos criterios.
                </td>
              </tr>
            ) : (
              items.map((item) => {
                const isInactive = item.activo === false || item.estado === 'Inactivo';
                const isSold = item.estado === 'Vendido';
                return (
                  <tr
                    key={item.idInventario}
                    className={`border-b border-(--border-light) last:border-b-0 transition-colors ${isInactive ? 'bg-slate-50/70 opacity-75' : 'hover:bg-(--bg-muted)/60'}`}
                  >
                    <td className="py-3.5 px-4 text-(--text-secondary) align-middle whitespace-nowrap">
                      {formatDate(item.fechaTraslado)}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-[#0f172a] align-middle whitespace-nowrap">
                      {item.codigoArticulo}
                    </td>
                    <td className="py-3.5 px-4 text-[#0f172a] font-medium align-middle">
                      {item.descripcion}
                    </td>
                    <td className="py-3.5 px-4 align-middle">
                      {item.origen === 'contrato' ? (
                        <div className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            onClick={() => navigate('/contratos', { state: { selectedContractId: item.idContrato } })}
                            className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline bg-transparent border-none p-0 cursor-pointer w-fit"
                            title="Ver contrato original"
                          >
                            <FileText size={12} />
                            Contrato {item.idOriginalContrato || item.idContrato}
                          </button>
                          {item.nombreCliente && (
                            <span className="text-[0.72rem] text-(--text-muted)">{item.nombreCliente}</span>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[0.7rem] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          Manual
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-700 align-middle whitespace-nowrap">
                      {formatCurrency(item.costo)}
                    </td>
                    <td className="py-3.5 px-4 text-(--text-secondary) align-middle whitespace-nowrap">
                      {item.fechaVenta ? formatDate(item.fechaVenta) : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="py-3.5 px-4 text-center align-middle">
                      <Badge status={item.estado} />
                    </td>
                    <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap pr-6">
                      <div className="inline-flex items-center gap-1.5">
                        {!isInactive && !isSold && (
                          <ActionBtn
                            variant="special"
                            tip="Registrar venta"
                            onClick={() => setSellModal({ isOpen: true, item, fechaVenta: getTodayStr() })}
                          >
                            <DollarSign size={16} />
                          </ActionBtn>
                        )}
                        {!isInactive && isSold && (
                          <ActionBtn
                            variant="restore"
                            tip="Marcar como disponible"
                            onClick={() => handleRevertToAvailable(item)}
                          >
                            <RotateCcw size={16} />
                          </ActionBtn>
                        )}
                        {!isInactive && (
                          <ActionBtn
                            variant="edit"
                            tip="Editar prenda"
                            onClick={() => openEditItem(item)}
                          >
                            <Pencil size={16} />
                          </ActionBtn>
                        )}
                        {isInactive ? (
                          <ActionBtn
                            variant="restore"
                            tip="Reactivar prenda"
                            onClick={() => handleReactivate(item.idInventario)}
                          >
                            <RotateCcw size={16} />
                          </ActionBtn>
                        ) : (
                          <ActionBtn
                            variant="danger"
                            tip="Desactivar prenda"
                            onClick={() => setConfirmDeactivate({ isOpen: true, id: item.idInventario })}
                          >
                            <Trash2 size={16} />
                          </ActionBtn>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={pagination.page}
        totalPages={pagination.totalPages}
        totalItems={pagination.total}
        startRange={pagination.startRange}
        endRange={pagination.endRange}
        limit={limit}
        onPageChange={(newPage) => setPage(newPage)}
        onLimitChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
      />

      {/* Modal Agregar / Editar Prenda */}
      <Modal
        isOpen={itemModal.isOpen}
        onClose={() => setItemModal((prev) => ({ ...prev, isOpen: false }))}
        title={itemModal.editingItem ? `Editar Prenda ${itemModal.editingItem.codigoArticulo}` : 'Agregar prenda manualmente'}
        subtitle={itemModal.editingItem ? 'Actualice la descripción, costo o fecha de ingreso' : 'Registre una prenda de origen manual en el inventario'}
        maxWidth="min(820px, 95vw)"
        disableBackdropClose={true}
      >
        <form onSubmit={handleSaveItem} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 flex flex-col gap-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-4 flex flex-col gap-1">
                <label className="text-xs font-semibold text-(--text-secondary)">ID / Código Artículo *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. M1"
                  value={itemModal.codigoArticulo}
                  onChange={(e) => setItemModal((prev) => ({ ...prev, codigoArticulo: e.target.value }))}
                  className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm font-mono font-semibold outline-none focus:border-(--accent) focus:bg-(--bg-surface)"
                />
              </div>

              <div className="sm:col-span-8 flex flex-col gap-1">
                <label className="text-xs font-semibold text-(--text-secondary)">Descripción del producto *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Taladro inalámbrico Dewalt 20V"
                  value={itemModal.descripcion}
                  onChange={(e) => setItemModal((prev) => ({ ...prev, descripcion: e.target.value }))}
                  className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none focus:border-(--accent) focus:bg-(--bg-surface)"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-(--text-secondary)">Costo ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={itemModal.costo}
                  onChange={(e) => setItemModal((prev) => ({ ...prev, costo: e.target.value }))}
                  className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none focus:border-(--accent) focus:bg-(--bg-surface)"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-(--text-secondary)">Fecha de traslado</label>
                <DatePicker
                  name="fechaTraslado"
                  value={itemModal.fechaTraslado}
                  onChange={(e) => setItemModal((prev) => ({ ...prev, fechaTraslado: e?.target?.value || getTodayStr() }))}
                  allowClear={false}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-(--text-secondary)">Notas (opcional)</label>
              <input
                type="text"
                placeholder="Observaciones adicionales"
                value={itemModal.notas}
                onChange={(e) => setItemModal((prev) => ({ ...prev, notas: e.target.value }))}
                className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none focus:border-(--accent) focus:bg-(--bg-surface)"
              />
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="bg-(--bg-surface) border border-(--border-light) rounded-xl p-4 flex flex-col gap-2.5 shadow-xs">
              <span className="text-[0.72rem] font-black uppercase tracking-wider text-(--text-muted)">
                Guardar Registro
              </span>
              <button
                type="submit"
                disabled={savingItem}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border-none cursor-pointer font-semibold py-2.5 px-5 text-sm bg-(--accent) text-white hover:bg-(--accent-hover) shadow-sm disabled:opacity-60"
              >
                <Check size={16} />
                {savingItem ? 'Guardando...' : (itemModal.editingItem ? 'Guardar Cambios' : 'Agregar prenda')}
              </button>
              <button
                type="button"
                onClick={() => setItemModal((prev) => ({ ...prev, isOpen: false }))}
                className="w-full rounded-full border border-(--border) bg-(--bg-surface) text-(--text-secondary) font-semibold py-2 px-5 text-sm hover:bg-(--bg-hover) cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal Registrar Venta */}
      <Modal
        isOpen={sellModal.isOpen}
        onClose={() => setSellModal({ isOpen: false, item: null, fechaVenta: getTodayStr() })}
        title="Registrar venta de prenda"
        subtitle={sellModal.item ? `${sellModal.item.codigoArticulo} — ${sellModal.item.descripcion}` : ''}
        maxWidth="460px"
      >
        <form onSubmit={handleConfirmSell} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-(--text-secondary)">Fecha de venta</label>
            <DatePicker
              name="fechaVenta"
              value={sellModal.fechaVenta}
              onChange={(e) => setSellModal((prev) => ({ ...prev, fechaVenta: e?.target?.value || getTodayStr() }))}
              allowClear={false}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-(--border-light)">
            <button
              type="button"
              onClick={() => setSellModal({ isOpen: false, item: null, fechaVenta: getTodayStr() })}
              className="py-2 px-4 rounded-full border border-(--border) bg-(--bg-surface) text-(--text-secondary) text-sm font-semibold hover:bg-(--bg-hover) cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingSell}
              className="inline-flex items-center gap-1.5 py-2 px-5 rounded-full border-none bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              <Check size={15} />
              {savingSell ? 'Guardando...' : 'Confirmar venta'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDeactivate.isOpen}
        onClose={() => setConfirmDeactivate({ isOpen: false, id: null })}
        onConfirm={handleConfirmDeactivate}
        title="Desactivar Prenda"
        message="¿Desea desactivar esta prenda del inventario activo?"
        confirmText="Desactivar"
        variant="danger"
      />

      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'success' })} />
    </div>
  );
};
