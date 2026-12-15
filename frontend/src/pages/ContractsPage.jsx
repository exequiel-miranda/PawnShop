import React, { useState, useEffect, useRef, useMemo } from 'react';
import { friendlyError } from '../utils/friendlyError';

import { motion } from 'motion/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { contractService, sortContractsWithSearchPriority, getContractCancelar } from '../services/contractService';
import { clientService } from '../services/clientService';
import { employeeService } from '../services/employeeService';
import { configService } from '../services/configService';
import { formatDate } from '../utils/formatDate';
import { formatCurrency } from '../utils/formatCurrency';

import { Badge } from '../components/ui/Badge';
import { Pagination } from '../components/ui/Pagination';
import { DatePicker } from '../components/ui/DatePicker';
import { ContractModal } from '../components/modals/ContractModal';
import { ContractStatusModal } from '../components/modals/ContractStatusModal';
import { ClientModal } from '../components/modals/ClientModal';
import { DocumentPreviewModal } from '../components/modals/DocumentPreviewModal';
import { ContractDetailModal } from '../components/modals/ContractDetailModal';
import { RenewContractModal } from '../components/modals/RenewContractModal';
import { TransferToInventoryModal } from '../components/modals/TransferToInventoryModal';
import { Toast } from '../components/ui/Toast';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ActionBtn } from '../components/ui/ActionBtn';

import {
  Eye, Pencil, Tag, FileText, Trash2,
  ArrowDown, RotateCcw, CalendarClock, ArrowUpRight, RefreshCw,
  Banknote, TrendingUp, AlertTriangle, Wallet, Clock
} from 'lucide-react';

const cardHover = { type: "spring", damping: 10, stiffness: 100 };

export const ContractsPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [contracts, setContracts] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [defaultInterest, setDefaultInterest] = useState(9.4);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [startDate, setStartDate] = useState('2010-01-01');
  const [endDate, setEndDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [statusFilter, setStatusFilter] = useState(() => location.state?.statusFilter || '');
  const [moraMonthsFilter, setMoraMonthsFilter] = useState('3');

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
  const [totalInvestment, setTotalInvestment] = useState(0);
  const [totalRenovar, setTotalRenovar] = useState(0);
  const [totalRecover, setTotalRecover] = useState(0);
  const [totalMora, setTotalMora] = useState(0);
  const [montoMora, setMontoMora] = useState(0);
  const [totalActivos, setTotalActivos] = useState(0);
  const [totalRetraso, setTotalRetraso] = useState(0);
  const [loadingContracts, setLoadingContracts] = useState(false);

  // View mode: 'table' | 'cards'
  const [viewMode, setViewMode] = useState('table');

  // Modals state
  const [isContractModalOpen, setIsContractModalOpen] = useState(false);
  const [selectedContract, setSelectedContract] = useState(null);

  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [contractForStatus, setContractForStatus] = useState(null);

  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [selectedClientForView, setSelectedClientForView] = useState(null);

  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [activeDoc, setActiveDoc] = useState({ type: 'ticket', contract: null });

  // Detail Modal state (replaces side panel)
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [contractForDetail, setContractForDetail] = useState(null);
  const [contractToRenewModal, setContractToRenewModal] = useState(null);
  const [contractForTransfer, setContractForTransfer] = useState(null);
  const [isRenewingContract, setIsRenewingContract] = useState(false);

  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, id: null });
  const [confirmCancel, setConfirmCancel] = useState({ isOpen: false, id: null });
  const [contractCounts, setContractCounts] = useState({
    activos: 0,
    inactivos: 0,
    todos: 0,
    posibleMora: 0
  });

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
  }, [debouncedSearch, startDate, endDate, statusFilter, moraMonthsFilter]);

  const loadContracts = async (targetPage = page, targetLimit = limit) => {
    setLoadingContracts(true);
    try {
      const res = await contractService.getPaginated({
        page: targetPage,
        limit: targetLimit,
        search: debouncedSearch,
        startDate,
        endDate,
        estado: statusFilter,
        moraMeses: statusFilter === 'posible_mora' ? moraMonthsFilter : ''
      });

      const dataList = Array.isArray(res.data) ? res.data : [];
      setContracts(dataList);

      if (res.pagination) {
        setPaginationInfo(res.pagination);
      }
      if (res.counts) {
        setContractCounts(res.counts);
      }
      if (res.summary?.totalInvestment !== undefined) {
        setTotalInvestment(res.summary.totalInvestment);
      }
      if (res.summary?.totalRenovar !== undefined) {
        setTotalRenovar(res.summary.totalRenovar);
      }
      if (res.summary?.totalRecover !== undefined) {
        setTotalRecover(res.summary.totalRecover);
      } else if (res.summary?.totalInvestment !== undefined || res.summary?.totalRenovar !== undefined) {
        setTotalRecover((Number(res.summary?.totalInvestment) || 0) + (Number(res.summary?.totalRenovar) || 0));
      }
      if (res.summary?.totalMora !== undefined) {
        setTotalMora(res.summary.totalMora);
      }
      if (res.summary?.montoMora !== undefined) {
        setMontoMora(res.summary.montoMora);
      }
      if (res.summary?.totalActivos !== undefined) {
        setTotalActivos(res.summary.totalActivos);
      }
      if (res.summary?.totalRetraso !== undefined) {
        setTotalRetraso(res.summary.totalRetraso);
      }
    } catch (e) {
      setToast({ message: 'Error al cargar contratos: ' + e.message, type: 'error' });
    } finally {
      setLoadingContracts(false);
    }
  };

  const sortedContracts = useMemo(() => {
    return sortContractsWithSearchPriority(contracts, debouncedSearch);
  }, [contracts, debouncedSearch]);

  useEffect(() => {
    loadContracts(page, limit);
  }, [page, limit, debouncedSearch, startDate, endDate, statusFilter, moraMonthsFilter]);

  useEffect(() => {
    if (location.state?.statusFilter) {
      setStatusFilter(location.state.statusFilter);
      setPage(1);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate]);

  useEffect(() => {
    if (location.state?.selectedContractId) {
      const found = contracts.find(c => String(c.idContrato) === String(location.state.selectedContractId));
      if (found) {
        setContractForDetail(found);
        setIsDetailModalOpen(true);
      }
      window.history.replaceState({}, document.title);
    }
  }, [location.state, contracts]);

  const loadMetadata = async () => {
    try {
      const [cliList, empList, cfg] = await Promise.all([
        clientService.getAll(),
        employeeService.getAll(),
        configService.getConfig()
      ]);
      setClients(cliList);
      setEmployees((empList || []).filter(e => e && e.estado !== false && e.activo !== false && e.estado !== 'Inactivo'));
      if (cfg && cfg.interesPredeterminado != null) setDefaultInterest(cfg.interesPredeterminado);
    } catch (e) {
      console.warn('Error al cargar metadatos auxiliares:', e);
    }
  };

  useEffect(() => {
    loadMetadata();
  }, []);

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

  const handleSaveContract = async (formData) => {
    if (!formData) {
      loadContracts(page, limit);
      return null;
    }
    try {
      let saved;
      if (formData.idContrato) {
        saved = await contractService.update(formData.idContrato, formData);
        setToast({ message: 'Contrato actualizado exitosamente.', type: 'success' });
        loadContracts(page, limit);
      } else {
        saved = await contractService.create(formData);
        setToast({ message: 'Contrato registrado exitosamente.', type: 'success' });
        setPage(1);
        loadContracts(1, limit);
      }
      if (saved && saved.idContrato) {
        setSelectedContract(saved);
      }
      return saved || true;
    } catch (e) {
      setToast({ message: e.message || 'Error al guardar contrato.', type: 'error' });
      return null;
    }
  };

  const handleSaveStatus = async (idContrato, newStatus) => {
    try {
      await contractService.updateState(idContrato, newStatus);
      setToast({ message: `Estado actualizado a "${newStatus}".`, type: 'success' });
      setIsStatusModalOpen(false);
      loadContracts(page, limit);
    } catch (e) {
      setToast({ message: e.message, type: 'error' });
    }
  };

  const handleDeleteContract = async (idContrato) => {
    try {
      await contractService.delete(idContrato);
      setToast({ message: 'Contrato desactivado correctamente.', type: 'success' });
      loadContracts(page, limit);
    } catch (e) {
      setToast({ message: e.message, type: 'error' });
    }
  };

  const handleReactivateContract = async (idContrato) => {
    try {
      await contractService.update(idContrato, { activo: true, estado: 'Activo' });
      setToast({ message: 'Contrato reactivado correctamente.', type: 'success' });
      loadContracts(page, limit);
    } catch (e) {
      setToast({ message: e.message || 'Error al reactivar contrato.', type: 'error' });
    }
  };

  const [downloadingDoc, setDownloadingDoc] = useState(null);

  const handleOpenClientDetails = async (idCliente) => {
    const cli = clients.find((c) => String(c.idCliente) === String(idCliente));
    if (cli) {
      setSelectedClientForView(cli);
      setIsClientModalOpen(true);
    }
  };

  const handleDownloadWordDoc = async (docType, contract) => {
    if (!contract) return;
    const key = `${contract.idContrato}_${docType}`;
    setDownloadingDoc(key);
    const docLabels = {
      declaracion: 'Declaración Jurada',
      mutuo: 'Contrato de Mutuo',
      dacion: 'Acta de Dación',
      ticket: 'Ticket de Empeño'
    };
    const label = docLabels[docType] || docType;
    setToast({ message: `Generando documento Word (${label})...`, type: 'info' });
    try {
      let cli = clients.find((c) => String(c.idCliente) === String(contract.idCliente));
      if (!cli && contract.idCliente) {
        try {
          cli = await clientService.getById(contract.idCliente);
        } catch (e) {
          console.warn('Could not fetch client:', e);
        }
      }
      const emp = employees.find((e) => String(e.idEmpleado) === String(contract.idEmpleado) || e.alias === contract.idEmpleado);
      await contractService.generateDocument(docType, contract, cli || {}, emp || {});
      setToast({ message: `¡Documento Word "${label}" generado y descargado con éxito!`, type: 'success' });
    } catch (err) {
      console.error('Error al generar documento Word:', err);
      setToast({ message: friendlyError(err, 'Generar documento'), type: 'error' });
    } finally {
      setDownloadingDoc(null);
    }
  };

  const isContractClosed = (contract) => {
    return ['Cancelado', 'Renovado', 'Vendido', 'Liquidado', 'Anulado'].includes(contract?.estado);
  };

  const handleRenewContract = (c) => {
    if (!c) return;
    if (c.activo === false || c.estado === 'Inactivo' || isContractClosed(c)) {
      setToast({ message: 'Este contrato no está disponible para renovación.', type: 'warning' });
      return;
    }
    setContractToRenewModal(c);
  };

  const handleConfirmQuickRenew = async (renewData) => {
    if (!renewData?.contract) return;
    setIsRenewingContract(true);
    try {
      const orig = renewData.contract;
      // eslint-disable-next-line no-unused-vars
      const { _id, __v, idContrato: _ignoredId, ...origClean } = orig;
      const rootId = origClean.idOriginal || orig.idContrato;
      const montoTrans = parseFloat(renewData.montoTransaccion) || 0;
      const tipo = renewData.tipoTransaccion || 'Ninguno';
      const cap = parseFloat(renewData.nuevoCapital) || parseFloat(orig.cantidadPrestada);
      const now = new Date();

      const created = await contractService.renewContract(
        renewData.idContrato,
        tipo,
        montoTrans,
        {
          ...origClean,
          idOriginal: rootId,
          cantidadPrestada: cap,
          estado: 'Activo',
          idEmpleado: renewData.idEmpleado || orig.idEmpleado,
          fechaExpedicion: now.toISOString().slice(0, 10),
          tipoTransaccion: tipo === 'Ninguno' ? '' : tipo,
          montoTransaccion: montoTrans,
          abono: tipo === 'Abono' ? montoTrans : 0,
          sobreprestamo: tipo === 'Sobreprestamo' ? montoTrans : 0,
          notas: `Renovación del contrato ${renewData.idContrato}${montoTrans > 0 ? ` con ${tipo.toLowerCase()} de ${montoTrans.toFixed(2)}` : ''}`
        }
      );

      setToast({
        message: `Contrato ${renewData.idContrato} renovado exitosamente${created?.idContrato ? ` (nuevo ${created.idContrato})` : ''}.`,
        type: 'success'
      });
      setContractToRenewModal(null);
      loadContracts(page, limit);
    } catch (err) {
      setToast({ message: friendlyError(err, 'Renovar contrato'), type: 'error' });
    } finally {
      setIsRenewingContract(false);
    }
  };

  const handleOpenDocument = (docType, contract) => {
    const cli = clients.find((c) => String(c.idCliente) === String(contract.idCliente));
    const emp = employees.find((e) => String(e.idEmpleado) === String(contract.idEmpleado) || e.alias === contract.idEmpleado);
    setActiveDoc({ type: docType, contract, client: cli, employee: emp });
    setIsDocModalOpen(true);
  };

  const handleDuplicateContract = (c) => {
    if (!c) return;
    const rootId = c.idOriginal || c.idContrato;
    setSelectedContract({
      ...c,
      idContrato: '',
      idOriginal: rootId,
      _mode: 'duplicate'
    });
    setIsContractModalOpen(true);
  };

  // Row Action buttons in table
  const RowActions = ({ c }) => {
    const isInactive = c.activo === false || c.estado === 'Inactivo';
    return (
      <div className="inline-flex items-center gap-1.5">
        <ActionBtn variant="view" tip="Ver detalle completo"
          onClick={() => { setContractForDetail(c); setIsDetailModalOpen(true); }}>
          <Eye size={17} />
        </ActionBtn>

        {!isInactive && (
          <ActionBtn variant="edit" tip="Editar contrato"
            onClick={() => { setSelectedContract(c); setIsContractModalOpen(true); }}>
            <Pencil size={16} />
          </ActionBtn>
        )}

        {!isInactive && !isContractClosed(c) && (
          <ActionBtn variant="special" tip="Renovar contrato (abono / sobrepréstamo)"
            onClick={() => handleRenewContract(c)}>
            <RefreshCw size={16} />
          </ActionBtn>
        )}


        {!isInactive && (
          <ActionBtn variant="status" tip="Cambiar estado"
            onClick={() => { setContractForStatus(c); setIsStatusModalOpen(true); }}>
            <Tag size={16} />
          </ActionBtn>
        )}

        <ActionBtn variant="doc" tip="Descargar ticket (.docx)"
          onClick={() => handleDownloadWordDoc('ticket', c)}>
          <FileText size={16} />
        </ActionBtn>

        {isInactive ? (
          <ActionBtn variant="restore" tip="Reactivar contrato"
            onClick={() => handleReactivateContract(c.idContrato)}>
            <RotateCcw size={16} />
          </ActionBtn>
        ) : (
          <ActionBtn variant="danger" tip="Desactivar contrato"
            onClick={() => {
              if (['Cancelado', 'Renovado', 'Vendido', 'Liquidado'].includes(c.estado)) {
                setToast({ message: 'No se puede eliminar un registro finalizado.', type: 'warning' });
              } else {
                setConfirmDelete({ isOpen: true, id: c.idContrato });
              }
            }}>
            <Trash2 size={16} />
          </ActionBtn>
        )}
      </div>
    );
  };

  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-center mb-7 flex-wrap gap-4">
        <div>
          <h1 className="text-[1.75rem] font-extrabold text-[#0f172a]">Contratos</h1>
          <p className="text-sm text-[#64748b] mt-[0.1rem]">
            Listado general y administración de garantías de empeño
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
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
            className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-[0.6rem] px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]"
            onClick={async () => {
              try {
                const cfg = await configService.getConfig();
                if (cfg && cfg.interesPredeterminado != null) {
                  setDefaultInterest(cfg.interesPredeterminado);
                }
              } catch (e) {
                // fallback
              }
              setSelectedContract(null);
              setIsContractModalOpen(true);
            }}
          >
            Nuevo Contrato
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">
        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-4 shadow-(--shadow-xs) flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <Banknote size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-[0.7rem] font-semibold text-(--text-muted) uppercase tracking-wide leading-tight">
              Total prestado
            </div>
            <div className="text-lg font-extrabold text-(--text-primary) leading-tight mt-0.5 truncate">
              {formatCurrency(totalInvestment)}
            </div>
          </div>
        </div>

        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-4 shadow-(--shadow-xs) flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
            <TrendingUp size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-[0.7rem] font-semibold text-(--text-muted) uppercase tracking-wide leading-tight">
              Intereses por renovar
            </div>
            <div className="text-lg font-extrabold text-blue-700 leading-tight mt-0.5 truncate">
              {formatCurrency(totalRenovar)}
            </div>
          </div>
        </div>

        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-4 shadow-(--shadow-xs) flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-200 text-violet-700 flex items-center justify-center shrink-0">
            <Wallet size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-[0.7rem] font-semibold text-(--text-muted) uppercase tracking-wide leading-tight">
              Total por recuperar
            </div>
            <div className="text-lg font-extrabold text-violet-700 leading-tight mt-0.5 truncate">
              {formatCurrency(totalRecover)}
            </div>
            <div className="text-[0.68rem] text-(--text-muted) mt-0.5 truncate">
              Capital + intereses
            </div>
          </div>
        </div>

        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-4 shadow-(--shadow-xs) flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <Clock size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-[0.7rem] font-semibold text-(--text-muted) uppercase tracking-wide leading-tight">
              Activos / con retraso
            </div>
            <div className="text-lg font-extrabold text-(--text-primary) leading-tight mt-0.5 truncate">
              {totalActivos + totalRetraso}
            </div>
            <div className="text-[0.68rem] text-(--text-muted) mt-0.5 truncate">
              <span className="font-semibold text-emerald-700">{totalActivos}</span> al día · <span className="font-semibold text-amber-700">{totalRetraso}</span> con retraso
            </div>
          </div>
        </div>

        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-4 shadow-(--shadow-xs) flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle size={20} />
          </div>
          <div className="min-w-0">
            <div className="text-[0.7rem] font-semibold text-(--text-muted) uppercase tracking-wide leading-tight">
              Contratos en mora
            </div>
            <div className="text-lg font-extrabold text-rose-600 leading-tight mt-0.5 truncate">
              {totalMora}
            </div>
            <div className="text-[0.68rem] text-rose-600/80 font-semibold mt-0.5 truncate">
              {formatCurrency(montoMora)} en mora
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Status Tabs */}
      <div className="flex flex-col gap-2.5 mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="inline-flex bg-(--bg-muted) p-1 rounded-full border border-(--border-light) shrink-0 flex-wrap gap-1">
            <button
              type="button"
              className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                statusFilter !== 'Inactivo' && statusFilter !== 'posible_mora'
                  ? 'bg-(--bg-surface) text-(--accent) shadow-(--shadow-xs)'
                  : 'text-(--text-muted) hover:text-(--text-secondary)'
              }`}
              onClick={() => setStatusFilter('')}
            >
              Vigentes / Activos ({contractCounts.activos})
            </button>
            <button
              type="button"
              className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                statusFilter === 'Inactivo'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200 shadow-(--shadow-xs)'
                  : 'text-(--text-muted) hover:text-(--text-secondary)'
              }`}
              onClick={() => setStatusFilter('Inactivo')}
            >
              Inactivos ({contractCounts.inactivos})
            </button>
            <button
              type="button"
              className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                statusFilter === 'posible_mora'
                  ? 'bg-amber-50 text-amber-800 border border-amber-300 shadow-(--shadow-xs)'
                  : 'text-(--text-muted) hover:text-(--text-secondary)'
              }`}
              onClick={() => {
                setStatusFilter('posible_mora');
                setMoraMonthsFilter('3');
              }}
            >
              Contratos con posible Mora ({contractCounts.posibleMora || 0})
            </button>
          </div>
        </div>

        {/* Sub-pills de antigüedad de vencimiento para posible Mora */}
        {statusFilter === 'posible_mora' && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-(--text-muted)">Vencidos hace:</span>
            <div className="inline-flex bg-amber-50/70 p-1 rounded-full border border-amber-200/80 flex-wrap gap-1">
              {[
                { key: '2+', label: 'Todos (2+ meses)' },
                { key: '1', label: '1 mes' },
                { key: '2', label: '2 meses' },
                { key: '3', label: '3 meses' },
                { key: '4', label: '4 meses' },
                { key: '5', label: '5 meses' },
                { key: '6+', label: '6 y más meses' }
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setMoraMonthsFilter(opt.key)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                    moraMonthsFilter === opt.key
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-amber-900/80 hover:bg-amber-100/80'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) shadow-(--shadow-xs) mb-7 py-5 px-6">
        <div className="flex gap-5 flex-wrap items-end">
          <div className="flex-[3_1_440px]">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Buscar término</label>
            <input
              type="text"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
              placeholder="Buscar por cliente, original o contrato..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex-[1_1_150px]">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Desde</label>
            <DatePicker value={startDate} onChange={(e) => setStartDate(e.target.value)} placeholder="DD/MM/AAAA" />
          </div>
          <div className="flex-[1_1_150px]">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Hasta</label>
            <DatePicker value={endDate} onChange={(e) => setEndDate(e.target.value)} placeholder="DD/MM/AAAA" />
          </div>
          <div className="flex-[1_1_150px]">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Estado</label>
            <select
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)]"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Todos los Estados (Vigentes)</option>
              <option value="Activo">Activo</option>
              <option value="Activo con Retraso">Activo con Retraso</option>
              <option value="Mora">Mora</option>
              <option value="Renovado">Renovado</option>
              <option value="Cancelado">Cancelado</option>
              <option value="Inactivo">Inactivos / Desactivados</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── TABLE VIEW ── */}
      {viewMode === 'table' && (
        <div className="flex flex-col min-w-0">
          <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) overflow-x-auto shadow-(--shadow-xs) table-scroll-wrapper">
            <table className="w-full text-left text-sm [border-collapse:collapse]">
              <thead>
                <tr className="bg-(--bg-muted)">
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      Contrato
                      <ArrowDown size={13} className="text-(--accent)" title="Ordenado de mayor a menor" />
                    </span>
                  </th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">
                    F. Contrato
                  </th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">
                    Vencimiento
                  </th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">
                    Fecha Trámite
                  </th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">
                    Cliente
                  </th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">
                    Prestado
                  </th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">
                    A Pagar / Renovar
                  </th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">
                    Original
                  </th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">
                    Estado
                  </th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-[0.05em] py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap text-right pr-6">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedContracts.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="text-center py-16 px-8 text-(--text-muted)">
                      <p className="text-[0.9rem] text-(--text-muted) mt-[0.35rem]">No se encontraron contratos con los criterios especificados.</p>
                    </td>
                  </tr>
                ) : (
                  sortedContracts.map((c) => (
                    <tr 
                      key={c.idContrato} 
                      onClick={() => { setContractForDetail(c); setIsDetailModalOpen(true); }}
                      className="cursor-pointer transition-[background] duration-100 ease-in-out hover:bg-(--bg-muted) last:[&>td]:border-b-0"
                    >
                      <td className="py-4 px-5 border-b border-(--border-light) align-middle font-bold text-[#0f172a] whitespace-nowrap">
                        {c.idContrato}
                      </td>
                      <td className="py-4 px-5 border-b border-(--border-light) align-middle text-(--text-secondary) whitespace-nowrap">
                        {formatDate(c.fechaExpedicion)}
                      </td>
                      <td className="py-4 px-5 border-b border-(--border-light) align-middle font-semibold text-rose-700 whitespace-nowrap">
                        {formatDate(c.fechaVencimiento) || '—'}
                      </td>
                      <td className="py-4 px-5 border-b border-(--border-light) align-middle text-(--text-secondary) whitespace-nowrap">
                        {(() => {
                          const ft = c.fechaTramite || (c.estado === 'Renovado' ? c.fechaRenovado : null);
                          const formatted = formatDate(ft);
                          return ft && formatted !== '—' ? (
                            <span className="font-medium text-(--text-primary)">{formatted}</span>
                          ) : (
                            <span className="text-[0.72rem] font-semibold text-slate-400 uppercase tracking-wide">NO APLICA</span>
                          );
                        })()}
                      </td>
                      <td className="py-4 px-5 border-b border-(--border-light) align-middle font-medium text-(--text-secondary)">
                        <div className="font-semibold text-slate-800 line-clamp-1 max-w-[240px]" title={clients.find(cli => String(cli.idCliente) === String(c.idCliente))?.nombreCliente || c.nombreCliente}>
                          {clients.find(cli => String(cli.idCliente) === String(c.idCliente))?.nombreCliente || c.nombreCliente || 'Cliente'}
                        </div>
                      </td>
                      <td className="py-4 px-5 border-b border-(--border-light) align-middle font-bold text-[#059669] whitespace-nowrap">
                        {formatCurrency(c.cantidadPrestada)}
                      </td>
                      <td className="py-4 px-5 border-b border-(--border-light) align-middle font-bold text-slate-800 whitespace-nowrap">
                        {c.estado === 'Renovado' && c.aPagarRenovar != null ? (
                          <span title="A pagar por renovar" className="text-blue-700">
                            {formatCurrency(c.aPagarRenovar)}
                            <span className="text-[0.68rem] block text-(--text-muted) font-normal">renovación</span>
                          </span>
                        ) : (
                          <span>{formatCurrency(getContractCancelar(c))}</span>
                        )}
                      </td>
                      <td className="py-4 px-5 border-b border-(--border-light) align-middle text-(--text-secondary) whitespace-nowrap">
                        {c.idOriginal || '—'}
                      </td>
                      <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle whitespace-nowrap">
                        <Badge status={c.estado} />
                      </td>
                      <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle text-right pr-6 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <RowActions c={c} />
                      </td>
                    </tr>
                  ))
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
            isLoading={loadingContracts}
            itemLabel="contratos"
          />
        </div>
      )}

      {/* ── CARDS VIEW ── */}
      {viewMode === 'cards' && (
        <div className="flex flex-col min-w-0">
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(310px,1fr))] max-[640px]:grid-cols-1">
            {sortedContracts.length === 0 ? (
              <div className="text-center text-(--text-muted) col-span-full p-12">
                <p className="text-[0.9rem] text-(--text-muted) mt-[0.35rem]">No se encontraron contratos con los criterios especificados.</p>
              </div>
            ) : (
              sortedContracts.map((c) => (
                <motion.div
                  key={c.idContrato}
                  whileHover={{ y: -4 }}
                  transition={cardHover}
                  onClick={() => { setContractForDetail(c); setIsDetailModalOpen(true); }}
                  className="cursor-pointer bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-5 flex flex-col gap-3 shadow-(--shadow-xs) hover:shadow-(--shadow-md) transition-[box-shadow,border-color]"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="text-[0.7rem] font-bold text-(--text-muted) uppercase tracking-[0.05em]">
                        Contrato {c.idContrato}{c.idOriginal ? ` · Renueva ${c.idOriginal}` : ''}
                      </div>
                      <div className="text-[0.95rem] font-bold text-(--text-primary) leading-[1.3] mt-[0.1rem]">
                        {clients.find(cli => String(cli.idCliente) === String(c.idCliente))?.nombreCliente || c.nombreCliente || 'Cliente'}
                      </div>
                      <div className="text-[0.8rem] text-(--text-muted) mt-[0.1rem]">
                        {c.prenda || 'Sin descripción de prenda'}
                      </div>
                    </div>
                    <Badge status={c.estado} />
                  </div>

                  <div className="flex flex-col gap-[0.35rem] text-[0.8rem] border-t border-(--border-light) pt-[0.7rem]">
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-[0.3rem] font-medium text-(--text-muted)">F. Contrato</span>
                      <span className="font-semibold text-(--text-primary)">{formatDate(c.fechaExpedicion)}</span>
                    </div>
                    {c.fechaVencimiento && (
                      <div className="flex justify-between items-center">
                        <span className="flex items-center gap-[0.3rem] font-medium text-rose-600">Vencimiento</span>
                        <span className="font-semibold text-rose-600">{formatDate(c.fechaVencimiento)}</span>
                      </div>
                    )}
                    {c.estado === 'Renovado' && (c.fechaRenovado || c.fechaTramite) && (
                      <div className="flex justify-between items-center">
                        <span className="flex items-center gap-[0.3rem] font-medium text-emerald-600">Renovado</span>
                        <span className="font-semibold text-emerald-600">{formatDate(c.fechaRenovado || c.fechaTramite)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-[0.3rem] font-medium text-(--text-muted)">Prestado</span>
                      <span className="text-[1.1rem] font-extrabold text-(--accent)">{formatCurrency(c.cantidadPrestada)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-[0.3rem] font-medium text-(--text-muted)">
                        {c.estado === 'Renovado' && c.aPagarRenovar != null ? 'A pagar por renovar' : 'Total a Pagar'}
                      </span>
                      <span className="font-bold text-slate-800">
                        {formatCurrency(c.estado === 'Renovado' && c.aPagarRenovar != null ? c.aPagarRenovar : getContractCancelar(c))}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 mt-auto pt-[0.6rem] border-t border-(--border-light)" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer transition flex-1"
                      onClick={() => { setContractForDetail(c); setIsDetailModalOpen(true); }}
                    >
                      <Eye size={13} /> Ver
                    </button>
                    {c.activo !== false && c.estado !== 'Inactivo' && !isContractClosed(c) && (
                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 cursor-pointer transition flex-1"
                        onClick={() => handleRenewContract(c)}
                      >
                        <RefreshCw size={13} /> Renovar
                      </button>
                    )}
                    <button
                      type="button"
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-(--accent) bg-transparent hover:bg-(--accent-light) border border-(--accent-border) cursor-pointer transition flex-1"
                      onClick={() => { setSelectedContract(c); setIsContractModalOpen(true); }}
                    >
                      <Pencil size={13} /> Editar
                    </button>
                    {c.activo === false || c.estado === 'Inactivo' ? (
                      <button
                        type="button"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-emerald-200 cursor-pointer bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition shrink-0"
                        title="Reactivar contrato"
                        onClick={() => handleReactivateContract(c.idContrato)}
                      >
                        <RotateCcw size={13} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-rose-200 cursor-pointer bg-rose-50 text-rose-600 hover:bg-rose-100 transition shrink-0"
                        title="Desactivar"
                        onClick={() => {
                          if (['Cancelado', 'Renovado', 'Vendido', 'Liquidado'].includes(c.estado)) {
                            setToast({ message: 'No se puede eliminar un registro finalizado.', type: 'warning' });
                          } else {
                            setConfirmDelete({ isOpen: true, id: c.idContrato });
                          }
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))
            )}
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
            isLoading={loadingContracts}
            itemLabel="contratos"
          />
        </div>
      )}

      {/* ── Detail Modal (replaces old side panel) ── */}
      <ContractDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => { setIsDetailModalOpen(false); setContractForDetail(null); }}
        contract={contractForDetail}
        client={clients.find(cli => String(cli.idCliente) === String(contractForDetail?.idCliente))}
        onEdit={(c) => { setSelectedContract(c); setIsContractModalOpen(true); }}
        onCancel={(c) => {
          if (['Cancelado', 'Renovado'].includes(c.estado)) {
            setToast({ message: 'El contrato ya está finalizado.', type: 'warning' });
          } else {
            setConfirmCancel({ isOpen: true, id: c.idContrato });
          }
        }}
        onRenew={handleRenewContract}
        onDuplicate={handleDuplicateContract}
        onTransferToInventory={(c) => setContractForTransfer(c)}
        onDownloadDoc={handleDownloadWordDoc}
        downloadingDoc={downloadingDoc}
      />

      {contractToRenewModal && (
        <RenewContractModal
          contract={contractToRenewModal}
          employees={employees}
          defaultInterest={defaultInterest}
          onClose={() => setContractToRenewModal(null)}
          onConfirm={handleConfirmQuickRenew}
          submitting={isRenewingContract}
        />
      )}

      {/* Modals */}
      <ContractModal
        isOpen={isContractModalOpen}
        onClose={() => { setIsContractModalOpen(false); setSelectedContract(null); }}
        contract={selectedContract}
        clients={clients}
        employees={employees}
        defaultInterest={defaultInterest}
        onSave={handleSaveContract}
        onOpenClientDetails={handleOpenClientDetails}
        onOpenDocument={handleOpenDocument}
        onOpenStatusModal={(c) => {
          setIsContractModalOpen(false);
          setContractForStatus(c);
          setIsStatusModalOpen(true);
        }}
        onDuplicate={(c) => {
          setIsContractModalOpen(false);
          handleDuplicateContract(c);
        }}
        onClientCreated={loadMetadata}
        onTransferToInventory={(c) => setContractForTransfer(c)}
      />

      <TransferToInventoryModal
        isOpen={!!contractForTransfer}
        onClose={() => setContractForTransfer(null)}
        contract={contractForTransfer}
        clientName={clients.find((cli) => String(cli.idCliente) === String(contractForTransfer?.idCliente))?.nombreCliente || ''}
        onSuccess={(msg) => {
          setToast({ message: msg, type: 'success' });
          setIsContractModalOpen(false);
          setSelectedContract(null);
          loadContracts(page, limit);
        }}
        onError={(msg) => setToast({ message: msg, type: 'error' })}
      />

      <ContractStatusModal
        isOpen={isStatusModalOpen}
        onClose={() => { setIsStatusModalOpen(false); setContractForStatus(null); }}
        contract={contractForStatus}
        onSaveStatus={handleSaveStatus}
      />

      <ClientModal
        isOpen={isClientModalOpen}
        onClose={() => { setIsClientModalOpen(false); setSelectedClientForView(null); }}
        client={selectedClientForView}
        onSave={async (cliData) => {
          await clientService.update(cliData.idCliente, cliData);
          setToast({ message: 'Cliente actualizado.', type: 'success' });
          setIsClientModalOpen(false);
          loadMetadata();
          loadContracts(page, limit);
        }}
      />

      <DocumentPreviewModal
        isOpen={isDocModalOpen}
        onClose={() => setIsDocModalOpen(false)}
        docType={activeDoc.type}
        contract={activeDoc.contract}
        client={activeDoc.client}
        employee={activeDoc.employee}
      />

      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ isOpen: false, id: null })}
        onConfirm={() => handleDeleteContract(confirmDelete.id)}
        title="Desactivar Contrato"
        message="¿Está seguro de que desea desactivar este contrato? La información no será eliminada y quedará registrada como inactiva."
        danger={true}
      />

      <ConfirmDialog
        isOpen={confirmCancel.isOpen}
        onClose={() => setConfirmCancel({ isOpen: false, id: null })}
        onConfirm={() => {
          handleSaveStatus(confirmCancel.id, 'Cancelado');
          setConfirmCancel({ isOpen: false, id: null });
        }}
        title="Cancelar Contrato"
        message="¿Está seguro de que desea cancelar este contrato? Esta acción cambiará el estado a 'Cancelado'."
        danger={true}
        confirmLabel="Sí, cancelar"
      />

      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'success' })} />
    </div>
  );
};
