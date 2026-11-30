import React, { useState, useEffect, useMemo } from 'react';
import { friendlyError } from '../utils/friendlyError';

import { motion, AnimatePresence } from 'motion/react';
import {
  Tag, Plus, Search, LayoutList, LayoutGrid, Printer,
  DollarSign, Calendar, Clock, Phone, User, CheckCircle,
  AlertCircle, XCircle, Pencil, Trash2, FileDown, Eye,
  RefreshCw, RotateCcw
} from 'lucide-react';
import { apartadoService } from '../services/apartadoService';
import { clientService } from '../services/clientService';
import { employeeService } from '../services/employeeService';
import { ApartadoModal } from '../components/modals/ApartadoModal';
import { AbonoModal } from '../components/modals/AbonoModal';
import { ReciboApartadoModal } from '../components/modals/ReciboApartadoModal';
import { ApartadoDetailModal } from '../components/modals/ApartadoDetailModal';
import { formatCurrency } from '../utils/formatCurrency';
import { formatDate } from '../utils/formatDate';
import { Toast } from '../components/ui/Toast';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ActionBtn } from '../components/ui/ActionBtn';

const isInactive = (a) => a.activo === false || a.estado === 'Cancelado';

export const ApartadosPage = () => {
  const [apartados, setApartados] = useState([]);
  const [filteredApartados, setFilteredApartados] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('activas');
  const [viewMode, setViewMode] = useState('table');
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [apartadoForDetail, setApartadoForDetail] = useState(null);

  // Modals state
  const [isApartadoModalOpen, setIsApartadoModalOpen] = useState(false);
  const [selectedApartado, setSelectedApartado] = useState(null);

  const [isAbonoModalOpen, setIsAbonoModalOpen] = useState(false);
  const [apartadoForAbono, setApartadoForAbono] = useState(null);

  const [isReciboModalOpen, setIsReciboModalOpen] = useState(false);
  const [apartadoForRecibo, setApartadoForRecibo] = useState(null);

  const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, id: null });
  const [toast, setToast] = useState({ message: '', type: 'success' });

  // Load data
  const loadData = async () => {
    try {
      setLoading(true);
      const [aptList, cliList, empList] = await Promise.all([
        apartadoService.getAll(),
        clientService.getAll().catch(() => []),
        employeeService.getAll().catch(() => []),
      ]);
      setApartados(aptList || []);
      setClients(cliList || []);
      setEmployees((empList || []).filter(e => e && e.estado !== false && e.activo !== false && e.estado !== 'Inactivo'));
    } catch (err) {
      setToast({ message: friendlyError(err, 'Cargar prendas'), type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter & Search logic
  useEffect(() => {
    let list = [...apartados];

    // Status filter
    if (statusFilter === 'activas') {
      list = list.filter((a) => a.estado === 'Activo' && !isInactive(a));
    } else if (statusFilter === 'pagadas') {
      list = list.filter((a) => a.estado === 'Pagado');
    } else if (statusFilter === 'vencidas') {
      list = list.filter((a) => a.estado === 'Vencido');
    } else if (statusFilter === 'canceladas') {
      list = list.filter((a) => isInactive(a));
    }

    // Search term
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      list = list.filter((a) =>
        (a.nombreCliente && a.nombreCliente.toLowerCase().includes(term)) ||
        (a.telefonoCliente && a.telefonoCliente.toLowerCase().includes(term)) ||
        (a.descripcionProducto && a.descripcionProducto.toLowerCase().includes(term)) ||
        (a.marca && a.marca.toLowerCase().includes(term)) ||
        (a.numeroRecibo && a.numeroRecibo.toLowerCase().includes(term)) ||
        String(a.idApartado).includes(term) ||
        (a.idOriginal && String(a.idOriginal).includes(term))
      );
    }

    setFilteredApartados(list);
  }, [apartados, searchTerm, statusFilter]);

  // ─── Agrupación para KPIs y Totales Financieros ─────────────────────────────
  // Se obtiene la versión vigente más reciente de cada prenda reservada
  // para no duplicar ni inflar 'Total Venta' ni 'Saldo por Cobrar' con los
  // registros históricos intermedios ('Abonado') generados por cada pago.
  const currentReservas = useMemo(() => {
    const map = new Map();
    const sorted = [...apartados].sort((a, b) => (Number(a.idApartado) || 0) - (Number(b.idApartado) || 0));
    sorted.forEach((a) => {
      const rootId = a.idOriginal || a.idApartado;
      map.set(rootId, a);
    });
    return Array.from(map.values());
  }, [apartados]);

  // Counts sobre prendas únicas vigentes
  const countActivas = currentReservas.filter((a) => a.estado === 'Activo' && !isInactive(a)).length;
  const countPagadas = currentReservas.filter((a) => a.estado === 'Pagado').length;
  const countVencidas = currentReservas.filter((a) => a.estado === 'Vencido').length;
  const countCanceladas = currentReservas.filter((a) => isInactive(a)).length;

  // 1. Total Venta: Precio de venta real de las prendas reservadas vigentes (excluyendo canceladas)
  const totalPrecioVenta = currentReservas
    .filter((a) => !isInactive(a))
    .reduce((sum, a) => sum + (parseFloat(a.precioVenta) || 0), 0);

  // 2. Saldo por Cobrar: Saldo actual pendiente de las prendas vigentes (solo activas y vencidas, excluyendo pagadas y canceladas)
  const totalSaldoPendiente = currentReservas
    .filter((a) => !isInactive(a) && a.estado !== 'Pagado')
    .reduce((sum, a) => {
      const precio = parseFloat(a.precioVenta) || 0;
      const abono = parseFloat(a.abono) || 0;
      const saldo = a.saldoActual !== undefined ? parseFloat(a.saldoActual) : Math.max(0, precio - abono);
      return sum + (saldo > 0 ? saldo : 0);
    }, 0);

  // 3. Total en Abonos: Dinero total abonado acumulado en las prendas vigentes
  const totalAbonado = currentReservas
    .filter((a) => !isInactive(a))
    .reduce((sum, a) => {
      const precio = parseFloat(a.precioVenta) || 0;
      const abono = parseFloat(a.abono) || 0;
      const saldo = a.saldoActual !== undefined ? parseFloat(a.saldoActual) : Math.max(0, precio - abono);
      const abonadoPrenda = Math.max(0, precio - (a.estado === 'Pagado' ? 0 : saldo));
      return sum + abonadoPrenda;
    }, 0);



  // Handlers
  const handleSaveApartado = async (data) => {
    try {
      if (data.idApartado) {
        await apartadoService.update(data.idApartado, data);
        setToast({ message: 'Prenda actualizada con éxito.', type: 'success' });
      } else {
        const created = await apartadoService.create(data);
        setToast({ message: 'Prenda registrada correctamente.', type: 'success' });
        // Automatically open the receipt preview for immediate printing
        setApartadoForRecibo(created);
        setIsReciboModalOpen(true);
      }
      setIsApartadoModalOpen(false);
      setSelectedApartado(null);
      await loadData();
    } catch (err) {
      setToast({ message: friendlyError(err, 'Guardar prenda'), type: 'error' });
    }
  };

  const handleSaveAbono = async (idApartado, abonoData) => {
    try {
      const updated = await apartadoService.addAbono(idApartado, abonoData);
      setToast({ message: 'Abono registrado correctamente.', type: 'success' });
      setIsAbonoModalOpen(false);
      setApartadoForAbono(null);
      await loadData();

      // Show receipt with updated values
      if (updated) {
        setApartadoForRecibo(updated);
        setIsReciboModalOpen(true);
      }
    } catch (err) {
      setToast({ message: friendlyError(err, 'Registrar abono'), type: 'error' });
    }
  };

  const handleDeleteApartado = async () => {
    if (!confirmDelete.id) return;
    try {
      await apartadoService.delete(confirmDelete.id);
      setToast({ message: 'Prenda desactivada / cancelada.', type: 'success' });
      setConfirmDelete({ isOpen: false, id: null });
      await loadData();
    } catch (err) {
      setToast({ message: friendlyError(err, 'Cancelar prenda'), type: 'error' });
    }
  };

  const handleDownloadWordDoc = async (apt) => {
    try {
      setToast({ message: 'Generando documento de Word...', type: 'info' });
      await apartadoService.downloadWord(apt);
      setToast({ message: 'Documento Word descargado.', type: 'success' });
    } catch (err) {
      setToast({ message: friendlyError(err, 'Generar Word'), type: 'error' });
    }
  };

  const tabClass = (active) =>
    active
      ? 'inline-flex items-center gap-1.5 px-4 py-[0.45rem] rounded-full text-[0.8rem] font-bold cursor-pointer border-none transition-all duration-150 bg-(--text-primary) text-white shadow-(--shadow-xs)'
      : 'inline-flex items-center gap-1.5 px-4 py-[0.45rem] rounded-full text-[0.8rem] font-semibold cursor-pointer border-none transition-all duration-150 bg-transparent text-(--text-muted) hover:bg-(--bg-hover)';

  const getStatusBadge = (estado) => {
    switch (estado) {
      case 'Pagado':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[0.72rem] font-bold bg-[#ecfdf5] text-[#059669] border border-[#a7f3d0]">
            <CheckCircle size={11} /> Pagado
          </span>
        );
      case 'Vencido':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[0.72rem] font-bold bg-[#fffbeb] text-[#d97706] border border-[#fde68a]">
            <AlertCircle size={11} /> Vencido
          </span>
        );
      case 'Abonado':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[0.72rem] font-bold bg-[#faf5ff] text-[#7e22ce] border border-[#e9d5ff]">
            <RotateCcw size={11} /> Abonado
          </span>
        );
      case 'Cancelado':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[0.72rem] font-bold bg-[#fff1f2] text-[#e11d48] border border-[#fecdd3]">
            <XCircle size={11} /> Cancelado
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[0.72rem] font-bold bg-[#eff6ff] text-[#2563eb] border border-[#bfdbfe]">
            <Clock size={11} /> Activo
          </span>
        );
    }
  };

  return (
    <div>
      {/* Toast Feedback */}
      {toast.message && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ message: '', type: 'success' })}
        />
      )}

      {/* Header */}
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <div>
          <h1 className="text-[1.75rem] font-extrabold text-[#0f172a]">Reservas</h1>
          <p className="text-sm text-[#64748b] mt-[0.1rem]">
            Inventario de artículos reservados y apartados, control de abonos y emisión de recibos
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex bg-(--bg-muted) rounded-full p-0.75 gap-0.5 border border-(--border-light)">
            <button
              className={
                viewMode === 'table'
                  ? 'inline-flex items-center justify-center w-8 h-7 rounded-full border-none cursor-pointer bg-(--bg-surface) text-(--text-primary) shadow-(--shadow-xs)'
                  : 'inline-flex items-center justify-center w-8 h-7 rounded-full border-none cursor-pointer bg-transparent text-(--text-muted) hover:text-(--text-secondary)'
              }
              onClick={() => setViewMode('table')}
              title="Vista de tabla"
            >
              <LayoutList size={16} />
            </button>
            <button
              className={
                viewMode === 'cards'
                  ? 'inline-flex items-center justify-center w-8 h-7 rounded-full border-none cursor-pointer bg-(--bg-surface) text-(--text-primary) shadow-(--shadow-xs)'
                  : 'inline-flex items-center justify-center w-8 h-7 rounded-full border-none cursor-pointer bg-transparent text-(--text-muted) hover:text-(--text-secondary)'
              }
              onClick={() => {
                setViewMode('cards');
                setSelectedRowId(null);
              }}
              title="Vista de tarjetas"
            >
              <LayoutGrid size={16} />
            </button>
          </div>

          <button
            className="inline-flex items-center justify-center gap-2 rounded-full border border-transparent cursor-pointer font-semibold py-2 px-5 text-sm bg-(--accent) text-white shadow-md hover:bg-(--accent-hover) transition-all"
            onClick={() => {
              setSelectedApartado(null);
              setIsApartadoModalOpen(true);
            }}
          >
            <Plus size={16} />
            Nueva Prenda
          </button>
        </div>
      </div>

      {/* Search + summary stats card */}
      <div className="bg-(--bg-surface) border border-(--border-light) rounded-2xl shadow-(--shadow-xs) mb-6 py-4 px-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <input
            type="text"
            className="w-full py-[0.55rem] px-4 bg-(--bg-input) border border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) max-w-md"
            placeholder="Buscar por cliente, teléfono, prenda, recibo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          <div className="flex items-center gap-5 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#64748b] font-semibold uppercase tracking-wider">Total Venta:</span>
              <span className="text-lg font-extrabold text-[#0f172a]">{formatCurrency(totalPrecioVenta)}</span>
            </div>
            <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
              <span className="text-xs text-[#64748b] font-semibold uppercase tracking-wider">Total en Abonos:</span>
              <span className="text-lg font-extrabold text-[#059669]">{formatCurrency(totalAbonado)}</span>
            </div>
            <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
              <span className="text-xs text-[#64748b] font-semibold uppercase tracking-wider">Saldo por Cobrar:</span>
              <span className="text-lg font-extrabold text-[#e11d48]">{formatCurrency(totalSaldoPendiente)}</span>
            </div>
          </div>
        </div>

        {/* Status filter tabs */}
        <div className="flex items-center gap-1 bg-(--bg-muted) rounded-full p-1 self-start flex-wrap">
          <button className={tabClass(statusFilter === 'activas')} onClick={() => setStatusFilter('activas')}>
            Activas <span className="bg-white/20 rounded-full px-1.5 py-0 text-[0.7rem]">{countActivas}</span>
          </button>
          <button className={tabClass(statusFilter === 'pagadas')} onClick={() => setStatusFilter('pagadas')}>
            Pagadas <span className="bg-white/20 rounded-full px-1.5 py-0 text-[0.7rem]">{countPagadas}</span>
          </button>
          <button className={tabClass(statusFilter === 'vencidas')} onClick={() => setStatusFilter('vencidas')}>
            Vencidas <span className="bg-white/20 rounded-full px-1.5 py-0 text-[0.7rem]">{countVencidas}</span>
          </button>
          <button className={tabClass(statusFilter === 'canceladas')} onClick={() => setStatusFilter('canceladas')}>
            Canceladas <span className="bg-white/20 rounded-full px-1.5 py-0 text-[0.7rem]">{countCanceladas}</span>
          </button>
          <button className={tabClass(statusFilter === 'todas')} onClick={() => setStatusFilter('todas')}>
            Todas <span className="bg-white/20 rounded-full px-1.5 py-0 text-[0.7rem]">{apartados.length}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div>
        {loading ? (
            <div className="py-20 text-center text-(--text-muted) flex flex-col items-center justify-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-[#059669]" />
              <span className="text-xs">Cargando inventario de prendas...</span>
            </div>
          ) : viewMode === 'table' ? (
            /* TABLE VIEW */
            <div className="bg-(--bg-surface) border border-(--border-light) rounded-2xl overflow-hidden shadow-(--shadow-xs)">
              <div className="overflow-x-auto table-scroll-wrapper">
                <table className="w-full text-left text-sm [border-collapse:collapse]">
                  <thead>
                    <tr className="bg-(--bg-muted)">
                      <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-3 px-4 border-b border-(--border-light) whitespace-nowrap">
                        Recibo / ID
                      </th>
                      <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-3 px-4 border-b border-(--border-light) whitespace-nowrap">
                        Fecha / Vence
                      </th>
                      <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-3 px-4 border-b border-(--border-light) whitespace-nowrap">
                        Cliente / Teléfono
                      </th>
                      <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-3 px-4 border-b border-(--border-light)">
                        Prenda
                      </th>
                      <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-3 px-4 border-b border-(--border-light) whitespace-nowrap text-right">
                        Precio Venta
                      </th>
                      <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-3 px-4 border-b border-(--border-light) whitespace-nowrap text-right">
                        Abono
                      </th>
                      <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-3 px-4 border-b border-(--border-light) whitespace-nowrap text-right">
                        Saldo Pendiente
                      </th>
                      <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-3 px-4 border-b border-(--border-light) whitespace-nowrap text-center">
                        Estado
                      </th>
                      <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-3 px-4 border-b border-(--border-light) whitespace-nowrap text-right pr-5">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredApartados.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="text-center py-14 px-8 text-(--text-muted)">
                          No se encontraron prendas registradas.
                        </td>
                      </tr>
                    ) : (
                      filteredApartados.map((item) => {
                        const inactive = isInactive(item);
                        const precio = parseFloat(item.precioVenta) || 0;
                        const abono = parseFloat(item.abono) || 0;
                        const saldoAnt = item.saldoAnterior !== undefined ? parseFloat(item.saldoAnterior) : precio;
                        const saldoAct = item.saldoActual !== undefined ? parseFloat(item.saldoActual) : Math.max(0, saldoAnt - abono);
                        const totalAbonadoPrenda = Math.max(0, precio - (item.estado === 'Pagado' ? 0 : saldoAct));

                        return (
                          <tr
                            key={item.idApartado}
                            onClick={() => { setApartadoForDetail(item); setIsDetailModalOpen(true); }}
                            className={`cursor-pointer transition-colors border-b border-(--border-light) last:border-b-0 ${
                              inactive
                                ? 'opacity-60 bg-(--bg-muted)'
                                : 'hover:bg-slate-50/80'
                            }`}
                          >
                            {/* Recibo / ID */}
                            <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-[#0f172a] text-xs">#{item.idApartado}</span>
                                {item.idOriginal && (
                                  <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[0.65rem] font-bold bg-blue-50 text-blue-700 border border-blue-200" title={`Vinculado a Reserva Original #${item.idOriginal}`}>
                                    Orig: #{item.idOriginal}
                                  </span>
                                )}
                              </div>
                              {item.numeroRecibo && (
                                <div className="text-[0.68rem] font-medium text-slate-500 font-mono mt-0.5">
                                  {item.numeroRecibo}
                                </div>
                              )}
                            </td>

                            {/* Fecha / Vence */}
                            <td className="py-3.5 px-4 text-(--text-secondary) align-middle text-xs whitespace-nowrap">
                              <div className="font-medium text-slate-800">{formatDate(item.fechaApartado)}</div>
                              {item.fechaVencimientoReserva && (
                                <div className="text-[0.68rem] text-amber-600 flex items-center gap-1 mt-0.5">
                                  <Clock size={10} /> {formatDate(item.fechaVencimientoReserva)}
                                </div>
                              )}
                            </td>

                            {/* Cliente / Teléfono */}
                            <td className="py-3.5 px-4 text-(--text-secondary) align-middle">
                              <div className="font-bold text-slate-900 text-xs">{item.nombreCliente || 'Sin cliente'}</div>
                              {item.telefonoCliente ? (
                                <div className="text-[0.7rem] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                                  <Phone size={10} /> {item.telefonoCliente}
                                </div>
                              ) : (
                                <div className="text-[0.7rem] text-slate-400">Sin teléfono</div>
                              )}
                            </td>

                            {/* Descripción Prenda */}
                            <td className={`py-3.5 px-4 align-middle font-medium text-slate-800 text-xs max-w-xs ${inactive ? 'line-through' : ''}`}>
                              <div className="line-clamp-2 leading-snug">{item.descripcionProducto}</div>
                              {item.marca && (
                                <div className="text-[0.68rem] text-slate-400">Marca: {item.marca}</div>
                              )}
                            </td>

                            {/* Precio Venta */}
                            <td className="py-3.5 px-4 align-middle font-semibold text-slate-800 text-xs text-right whitespace-nowrap">
                              {formatCurrency(precio)}
                            </td>

                            {/* Abono */}
                            <td className={`py-3.5 px-4 align-middle text-xs text-right whitespace-nowrap ${abono > 0 || totalAbonadoPrenda > 0 ? 'font-bold text-[#059669]' : 'text-slate-400 font-medium'}`}>
                              <div>{abono > 0 ? `+${formatCurrency(abono)}` : formatCurrency(0)}</div>
                              {item.idOriginal && totalAbonadoPrenda > abono && (
                                <div className="text-[0.65rem] text-slate-400 font-normal mt-0.5" title={`Total acumulado abonado a la prenda: ${formatCurrency(totalAbonadoPrenda)}`}>
                                  Tot: {formatCurrency(totalAbonadoPrenda)}
                                </div>
                              )}
                            </td>

                            {/* Saldo Actual Pendiente */}
                            <td className="py-3.5 px-4 align-middle font-extrabold text-[#e11d48] text-xs text-right whitespace-nowrap">
                              {formatCurrency(saldoAct)}
                            </td>

                            {/* Estado */}
                            <td className="py-3.5 px-4 align-middle text-center whitespace-nowrap">
                              {getStatusBadge(item.estado)}
                            </td>

                            {/* Acciones */}
                            <td className="py-3.5 px-4 align-middle text-right pr-5" onClick={(e) => e.stopPropagation()}>
                              <div className="inline-flex items-center gap-1.5">
                                {/* Ver Detalle */}
                                <ActionBtn
                                  variant="view"
                                  tip="Ver detalle de prenda"
                                  onClick={() => {
                                    setApartadoForDetail(item);
                                    setIsDetailModalOpen(true);
                                  }}
                                >
                                  <Eye size={17} />
                                </ActionBtn>

                                {/* Abonar */}
                                {!inactive && item.estado !== 'Pagado' && item.estado !== 'Abonado' && (
                                  <ActionBtn
                                    variant="special"
                                    tip="Registrar abono"
                                    onClick={() => {
                                      setApartadoForAbono(item);
                                      setIsAbonoModalOpen(true);
                                    }}
                                  >
                                    <DollarSign size={17} />
                                  </ActionBtn>
                                )}

                                {/* Recibo */}
                                <ActionBtn
                                  variant="print"
                                  tip="Ver / Imprimir Recibo"
                                  onClick={() => {
                                    setApartadoForRecibo(item);
                                    setIsReciboModalOpen(true);
                                  }}
                                >
                                  <Printer size={17} />
                                </ActionBtn>

                                {/* Descargar Word */}
                                <ActionBtn
                                  variant="doc"
                                  tip="Descargar Word (.docx)"
                                  onClick={() => handleDownloadWordDoc(item)}
                                >
                                  <FileDown size={17} />
                                </ActionBtn>

                                {/* Editar (disponible incluso si está Cancelado) */}
                                <ActionBtn
                                  variant="edit"
                                  tip="Editar prenda"
                                  onClick={() => {
                                    setSelectedApartado(item);
                                    setIsApartadoModalOpen(true);
                                  }}
                                >
                                  <Pencil size={16} />
                                </ActionBtn>

                                {/* Cancelar */}
                                {!inactive && (
                                  <ActionBtn
                                    variant="danger"
                                    tip="Cancelar / Desactivar"
                                    onClick={() => setConfirmDelete({ isOpen: true, id: item.idApartado })}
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
            </div>
          ) : (
            /* CARDS VIEW */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredApartados.map((item) => {
                const inactive = isInactive(item);
                const precio = parseFloat(item.precioVenta) || 0;
                const abono = parseFloat(item.abono) || 0;
                const saldoAct = item.saldoActual !== undefined ? parseFloat(item.saldoActual) : Math.max(0, precio - abono);
                const totalAbonadoPrenda = Math.max(0, precio - (item.estado === 'Pagado' ? 0 : saldoAct));

                return (
                  <div
                    key={item.idApartado}
                    onClick={() => {
                      setApartadoForDetail(item);
                      setIsDetailModalOpen(true);
                    }}
                    className="cursor-pointer bg-(--bg-surface) border border-(--border-light) rounded-2xl p-5 shadow-(--shadow-xs) flex flex-col justify-between space-y-4 hover:shadow-md transition"
                  >
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-(--border-light)">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-[#0f172a] text-xs">
                            Recibo #{item.numeroRecibo || item.idApartado}
                          </span>
                          {item.idOriginal && (
                            <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[0.65rem] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              Orig: #{item.idOriginal}
                            </span>
                          )}
                        </div>
                        {getStatusBadge(item.estado)}
                      </div>

                      <div className="pt-3 space-y-2">
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm">{item.descripcionProducto}</h3>
                          {item.marca && <div className="text-xs text-slate-400">Marca: {item.marca}</div>}
                        </div>

                        <div className="text-xs text-(--text-secondary) space-y-1 pt-1">
                          <div className="flex items-center gap-1.5">
                            <User size={13} className="text-slate-400" />
                            <span className="font-medium">{item.nombreCliente}</span>
                          </div>
                          {item.telefonoCliente && (
                            <div className="flex items-center gap-1.5">
                              <Phone size={13} className="text-slate-400" />
                              <span>{item.telefonoCliente}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 text-amber-600">
                            <Clock size={13} />
                            <span>Vence: {formatDate(item.fechaVencimientoReserva)}</span>
                          </div>
                        </div>

                        {/* Financial summary card */}
                        <div className="mt-3 p-3 bg-(--bg-muted) rounded-xl space-y-1.5 text-xs">
                          <div className="flex justify-between">
                            <span className="text-(--text-muted)">Precio Venta:</span>
                            <span className="font-semibold text-slate-800">{formatCurrency(precio)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-(--text-muted)">Abono:</span>
                            <span className={abono > 0 ? "font-bold text-[#059669]" : "font-medium text-slate-400"}>
                              {abono > 0 ? `+${formatCurrency(abono)}` : formatCurrency(0)}
                              {item.idOriginal && totalAbonadoPrenda > abono && (
                                <span className="text-[0.68rem] text-slate-400 font-normal ml-1">
                                  (Tot: {formatCurrency(totalAbonadoPrenda)})
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="flex justify-between pt-1 border-t border-(--border-light) font-bold">
                            <span className="text-slate-800">Saldo Pendiente:</span>
                            <span className="text-[#e11d48]">{formatCurrency(saldoAct)}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="pt-3 border-t border-(--border-light) flex items-center justify-between gap-1.5 flex-wrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => {
                          setApartadoForDetail(item);
                          setIsDetailModalOpen(true);
                        }}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-full transition cursor-pointer"
                        title="Ver Detalle"
                      >
                        <Eye size={15} />
                      </button>

                      <button
                        onClick={() => {
                          setApartadoForRecibo(item);
                          setIsReciboModalOpen(true);
                        }}
                        className="py-1.5 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full text-xs font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Printer size={13} /> Recibo
                      </button>

                      {!inactive && item.estado !== 'Pagado' && item.estado !== 'Abonado' && (
                        <button
                          onClick={() => {
                            setApartadoForAbono(item);
                            setIsAbonoModalOpen(true);
                          }}
                          className="py-1.5 px-2.5 bg-[#ecfdf5] hover:bg-[#d1fae5] text-[#059669] rounded-full text-xs font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <DollarSign size={13} /> Abonar
                        </button>
                      )}

                      <button
                        onClick={() => handleDownloadWordDoc(item)}
                        className="p-1.5 text-[#2563eb] hover:bg-[#eff6ff] rounded-full transition cursor-pointer"
                        title="Descargar Word"
                      >
                        <FileDown size={15} />
                      </button>

                      {/* Editar (disponible incluso si está Cancelado) */}
                      <button
                        onClick={() => {
                          setSelectedApartado(item);
                          setIsApartadoModalOpen(true);
                        }}
                        className="p-1.5 text-(--text-muted) hover:text-(--accent) rounded-full transition cursor-pointer"
                        title="Editar"
                      >
                        <Pencil size={15} />
                      </button>

                      {!inactive && (
                        <button
                          onClick={() => setConfirmDelete({ isOpen: true, id: item.idApartado })}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-full transition cursor-pointer"
                          title="Cancelar Prenda"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
      </div>

      {/* Modal: Apartado Create / Edit */}
      <ApartadoModal
        isOpen={isApartadoModalOpen}
        onClose={() => {
          setIsApartadoModalOpen(false);
          setSelectedApartado(null);
        }}
        onSave={handleSaveApartado}
        apartado={selectedApartado}
        clients={clients}
        employees={employees}
      />

      {/* Modal: Registrar Abono */}
      <AbonoModal
        isOpen={isAbonoModalOpen}
        onClose={() => {
          setIsAbonoModalOpen(false);
          setApartadoForAbono(null);
        }}
        onSave={handleSaveAbono}
        apartado={apartadoForAbono}
      />

      {/* Modal: Vista e Impresión de Recibo */}
      <ReciboApartadoModal
        isOpen={isReciboModalOpen}
        onClose={() => {
          setIsReciboModalOpen(false);
          setApartadoForRecibo(null);
        }}
        apartado={apartadoForRecibo}
      />

      {/* Modal: Detalle de Prenda / Apartado */}
      <ApartadoDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setApartadoForDetail(null);
        }}
        apartado={apartadoForDetail}
        onEdit={(item) => {
          setSelectedApartado(item);
          setIsApartadoModalOpen(true);
        }}
        onAbonar={(item) => {
          setApartadoForAbono(item);
          setIsAbonoModalOpen(true);
        }}
        onPrintRecibo={(item) => {
          setApartadoForRecibo(item);
          setIsReciboModalOpen(true);
        }}
        onDownloadWord={(item) => {
          handleDownloadWordDoc(item);
        }}
        onCancel={(item) => {
          setConfirmDelete({ isOpen: true, id: item.idApartado });
        }}
      />

      {/* Modal: Confirmación de Cancelación */}
      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        title="Cancelar Prenda"
        message="¿Está seguro de que desea cancelar esta reserva de prenda? Esta acción cambiará el estado a Cancelado."
        confirmText="Sí, cancelar prenda"
        cancelText="No, conservar"
        onConfirm={handleDeleteApartado}
        onCancel={() => setConfirmDelete({ isOpen: false, id: null })}
      />
    </div>
  );
};
