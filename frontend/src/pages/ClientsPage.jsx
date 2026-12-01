import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { clientService } from '../services/clientService';
import { Pagination } from '../components/ui/Pagination';
import { ClientModal } from '../components/modals/ClientModal';
import { DepuracionModal } from '../components/modals/DepuracionModal';
import { Toast } from '../components/ui/Toast';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ActionBtn } from '../components/ui/ActionBtn';

import {
  Eye, Pencil, BookOpen, Trash2,
  LayoutList, LayoutGrid, Phone, CreditCard,
  RotateCcw, ShieldAlert, UserX, CalendarClock, ArrowUpRight
} from 'lucide-react';

const cardHover = { type: "spring", damping: 10, stiffness: 100 };

export const ClientsPage = () => {
  const [clients, setClients] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('activos'); // 'activos' | 'inactivos' | 'lista-negra' | 'todos'
  const [viewMode, setViewMode] = useState('table');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);

  // Pagination states
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [paginationInfo, setPaginationInfo] = useState({
    total: 0,
    page: 1,
    limit: 25,
    totalPages: 1,
    startRange: 0,
    endRange: 0
  });
  const [counts, setCounts] = useState({
    activos: 0,
    inactivos: 0,
    listaNegra: 0,
    activeListaNegra: 0,
    todos: 0
  });
  const [loadingClients, setLoadingClients] = useState(false);

  // Depuración modal
  const [isDepuracionModalOpen, setIsDepuracionModalOpen] = useState(false);
  const [depuracionClients, setDepuracionClients] = useState([]);

  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, id: null });

  const navigate = useNavigate();

  // Debounce search term by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const isInitialFilterRender = useRef(true);
  useEffect(() => {
    if (isInitialFilterRender.current) {
      isInitialFilterRender.current = false;
      return;
    }
    setPage(1);
  }, [debouncedSearch, statusFilter]);

  const loadClients = async (targetPage = page, targetLimit = limit) => {
    setLoadingClients(true);
    try {
      const res = await clientService.getPaginated({
        page: targetPage,
        limit: targetLimit,
        search: debouncedSearch,
        status: statusFilter
      });
      const dataList = Array.isArray(res.data) ? res.data : [];
      setClients(dataList);
      if (res.pagination) {
        setPaginationInfo(res.pagination);
      }
      if (res.counts) {
        setCounts(res.counts);
      }
    } catch (e) {
      setToast({ message: 'Error al cargar clientes: ' + e.message, type: 'error' });
    } finally {
      setLoadingClients(false);
    }
  };

  useEffect(() => {
    loadClients(page, limit);
  }, [page, limit, debouncedSearch, statusFilter]);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= paginationInfo.totalPages) {
      setPage(newPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePageSizeChange = (newSize) => {
    setLimit(newSize);
    setPage(1);
  };

  const handleOpenDepuracion = async () => {
    try {
      const all = await clientService.getAll();
      setDepuracionClients(all);
    } catch (_) {
      setDepuracionClients(clients);
    }
    setIsDepuracionModalOpen(true);
  };


  const handleDepuracionSuccess = (res) => {
    setToast({
      message: res.message || `Depuración exitosa: ${res.deactivatedCount} cliente(s) desactivado(s).`,
      type: 'success'
    });
    loadClients(page, limit);
  };

  const handleSaveClient = async (formData) => {
    try {
      const idCliente = formData instanceof FormData ? formData.get('idCliente') : formData.idCliente;
      if (idCliente) {
        await clientService.update(idCliente, formData);
        setToast({ message: 'Cliente actualizado correctamente.', type: 'success' });
      } else {
        await clientService.create(formData);
        setToast({ message: 'Cliente registrado correctamente.', type: 'success' });
      }
      setIsModalOpen(false);
      setSelectedClient(null);
      loadClients(page, limit);
    } catch (e) {
      setToast({ message: e.message || 'Error al guardar cliente.', type: 'error' });
    }
  };

  const handleDeleteClient = async (idCliente) => {
    try {
      await clientService.delete(idCliente);
      setToast({ message: 'Cliente desactivado correctamente.', type: 'success' });
      loadClients(page, limit);
    } catch (e) {
      setToast({ message: e.message, type: 'error' });
    }
  };

  const handleReactivateClient = async (idCliente) => {
    try {
      await clientService.reactivate(idCliente);
      setToast({ message: 'Cliente reactivado correctamente.', type: 'success' });
      loadClients(page, limit);
    } catch (e) {
      setToast({ message: e.message || 'Error al reactivar cliente.', type: 'error' });
    }
  };

  const getInitials = (name = '') =>
    name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();

  const avatarColors = ['#059669', '#2563eb', '#7c3aed', '#d97706', '#e11d48'];
  const getAvatarColor = (id) => avatarColors[id % avatarColors.length];

  // ── Row action buttons ──────────────────────────────────────────
  const RowActions = ({ c }) => {
    const isInactive = c.activo === false || c.estado === 'Inactivo';

    return (
      <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
        <ActionBtn
          variant="view"
          tip="Ver contratos y detalles"
          onClick={(e) => { e.stopPropagation(); navigate(`/clientes/${c.idCliente}/contratos`); }}
        >
          <Eye size={17} />
        </ActionBtn>

        <ActionBtn
          variant="edit"
          tip="Editar cliente"
          onClick={(e) => { e.stopPropagation(); setSelectedClient(c); setIsModalOpen(true); }}
        >
          <Pencil size={16} />
        </ActionBtn>

        {isInactive ? (
          <ActionBtn
            variant="restore"
            tip="Reactivar cliente"
            onClick={(e) => { e.stopPropagation(); handleReactivateClient(c.idCliente); }}
          >
            <RotateCcw size={16} />
          </ActionBtn>
        ) : (
          <ActionBtn
            variant="danger"
            tip="Desactivar cliente"
            onClick={(e) => { e.stopPropagation(); setConfirmDelete({ isOpen: true, id: c.idCliente }); }}
          >
            <Trash2 size={16} />
          </ActionBtn>
        )}
      </div>
    );
  };

  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <div>
          <h1 className="text-[1.75rem] font-extrabold text-[#0f172a]">Clientes</h1>
          <p className="text-sm text-[#64748b] mt-[0.1rem]">
            Directorio de clientes y consulta de expedientes
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex bg-(--bg-muted) rounded-full p-0.75 gap-0.5 border border-(--border-light)">
            <button className={`inline-flex items-center justify-center w-8 h-7 rounded-full border-none cursor-pointer transition-all duration-150 ease-in-out ${viewMode === 'table' ? 'bg-(--bg-surface) text-(--text-primary) shadow-(--shadow-xs)' : 'bg-transparent text-(--text-muted) hover:text-(--text-secondary)'}`} onClick={() => setViewMode('table')} title="Vista de tabla"><LayoutList size={16} /></button>
            <button className={`inline-flex items-center justify-center w-8 h-7 rounded-full border-none cursor-pointer transition-all duration-150 ease-in-out ${viewMode === 'cards' ? 'bg-(--bg-surface) text-(--text-primary) shadow-(--shadow-xs)' : 'bg-transparent text-(--text-muted) hover:text-(--text-secondary)'}`} onClick={() => setViewMode('cards')} title="Vista de tarjetas"><LayoutGrid size={16} /></button>
          </div>

          {/* Botón de Depuración de Lista Negra (solo visible en la pestaña Lista Negra) */}
          {statusFilter === 'lista-negra' && (
            <button
              type="button"
              onClick={handleOpenDepuracion}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-300 cursor-pointer transition-all duration-180 ease-in-out [font-family:var(--font-sans)] font-semibold py-[0.6rem] px-4 text-xs bg-rose-50 text-rose-700 hover:bg-rose-100 shadow-xs hover:-translate-y-px active:translate-y-0"
              title="Desactivar masivamente a los clientes que están en lista negra"
            >
              <UserX size={15} className="text-rose-600" />
              <span>Depurar Lista Negra</span>
              {counts.activeListaNegra > 0 && (
                <span className="bg-rose-600 text-white text-[0.65rem] font-extrabold px-1.5 py-0.2 rounded-full">
                  {counts.activeListaNegra}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/reportes?tab=vencimientos')}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-200/90 cursor-pointer transition-all duration-180 ease-in-out whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.58rem] px-4 text-xs bg-amber-50/90 text-amber-800 hover:bg-amber-100 hover:border-amber-300 shadow-xs"
            title="Ir al reporte de contratos próximos a vencer"
          >
            <CalendarClock size={15} className="text-amber-600 shrink-0" />
            <span>Próximos Vencimientos</span>
            <ArrowUpRight size={13} className="text-amber-600/80 shrink-0" />
          </button>

          <button
            className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-[0.6rem] px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]"
            onClick={() => { setSelectedClient(null); setIsModalOpen(true); }}
          >
            Nuevo Cliente
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        {/* Status Tabs */}
        <div className="inline-flex bg-(--bg-muted) p-1 rounded-full border border-(--border-light) shrink-0 flex-wrap gap-1">
          <button
            type="button"
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${statusFilter === 'activos' ? 'bg-(--bg-surface) text-(--accent) shadow-(--shadow-xs)' : 'text-(--text-muted) hover:text-(--text-secondary)'}`}
            onClick={() => setStatusFilter('activos')}
          >
            Activos ({counts.activos})
          </button>
          <button
            type="button"
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${statusFilter === 'inactivos' ? 'bg-(--bg-surface) text-slate-700 shadow-(--shadow-xs)' : 'text-(--text-muted) hover:text-(--text-secondary)'}`}
            onClick={() => setStatusFilter('inactivos')}
          >
            Inactivos ({counts.inactivos})
          </button>
          <button
            type="button"
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${statusFilter === 'lista-negra' ? 'bg-rose-600 text-white shadow-xs' : 'text-(--text-muted) hover:text-(--text-secondary)'}`}
            onClick={() => setStatusFilter('lista-negra')}
          >
            <ShieldAlert size={12} className={statusFilter === 'lista-negra' ? 'text-white' : 'text-rose-500'} />
            Lista Negra ({counts.listaNegra})
          </button>
          <button
            type="button"
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${statusFilter === 'todos' ? 'bg-(--bg-surface) text-(--text-primary) shadow-(--shadow-xs)' : 'text-(--text-muted) hover:text-(--text-secondary)'}`}
            onClick={() => setStatusFilter('todos')}
          >
            Todos ({counts.todos})
          </button>
        </div>

        {/* Search */}
        <div className="flex-1 max-w-md flex items-center justify-end gap-3">
          <input
            type="text"
            className="w-full py-[0.55rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 [font-family:var(--font-sans)] focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
            placeholder="Buscar por Nombre, DUI, NIT o Teléfono..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <span className="text-[0.75rem] text-[#94a3b8] whitespace-nowrap">
            {paginationInfo.total} resultado(s)
          </span>
        </div>
      </div>

      {/* ── TABLE VIEW ── */}
      {viewMode === 'table' && (
        <div className="flex flex-col min-w-0">
          <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) overflow-x-auto shadow-(--shadow-xs) table-scroll-wrapper">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-(--bg-muted)">
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Nombre Completo</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">DUI</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">NIT</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Teléfono</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Correo</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap text-right pr-6">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {clients.length === 0 ? (
                  <tr><td colSpan="6" className="text-center py-16 px-8 text-(--text-muted)"><p className="text-[0.9rem] text-(--text-muted) mt-[0.35rem]">No se encontraron clientes registrados.</p></td></tr>
                ) : (
                  clients.map((c) => {
                    const isInactive = c.activo === false || c.estado === 'Inactivo';

                    return (
                      <tr 
                        key={c.idCliente} 
                        onClick={() => navigate(`/clientes/${c.idCliente}/contratos`)}
                        className={`cursor-pointer transition-[background] duration-100 ease-in-out last:[&>td]:border-b-0 ${
                          isInactive 
                            ? 'opacity-75 bg-slate-50/70 border-dashed hover:bg-slate-100' 
                            : 'hover:bg-(--bg-muted)'
                        }`}
                      >
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">
                          <div className="flex items-center gap-[0.6rem]">
                            <div 
                              className={`w-7.5 h-7.5 rounded-full flex items-center justify-center text-[0.7rem] font-bold shrink-0 text-white ${isInactive ? 'grayscale' : ''}`}
                              style={{ background: isInactive ? '#94a3b8' : getAvatarColor(c.idCliente) }}
                            >
                              {getInitials(c.nombreCliente)}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`font-semibold whitespace-nowrap transition-colors ${isInactive ? 'text-slate-500 line-through' : 'text-[#0f172a] hover:text-(--accent)'}`}>
                                {c.nombreCliente}
                              </span>
                              {c.listaNegra && (
                                <span 
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.65rem] font-extrabold bg-rose-100 text-rose-700 border border-rose-300 uppercase tracking-wider shadow-xs"
                                  title={c.motivoListaNegra ? `Motivo: ${c.motivoListaNegra}` : 'Cliente en Lista Negra - No Atender'}
                                >
                                  <ShieldAlert size={11} className="text-rose-600" />
                                  No Atender
                                </span>
                              )}
                              {isInactive && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[0.65rem] font-bold bg-slate-200 text-slate-700 uppercase tracking-wider">
                                  Inactivo
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle whitespace-nowrap">
                          {c.duiCliente || '—'}
                        </td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle whitespace-nowrap">
                          {isInactive ? (
                            <span className="text-slate-400 italic text-xs">Archivado</span>
                          ) : (
                            c.nitCliente || '—'
                          )}
                        </td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle whitespace-nowrap">
                          {isInactive ? (
                            <span className="text-slate-400 italic text-xs">No disponible</span>
                          ) : (
                            c.telefonoCliente || '—'
                          )}
                        </td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle whitespace-nowrap">
                          {isInactive ? (
                            <span className="text-slate-400 italic text-xs">No disponible</span>
                          ) : c.emailCliente ? (
                            <a
                              href={`mailto:${c.emailCliente}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-(--accent) hover:underline text-sm"
                            >
                              {c.emailCliente}
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle text-right pr-6" onClick={(e) => e.stopPropagation()}>
                          <RowActions c={c} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={page}
            totalPages={paginationInfo.totalPages}
            totalItems={paginationInfo.total}
            startRange={paginationInfo.startRange}
            endRange={paginationInfo.endRange}
            pageSize={limit}
            pageSizeOptions={[25, 50, 100]}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            isLoading={loadingClients}
            itemLabel="clientes"
          />
        </div>
      )}

      {/* ── CARDS VIEW ── */}
      {viewMode === 'cards' && (
        <div className="flex flex-col min-w-0">
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(285px,1fr))] max-[640px]:grid-cols-1">
            {clients.length === 0 && (
              <div className="text-center text-(--text-muted) col-span-full p-12">
                <p className="text-[0.9rem] text-(--text-muted) mt-[0.35rem]">No se encontraron clientes registrados.</p>
              </div>
            )}

            {clients.map((c) => {
              const isInactive = c.activo === false || c.estado === 'Inactivo';

              return (
                <motion.div
                  key={c.idCliente}
                  whileHover={{ y: -4 }}
                  transition={cardHover}
                  onClick={() => navigate(`/clientes/${c.idCliente}/contratos`)}
                  className={`rounded-(--r-2xl) p-5 flex flex-col gap-3 shadow-(--shadow-xs) transition-[box-shadow,border-color] duration-200 ease-in-out cursor-pointer hover:shadow-(--shadow-md) ${
                    c.listaNegra
                      ? 'bg-rose-50/30 border-2 border-rose-300'
                      : isInactive
                      ? 'bg-slate-50/80 border border-slate-300 border-dashed opacity-80'
                      : 'bg-(--bg-surface) border border-(--border-light) hover:border-[#cbd5e1]'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-center gap-[0.7rem]">
                      <div 
                        className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-[0.85rem] font-bold text-white ${isInactive ? 'grayscale' : ''}`} 
                        style={{ background: isInactive ? '#94a3b8' : getAvatarColor(c.idCliente) }}
                      >
                        {getInitials(c.nombreCliente)}
                      </div>
                      <div>
                        <div className="text-[0.7rem] font-bold text-(--text-muted) uppercase tracking-wider">Cliente #{c.idCliente}</div>
                        <div className={`text-[0.95rem] font-bold leading-[1.3] mt-[0.1rem] transition-colors ${isInactive ? 'text-slate-500 line-through' : 'text-(--text-primary) hover:text-(--accent)'}`}>
                          {c.nombreCliente}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {c.listaNegra && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[0.62rem] font-extrabold bg-rose-100 text-rose-700 border border-rose-300 uppercase tracking-wider">
                          <ShieldAlert size={10} className="text-rose-600" /> No Atender
                        </span>
                      )}
                      {isInactive && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[0.65rem] font-bold bg-slate-200 text-slate-700 uppercase tracking-wider">
                          Inactivo
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-[0.35rem] text-[0.8rem] border-t border-(--border-light) pt-[0.7rem]">
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-[0.3rem] font-medium text-(--text-muted)"><CreditCard size={12} /> DUI</span>
                      <span className="font-semibold text-(--text-primary)">{c.duiCliente}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-[0.3rem] font-medium text-(--text-muted)"><Phone size={12} /> Tel</span>
                      {isInactive ? (
                        <span className="text-slate-400 italic text-xs">No disponible</span>
                      ) : (
                        <span className="font-semibold text-(--text-primary)">{c.telefonoCliente}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2 mt-auto pt-[0.6rem] border-t border-(--border-light) items-center" onClick={e => e.stopPropagation()}>
                    <ActionBtn
                      variant="edit"
                      tip="Editar cliente"
                      onClick={() => { setSelectedClient(c); setIsModalOpen(true); }}
                      className="flex-1 rounded-full py-[0.4rem] px-[0.9rem] text-[0.8rem] gap-[0.35rem] w-auto h-auto"
                    >
                      <Pencil size={13} /> Editar
                    </ActionBtn>
                    <ActionBtn
                      variant="view"
                      tip="Ver contratos y detalles"
                      onClick={() => navigate(`/clientes/${c.idCliente}/contratos`)}
                      className="flex-1 rounded-full py-[0.4rem] px-[0.9rem] text-[0.8rem] gap-[0.35rem] w-auto h-auto"
                    >
                      <Eye size={13} /> Contratos
                    </ActionBtn>
                    {isInactive ? (
                      <ActionBtn
                        variant="restore"
                        tip="Reactivar cliente"
                        onClick={() => handleReactivateClient(c.idCliente)}
                      >
                        <RotateCcw size={14} />
                      </ActionBtn>
                    ) : (
                      <ActionBtn
                        variant="danger"
                        tip="Desactivar cliente"
                        onClick={() => setConfirmDelete({ isOpen: true, id: c.idCliente })}
                      >
                        <Trash2 size={14} />
                      </ActionBtn>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>

          <Pagination
            currentPage={page}
            totalPages={paginationInfo.totalPages}
            totalItems={paginationInfo.total}
            startRange={paginationInfo.startRange}
            endRange={paginationInfo.endRange}
            pageSize={limit}
            pageSizeOptions={[25, 50, 100]}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            isLoading={loadingClients}
            itemLabel="clientes"
          />
        </div>
      )}

      <ClientModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setSelectedClient(null); }}
        client={selectedClient}
        onSave={handleSaveClient}
      />

      <DepuracionModal
        isOpen={isDepuracionModalOpen}
        onClose={() => setIsDepuracionModalOpen(false)}
        clients={depuracionClients}
        onSuccess={handleDepuracionSuccess}
      />

      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ isOpen: false, id: null })}
        onConfirm={() => handleDeleteClient(confirmDelete.id)}
        title="Desactivar Cliente"
        message="¿Está seguro de que desea desactivar este cliente? El expediente no será eliminado y quedará registrado como inactivo."
        danger={true}
      />

      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'success' })} />
    </div>
  );
};
