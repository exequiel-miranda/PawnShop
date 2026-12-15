import React, { useState, useEffect, useRef } from 'react';
import { friendlyError } from '../utils/friendlyError';

import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { clientService } from '../services/clientService';
import {
  contractService,
  calculateContractFields,
  calculateProratedInterest,
  getContractRenovar,
  getContractCancelar,
  getLiveContractFinancials,
  isContractClosed
} from '../services/contractService';
import { employeeService } from '../services/employeeService';
import { configService } from '../services/configService';
import { formatDate } from '../utils/formatDate';
import { formatCurrency } from '../utils/formatCurrency';
import { getDuiUrl } from '../utils/duiUrl';

import { Badge } from '../components/ui/Badge';
import { ContractModal } from '../components/modals/ContractModal';
import { TransferToInventoryModal } from '../components/modals/TransferToInventoryModal';
import { ContractStatusModal } from '../components/modals/ContractStatusModal';
import { DocumentPreviewModal } from '../components/modals/DocumentPreviewModal';
import { ClientModal } from '../components/modals/ClientModal';
import { BlacklistModal } from '../components/modals/BlacklistModal';
import { FinalizeProcessModal } from '../components/modals/FinalizeProcessModal';
import { ContractDetailModal } from '../components/modals/ContractDetailModal';
import { Toast } from '../components/ui/Toast';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ActionBtn } from '../components/ui/ActionBtn';

import {
  Eye, Pencil, FileText, MessageSquare, RefreshCw, Copy, Printer,
  RotateCcw, AlertCircle, Tag, XCircle, Loader2, CheckSquare, ZoomIn, ZoomOut, RotateCw, X, CreditCard, FileDown,
  Coins, Wallet, CheckCircle2, ArrowDown, Trash2, ShieldAlert, Check
} from 'lucide-react';
import { printDuiImages } from '../utils/printDui';
import { generateDuiDocx } from '../utils/generateDuiDocx';

const cardHover = { type: "spring", damping: 10, stiffness: 100 };

const QuickRenewModal = ({ contract, employees, defaultInterest, onClose, onConfirm, initialTipo, initialMonto, initialIntsRenovar }) => {
  const mapTipo = (t) => {
    if (!t) return 'Ninguno';
    if (t === 'Abono') return 'Abono';
    if (t === 'Sobreprestamo') return 'Sobreprestamo';
    return 'Ninguno';
  };
  const [tipoTransaccion, setTipoTransaccion] = useState(mapTipo(initialTipo)); // 'Ninguno' | 'Abono' | 'Sobreprestamo'
  const [montoTransaccion, setMontoTransaccion] = useState(initialMonto ?? '');
  const savedLastEmpId = localStorage.getItem('lastEmployee');
  const [idEmpleado, setIdEmpleado] = useState(savedLastEmpId || employees?.[0]?.idEmpleado || '');
  const montoInputRef = useRef(null);

  if (!contract) return null;

  const parseNum = (val) => {
    if (val == null || val === '') return 0;
    const normalized = String(val).replace(',', '.');
    const n = parseFloat(normalized);
    return isNaN(n) ? 0 : n;
  };

  const prestado = parseFloat(contract.cantidadPrestada || 0);
  const interesRate = parseFloat(contract.interes ?? contract.porcentajeInteres ?? defaultInterest ?? 9.4) || 9.4;

  let intsRenovar = initialIntsRenovar != null ? parseFloat(initialIntsRenovar) : null;
  if (intsRenovar == null || isNaN(intsRenovar)) {
    const storedRenovar = parseFloat(contract.aPagarRenovar);
    if (!isNaN(storedRenovar) && storedRenovar > 0) {
      intsRenovar = storedRenovar;
    } else {
      intsRenovar = parseFloat(calculateContractFields(prestado, interesRate).suma) || 0;
    }
  }

  const montoNum = parseNum(montoTransaccion);

  let nuevoCapital = prestado;
  let totalAPagar = intsRenovar;

  if (tipoTransaccion === 'Abono') {
    nuevoCapital = Math.max(0, prestado - montoNum);
    totalAPagar = intsRenovar + montoNum;
  } else if (tipoTransaccion === 'Sobreprestamo') {
    nuevoCapital = prestado + montoNum;
    totalAPagar = intsRenovar - montoNum;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    if (tipoTransaccion !== 'Ninguno' && montoNum <= 0) {
      if (montoInputRef.current) {
        montoInputRef.current.setCustomValidity('Por favor ingrese un monto mayor a $0.');
        montoInputRef.current.reportValidity();
        montoInputRef.current.focus();
      }
      return;
    }
    if (tipoTransaccion === 'Abono' && montoNum >= prestado) {
      if (montoInputRef.current) {
        montoInputRef.current.setCustomValidity('El abono no puede ser igual o mayor al capital (' + formatCurrency(prestado) + '). Use "Cancelar" para liquidar.');
        montoInputRef.current.reportValidity();
        montoInputRef.current.focus();
      }
      return;
    }
    if (idEmpleado) {
      localStorage.setItem('lastEmployee', String(idEmpleado));
    }
    onConfirm({
      idContrato: contract.idContrato,
      contract,
      tipoTransaccion,
      montoTransaccion: montoNum,
      nuevoCapital,
      montoRenovar: intsRenovar,
      idEmpleado,
      totalAPagar
    });
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-[fadeIn_0.15s_ease]">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden animate-[modalIn_0.2s_ease]">
        {/* Header */}
        <div className="p-5 px-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
              <RefreshCw size={20} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-800 leading-tight">
                Renovar Contrato {contract.idContrato}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[280px]">
                {contract.prenda || 'Sin descripción'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer transition"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {/* Info actual */}
          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
            <div>
              <span className="text-[0.68rem] font-bold uppercase tracking-wider text-slate-400 block">Capital Prestado</span>
              <span className="text-base font-extrabold text-slate-800">{formatCurrency(prestado)}</span>
            </div>
            <div>
              <span className="text-[0.68rem] font-bold uppercase tracking-wider text-slate-400 block">Interés por Renovar</span>
              <span className="text-base font-extrabold text-blue-600">{formatCurrency(intsRenovar)}</span>
            </div>
          </div>

          {/* Opciones de Transacción */}
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
              Tipo de Renovación
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => { setTipoTransaccion('Ninguno'); setMontoTransaccion(''); }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 ${
                  tipoTransaccion === 'Ninguno'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>Solo Renovar</span>
                <span className="text-[0.65rem] opacity-80 font-normal">Mismo capital</span>
              </button>

              <button
                type="button"
                onClick={() => setTipoTransaccion('Abono')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 ${
                  tipoTransaccion === 'Abono'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>Con Abono</span>
                <span className="text-[0.65rem] opacity-80 font-normal">Amortiza capital</span>
              </button>

              <button
                type="button"
                onClick={() => setTipoTransaccion('Sobreprestamo')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer flex flex-col items-center gap-1 ${
                  tipoTransaccion === 'Sobreprestamo'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>Sobrepréstamo</span>
                <span className="text-[0.65rem] opacity-80 font-normal">Aumenta capital</span>
              </button>
            </div>
          </div>

          {/* Monto de transacción si aplica */}
          {tipoTransaccion !== 'Ninguno' && (
            <div className={`p-4 rounded-2xl border transition-all ${
              tipoTransaccion === 'Abono'
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-indigo-50/70 border-indigo-200'
            }`}>
              <label className="text-xs font-bold text-slate-800 block mb-1">
                Monto del {tipoTransaccion === 'Abono' ? 'Abono al Capital' : 'Sobrepréstamo Adicional'} ($)
              </label>
              <input
                ref={montoInputRef}
                type="text"
                inputMode="decimal"
                autoFocus
                placeholder="0.00"
                value={montoTransaccion}
                onChange={(e) => {
                  e.target.setCustomValidity('');
                  const val = e.target.value.replace(/[^0-9.,]/g, '');
                  setMontoTransaccion(val);
                }}
                className="w-full py-2 px-3.5 bg-white border border-slate-300 rounded-xl text-base font-extrabold text-slate-900 outline-none focus:border-blue-600 focus:shadow-xs transition"
              />
              <span className="text-[0.7rem] text-slate-500 block mt-1">
                Punto (.) o coma (,) para decimales
              </span>

              {/* Impacto en nuevo capital */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/80 text-xs flex flex-col gap-1">
                <div className="flex justify-between text-slate-600">
                  <span>Capital actual:</span>
                  <span>{formatCurrency(prestado)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-800">
                  <span>{tipoTransaccion === 'Abono' ? '− Abono aplicado:' : '+ Sobrepréstamo:'}</span>
                  <span className={tipoTransaccion === 'Abono' ? 'text-emerald-700' : 'text-indigo-700'}>
                    {tipoTransaccion === 'Abono' ? '-' : '+'}{formatCurrency(montoNum)}
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-300/60 text-xs font-extrabold text-slate-900">
                  <span>Nuevo capital del contrato:</span>
                  <span className="text-sm font-black">{formatCurrency(nuevoCapital)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Empleado */}
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              Empleado Responsable
            </label>
            <select
              value={idEmpleado}
              onChange={(e) => setIdEmpleado(e.target.value)}
              className="w-full py-2 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-blue-600 transition"
              required
            >
              {employees.map((emp) => (
                <option key={emp.idEmpleado} value={emp.idEmpleado}>
                  {emp.nombreEmpleado} ({emp.alias})
                </option>
              ))}
            </select>
          </div>

          {/* Total a pagar */}
          <div className="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between mt-1">
            <div>
              <span className="text-[0.7rem] uppercase tracking-wider text-slate-400 font-bold block">
                Total a Cobrar en Caja
              </span>
              <span className="text-xs text-slate-300">
                {tipoTransaccion === 'Abono' ? 'Interés + Abono' : tipoTransaccion === 'Sobreprestamo' ? 'Interés − Sobrepréstamo' : 'Solo Interés'}
              </span>
            </div>
            <div className="text-2xl font-black text-emerald-400">
              {formatCurrency(totalAPagar)}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-md shadow-amber-500/25 cursor-pointer transition flex items-center justify-center gap-1.5 border-none"
            >
              <Check size={14} /> Añadir a la cuenta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const ClientContractsPage = () => {
  const { idCliente } = useParams();
  const navigate = useNavigate();

  const [client, setClient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [contracts, setContracts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [defaultInterest, setDefaultInterest] = useState(9.4);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusTab, setStatusTab] = useState('activos'); // 'activos' | 'inactivos'
  const [viewMode, setViewMode] = useState('table');
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [contractForDetail, setContractForDetail] = useState(null);
  const [selectedContractIds, setSelectedContractIds] = useState([]);
  const [isContractModalOpen, setIsContractModalOpen] = useState(false);
  const [selectedContract, setSelectedContract] = useState(null);
  const [isFinalizeModalOpen, setIsFinalizeModalOpen] = useState(false);
  const [isEditClientModalOpen, setIsEditClientModalOpen] = useState(false);
  const [activeDoc, setActiveDoc] = useState(null);
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [downloadingDoc, setDownloadingDoc] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, id: null });
  const [confirmCancel, setConfirmCancel] = useState({ isOpen: false, id: null });
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [contractForStatus, setContractForStatus] = useState(null);
  const [isBlacklistModalOpen, setIsBlacklistModalOpen] = useState(false);
  const [isBlacklistConfirmOpen, setIsBlacklistConfirmOpen] = useState(false);

  // Cola de trámites multi-contrato (matching legacy toRenew y toCancel)
  const [toRenew, setToRenew] = useState([]);
  const [toCancel, setToCancel] = useState([]);
  const [contractToRenewModal, setContractToRenewModal] = useState(null);
  const [contractForTransfer, setContractForTransfer] = useState(null);
  const [renewModalPrefill, setRenewModalPrefill] = useState({ tipoTransaccion: '', montoTransaccion: '' });
  const [isFinalizingBatch, setIsFinalizingBatch] = useState(false);
  const [isFinalizeConfirmOpen, setIsFinalizeConfirmOpen] = useState(false);

  // DUI Lightbox Viewer States
  const [expandedDui, setExpandedDui] = useState(null); // 'frente' | 'vuelto' | null
  const [duiRotation, setDuiRotation] = useState(0);
  const [duiZoom, setDuiZoom] = useState(1);
  const [isGeneratingDocx, setIsGeneratingDocx] = useState(false);

  const openDuiViewer = (side = 'frente') => {
    setExpandedDui(side);
    setDuiRotation(0);
    setDuiZoom(1);
  };

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && expandedDui) {
        setExpandedDui(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [expandedDui]);



  const loadClientData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const cli = await clientService.getById(idCliente);
      if (!cli) {
        setLoadError('Cliente no encontrado');
        setToast({ message: 'Cliente no encontrado.', type: 'error' });
        return;
      }
      setClient(cli);

      try {
        const cList = await contractService.getByCliente(idCliente);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Auto-update overdue contracts to 'Activo con Retraso' (matching legacy system)
        const updatedList = await Promise.all((cList || []).map(async (c) => {
          if (c.estado === 'Activo' && c.fechaVencimiento) {
            const vDate = new Date(String(c.fechaVencimiento).replace(' ', 'T'));
            vDate.setHours(0, 0, 0, 0);
            if (today > vDate) {
              try {
                await contractService.updateState(c.idContrato, 'Activo con Retraso');
                return { ...c, estado: 'Activo con Retraso' };
              } catch (_) {
                return { ...c, estado: 'Activo con Retraso' };
              }
            }
          }
          return c;
        }));

        const sortedList = updatedList.sort((a, b) => (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0));
        setContracts(sortedList);
      } catch (cErr) {
        console.error('Error cargando contratos:', cErr);
        setContracts([]);
      }

      try {
        const empList = await employeeService.getAll();
        setEmployees((empList || []).filter(e => e && e.estado !== false && e.activo !== false && e.estado !== 'Inactivo'));
      } catch (empErr) {
        console.error('Error cargando empleados:', empErr);
      }

      try {
        const cfg = await configService.getConfig();
        if (cfg && cfg.interesPredeterminado != null) setDefaultInterest(cfg.interesPredeterminado);
      } catch (cfgErr) {
        console.error('Error cargando configuración:', cfgErr);
      }
    } catch (e) {
      setLoadError(e.message || 'Error al cargar datos del cliente');
      setToast({ message: 'Error al cargar datos del cliente: ' + (e.message || ''), type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (idCliente) {
      loadClientData();
    }
  }, [idCliente]);

  const activeContractsCount = contracts.filter(c => c.activo !== false && c.estado !== 'Inactivo').length;
  const inactiveContractsCount = contracts.filter(c => c.activo === false || c.estado === 'Inactivo').length;

  const filteredContracts = contracts
    .filter((c) => {
      const isInactive = c.activo === false || c.estado === 'Inactivo';
      if (statusTab === 'inactivos' && !isInactive) return false;
      if (statusTab === 'activos' && isInactive) return false;
      return (
        !searchTerm ||
        c.prenda?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        String(c.idContrato).includes(searchTerm)
      );
    })
    .sort((a, b) => (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0));

  const isActiveOrDelayed = (c) => {
    if (!c || c.activo === false || c.estado === 'Inactivo') return false;
    const st = (c?.estado || '').toLowerCase().trim();
    return st === 'activo' || st === 'activo con retraso' || st === 'mora' || st === 'activo con mora';
  };

  // All active and active-with-delay contracts of this client
  const activeContracts = contracts.filter(isActiveOrDelayed);

  // Totals at the beginning of the contracts list: Valor Prestado, Ints. Renovar, Cancelar
  const totalValorPrestado = activeContracts.reduce(
    (sum, c) => sum + (parseFloat(c.cantidadPrestada ?? c.acuerdo ?? 0) || 0),
    0
  );

  const totalIntsRenovar = activeContracts.reduce(
    (sum, c) => sum + getContractRenovar(c),
    0
  );

  const totalCancelar = activeContracts.reduce(
    (sum, c) => sum + getContractCancelar(c),
    0
  );

  // Selected contracts evaluated for batch process/checkout
  const selectedContracts = contracts.filter(c => selectedContractIds.includes(c.idContrato));
  const hasSelectedContracts = selectedContracts.length > 0;

  const selectedTotalCancelar = selectedContracts.reduce(
    (sum, c) => sum + getContractCancelar(c),
    0
  );

  const selectedTotalRenovar = selectedContracts.reduce(
    (sum, c) => sum + getContractRenovar(c),
    0
  );

  const parseAmount = (val) => {
    if (val == null || val === '') return 0;
    const normalized = String(val).replace(',', '.');
    const n = parseFloat(normalized);
    return isNaN(n) ? 0 : n;
  };

  const totalTramitesMonto = toCancel.reduce((sum, item) => sum + (parseFloat(item.montoCancelar) || 0), 0) +
    toRenew.reduce((sum, item) => {
      const ints = parseFloat(item.montoRenovar) || 0;
      const monto = parseFloat(item.montoTransaccion) || 0;
      if (item.tipoTransaccion === 'Abono') return sum + ints + monto;
      if (item.tipoTransaccion === 'Sobreprestamo') return sum + ints - monto;
      return sum + ints;
    }, 0);

  const hasTramites = toRenew.length > 0 || toCancel.length > 0;

  const totalAmountToPay = hasTramites ? totalTramitesMonto : (hasSelectedContracts ? selectedTotalCancelar : totalCancelar);

  const toggleSelectContract = (id, e) => {
    if (e) e.stopPropagation();
    setSelectedContractIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (filteredContracts.length === 0) return;
    const allIds = filteredContracts.map(c => c.idContrato);
    const allSelected = allIds.length > 0 && allIds.every(id => selectedContractIds.includes(id));
    if (allSelected) {
      setSelectedContractIds(prev => prev.filter(id => !allIds.includes(id)));
    } else {
      setSelectedContractIds(prev => Array.from(new Set([...prev, ...allIds])));
    }
  };

  const handleSelectAllActive = () => {
    const activeIds = activeContracts.map(c => c.idContrato);
    if (activeIds.length === 0) return;
    const allActiveSelected = activeIds.length > 0 && activeIds.every(id => selectedContractIds.includes(id));
    if (allActiveSelected) {
      setSelectedContractIds(prev => prev.filter(id => !activeIds.includes(id)));
    } else {
      setSelectedContractIds(Array.from(new Set([...selectedContractIds, ...activeIds])));
    }
  };

  const clearSelection = () => {
    setSelectedContractIds([]);
  };

  const handleFinalizeProcess = () => {
    setIsFinalizeModalOpen(true);
  };

  const handleSaveClient = async (formData) => {
    try {
      const id = formData instanceof FormData ? formData.get('idCliente') : formData.idCliente;
      await clientService.update(id, formData);
      setToast({ message: 'Datos del cliente actualizados exitosamente.', type: 'success' });
      setIsEditClientModalOpen(false);
      loadClientData();
    } catch (e) {
      setToast({ message: e.message || 'Error al actualizar cliente.', type: 'error' });
    }
  };

  const handleReactivateClient = async () => {
    try {
      await clientService.reactivate(client.idCliente);
      setToast({ message: 'Cliente reactivado correctamente.', type: 'success' });
      loadClientData();
    } catch (e) {
      setToast({ message: e.message || 'Error al reactivar cliente.', type: 'error' });
    }
  };

  const handlePrintDUI = () => {
    if (!client?.duiFrente && !client?.duiVuelto) {
      setToast({ message: 'El cliente no tiene fotografías del DUI registradas para imprimir.', type: 'error' });
      return;
    }
    printDuiImages(client);
  };

  const handleGenerateDuiDocx = async () => {
    if (!client?.duiFrente && !client?.duiVuelto) {
      setToast({ message: 'El cliente no tiene fotografías del DUI registradas.', type: 'error' });
      return;
    }
    setIsGeneratingDocx(true);
    try {
      await generateDuiDocx(client);
      setToast({ message: 'Documento Word generado y descargado exitosamente.', type: 'success' });
    } catch (e) {
      setToast({ message: e.message || 'Error al generar el documento Word.', type: 'error' });
    } finally {
      setIsGeneratingDocx(false);
    }
  };

  const handleOpenDocument = (docType, contractData) => {
    setActiveDoc({ type: docType, contract: contractData, client });
    setIsDocModalOpen(true);
  };

  const handleSaveContract = async (formData) => {
    if (!formData) {
      loadClientData();
      return null;
    }
    try {
      let saved;
      if (formData.idContrato) {
        saved = await contractService.update(formData.idContrato, formData);
        setToast({ message: 'Contrato actualizado exitosamente.', type: 'success' });
      } else {
        saved = await contractService.create(formData);
        setToast({ message: 'Contrato registrado exitosamente.', type: 'success' });
      }
      if (saved && saved.idContrato) {
        setSelectedContract(saved);
      }
      loadClientData();
      return saved || true;
    } catch (e) {
      setToast({ message: e.message || 'Error al guardar contrato.', type: 'error' });
      return null;
    }
  };

  const handleRenewContract = (c, prefill) => {
    if (!c) return;
    setIsDetailModalOpen(false);
    setContractForDetail(null);
    setRenewModalPrefill(prefill || { tipoTransaccion: '', montoTransaccion: '' });
    setContractToRenewModal(c);
  };

  const handleConfirmRenewModal = (renewData) => {
    // renewData: { idContrato, contract, tipoTransaccion, montoTransaccion, nuevoCapital, montoRenovar, idEmpleado, totalAPagar }
    setToCancel(prev => prev.filter(x => x.idContrato !== renewData.idContrato));
    setToRenew(prev => [...prev.filter(x => x.idContrato !== renewData.idContrato), renewData]);
    setToast({
      message: `Contrato ${renewData.idContrato} añadido a la cuenta para renovación${renewData.tipoTransaccion !== 'Ninguno' ? ` (${renewData.tipoTransaccion.toLowerCase()} de ${formatCurrency(renewData.montoTransaccion)})` : ''}.`,
      type: 'info'
    });
    setContractToRenewModal(null);
    setRenewModalPrefill({ tipoTransaccion: '', montoTransaccion: '' });
  };

  const handleDirectRenewFromEdit = (c, prefill) => {
    if (!c) return;
    const tipo = prefill?.tipoTransaccion;
    const montoNum = parseAmount(prefill?.montoTransaccion);

    if ((tipo === 'Abono' || tipo === 'Sobreprestamo') && montoNum > 0) {
      const prestado = parseFloat(c.cantidadPrestada || 0);
      if (tipo === 'Abono' && montoNum >= prestado) {
        setToast({
          message: `El abono no puede ser igual o mayor al capital prestado (${formatCurrency(prestado)}). Usa "Cancelar" para liquidar.`,
          type: 'warning'
        });
        return;
      }

      const storedRen = parseFloat(c.aPagarRenovar);
      const intsRenovar = prefill?.montoRenovar != null && !isNaN(parseFloat(prefill.montoRenovar))
        ? parseFloat(prefill.montoRenovar)
        : (!isNaN(storedRen) && storedRen > 0
            ? storedRen
            : (parseFloat(calculateContractFields(prestado, c.interes ?? defaultInterest ?? 9.4).suma) || 0));

      const nuevoCapital = tipo === 'Abono'
        ? Math.max(0, prestado - montoNum)
        : prestado + montoNum;

      const totalAPagar = tipo === 'Abono'
        ? intsRenovar + montoNum
        : intsRenovar - montoNum;

      const empId = prefill?.idEmpleado || c.idEmpleado || localStorage.getItem('lastEmployee') || employees?.[0]?.idEmpleado || '';

      setIsContractModalOpen(false);
      setSelectedContract(null);
      handleConfirmRenewModal({
        idContrato: c.idContrato,
        contract: c,
        tipoTransaccion: tipo,
        montoTransaccion: montoNum,
        nuevoCapital,
        montoRenovar: intsRenovar,
        idEmpleado: empId,
        totalAPagar
      });
      return;
    }

    setIsContractModalOpen(false);
    setSelectedContract(null);
    handleRenewContract(c, prefill);
  };

  const handleAddToCancel = (c) => {
    if (!c) return;
    if (['Cancelado', 'Renovado', 'Vendido', 'Liquidado', 'Anulado'].includes(c.estado)) {
      setToast({ message: 'El contrato ya está finalizado.', type: 'warning' });
      return;
    }
    const monto = getContractCancelar(c);
    setToRenew(prev => prev.filter(x => x.idContrato !== c.idContrato));
    setToCancel(prev => [...prev.filter(x => x.idContrato !== c.idContrato), {
      idContrato: c.idContrato,
      contract: c,
      montoCancelar: monto,
      totalAPagar: monto
    }]);
    setToast({
      message: `Contrato ${c.idContrato} añadido a la cuenta para cancelación (liquidación).`,
      type: 'info'
    });
    setIsDetailModalOpen(false);
    setContractForDetail(null);
    setIsContractModalOpen(false);
    setSelectedContract(null);
  };

  const deleteTramite = (idContrato, e) => {
    if (e) e.stopPropagation();
    setToRenew(prev => prev.filter(x => x.idContrato !== idContrato));
    setToCancel(prev => prev.filter(x => x.idContrato !== idContrato));
    setToast({ message: `Contrato ${idContrato} retirado de la cuenta.`, type: 'info' });
  };

  const clearTramites = () => {
    setToRenew([]);
    setToCancel([]);
  };

  const handleExecuteFinalizeProcess = async () => {
    if (toCancel.length === 0 && toRenew.length === 0) {
      setToast({ message: 'No hay trámites en la cuenta para procesar.', type: 'warning' });
      return;
    }
    setIsFinalizingBatch(true);
    try {
      const now = new Date();
      const nowFormatted = now.toISOString().slice(0, 10) + ' ' + now.toTimeString().slice(0, 8);

      // 1. Process all cancellations: updates the contract to Cancelado in-place (no new correlativo)
      for (const item of toCancel) {
        const monto = parseFloat(item.montoCancelar) || 0;
        await contractService.update(item.idContrato, {
          estado: 'Cancelado',
          fechaTramite: nowFormatted,
          fechaLiquidacion: nowFormatted,
          aPagarRenovar: 0,
          renovar: '0.00',
          iva: 0,
          cantidadPagar: 0,
          tipoTransaccion: 'Cancelacion',
          montoTransaccion: monto,
          notas: item.contract?.notas
            ? `${item.contract.notas} | Liquidado: $${monto.toFixed(2)}`
            : `Cancelación del contrato ${item.idContrato}. Monto liquidado: $${monto.toFixed(2)}`
        });
      }

      // 2. Process all renewals
      for (const item of toRenew) {
        const orig = item.contract;
        // Strip MongoDB internal fields to avoid E11000 _id duplicate on new contract
        // eslint-disable-next-line no-unused-vars
        const { _id, __v, idContrato: _ignoredId, ...origClean } = orig;
        const rootId = origClean.idOriginal || orig.idContrato;
        const montoTrans = parseFloat(item.montoTransaccion) || 0;
        const tipo = item.tipoTransaccion || 'Ninguno';
        const cap = parseFloat(item.nuevoCapital) || parseFloat(orig.cantidadPrestada);

        await contractService.renewContract(
          item.idContrato,
          tipo,
          montoTrans,
          {
            ...origClean,
            idOriginal: rootId,
            cantidadPrestada: cap,
            estado: 'Activo',
            idEmpleado: item.idEmpleado || orig.idEmpleado,
            fechaExpedicion: now.toISOString().slice(0, 10),
            tipoTransaccion: tipo === 'Ninguno' ? '' : tipo,
            montoTransaccion: montoTrans,
            abono: tipo === 'Abono' ? montoTrans : 0,
            sobreprestamo: tipo === 'Sobreprestamo' ? montoTrans : 0,
            notas: `Renovación del contrato ${item.idContrato}${montoTrans > 0 ? ` con ${tipo.toLowerCase()} de $${montoTrans.toFixed(2)}` : ''}`
          }
        );
      }

      setToast({
        message: `Proceso finalizado: ${toRenew.length} contrato(s) renovado(s) y ${toCancel.length} cancelado(s) exitosamente.`,
        type: 'success'
      });

      setToRenew([]);
      setToCancel([]);
      setIsFinalizeConfirmOpen(false);
      loadClientData();
    } catch (err) {
      setToast({ message: friendlyError(err, 'Finalizar proceso'), type: 'error' });
    } finally {
      setIsFinalizingBatch(false);
    }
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

  const handleSaveStatus = async (idContrato, newStatus) => {
    try {
      await contractService.updateState(idContrato, newStatus);
      setToast({ message: `Estado actualizado a "${newStatus}".`, type: 'success' });
      setIsStatusModalOpen(false);
      loadClientData();
    } catch (e) {
      setToast({ message: e.message, type: 'error' });
    }
  };

  const handleDeleteContract = async (idContrato) => {
    try {
      await contractService.delete(idContrato);
      setToast({ message: 'Contrato desactivado correctamente.', type: 'success' });
      loadClientData();
    } catch (e) {
      setToast({ message: e.message, type: 'error' });
    }
  };

  const handleReactivateContract = async (idContrato) => {
    try {
      await contractService.update(idContrato, { activo: true, estado: 'Activo' });
      setToast({ message: 'Contrato reactivado exitosamente.', type: 'success' });
      setStatusTab('activos');
      loadClientData();
    } catch (e) {
      setToast({ message: e.message || 'Error al reactivar contrato.', type: 'error' });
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
      const emp = employees.find((e) => String(e.idEmpleado) === String(contract.idEmpleado) || e.alias === contract.idEmpleado);
      await contractService.generateDocument(docType, contract, client || {}, emp || {});
      setToast({ message: `¡Documento Word "${label}" generado y descargado con éxito!`, type: 'success' });
    } catch (err) {
      console.error('Error al generar documento Word:', err);
      setToast({ message: friendlyError(err, 'Generar documento'), type: 'error' });
    } finally {
      setDownloadingDoc(null);
    }
  };



  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 px-8 text-center">
        <Loader2 size={36} className="animate-spin text-(--accent) mb-3" />
        <h3 className="text-base font-semibold text-(--text-primary)">Cargando información del cliente...</h3>
        <p className="text-xs text-(--text-muted) mt-1">Obteniendo expediente y contratos asociados</p>
      </div>
    );
  }

  if (loadError || !client) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-6 text-center max-w-md mx-auto">
        <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-4 shadow-xs">
          <AlertCircle size={28} />
        </div>
        <h3 className="text-lg font-bold text-(--text-primary) mb-1">
          {loadError ? 'Error al cargar el expediente' : 'Cliente no encontrado'}
        </h3>
        <p className="text-sm text-(--text-secondary) mb-6">
          {loadError || 'No se pudo encontrar el expediente del cliente solicitado o el identificador no es válido.'}
        </p>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/clientes')}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-(--border) py-2 px-4.5 text-xs font-semibold bg-(--bg-surface) text-(--text-secondary) hover:bg-(--bg-hover) hover:border-[#cbd5e1] transition-all cursor-pointer shadow-xs"
          >
            ← Volver a Clientes
          </button>
          <button
            onClick={loadClientData}
            className="inline-flex items-center justify-center gap-1.5 rounded-full py-2 px-4.5 text-xs font-semibold bg-(--accent) text-white hover:bg-(--accent-hover) transition-all cursor-pointer shadow-xs"
          >
            <RefreshCw size={13} /> Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-22.5">
      <button
 className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-[0.4rem] px-[0.9rem] text-[0.8rem] bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1] mb-5"
        onClick={() => navigate('/clientes')}
      >
        ← Volver a Clientes
      </button>

      {/* Inactive Client Notice */}
      {(client.activo === false || client.estado === 'Inactivo') && (
        <div className="bg-slate-100 border border-slate-300 text-slate-700 rounded-xl p-3 px-4 mb-4 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} className="text-amber-600 shrink-0" />
            <span className="text-sm font-semibold">
              Este cliente se encuentra <span className="text-rose-600 font-bold uppercase">Inactivo</span>. El expediente está archivado en modo lectura.
            </span>
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition cursor-pointer shadow-xs"
            onClick={handleReactivateClient}
          >
            <RotateCcw size={13} /> Reactivar Cliente
          </button>
        </div>
      )}

      {/* Blacklist / No Atender Notice */}
      {client.listaNegra && (
        <div className="bg-rose-50 border-2 border-rose-300 text-rose-950 rounded-2xl p-4 px-5 mb-4 flex items-center justify-between gap-4 shadow-xs flex-wrap sm:flex-nowrap">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
              <ShieldAlert size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-extrabold text-xs uppercase tracking-wider text-white bg-rose-700 px-2.5 py-0.5 rounded-full shadow-xs">
                  LISTA NEGRA — NO ATENDER
                </span>
                <span className="text-xs text-rose-800 font-semibold">
                  Se recomienda no realizar contratos ni transacciones con este cliente.
                </span>
              </div>
              {client.motivoListaNegra && (
                <p className="text-xs text-rose-900 mt-1 mb-0 font-medium">
                  <strong>Motivo registrado:</strong> {client.motivoListaNegra}
                </p>
              )}
              {client.fechaListaNegra && (
                <span className="text-[0.7rem] text-rose-600 block mt-0.5">
                  Registrado el: {client.fechaListaNegra}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsBlacklistModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white text-rose-700 border border-rose-300 hover:bg-rose-100 transition cursor-pointer shadow-xs shrink-0"
          >
            Gestionar Lista Negra
          </button>
        </div>
      )}

      {/* Client Profile Header Card */}
      <div className={`border rounded-(--r-2xl) p-6 shadow-(--shadow-xs) mb-7 ${
        client.listaNegra
          ? 'bg-rose-50/20 border-rose-300'
          : client.activo === false || client.estado === 'Inactivo'
          ? 'bg-slate-50/90 border-slate-300'
          : 'bg-(--bg-surface) border-(--border-light)'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-stretch lg:justify-between gap-6">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className={`text-[1.85rem] mt-[0.1rem] ${client.activo === false || client.estado === 'Inactivo' ? 'text-slate-600' : 'text-[#0f172a]'}`}>
                {client.nombreCliente}
              </h1>
              {client.listaNegra && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-300 uppercase tracking-wider">
                  <ShieldAlert size={13} className="text-rose-600" />
                  No Atender
                </span>
              )}
              {(client.activo === false || client.estado === 'Inactivo') && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200 text-slate-700 uppercase tracking-wider">
                  Inactivo
                </span>
              )}
            </div>

            {/* DUI Photos */}
            {(client.duiFrente || client.duiVuelto) && (
              <div className="mt-3 mb-3">
                <div className="flex items-center justify-start gap-3 mb-2 flex-wrap">
                  <span className="text-[0.75rem] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <CreditCard size={14} className="text-(--accent)" /> Fotografías del DUI
                  </span>
                  <span className="text-[0.7rem] text-(--text-muted) italic flex items-center gap-1">
                    <ZoomIn size={12} className="text-slate-400" /> Clic en una imagen para ampliar
                  </span>
                </div>

                <div className="flex gap-4 flex-wrap">
                  {client.duiFrente && (
                    <div
                      onClick={() => openDuiViewer('frente')}
                      className="group relative cursor-pointer rounded-xl border border-slate-200 overflow-hidden bg-slate-50 transition-all duration-200 hover:border-(--accent) hover:shadow-md"
                      style={{ width: '180px', height: '112px' }}
                      title="Clic para ampliar DUI Frente"
                    >
                      <img
                        src={getDuiUrl(client.duiFrente)}
                        alt="DUI Frente"
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex flex-col items-center justify-center gap-1 text-white">
                        <ZoomIn size={22} className="drop-shadow-sm text-white" />
                        <span className="text-[0.7rem] font-bold tracking-wide drop-shadow-sm">Ampliar Frente</span>
                      </div>
                      <div className="absolute bottom-1.5 left-1.5 bg-slate-900/80 backdrop-blur-xs text-white text-[0.62rem] font-bold px-2 py-0.5 rounded-full shadow-xs">
                        DUI Frente
                      </div>
                    </div>
                  )}

                  {client.duiVuelto && (
                    <div
                      onClick={() => openDuiViewer('vuelto')}
                      className="group relative cursor-pointer rounded-xl border border-slate-200 overflow-hidden bg-slate-50 transition-all duration-200 hover:border-(--accent) hover:shadow-md"
                      style={{ width: '180px', height: '112px' }}
                      title="Clic para ampliar DUI Reverso"
                    >
                      <img
                        src={getDuiUrl(client.duiVuelto)}
                        alt="DUI Reverso"
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex flex-col items-center justify-center gap-1 text-white">
                        <ZoomIn size={22} className="drop-shadow-sm text-white" />
                        <span className="text-[0.7rem] font-bold tracking-wide drop-shadow-sm">Ampliar Reverso</span>
                      </div>
                      <div className="absolute bottom-1.5 left-1.5 bg-slate-900/80 backdrop-blur-xs text-white text-[0.62rem] font-bold px-2 py-0.5 rounded-full shadow-xs">
                        DUI Reverso
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* If inactive, mask/protect secondary data */}
            {client.activo === false || client.estado === 'Inactivo' ? (
              <div className="overflow-x-auto mt-3">
                <table className="w-auto border-collapse text-[#64748b] text-lg">
                  <tbody>
                    <tr>
                      <td className="py-1 pr-8 align-top whitespace-nowrap"><strong>DUI:</strong> {client.duiCliente}</td>
                      <td className="py-1 pr-8 align-top whitespace-nowrap"><strong>NIT:</strong> <span className="text-slate-400 italic">Archivado</span></td>
                      <td className="py-1 pr-8 align-top whitespace-nowrap"><strong>Tel:</strong> <span className="text-slate-400 italic">No disponible</span></td>
                      <td className="py-1 align-top whitespace-nowrap"><strong>E-mail:</strong> <span className="text-slate-400 italic">No disponible</span></td>
                    </tr>
                    <tr>
                      <td colSpan={4} className="py-1 align-top"><strong>Dirección:</strong> <span className="text-slate-400 italic">Expediente inactivo</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (() => {
              const calcEdad = (() => {
                if (client.fechaNacimientoCliente) {
                  const birth = new Date(String(client.fechaNacimientoCliente).replace(' ', 'T'));
                  if (!isNaN(birth.getTime())) {
                    const today = new Date();
                    let age = today.getFullYear() - birth.getFullYear();
                    const m = today.getMonth() - birth.getMonth();
                    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
                    if (age >= 0) return `${age} años`;
                  }
                }
                return client.edadCliente ? `${client.edadCliente} años` : '—';
              })();
              const shortFields = [
                { label: 'DUI', value: client.duiCliente || '—' },
                { label: 'NIT', value: client.nitCliente || 'N/A' },
                { label: 'Tel', value: client.telefonoCliente || '—' },
                { label: 'E-mail', value: client.emailCliente && client.emailCliente.trim() !== '' ? client.emailCliente : 'N/A' },
                ...(client.fechaExpedicionDocCliente ? [{ label: 'F. Expedición Doc', value: formatDate(client.fechaExpedicionDocCliente) }] : []),
                ...(client.ciudadaniaCliente ? [{ label: 'Ciudadanía', value: client.ciudadaniaCliente }] : []),
                { label: 'Edad', value: calcEdad },
                ...(client.ocupacionActualCliente ? [{ label: 'Ocupación Actual', value: client.ocupacionActualCliente }] : []),
                ...(client.origenIngresosCliente ? [{ label: 'Origen Ingresos', value: client.origenIngresosCliente }] : []),
              ];
              const rows = [];
              for (let i = 0; i < shortFields.length; i += 4) {
                rows.push(shortFields.slice(i, i + 4));
              }
              return (
                <div className="overflow-x-auto mt-3">
                  <table className="w-auto border-collapse text-[#64748b] text-lg">
                    <tbody>
                      {rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((f, cIdx) => (
                            <td
                              key={f.label}
                              className={`py-1 align-top whitespace-nowrap ${cIdx < row.length - 1 ? 'pr-8' : ''}`}
                            >
                              <strong>{f.label}:</strong> {f.value}
                            </td>
                          ))}
                        </tr>
                      ))}
                      <tr>
                        <td colSpan={4} className="py-1 align-top">
                          <strong>Dirección:</strong> {client.direccionCliente || client.domicilioCliente || '—'}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="py-1 align-top">
                          <strong>Comentarios:</strong>{' '}
                          {client.comentarios && client.comentarios.trim() !== '' ? client.comentarios : '—'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>

          <div className="flex flex-row flex-wrap items-center justify-end gap-3 pt-4 border-t border-(--border-light) lg:pt-0 lg:border-t-0 lg:border-l lg:border-(--border-light) lg:pl-6 lg:w-68 lg:shrink-0 lg:flex-col lg:items-stretch lg:justify-center">
            {/* Botón Lista Negra */}
            <button
              className={`lg:w-full inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-3 px-6 text-[0.95rem] shadow-(--shadow-xs) ${
                client.listaNegra
                  ? 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100 hover:border-rose-400'
                  : 'bg-(--bg-surface) text-(--text-secondary) border-(--border) hover:bg-(--bg-hover) hover:border-[#cbd5e1]'
              }`}
              onClick={() => setIsBlacklistModalOpen(true)}
              title="Gestionar condición de Lista Negra de este cliente"
            >
              <ShieldAlert size={17} className={client.listaNegra ? 'text-rose-600' : 'text-slate-400'} />
              {client.listaNegra ? 'En Lista Negra' : 'Lista Negra'}
            </button>

            <button
              className="lg:w-full inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-3 px-6 text-[0.95rem] bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1]"
              onClick={handlePrintDUI}
              title="Imprimir documento de DUI en PDF"
            >
              <Printer size={17} /> Imprimir DUI
            </button>
            <button
              className="lg:w-full inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-3 px-6 text-[0.95rem] bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1] disabled:opacity-60 disabled:cursor-not-allowed"
              onClick={handleGenerateDuiDocx}
              disabled={isGeneratingDocx}
              title="Descargar DUI en Word (.docx)"
            >
              {isGeneratingDocx ? (
                <>
                  <Loader2 size={17} className="animate-spin text-blue-600" /> Generando Word…
                </>
              ) : (
                <>
                  <FileDown size={17} className="text-blue-600" /> Word DUI
                </>
              )}
            </button>
            <button 
              className="lg:w-full inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-3 px-6 text-[0.95rem] bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1]" 
              onClick={() => setIsEditClientModalOpen(true)}
            >
              <Pencil size={16} /> Editar Datos
            </button>
          </div>
        </div>

      </div>

      {/* ── ENCABEZADO Y BUSCADOR DEL LISTADO DE CONTRATOS ── */}
      <div className="flex justify-between items-center mb-3.5 flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0f172a] m-0 flex items-center gap-2">
            <FileText size={18} className="text-(--accent)" /> Contratos del Cliente
          </h2>
          <p className="text-xs text-(--text-muted) mt-0.5">
            {contracts.length} {contracts.length === 1 ? 'contrato registrado' : 'contratos registrados'} ({activeContracts.length} activos o con retraso)
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Status tabs */}
          <div className="inline-flex bg-(--bg-muted) p-1 rounded-full border border-(--border-light) shrink-0 gap-1">
            <button
              type="button"
              className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                statusTab === 'activos'
                  ? 'bg-(--bg-surface) text-(--accent) shadow-(--shadow-xs)'
                  : 'text-(--text-muted) hover:text-(--text-secondary)'
              }`}
              onClick={() => setStatusTab('activos')}
            >
              Vigentes / Activos ({activeContractsCount})
            </button>
            <button
              type="button"
              className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                statusTab === 'inactivos'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200 shadow-(--shadow-xs)'
                  : 'text-(--text-muted) hover:text-(--text-secondary)'
              }`}
              onClick={() => setStatusTab('inactivos')}
            >
              Inactivos ({inactiveContractsCount})
            </button>
          </div>
        </div>
      </div>

      {/* ── TOTALES AL INICIO DEL LISTADO: VALOR PRESTADO, INTS. RENOVAR, CANCELAR ── */}
      <div className="mb-5 bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-5 shadow-(--shadow-xs)">
        <div className="flex items-center justify-between gap-4 flex-wrap pb-4 mb-4 border-b border-(--border-light)">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
              <Coins size={18} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-(--text-primary) m-0 leading-tight">
                Totales de Contratos Activos y Activos con Retraso
              </h3>
              <span className="text-xs text-(--text-muted)">
                Suma acumulada de {activeContracts.length} {activeContracts.length === 1 ? 'contrato activo o con retraso' : 'contratos activos o con retraso'} de este cliente
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeContracts.length > 0 && (
              <button
                type="button"
                onClick={handleSelectAllActive}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                title="Seleccionar o deseleccionar todos los contratos activos y con retraso"
              >
                <CheckSquare size={13} />
                {activeContracts.length > 0 && activeContracts.every(c => selectedContractIds.includes(c.idContrato))
                  ? 'Deseleccionar activos'
                  : 'Seleccionar todos los activos'}
              </button>
            )}
            {hasSelectedContracts && (
              <button
                type="button"
                onClick={clearSelection}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                title="Limpiar selección actual"
              >
                <X size={13} /> Limpiar selección ({selectedContractIds.length})
              </button>
            )}
          </div>
        </div>

        {/* 3 Stats Grid: Valor Prestado, Ints. Renovar, Cancelar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Card 1: Total Valor Prestado */}
          <div className="bg-(--bg-muted) border border-(--border-light) rounded-xl p-4 flex items-center gap-3.5 transition-all hover:border-emerald-300 hover:bg-emerald-50/20">
            <div className="w-11 h-11 rounded-xl bg-emerald-100/90 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 shadow-xs">
              <Wallet size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <span className="block text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">
                Total Valor Prestado
              </span>
              <div className="text-xl font-extrabold text-emerald-700 leading-tight truncate">
                {formatCurrency(totalValorPrestado)}
              </div>
              <span className="text-[0.72rem] text-(--text-muted)">
                Capital en garantía ({activeContracts.length})
              </span>
            </div>
          </div>

          {/* Card 2: Ints. Renovar */}
          <div className="bg-(--bg-muted) border border-(--border-light) rounded-xl p-4 flex items-center gap-3.5 transition-all hover:border-blue-300 hover:bg-blue-50/20">
            <div className="w-11 h-11 rounded-xl bg-blue-100/90 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0 shadow-xs">
              <RefreshCw size={19} />
            </div>
            <div className="flex-1 min-w-0">
              <span className="block text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">
                Ints. Renovar
              </span>
              <div className="text-xl font-extrabold text-blue-700 leading-tight truncate">
                {formatCurrency(totalIntsRenovar)}
              </div>
              <span className="text-[0.72rem] text-(--text-muted)">
                Intereses por renovación
              </span>
            </div>
          </div>

          {/* Card 3: Cancelar */}
          <div className="bg-(--bg-muted) border border-(--border-light) rounded-xl p-4 flex items-center gap-3.5 transition-all hover:border-indigo-300 hover:bg-indigo-50/20">
            <div className="w-11 h-11 rounded-xl bg-indigo-100/90 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0 shadow-xs">
              <CheckCircle2 size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <span className="block text-[0.68rem] font-bold uppercase tracking-wider text-(--text-muted)">
                Cancelar
              </span>
              <div className="text-xl font-extrabold text-indigo-700 leading-tight truncate">
                {formatCurrency(totalCancelar)}
              </div>
              <span className="text-[0.72rem] text-(--text-muted)">
                Total para liquidar
              </span>
            </div>
          </div>
        </div>

        {/* Cola de Trámites en Cuenta (toRenew y toCancel - Sistema Multi-Contrato) */}
        {hasTramites && (
          <div className="mt-3.5 pt-3.5 border-t border-(--border-light) flex items-center justify-between gap-3 flex-wrap bg-gradient-to-r from-amber-50/90 via-emerald-50/70 to-blue-50/80 p-3.5 rounded-2xl border border-amber-300 shadow-xs">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-slate-900 text-white text-xs font-black shadow-xs">
                {toRenew.length + toCancel.length} {toRenew.length + toCancel.length === 1 ? 'trámite en cuenta' : 'trámites en cuenta'}
              </span>

              {toRenew.length > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold">
                  <RefreshCw size={12} /> {toRenew.length} por renovar ({toRenew.map(r => `${r.idContrato}`).join(', ')})
                </span>
              )}

              {toCancel.length > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold">
                  <CheckCircle2 size={12} /> {toCancel.length} por cancelar ({toCancel.map(c => `${c.idContrato}`).join(', ')})
                </span>
              )}

              <span className="text-slate-900 font-extrabold text-sm ml-1">
                Total a Cobrar: <span className="text-emerald-700 text-base font-black">{formatCurrency(totalTramitesMonto)}</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearTramites}
                className="text-xs font-semibold text-rose-700 hover:text-rose-900 bg-white hover:bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
              >
                Limpiar cuenta
              </button>
              <button
                type="button"
                onClick={() => setIsFinalizeConfirmOpen(true)}
                disabled={isFinalizingBatch}
                className="inline-flex items-center gap-1.5 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 px-4 py-2 rounded-xl transition cursor-pointer shadow-md shadow-emerald-600/25 border-none"
              >
                {isFinalizingBatch
                  ? <><Loader2 size={13} className="animate-spin" /> Procesando...</>
                  : <><Check size={14} /> Finalizar Proceso ({formatCurrency(totalTramitesMonto)})</>
                }
              </button>
            </div>
          </div>
        )}

        {/* Selected contracts sub-banner if user checked specific rows (modo secundario) */}
        {!hasTramites && hasSelectedContracts && (
          <div className="mt-3.5 pt-3 border-t border-(--border-light) flex items-center justify-between gap-3 flex-wrap bg-emerald-50/60 p-2.5 px-3.5 rounded-xl border border-emerald-200">
            <div className="flex items-center gap-2 text-xs text-emerald-950 flex-wrap">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white text-[0.7rem] font-bold">
                {selectedContractIds.length}
              </span>
              <span className="font-semibold">
                {selectedContractIds.length === 1 ? 'Contrato seleccionado' : 'Contratos seleccionados'}:
              </span>
              <span className="font-mono text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200">
                {selectedContractIds.map(id => `${id}`).join(', ')}
              </span>
              <span className="text-emerald-800 font-bold ml-1">
                • Cancelar: {formatCurrency(selectedTotalCancelar)}
              </span>
              <span className="text-blue-800 font-bold ml-1">
                • Ints. Renovar: {formatCurrency(selectedTotalRenovar)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearSelection}
                className="text-xs font-semibold text-rose-700 hover:text-rose-900 bg-white hover:bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
              >
                Limpiar selección
              </button>
              <button
                type="button"
                onClick={handleFinalizeProcess}
                className="text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-1 rounded-lg transition-colors cursor-pointer shadow-xs"
              >
                Cobrar Selección
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Buscador y botón Nuevo Contrato (arriba de la tabla, abajo de Totales) */}
      <div className="flex items-center justify-end gap-3 flex-wrap mb-4">
        <div className="relative w-full sm:w-auto">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por prenda o ID..."
            className="w-full sm:w-80 md:w-96 py-3 px-5 pr-10 bg-(--bg-input) border border-(--border) rounded-full text-base text-(--text-primary) outline-none focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] transition-all"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 border-none bg-transparent cursor-pointer p-0"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {client.activo === false || client.estado === 'Inactivo' ? (
          <button
            type="button"
            disabled
            className="inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-transparent font-semibold py-3 px-7 text-base bg-slate-200 text-slate-400 cursor-not-allowed"
            title="No se pueden emitir contratos a clientes inactivos"
          >
            Nuevo Contrato (Inactivo)
          </button>
        ) : (
          <button
            className={`inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 [font-family:var(--font-sans)] font-semibold py-3 px-7 text-base ${
              client.listaNegra
                ? 'bg-rose-600 text-white hover:bg-rose-700 shadow-[0_4px_14px_rgba(225,29,72,0.25)]'
                : 'bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]'
            }`}
            onClick={() => {
              if (client.listaNegra) {
                setIsBlacklistConfirmOpen(true);
              } else {
                setSelectedContract(null);
                setIsContractModalOpen(true);
              }
            }}
          >
            Nuevo Contrato
          </button>
        )}
      </div>

      {/* ── TABLE VIEW ── */}
      {viewMode === 'table' && (
        <div className="flex gap-6 items-start min-w-0">
          <div className="flex-1 min-w-0 bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) overflow-hidden shadow-(--shadow-xs)">
            <div className="overflow-x-auto table-scroll-wrapper">
              <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-(--bg-muted)">
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      ID
                      <ArrowDown size={13} className="text-(--accent)" title="Ordenado de mayor a menor" />
                    </span>
                  </th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Fecha</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Vencimiento</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Fecha Trámite</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Prestado ($)</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Ints. Renovar ($)</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Cancelar / A Pagar ($)</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Original</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap">Estado</th>
                  <th className="text-(--text-muted) text-[0.72rem] font-bold uppercase tracking-wider py-[0.85rem] px-5 border-b border-(--border-light) whitespace-nowrap text-right pr-6">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredContracts.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="text-center py-16 px-8 text-(--text-muted)">
                      <p className="text-[0.9rem] text-(--text-muted) mt-[0.35rem]">Este cliente no posee contratos registrados.</p>
                    </td>
                  </tr>
                ) : (
                  filteredContracts.map((c) => {
                    const renewItem = toRenew.find(x => x.idContrato === c.idContrato);
                    const cancelItem = toCancel.find(x => x.idContrato === c.idContrato);
                    const isEnTramite = !!renewItem || !!cancelItem;
                    const isChecked = selectedContractIds.includes(c.idContrato);
                    const isInactive = c.activo === false || c.estado === 'Inactivo';

                    let rowStyle = 'cursor-pointer transition-[background] duration-100 ease-in-out last:[&>td]:border-b-0 ';
                    if (isInactive) {
                      rowStyle += 'bg-slate-50/70 opacity-75';
                    } else if (renewItem) {
                      rowStyle += 'bg-amber-100/70 border-l-4 border-l-amber-500 shadow-xs';
                    } else if (cancelItem) {
                      rowStyle += 'bg-emerald-100/70 border-l-4 border-l-emerald-500 shadow-xs';
                    } else if (isChecked) {
                      rowStyle += 'bg-emerald-50/70 hover:bg-emerald-100/60';
                    } else {
                      rowStyle += 'hover:bg-(--bg-muted)';
                    }

                    return (
                      <tr
                        key={c.idContrato}
                        onClick={() => { setContractForDetail(c); setIsDetailModalOpen(true); }}
                        className={rowStyle}
                      >
                        <td className="py-4 px-5 border-b border-(--border-light) align-middle font-bold text-[#0f172a]">{c.idContrato}</td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">{formatDate(c.fechaExpedicion)}</td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">{formatDate(c.fechaVencimiento)}</td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle whitespace-nowrap">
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
                        <td className="py-4 px-5 border-b border-(--border-light) align-middle font-bold text-[#059669]">{formatCurrency(c.cantidadPrestada)}</td>
                        <td className="py-4 px-5 border-b border-(--border-light) align-middle font-bold text-[#2563eb]">{formatCurrency(getContractRenovar(c))}</td>
                        <td className="py-4 px-5 border-b border-(--border-light) align-middle font-bold text-[#4f46e5]">{formatCurrency(getContractCancelar(c))}</td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">{c.idOriginal ? `${c.idOriginal}` : 'Original'}</td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle">
                          <div className="flex flex-col gap-1 items-start">
                            <Badge status={c.estado} />
                            {renewItem && (
                              <span className="inline-flex items-center gap-1 text-[0.68rem] font-black text-amber-950 bg-amber-200 px-2 py-0.5 rounded-full border border-amber-400">
                                <RefreshCw size={10} /> Por Renovar
                                {renewItem.tipoTransaccion === 'Abono' && ` (+${formatCurrency(renewItem.montoTransaccion)})`}
                                {renewItem.tipoTransaccion === 'Sobreprestamo' && ` (-${formatCurrency(renewItem.montoTransaccion)})`}
                              </span>
                            )}
                            {cancelItem && (
                              <span className="inline-flex items-center gap-1 text-[0.68rem] font-black text-emerald-950 bg-emerald-200 px-2 py-0.5 rounded-full border border-emerald-400">
                                <CheckCircle2 size={10} /> Por Cancelar
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-5 border-b border-(--border-light) text-(--text-secondary) align-middle text-right pr-6" onClick={e => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1.5">
                            {!isInactive && isEnTramite && (
                              <button
                                type="button"
                                onClick={(e) => deleteTramite(c.idContrato, e)}
                                className="inline-flex items-center justify-center gap-1 py-1 px-3 rounded-full text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-300 cursor-pointer transition shadow-2xs"
                                title="Quitar trámite de la cuenta"
                              >
                                <X size={13} className="text-rose-600" /> Quitar
                              </button>
                            )}
                            <ActionBtn
                              variant="view"
                              tip="Ver detalle"
                              onClick={() => { setContractForDetail(c); setIsDetailModalOpen(true); }}
                            >
                              <Eye size={17} />
                            </ActionBtn>
                            {!isInactive && (
                              <ActionBtn
                                variant="edit"
                                tip="Editar"
                                onClick={() => { setSelectedContract(c); setIsContractModalOpen(true); }}
                              >
                                <Pencil size={16} />
                              </ActionBtn>
                            )}
                            {!isInactive && !isContractClosed(c) && !isEnTramite && (
                              <ActionBtn
                                variant="special"
                                tip="Renovar (con opción de abono)"
                                onClick={() => handleRenewContract(c)}
                              >
                                <RefreshCw size={15} />
                              </ActionBtn>
                            )}
                            {!isInactive && !isContractClosed(c) && !isEnTramite && (
                              <ActionBtn
                                variant="cancel"
                                tip="Cancelar / Liquidar contrato"
                                onClick={() => handleAddToCancel(c)}
                              >
                                <CheckCircle2 size={15} />
                              </ActionBtn>
                            )}
                            {!isInactive && (
                              <ActionBtn
                                variant="doc"
                                tip="Duplicar"
                                onClick={() => handleDuplicateContract(c)}
                              >
                                <Copy size={15} />
                              </ActionBtn>
                            )}
                            {isInactive ? (
                              <ActionBtn
                                variant="restore"
                                tip="Reactivar contrato"
                                onClick={() => handleReactivateContract(c.idContrato)}
                              >
                                <RotateCcw size={15} />
                              </ActionBtn>
                            ) : (
                              !isEnTramite && (
                                <ActionBtn
                                  variant="danger"
                                  tip="Desactivar"
                                  onClick={() => {
                                    if (isContractClosed(c)) {
                                      setToast({ message: 'No puedes eliminar un registro finalizado.', type: 'warning' });
                                    } else {
                                      setConfirmDelete({ isOpen: true, id: c.idContrato });
                                    }
                                  }}
                                >
                                  <Trash2 size={15} />
                                </ActionBtn>
                              )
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
        </div>
      )}

      {/* ── CARDS VIEW ── */}
      {viewMode === 'cards' && (
        <div className="flex flex-col min-w-0">
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(310px,1fr))] max-[640px]:grid-cols-1">
            {filteredContracts.length === 0 && (
              <div className="text-center text-(--text-muted) col-span-full p-12">
                <p className="text-[0.9rem] text-(--text-muted) mt-[0.35rem]">Este cliente no posee contratos registrados.</p>
              </div>
            )}
            {filteredContracts.map((c) => {
              const renewItem = toRenew.find(x => x.idContrato === c.idContrato);
              const cancelItem = toCancel.find(x => x.idContrato === c.idContrato);
              const isEnTramite = !!renewItem || !!cancelItem;
              const isChecked = selectedContractIds.includes(c.idContrato);
              const isInactive = c.activo === false || c.estado === 'Inactivo';

              let cardBorderClass = 'border-(--border-light) hover:border-[#e2e8f0]';
              if (isInactive) {
                cardBorderClass = 'border-slate-200 bg-slate-50/60 opacity-80';
              } else if (renewItem) {
                cardBorderClass = 'border-amber-400 bg-amber-50/40 shadow-xs shadow-amber-500/10';
              } else if (cancelItem) {
                cardBorderClass = 'border-emerald-400 bg-emerald-50/40 shadow-xs shadow-emerald-500/10';
              } else if (isChecked) {
                cardBorderClass = 'border-emerald-500 bg-emerald-50/20 shadow-[0_0_0_1.5px_rgba(5,150,105,0.25)]';
              }

              return (
                <motion.div
                  key={c.idContrato}
                  whileHover={{ y: -4 }}
                  transition={cardHover}
                  onClick={() => { setContractForDetail(c); setIsDetailModalOpen(true); }}
                  className={`cursor-pointer bg-(--bg-surface) border rounded-(--r-2xl) p-5 flex flex-col gap-3 shadow-(--shadow-xs) transition-all duration-200 ease-in-out hover:shadow-(--shadow-md) ${cardBorderClass}`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-start gap-2.5">
                      {!isInactive && (
                        <input
                          type="checkbox"
                          className="mt-0.5 w-4 h-4 rounded text-(--accent) accent-(--accent) cursor-pointer shrink-0 transition-transform active:scale-95"
                          checked={isChecked}
                          onClick={e => e.stopPropagation()}
                          onChange={(e) => toggleSelectContract(c.idContrato, e)}
                        />
                      )}
                      <div>
                        <div className="text-[0.7rem] font-bold text-(--text-muted) uppercase tracking-wider">Contrato {c.idContrato}{c.idOriginal ? ` · Renueva ${c.idOriginal}` : ''}</div>
                        <div className="text-[0.95rem] font-bold text-(--text-primary) leading-[1.3] mt-[0.1rem]">{c.prenda || 'Sin descripción'}</div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge status={c.estado} />
                      {renewItem && (
                        <span className="text-[0.68rem] font-black text-amber-950 bg-amber-200 px-2 py-0.5 rounded-full border border-amber-400">
                          Por Renovar
                          {renewItem.tipoTransaccion === 'Abono' && ` (+${formatCurrency(renewItem.montoTransaccion)})`}
                          {renewItem.tipoTransaccion === 'Sobreprestamo' && ` (-${formatCurrency(renewItem.montoTransaccion)})`}
                        </span>
                      )}
                      {cancelItem && (
                        <span className="text-[0.68rem] font-black text-emerald-950 bg-emerald-200 px-2 py-0.5 rounded-full border border-emerald-400">
                          Por Cancelar
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-[0.35rem] text-[0.8rem] border-t border-(--border-light) pt-[0.7rem]">
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-[0.3rem] font-medium text-(--text-muted)">Expedición</span>
                      <span className="font-semibold text-(--text-primary)">{formatDate(c.fechaExpedicion)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-[0.3rem] font-medium text-(--text-muted)">Fecha Trámite</span>
                      {(() => {
                        const ft = c.fechaTramite || (c.estado === 'Renovado' ? c.fechaRenovado : null);
                        const formatted = formatDate(ft);
                        return ft && formatted !== '—' ? (
                          <span className="font-semibold text-(--text-primary)">{formatted}</span>
                        ) : (
                          <span className="text-[0.72rem] font-semibold text-slate-400 uppercase tracking-wide">NO APLICA</span>
                        );
                      })()}
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-[0.3rem] font-medium text-(--text-muted)">Prestado</span>
                      <span className="text-[1.1rem] font-extrabold text-(--accent)">{formatCurrency(c.cantidadPrestada)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-[0.3rem] font-medium text-(--text-muted)">Ints. Renovar</span>
                      <span className="font-bold text-[#2563eb] text-sm">{formatCurrency(getContractRenovar(c))}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="flex items-center gap-[0.3rem] font-medium text-(--text-muted)">Cancelar / Liquidar</span>
                      <span className="font-bold text-[#4f46e5] text-sm">{formatCurrency(getContractCancelar(c))}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 mt-auto pt-[0.6rem] border-t border-(--border-light)" onClick={e => e.stopPropagation()}>
                    {!isInactive && isEnTramite && (
                      <button
                        type="button"
                        onClick={(e) => deleteTramite(c.idContrato, e)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-300 cursor-pointer transition flex-1"
                        title="Quitar trámite de la cuenta"
                      >
                        <X size={13} className="text-rose-600" /> Quitar
                      </button>
                    )}
                    <button
                      type="button"
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer transition flex-1"
                      onClick={() => { setContractForDetail(c); setIsDetailModalOpen(true); }}
                    >
                      <Eye size={13} /> Ver
                    </button>
                    {!isInactive && !isContractClosed(c) && !isEnTramite && (
                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer transition flex-1"
                        onClick={() => handleRenewContract(c)}
                      >
                        <RefreshCw size={13} /> Renovar
                      </button>
                    )}
                    {!isInactive && !isContractClosed(c) && !isEnTramite && (
                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-300 cursor-pointer transition flex-1"
                        title="Cancelar / Liquidar contrato"
                        onClick={() => handleAddToCancel(c)}
                      >
                        <CheckCircle2 size={13} /> Cancelar
                      </button>
                    )}
                    {!isInactive && (
                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-(--accent) bg-transparent hover:bg-(--accent-light) border border-(--accent-border) cursor-pointer transition flex-1"
                        onClick={() => { setSelectedContract(c); setIsContractModalOpen(true); }}
                      >
                        <Pencil size={13} /> Editar
                      </button>
                    )}
                    {isInactive ? (
                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-3 rounded-full text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer transition flex-1"
                        title="Reactivar contrato"
                        onClick={() => handleReactivateContract(c.idContrato)}
                      >
                        <RotateCcw size={13} /> Reactivar
                      </button>
                    ) : (
                      !isEnTramite && (
                        <button
                          type="button"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-rose-200 cursor-pointer bg-rose-50 text-rose-600 hover:bg-rose-100 transition shrink-0"
                          title="Desactivar"
                          onClick={() => {
                            if (isContractClosed(c)) {
                              setToast({ message: 'No puedes eliminar un registro finalizado.', type: 'warning' });
                            } else {
                              setConfirmDelete({ isOpen: true, id: c.idContrato });
                            }
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      )
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Floating Checkout Footer */}
      <div className="fixed bottom-0 left-(--sidebar-w) right-0 bg-white border-t border-[#e2e8f0] py-[0.85rem] px-10 flex justify-between items-center z-90 shadow-[0_-4px_15px_rgba(0,0,0,0.05)]">
        <div className="flex items-center gap-4">
          <div>
            <span className="text-xs text-[#64748b] uppercase font-bold">
              {hasTramites ? 'Total Acumulado en Cuenta' : 'Total Acumulado a Cobrar'}
            </span>
            <div className={`text-2xl font-extrabold ${totalTramitesMonto < 0 ? 'text-amber-600' : hasTramites ? 'text-emerald-700' : 'text-[#059669]'}`}>
              {formatCurrency(hasTramites ? totalTramitesMonto : totalAmountToPay)}
            </div>
          </div>
          {hasTramites ? (
            <div className="hidden sm:flex items-center gap-2 pl-4 border-l border-slate-200">
              {toRenew.length > 0 && (
                <span className="text-xs font-extrabold px-3 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-full flex items-center gap-1.5">
                  <RefreshCw size={12} /> {toRenew.length} por renovar
                </span>
              )}
              {toCancel.length > 0 && (
                <span className="text-xs font-extrabold px-3 py-1 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-full flex items-center gap-1.5">
                  <CheckCircle2 size={12} /> {toCancel.length} por cancelar
                </span>
              )}
            </div>
          ) : (
            selectedContractIds.length > 0 && (
              <div className="hidden sm:flex items-center gap-2 pl-4 border-l border-slate-200">
                <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full">
                  {selectedContractIds.length} {selectedContractIds.length === 1 ? 'contrato seleccionado' : 'contratos seleccionados'}
                </span>
              </div>
            )
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {hasTramites ? (
            <>
              <button
                type="button"
                onClick={clearTramites}
                className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out whitespace-nowrap font-semibold py-[0.6rem] px-5 text-sm border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              >
                Limpiar Cuenta
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-extrabold py-[0.6rem] px-6 text-sm bg-emerald-600 text-white shadow-[0_4px_14px_rgba(5,150,105,0.3)] hover:bg-emerald-700 hover:shadow-[0_6px_20px_rgba(5,150,105,0.35)] disabled:opacity-60 disabled:cursor-not-allowed"
                onClick={() => setIsFinalizeConfirmOpen(true)}
                disabled={isFinalizingBatch}
              >
                {isFinalizingBatch
                  ? <><Loader2 size={15} className="animate-spin" /> Procesando...</>
                  : <><Check size={16} /> Finalizar Proceso ({formatCurrency(totalTramitesMonto)})</>
                }
              </button>
            </>
          ) : (
            <button
              className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-semibold py-[0.6rem] px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]"
              onClick={handleFinalizeProcess}
            >
              Finalizar Proceso
            </button>
          )}
        </div>
      </div>

      <ContractDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => { setIsDetailModalOpen(false); setContractForDetail(null); }}
        contract={contractForDetail}
        client={client}
        onEdit={(c) => { setSelectedContract(c); setIsContractModalOpen(true); }}
        onCancel={(c) => {
          if (['Cancelado', 'Renovado', 'Vendido', 'Liquidado'].includes(c.estado)) {
            setToast({ message: 'El contrato ya está finalizado.', type: 'warning' });
          } else {
            handleAddToCancel(c);
          }
        }}
        onRenew={(c) => {
          setIsDetailModalOpen(false);
          setContractForDetail(null);
          setContractToRenewModal(c);
        }}
        onDuplicate={handleDuplicateContract}
        onTransferToInventory={(c) => setContractForTransfer(c)}
        onDownloadDoc={handleDownloadWordDoc}
        downloadingDoc={downloadingDoc}
      />

      <ContractModal
        isOpen={isContractModalOpen}
        onClose={() => {
          setIsContractModalOpen(false);
          setSelectedContract(null);
        }}
        contract={selectedContract}
        preselectedClientId={client.idCliente}
        clients={[client]}
        employees={employees}
        defaultInterest={defaultInterest}
        onSave={handleSaveContract}
        onOpenDocument={handleOpenDocument}
        onDuplicate={handleDuplicateContract}
        onRenew={(c, prefill) => handleDirectRenewFromEdit(c, prefill)}
        onCancel={(c) => handleAddToCancel(c)}
        simplified={true}
        onTransferToInventory={(c) => setContractForTransfer(c)}
      />

      <TransferToInventoryModal
        isOpen={!!contractForTransfer}
        onClose={() => setContractForTransfer(null)}
        contract={contractForTransfer}
        clientName={client?.nombreCliente || ''}
        onSuccess={(msg) => {
          setToast({ message: msg, type: 'success' });
          setIsContractModalOpen(false);
          setSelectedContract(null);
          loadClientData();
        }}
        onError={(msg) => setToast({ message: msg, type: 'error' })}
      />

      <ContractStatusModal
        isOpen={isStatusModalOpen}
        onClose={() => { setIsStatusModalOpen(false); setContractForStatus(null); }}
        contract={contractForStatus}
        onSave={handleSaveStatus}
      />

      <DocumentPreviewModal
        isOpen={isDocModalOpen}
        onClose={() => {
          setIsDocModalOpen(false);
          setActiveDoc(null);
        }}
        docType={activeDoc?.type}
        contract={activeDoc?.contract}
        client={activeDoc?.client}
      />

      <FinalizeProcessModal
        isOpen={isFinalizeModalOpen}
        onClose={() => setIsFinalizeModalOpen(false)}
        client={client}
        contracts={contracts}
        employees={employees}
        initialSelectedIds={selectedContractIds.length > 0 ? selectedContractIds : null}
        onSuccess={(msg) => {
          setToast({ message: msg, type: 'success' });
          loadClientData();
        }}
      />

      <ClientModal
        isOpen={isEditClientModalOpen}
        onClose={() => setIsEditClientModalOpen(false)}
        client={client}
        onSave={handleSaveClient}
      />

      <BlacklistModal
        isOpen={isBlacklistModalOpen}
        onClose={() => setIsBlacklistModalOpen(false)}
        client={client}
        onSave={async (id, data) => {
          try {
            await clientService.toggleListaNegra(id, data);
            setToast({
              message: data.listaNegra
                ? 'Cliente incluido en la Lista Negra (No atender).'
                : 'Cliente retirado de la Lista Negra.',
              type: 'success'
            });
            loadClientData();
          } catch (err) {
            setToast({ message: friendlyError(err, 'Lista negra'), type: 'error' });
          }
        }}
      />

      <ConfirmDialog
        isOpen={isBlacklistConfirmOpen}
        title="Advertencia: Cliente en Lista Negra (No Atender)"
        message={`ADVERTENCIA: Este cliente está registrado en la Lista Negra (No atender).${client?.motivoListaNegra ? ` Motivo: "${client.motivoListaNegra}".` : ''} Se recomienda rechazar operaciones con este expediente. ¿Desea continuar y emitir el contrato de todas formas?`}
        confirmLabel="Continuar de todos modos"
        cancelLabel="Cancelar"
        danger={true}
        onConfirm={() => {
          setIsBlacklistConfirmOpen(false);
          setSelectedContract(null);
          setIsContractModalOpen(true);
        }}
        onCancel={() => setIsBlacklistConfirmOpen(false)}
      />

      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        title="Eliminar Contrato"
        message="¿Estás seguro de que deseas eliminar este contrato? Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        onConfirm={async () => {
          await handleDeleteContract(confirmDelete.id);
          setConfirmDelete({ isOpen: false, id: null });
        }}
        onCancel={() => setConfirmDelete({ isOpen: false, id: null })}
      />

      <ConfirmDialog
        isOpen={confirmCancel.isOpen}
        title="Cancelar Contrato"
        message="¿Estás seguro de que deseas cancelar este contrato?"
        confirmLabel="Sí, cancelar"
        cancelLabel="No"
        onConfirm={async () => {
          await contractService.updateState(confirmCancel.id, 'Cancelado');
          setToast({ message: 'Contrato cancelado correctamente.', type: 'success' });
          setConfirmCancel({ isOpen: false, id: null });
          loadClientData();
        }}
        onCancel={() => setConfirmCancel({ isOpen: false, id: null })}
      />

      {/* Modal de Configuración de Renovación (con opción de Abono / Sobrepréstamo) */}
      {contractToRenewModal && (
        <QuickRenewModal
          contract={contractToRenewModal}
          employees={employees}
          defaultInterest={defaultInterest}
          onClose={() => { setContractToRenewModal(null); setRenewModalPrefill({ tipoTransaccion: '', montoTransaccion: '' }); }}
          onConfirm={handleConfirmRenewModal}
          initialTipo={renewModalPrefill.tipoTransaccion}
          initialMonto={renewModalPrefill.montoTransaccion}
          initialIntsRenovar={
            parseFloat(contractToRenewModal.aPagarRenovar) > 0
              ? parseFloat(contractToRenewModal.aPagarRenovar)
              : parseFloat(calculateContractFields(contractToRenewModal.cantidadPrestada, contractToRenewModal.interes ?? defaultInterest ?? 9.4).suma)
          }
        />
      )}

      {/* ConfirmDialog para Finalizar Proceso Multi-Contrato */}
      <ConfirmDialog
        isOpen={isFinalizeConfirmOpen}
        title="Finalizar Proceso de Trámites"
        message={`¿Está seguro de que desea finalizar el proceso para este cliente?\n\n• ${toRenew.length} contrato(s) por renovar\n• ${toCancel.length} contrato(s) por cancelar / liquidar\n• Monto total a cobrar en caja: ${formatCurrency(totalTramitesMonto)}`}
        confirmLabel={isFinalizingBatch ? "Procesando..." : "Sí, Finalizar Proceso"}
        cancelLabel="Volver"
        danger={false}
        onConfirm={handleExecuteFinalizeProcess}
        onCancel={() => setIsFinalizeConfirmOpen(false)}
      />

      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'success' })} />

      {/* Lightbox Modal para Ampliar Fotografías del DUI */}
      {expandedDui && client && (
        <div
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-500 flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease]"
          onClick={() => setExpandedDui(null)}
        >
          <div
            className="relative bg-(--bg-surface) rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full flex flex-col overflow-hidden max-h-[92vh] animate-[modalIn_0.2s_ease]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button pinned top-right */}
            <button
              type="button"
              onClick={() => setExpandedDui(null)}
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
              title="Cerrar"
            >
              <X size={16} />
            </button>

            {/* Header */}
            <div className="p-4 pl-6 pr-14 border-b border-slate-100 flex items-center justify-between flex-wrap gap-3 bg-slate-50/70">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-(--accent-light) text-(--accent) flex items-center justify-center font-bold">
                  <CreditCard size={18} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-800 leading-tight">
                    {expandedDui === 'frente' ? 'DUI Frente' : 'DUI Reverso'} — {client.nombreCliente}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    DUI: <span className="font-semibold text-slate-700">{client.duiCliente || 'No especificado'}</span>
                  </p>
                </div>
              </div>

              {/* Controls & Switcher */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Switch between Frente and Reverso if both exist */}
                {client.duiFrente && client.duiVuelto && (
                  <div className="flex items-center bg-slate-200/70 p-1 rounded-xl gap-1 mr-1">
                    <button
                      type="button"
                      onClick={() => { setExpandedDui('frente'); setDuiRotation(0); setDuiZoom(1); }}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer border-none ${
                        expandedDui === 'frente'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 bg-transparent'
                      }`}
                    >
                      Frente
                    </button>
                    <button
                      type="button"
                      onClick={() => { setExpandedDui('vuelto'); setDuiRotation(0); setDuiZoom(1); }}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer border-none ${
                        expandedDui === 'vuelto'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 bg-transparent'
                      }`}
                    >
                      Reverso
                    </button>
                  </div>
                )}

                {/* Rotate button */}
                <button
                  type="button"
                  onClick={() => setDuiRotation((prev) => (prev + 90) % 360)}
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                  title="Girar 90°"
                >
                  <RotateCw size={15} />
                </button>

                {/* Zoom In */}
                <button
                  type="button"
                  onClick={() => setDuiZoom((prev) => Math.min(prev + 0.25, 2.5))}
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                  title="Acercar"
                >
                  <ZoomIn size={15} />
                </button>

                {/* Zoom Out */}
                <button
                  type="button"
                  onClick={() => setDuiZoom((prev) => Math.max(prev - 0.25, 0.75))}
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                  title="Alejar"
                >
                  <ZoomOut size={15} />
                </button>

                {/* Print button */}
                <button
                  type="button"
                  onClick={handlePrintDUI}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                  title="Imprimir documento de DUI"
                >
                  <Printer size={14} /> Imprimir
                </button>

                {/* Word export button */}
                <button
                  type="button"
                  onClick={handleGenerateDuiDocx}
                  disabled={isGeneratingDocx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  title="Descargar DUI como documento Word (.docx)"
                >
                  {isGeneratingDocx
                    ? <><Loader2 size={14} className="animate-spin" /> Generando…</>
                    : <><FileDown size={14} /> Word</>
                  }
                </button>
              </div>
            </div>

            {/* Image Body */}
            <div className="flex-1 overflow-hidden p-6 bg-slate-900/5 flex items-center justify-center min-h-[380px] max-h-[72vh]">
              <div className="relative overflow-auto max-w-full max-h-full flex items-center justify-center">
                <img
                  src={expandedDui === 'frente' ? getDuiUrl(client.duiFrente) : getDuiUrl(client.duiVuelto)}
                  alt={expandedDui === 'frente' ? 'DUI Frente' : 'DUI Reverso'}
                  style={{
                    transform: `rotate(${duiRotation}deg) scale(${duiZoom})`,
                    transition: 'transform 0.2s ease-out'
                  }}
                  className="max-w-full max-h-[68vh] object-contain rounded-xl shadow-lg border border-slate-200 bg-white"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="py-2.5 px-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Consejo: Puedes girar y acercar la imagen para leer detalles del documento con claridad</span>
              <button
                type="button"
                onClick={() => { setDuiRotation(0); setDuiZoom(1); }}
                className="text-(--accent) hover:underline font-semibold bg-transparent border-none cursor-pointer"
              >
                Restablecer vista
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
