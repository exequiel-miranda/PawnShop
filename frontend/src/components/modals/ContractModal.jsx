import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Modal } from '../ui/Modal';
import { AlertModal } from '../ui/AlertModal';
import { DatePicker } from '../ui/DatePicker';
import { contractService, calculateContractFields, calculateProratedInterest, getContractStartDate } from '../../services/contractService';
import { clientService } from '../../services/clientService';
import { User, FileText, Printer, Copy, RotateCw, RefreshCw, Check, XCircle, UserPlus, Pencil, Loader2, ShieldAlert, ArrowDownUp, Zap, Plus, Trash2, PackageCheck, Sparkles, PackagePlus } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import { ClientModal } from './ClientModal';
import { authService } from '../../services/authService';

const calcVencimiento = (fechaExp, plazo = 30) => {
  if (!fechaExp) return '';
  try {
    const s = String(fechaExp).trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const d = m
      ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0)
      : new Date(s.replace(' ', 'T'));
    if (isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + (parseInt(plazo, 10) || 30));
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${mo}-${day}`;
  } catch (_) {
    return '';
  }
};

const parseAmount = (val) => {
  if (val == null || val === '') return 0;
  const normalized = String(val).replace(',', '.');
  const num = parseFloat(normalized);
  return isNaN(num) ? 0 : num;
};

const makeEmptyPrenda = (idx = 0, desc = '') => ({
  idPrenda: `P${idx + 1}_${Date.now().toString(36)}`,
  descripcion: desc,
  orden: idx + 1,
  trasladadaAInventario: false,
  idInventario: null,
  codigoArticulo: '',
  fechaTraslado: null
});

const buildInitialPrendas = (contract, isDupOrRen = false) => {
  if (contract && Array.isArray(contract.prendas) && contract.prendas.length > 0) {
    return contract.prendas.map((item, idx) => ({
      idPrenda: isDupOrRen ? `P${idx + 1}_${Date.now().toString(36)}` : (item.idPrenda || `P${idx + 1}`),
      descripcion: item.descripcion || '',
      orden: idx + 1,
      trasladadaAInventario: isDupOrRen ? false : Boolean(item.trasladadaAInventario),
      idInventario: isDupOrRen ? null : (item.idInventario ?? null),
      codigoArticulo: isDupOrRen ? '' : (item.codigoArticulo || ''),
      fechaTraslado: isDupOrRen ? null : (item.fechaTraslado || null)
    }));
  }
  if (contract && contract.prenda && String(contract.prenda).trim()) {
    return [makeEmptyPrenda(0, String(contract.prenda).trim())];
  }
  return [makeEmptyPrenda(0)];
};

const getLocalTodayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const ContractModal = ({
  isOpen,
  onClose,
  contract = null,
  preselectedClientId = null,
  clients = [],
  employees = [],
  defaultInterest = 9.4,
  onSave,
  onOpenClientDetails,
  onOpenDocument,
  onOpenStatusModal,
  onDuplicate,
  onClientCreated,
  onRenew,
  onCancel = null,
  onTransferToInventory = null,
  simplified = false
}) => {
  const [isDuplicateMode, setIsDuplicateMode] = useState(false);
  const [isRenewMode, setIsRenewMode] = useState(false);
  const [renewingContractId, setRenewingContractId] = useState(null);
  const [clientContracts, setClientContracts] = useState([]);
  const [isApplyingTransaction, setIsApplyingTransaction] = useState(false);
  const [transactionConfirmOpen, setTransactionConfirmOpen] = useState(false);
  const [userEditedCalcFields, setUserEditedCalcFields] = useState(new Set());

  const isViewing = !isDuplicateMode && !isRenewMode && !!contract?.idContrato;
  const isCreatingNew = !isViewing && !isDuplicateMode && !isRenewMode;
  const isSimplified = Boolean(simplified && !isViewing && !isDuplicateMode && !isRenewMode);
  const prevOpenRef = useRef(false);
  const prevContractRef = useRef(null);
  const justSavedContractIdRef = useRef(null);
  const [hasSavedOnce, setHasSavedOnce] = useState(false);
  const [isDirty, setIsDirty] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [alertModal, setAlertModal] = useState({ isOpen: false, title: '', message: '', variant: 'warning', closeParentOnClose: false });

  const [clientSearch, setClientSearch] = useState('');
  const [isClientDropdownOpen, setIsClientDropdownOpen] = useState(false);
  const [isNewClientModalOpen, setIsNewClientModalOpen] = useState(false);
  const [downloadingDoc, setDownloadingDoc] = useState(null);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const clientDropdownRef = useRef(null);
  const clientSearchInputRef = useRef(null);
  const montoTransaccionInputRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (clientDropdownRef.current && !clientDropdownRef.current.contains(event.target)) {
        setIsClientDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentUser = authService.getCurrentUser();

  const activeEmployees = (employees || []).filter(
    (e) => e && e.estado !== false && e.activo !== false && e.estado !== 'Inactivo'
  );
  const savedLastEmpId = localStorage.getItem('lastEmployee');
  const savedEmp = savedLastEmpId ? activeEmployees.find(e => String(e.idEmpleado) === String(savedLastEmpId)) : null;
  const defaultInitialEmp = savedEmp || ((currentUser && currentUser.estado !== false && currentUser.activo !== false && currentUser.estado !== 'Inactivo')
    ? currentUser
    : (activeEmployees[0] || null));

  const [formData, setFormData] = useState({
    idContrato: '',
    estado: 'Activo',
    idEmpleado: defaultInitialEmp?.idEmpleado || '',
    nombreEmpleado: defaultInitialEmp?.nombreEmpleado || '',
    idCliente: preselectedClientId || '',
    idOriginal: '',
    plazo: 30,
    interes: defaultInterest,
    fechaExpedicion: getLocalTodayStr(),
    fechaVencimiento: '',
    fechaTramite: getLocalTodayStr(),
    fechaEstimada: getLocalTodayStr(),
    fechaMora: '',
    fechaVenta: '',
    factura: '',
    cantidadPrestada: '',
    renovar: '',
    iva: '',
    cantidadPagar: '',
    prenda: '',
    prendas: [makeEmptyPrenda(0)],
    motivo: '',
    comentarios: '',
    notas: '',
    tipoTransaccion: '',
    montoTransaccion: '',
    idEmpleadoTransaccion: currentUser?.idEmpleado || employees[0]?.idEmpleado || '',
    nombreEmpleadoTransaccion: currentUser?.nombreEmpleado || employees[0]?.nombreEmpleado || ''
  });

  const [calculated, setCalculated] = useState({
    cantidadRenovar: '0.00',
    iva: '0.00',
    suma: '0.00',
    cantidadPagar: '0.00'
  });

  // Temporary, isolated date used solely for payment simulation (never saved or synced to formData)
  const [simulatedDate, setSimulatedDate] = useState('');
  const [isLoanAmountEdited, setIsLoanAmountEdited] = useState(false);

  // Load contracts of the currently selected client
  useEffect(() => {
    if (formData.idCliente) {
      contractService.getByCliente(formData.idCliente).then((list) => {
        const filtered = (list || []).filter((c) => String(c.idContrato) !== String(formData.idContrato));
        setClientContracts(filtered);
      }).catch(() => setClientContracts([]));
    } else {
      setClientContracts([]);
    }
  }, [formData.idCliente, formData.idContrato]);

  // Initialize form only when modal opens or contract changes
  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    const contractChanged = isOpen && contract !== prevContractRef.current;
    prevOpenRef.current = isOpen;
    prevContractRef.current = contract;
    if (!isOpen) {
      justSavedContractIdRef.current = null;
      return;
    }
    if (!justOpened && !contractChanged) return;
    if (!justOpened && contract?.idContrato && String(contract.idContrato) === String(justSavedContractIdRef.current)) {
      return;
    }
    justSavedContractIdRef.current = null;
    const isEditExisting = Boolean(
      contract && contract._mode !== 'duplicate' && contract._mode !== 'renew' && contract.idContrato
    );
    setHasSavedOnce(false);
    setIsDirty(!isEditExisting);

    // Reset simulation date to today whenever modal opens or contract changes
    setSimulatedDate('');
    setIsLoanAmountEdited(false);
    setLegacyHint(null);

    if (contract) {
      const mode = contract._mode;
      const isDup = mode === 'duplicate';
      const isRen = mode === 'renew';

      setIsDuplicateMode(isDup);
      setIsRenewMode(isRen);
      setRenewingContractId(isRen ? (contract._originalToRenew || contract.idContrato) : null);

      const contractId = (isDup || isRen) ? '' : contract.idContrato;
      const rootOriginal = contract.idOriginal || contract.idContrato || '';
      const originalId = (isDup || isRen) ? rootOriginal : (contract.idOriginal || '');
      const notasVal = isDup
        ? (contract.notas ? `${contract.notas} (Duplicado de ${contract.idContrato})` : `Duplicado del contrato ${contract.idContrato}`)
        : isRen
          ? `Renovación del contrato ${contract.idContrato}`
          : (contract.notas || '');

      const defaultActiveEmp = (currentUser && currentUser.estado !== false && currentUser.activo !== false && currentUser.estado !== 'Inactivo')
        ? currentUser
        : (activeEmployees[0] || null);

      const transEmpId = contract.idEmpleadoTransaccion || contract.idEmpleadoSobreprestamo || contract.idEmpleadoAbono || defaultActiveEmp?.idEmpleado || '';
      const transEmpName = contract.nombreEmpleadoTransaccion || contract.nombreEmpleadoSobreprestamo || contract.nombreEmpleadoAbono || defaultActiveEmp?.nombreEmpleado || '';

      const expDate = (isDup || isRen)
        ? getLocalTodayStr()
        : (contract.fechaExpedicion ? String(contract.fechaExpedicion).split(' ')[0] : getLocalTodayStr());

      const vencDate = (isDup || isRen)
        ? calcVencimiento(expDate, contract.plazo || 30)
        : (contract.fechaVencimiento ? String(contract.fechaVencimiento).split(' ')[0] : calcVencimiento(expDate, contract.plazo || 30));

      const hoy = getLocalTodayStr();
      const isClosed = !isDup && !isRen && (contract.estado === 'Renovado' || contract.estado === 'Cancelado');
      const tramiteDate = contract.fechaEstimada
        ? String(contract.fechaEstimada).split(' ')[0]
        : (contract.fechaTramite
            ? String(contract.fechaTramite).split(' ')[0]
            : (contract.fechaRenovado ? String(contract.fechaRenovado).split(' ')[0] : hoy));
      const renovDate = contract.fechaRenovado ? String(contract.fechaRenovado).split(' ')[0] : '';
      const ventaDate = contract.fechaVenta
        ? String(contract.fechaVenta).split(' ')[0]
        : (isClosed && (contract.fechaTramite || contract.fechaEstimada)
            ? String(contract.fechaTramite || contract.fechaEstimada).split(' ')[0]
            : '');
      const aPagarRenVal = contract.aPagarRenovar != null && contract.aPagarRenovar !== ''
        ? contract.aPagarRenovar
        : '';
      const renovarVal = contract.renovar != null && contract.renovar !== ''
        ? String(contract.renovar)
        : '';
      const ivaVal = contract.iva != null && contract.iva !== ''
        ? contract.iva
        : '';

      setFormData({
        idContrato: contractId,
        estado: (isDup || isRen) ? 'Activo' : (contract.estado || 'Activo'),
        idEmpleado: contract.idEmpleado || defaultActiveEmp?.idEmpleado || '',
        nombreEmpleado: contract.nombreEmpleado || '',
        idCliente: contract.idCliente || '',
        idOriginal: originalId,
        plazo: contract.plazo || 30,
        interes: contract.interes != null ? contract.interes : (defaultInterest != null ? defaultInterest : 9.4),
        fechaExpedicion: expDate,
        fechaVencimiento: vencDate,
        fechaTramite: tramiteDate,
        fechaEstimada: tramiteDate,
        fechaRenovado: renovDate,
        fechaMora: contract.fechaMora ? String(contract.fechaMora).split(' ')[0] : '',
        fechaVenta: ventaDate,
        factura: contract.factura || '',
        cantidadPrestada: contract.cantidadPrestada || '',
        aPagarRenovar: isClosed ? '' : aPagarRenVal,
        renovar: isClosed ? '' : renovarVal,
        iva: isClosed ? '' : ivaVal,
        cantidadPagar: contract.cantidadPagar != null ? contract.cantidadPagar : '',
        prenda: contract.prenda || '',
        prendas: buildInitialPrendas(contract, isDup || isRen),
        motivo: contract.motivo || '',
        comentarios: contract.comentarios || '',
        notas: notasVal,
        tipoTransaccion: contract.abono > 0 ? 'Abono' : contract.sobreprestamo > 0 ? 'Sobreprestamo' : 'Abono',
        montoTransaccion: '',
        idEmpleadoTransaccion: transEmpId,
        nombreEmpleadoTransaccion: transEmpName
      });
      setUserEditedCalcFields(new Set());
    } else {
      setIsDuplicateMode(false);
      setIsRenewMode(false);
      setRenewingContractId(null);
      const savedLastEmpId = localStorage.getItem('lastEmployee');
      const savedEmp = savedLastEmpId ? activeEmployees.find(e => String(e.idEmpleado) === String(savedLastEmpId)) : null;
      const defaultActiveEmp = savedEmp || ((currentUser && currentUser.estado !== false && currentUser.activo !== false && currentUser.estado !== 'Inactivo')
        ? currentUser
        : (activeEmployees[0] || null));
      const defaultEmp = defaultActiveEmp?.idEmpleado || '';
      const defaultEmpName = defaultActiveEmp?.nombreEmpleado || '';
      const hoy = getLocalTodayStr();
      setFormData({
        idContrato: '',
        estado: 'Activo',
        idEmpleado: defaultEmp,
        nombreEmpleado: defaultEmpName,
        idCliente: preselectedClientId || '',
        idOriginal: '',
        plazo: 30,
        interes: defaultInterest != null ? defaultInterest : 9.4,
        fechaExpedicion: hoy,
        fechaVencimiento: calcVencimiento(hoy, 30),
        fechaTramite: hoy,
        fechaEstimada: hoy,
        fechaRenovado: '',
        fechaMora: '',
        fechaVenta: '',
        factura: '',
        cantidadPrestada: '',
        aPagarRenovar: '',
        renovar: '',
        iva: '',
        cantidadPagar: '',
        prenda: '',
        prendas: [makeEmptyPrenda(0)],
        motivo: '',
        comentarios: '',
        notas: '',
        tipoTransaccion: '',
        montoTransaccion: '',
        idEmpleadoTransaccion: defaultEmp,
        nombreEmpleadoTransaccion: defaultEmpName
      });
      setUserEditedCalcFields(new Set());
    }
  }, [isOpen, contract]);

  // Pre-fill "Correlativo" (idOriginal) with next contract correlative number when creating a new contract
  useEffect(() => {
    if (!isOpen || contract) return;
    let active = true;
    contractService.getPaginated({ page: 1, limit: 1 })
      .then((res) => {
        if (!active) return;
        const lastId = Number(res?.data?.[0]?.idContrato) || 100;
        const nextCorrelativo = String(lastId + 1);
        setFormData((prev) => ({
          ...prev,
          idOriginal: prev.idOriginal === '' ? nextCorrelativo : prev.idOriginal
        }));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isOpen, contract]);

  // Recalculate fields dynamically
  useEffect(() => {
    const isClosed = !isDuplicateMode && !isRenewMode && (contract?.estado === 'Renovado' || contract?.estado === 'Cancelado' || formData.estado === 'Renovado' || formData.estado === 'Cancelado');
    if (isClosed) {
      setCalculated({
        cantidadRenovar: '',
        iva: '',
        suma: '',
        cantidadPagar: formData.cantidadPagar || contract?.cantidadPagar || ''
      });
      return;
    }

    if (formData.cantidadPrestada && formData.interes) {
      // Interés del contrato: capital × tasa. No depende de los días transcurridos.
      const calc = calculateContractFields(formData.cantidadPrestada, formData.interes);
      setCalculated(calc);
      // Sync calc values into formData for fields the user has NOT manually edited
      setUserEditedCalcFields(prev => {
        setFormData(prevForm => {
          const updated = { ...prevForm };
          if (!prev.has('renovar')) updated.renovar = calc.cantidadRenovar;
          if (!prev.has('iva')) updated.iva = calc.iva;
          if (!prev.has('aPagarRenovar')) updated.aPagarRenovar = calc.suma;
          if (!prev.has('cantidadPagar')) updated.cantidadPagar = calc.cantidadPagar;
          return updated;
        });
        return prev;
      });
    } else {
      setCalculated({
        cantidadRenovar: '0.00',
        iva: '0.00',
        suma: '0.00',
        cantidadPagar: '0.00'
      });
    }
  }, [
    formData.cantidadPrestada,
    formData.interes,
    formData.estado,
    contract?.estado,
    isDuplicateMode,
    isRenewMode
  ]);

  // Isolated payment simulation based on Fecha Estimada (does not mutate formData or backend)
  const todayStr = getLocalTodayStr();
  const isClosedContractView = !isDuplicateMode && !isRenewMode && (
    formData.estado === 'Renovado' ||
    contract?.estado === 'Renovado' ||
    formData.estado === 'Cancelado' ||
    contract?.estado === 'Cancelado'
  );
  const isSimulating = isViewing && !isClosedContractView;
  const isSimulationActive = isSimulating && Boolean(simulatedDate) && simulatedDate !== todayStr;
  const isCalcHighlightActive = isSimulationActive || (isLoanAmountEdited && (parseFloat(formData.cantidadPrestada) || 0) > 0);

  const simulationResult = useMemo(() => {
    if (!isSimulating || !simulatedDate) return null;
    const startDate = formData.fechaExpedicion || getContractStartDate(contract);
    if (!startDate) return null;
    return calculateProratedInterest(
      formData.cantidadPrestada,
      formData.interes,
      startDate,
      simulatedDate
    );
  }, [isSimulating, simulatedDate, formData.fechaExpedicion, formData.cantidadPrestada, formData.interes, contract]);

  const displayedRenovar = isSimulationActive && simulationResult
    ? simulationResult.cantidadRenovar
    : (isClosedContractView ? '' : (formData.renovar || ''));
  const displayedIva = isSimulationActive && simulationResult
    ? simulationResult.iva
    : (isClosedContractView ? '' : (formData.iva || ''));
  const displayedAPagarRenovar = isSimulationActive && simulationResult
    ? simulationResult.suma
    : (isClosedContractView ? '' : (formData.aPagarRenovar || ''));
  const displayedCantidadPagar = isSimulationActive && simulationResult
    ? simulationResult.cantidadPagar
    : (formData.cantidadPagar || '');

  const [legacyHint, setLegacyHint] = useState(null);
  const [analyzingLegacy, setAnalyzingLegacy] = useState(false);

  const syncPrendasToForm = (nextPrendas) => {
    const reindexed = nextPrendas.map((item, idx) => ({ ...item, orden: idx + 1 }));
    const joined = reindexed.map((item) => String(item.descripcion || '').trim()).filter(Boolean).join(', ');
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      prendas: reindexed,
      prenda: joined
    }));
  };

  const handlePrendaDescChange = (idx, value) => {
    const next = (formData.prendas || []).map((item, i) => (i === idx ? { ...item, descripcion: value } : item));
    syncPrendasToForm(next);
  };

  const handleAddPrendaRow = () => {
    const current = Array.isArray(formData.prendas) ? formData.prendas : [];
    syncPrendasToForm([...current, makeEmptyPrenda(current.length)]);
  };

  const handleRemovePrendaRow = (idx) => {
    const current = Array.isArray(formData.prendas) ? formData.prendas : [];
    if (current.length <= 1 || current[idx]?.trasladadaAInventario) return;
    syncPrendasToForm(current.filter((_, i) => i !== idx));
  };

  const handleAnalyzeLegacyPrenda = async () => {
    if (!formData.idContrato) return;
    setAnalyzingLegacy(true);
    try {
      const res = await contractService.analyzePrendas(formData.idContrato);
      const proposals = res?.analysis?.proposals || [];
      if (proposals.length > 1) {
        setLegacyHint({ status: res.analysis.status, reason: res.analysis.reason, proposals });
        const next = proposals.map((desc, idx) => makeEmptyPrenda(idx, desc));
        syncPrendasToForm(next);
      } else {
        setLegacyHint({ status: 'single', reason: res?.analysis?.reason || 'Se detectó una única prenda.', proposals: [] });
      }
    } catch (err) {
      setAlertModal({ isOpen: true, title: 'Error al analizar descripción', message: err.message, variant: 'danger', closeParentOnClose: false });
    } finally {
      setAnalyzingLegacy(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    e.target.setCustomValidity?.('');
    setIsDirty(true);

    // Track when user manually edits a calculated field
    if (['renovar', 'iva', 'aPagarRenovar', 'cantidadPagar'].includes(name)) {
      setUserEditedCalcFields(prev => new Set([...prev, name]));
    }
    // Reset manual overrides when the base calculation inputs change
    if (name === 'cantidadPrestada' || name === 'interes') {
      setUserEditedCalcFields(new Set());
    }
    if (name === 'cantidadPrestada') {
      setIsLoanAmountEdited(Boolean(value && (parseFloat(value) || 0) > 0));
    }

    setFormData((prev) => {
      const updated = { ...prev, [name]: value };

      // Sincronizar fechaVencimiento automáticamente si cambia fechaExpedicion o plazo
      if (name === 'fechaExpedicion') {
        updated.fechaVencimiento = calcVencimiento(value, prev.plazo);
      } else if (name === 'plazo') {
        updated.fechaVencimiento = calcVencimiento(prev.fechaExpedicion, value);
      }

      // Sincronizar fechaEstimada y fechaTramite
      if (name === 'fechaTramite' || name === 'fechaEstimada') {
        updated.fechaTramite = value;
        updated.fechaEstimada = value;
      }

      // Sincronizar cantidadPagar si el usuario escribe en aPagarRenovar
      if (name === 'aPagarRenovar') {
        const renNum = parseFloat(value) || 0;
        const prestamoNum = parseFloat(prev.cantidadPrestada) || 0;
        updated.cantidadPagar = (prestamoNum + renNum).toFixed(2);
      }

      // Si escribe en renovar (interés sin IVA), actualizar aPagarRenovar y cantidadPagar
      if (name === 'renovar') {
        const renovarNum = parseFloat(value) || 0;
        const ivaNum = parseFloat(prev.iva) || 0;
        const newAPagar = (renovarNum + ivaNum).toFixed(2);
        updated.aPagarRenovar = newAPagar;
        const prestamoNum = parseFloat(prev.cantidadPrestada) || 0;
        updated.cantidadPagar = (prestamoNum + renovarNum + ivaNum).toFixed(2);
        setUserEditedCalcFields(p => new Set([...p, 'aPagarRenovar']));
      }

      // Si escribe en iva, actualizar aPagarRenovar y cantidadPagar
      if (name === 'iva') {
        const ivaNum = parseFloat(value) || 0;
        const renovarNum = parseFloat(prev.renovar) || 0;
        const newAPagar = (renovarNum + ivaNum).toFixed(2);
        updated.aPagarRenovar = newAPagar;
        const prestamoNum = parseFloat(prev.cantidadPrestada) || 0;
        updated.cantidadPagar = (prestamoNum + renovarNum + ivaNum).toFixed(2);
        setUserEditedCalcFields(p => new Set([...p, 'aPagarRenovar']));
      }

      // Manejar montoTransaccion permitiendo decimales con punto (.) o coma (,)
      if (name === 'montoTransaccion') {
        let clean = value.replace(/[^0-9.,]/g, '');
        const matches = clean.match(/[.,]/g);
        if (matches && matches.length > 1) {
          const firstIndex = clean.search(/[.,]/);
          clean = clean.slice(0, firstIndex + 1) + clean.slice(firstIndex + 1).replace(/[.,]/g, '');
        }
        updated.montoTransaccion = clean;
      }

      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.idCliente) {
      if (clientSearchInputRef.current) {
        clientSearchInputRef.current.setCustomValidity('Por favor seleccione un cliente.');
        clientSearchInputRef.current.reportValidity();
        clientSearchInputRef.current.focus();
      }
      return;
    }

    const montoNum = parseAmount(formData.montoTransaccion);
    const empContrato = employees.find(e => String(e.idEmpleado) === String(formData.idEmpleado)) || {};
    const empTrans = employees.find(e => String(e.idEmpleado) === String(formData.idEmpleadoTransaccion)) || empContrato;

    const isClosedContract = !isDuplicateMode && !isRenewMode && (
      formData.estado === 'Renovado' || formData.estado === 'Cancelado' ||
      contract?.estado === 'Renovado' || contract?.estado === 'Cancelado'
    );
    const live = (!isClosedContract && formData.cantidadPrestada !== '' && formData.interes !== '')
      ? calculateContractFields(formData.cantidadPrestada, formData.interes)
      : null;

    const finalVencimiento = formData.fechaVencimiento || calcVencimiento(formData.fechaExpedicion, formData.plazo);
    const finalEstimada = formData.fechaEstimada || formData.fechaTramite || null;

    const isNewContract = !contract?.idContrato && !isRenewMode;
    const effectiveTipoTrans = isNewContract ? '' : (formData.tipoTransaccion || '');
    const effectiveMonto = isNewContract ? 0 : montoNum;

    const payload = {
      ...formData,
      cantidadPrestada: Number(formData.cantidadPrestada) || 0,
      interes: Number(formData.interes) || 0,
      tipoTransaccion: effectiveTipoTrans,
      idEmpleado: Number(formData.idEmpleado) || empContrato.idEmpleado || 1,
      nombreEmpleado: empContrato.nombreEmpleado || formData.nombreEmpleado || 'Administrador',
      plazo: Number(formData.plazo) || 30,
      fechaVencimiento: finalVencimiento,
      fechaTramite: finalEstimada,
      fechaEstimada: finalEstimada,
      fechaRenovado: formData.fechaRenovado || (formData.estado === 'Renovado' ? finalEstimada : null),
      abono: effectiveTipoTrans === 'Abono' ? effectiveMonto : 0,
      sobreprestamo: effectiveTipoTrans === 'Sobreprestamo' ? effectiveMonto : 0,
      idEmpleadoTransaccion: effectiveMonto > 0 ? (Number(formData.idEmpleadoTransaccion) || empTrans.idEmpleado || null) : null,
      nombreEmpleadoTransaccion: effectiveMonto > 0 ? (empTrans.nombreEmpleado || '') : '',
      idEmpleadoAbono: (effectiveTipoTrans === 'Abono' && effectiveMonto > 0) ? (Number(formData.idEmpleadoTransaccion) || empTrans.idEmpleado) : null,
      nombreEmpleadoAbono: (effectiveTipoTrans === 'Abono' && effectiveMonto > 0) ? (empTrans.nombreEmpleado || '') : '',
      idEmpleadoSobreprestamo: (effectiveTipoTrans === 'Sobreprestamo' && effectiveMonto > 0) ? (Number(formData.idEmpleadoTransaccion) || empTrans.idEmpleado) : null,
      nombreEmpleadoSobreprestamo: (effectiveTipoTrans === 'Sobreprestamo' && effectiveMonto > 0) ? (empTrans.nombreEmpleado || '') : ''
    };

    // Use formData values if the user manually edited them, otherwise fall back to live calculated values
    const finalRenovar = userEditedCalcFields.has('renovar') ? formData.renovar : (live ? String(live.cantidadRenovar) : formData.renovar);
    const finalIva = userEditedCalcFields.has('iva') ? formData.iva : (live ? Number(live.iva) : formData.iva);
    const finalAPagarRenovar = userEditedCalcFields.has('aPagarRenovar') ? formData.aPagarRenovar : (live ? Number(live.suma) : formData.aPagarRenovar);
    const finalCantidadPagar = userEditedCalcFields.has('cantidadPagar') ? formData.cantidadPagar : (live && !userEditedCalcFields.has('aPagarRenovar') ? Number(live.cantidadPagar) : formData.cantidadPagar);

    if (finalAPagarRenovar !== '' && finalAPagarRenovar != null) {
      payload.aPagarRenovar = Number(finalAPagarRenovar);
    } else {
      delete payload.aPagarRenovar;
    }
    if (finalIva !== '' && finalIva != null) {
      payload.iva = Number(finalIva);
    } else {
      delete payload.iva;
    }
    if (finalRenovar !== '' && finalRenovar != null) {
      payload.renovar = String(finalRenovar);
    } else {
      delete payload.renovar;
    }
    if (finalCantidadPagar !== '' && finalCantidadPagar != null) {
      payload.cantidadPagar = Number(finalCantidadPagar);
    } else {
      delete payload.cantidadPagar;
    }

    if (payload.idEmpleado) {
      localStorage.setItem('lastEmployee', String(payload.idEmpleado));
    }

    if (isRenewMode && renewingContractId) {
      try {
        await contractService.renewContract(
          renewingContractId,
          formData.tipoTransaccion || 'Abono',
          effectiveMonto,
          payload
        );
        onSave(null);
        onClose();
        return;
      } catch (err) {
        setAlertModal({ isOpen: true, title: 'Error al renovar contrato', message: err.message, variant: 'danger', closeParentOnClose: false });
        return;
      }
    }

    setIsSaving(true);
    try {
      const saved = await onSave(payload);
      if (saved) {
        if (saved?.idContrato) {
          justSavedContractIdRef.current = saved.idContrato;
          setFormData((prev) => ({ ...prev, idContrato: saved.idContrato }));
          setIsDuplicateMode(false);
          setIsRenewMode(false);
        }
        setHasSavedOnce(true);
        setIsDirty(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDuplicate = () => {
    const origId = formData.idOriginal || contract?.idOriginal || formData.idContrato || contract?.idContrato || '';
    setIsDuplicateMode(true);
    setIsRenewMode(false);
    setRenewingContractId(null);
    setFormData(prev => ({
      ...prev,
      idContrato: '',
      idOriginal: origId,
      fechaExpedicion: getLocalTodayStr(),
      fechaVencimiento: '',
      notas: prev.notas ? `${prev.notas} (Duplicado de ${origId})` : (origId ? `Duplicado del contrato ${origId}` : '')
    }));
  };

  const handleRenewClick = async () => {
    const contractToRenew = formData.idContrato || contract?.idContrato || '';
    const rootOrigId = formData.idOriginal || contract?.idOriginal || contractToRenew;

    // If a parent handler is provided (e.g. ClientContractsPage), delegate to QuickRenewModal
    // and pass along any abono/sobrepréstamo values the user may have typed.
    if (onRenew && contractToRenew) {
      onRenew(contract, {
        tipoTransaccion: formData.tipoTransaccion || '',
        montoTransaccion: formData.montoTransaccion || '',
        montoRenovar: parseAmount(formData.aPagarRenovar),
        idEmpleado: formData.idEmpleadoTransaccion || formData.idEmpleado || ''
      });
      onClose();
      return;
    }

    if (!contractToRenew) {
      setFormData(prev => ({ ...prev, estado: 'Renovado' }));
      setAlertModal({ isOpen: true, title: 'Renovación', message: 'Contrato marcado como Renovación.', variant: 'info', closeParentOnClose: false });
      return;
    }
    const defaultEmp = currentUser?.idEmpleado || formData.idEmpleado || employees[0]?.idEmpleado || '';
    const defaultEmpName = currentUser?.nombreEmpleado || formData.nombreEmpleado || employees[0]?.nombreEmpleado || '';
    setIsRenewMode(true);
    setIsDuplicateMode(false);
    setRenewingContractId(contractToRenew);
    setFormData(prev => ({
      ...prev,
      idContrato: '',
      idOriginal: rootOrigId,
      idEmpleado: defaultEmp,
      nombreEmpleado: defaultEmpName,
      idEmpleadoTransaccion: defaultEmp,
      nombreEmpleadoTransaccion: defaultEmpName,
      fechaExpedicion: getLocalTodayStr(),
      fechaVencimiento: '',
      estado: 'Activo',
      notas: `Renovación del contrato ${contractToRenew}`
    }));
  };

  const handleDocClick = async (docType) => {
    const contractData = {
      ...contract,
      ...formData,
      idContrato: formData.idContrato || 'NUEVO'
    };
    if (!contractData.idCliente) {
      if (clientSearchInputRef.current) {
        clientSearchInputRef.current.setCustomValidity('Por favor seleccione un cliente antes de generar el documento.');
        clientSearchInputRef.current.reportValidity();
        clientSearchInputRef.current.focus();
      }
      return;
    }
    setDownloadingDoc(docType);
    try {
      let cli = clients.find((c) => String(c.idCliente) === String(contractData.idCliente));
      if (!cli && contractData.idCliente) {
        try {
          cli = await clientService.getById(contractData.idCliente);
        } catch (_) {}
      }
      const emp = employees.find((e) => String(e.idEmpleado) === String(contractData.idEmpleado) || e.alias === contractData.idEmpleado) || {};
      await contractService.generateDocument(docType, contractData, cli || {}, emp);
    } catch (err) {
      console.error(err);
      setAlertModal({ isOpen: true, title: 'Error al generar documento', message: `Error al generar documento Word: ${err.message}`, variant: 'danger', closeParentOnClose: false });
    } finally {
      setDownloadingDoc(null);
    }
  };

  const handleCancelClick = () => {
    if (!formData.idContrato) return;
    if (onCancel) {
      onCancel({ ...contract, ...formData });
      return;
    }
    setIsCancelConfirmOpen(true);
  };

  const handleApplyTransactionClick = () => {
    const monto = parseAmount(formData.montoTransaccion);
    if (monto <= 0) {
      if (montoTransaccionInputRef.current) {
        montoTransaccionInputRef.current.setCustomValidity('Por favor ingrese un monto mayor a $0.');
        montoTransaccionInputRef.current.reportValidity();
        montoTransaccionInputRef.current.focus();
      }
      return;
    }
    setTransactionConfirmOpen(true);
  };

  const confirmApplyTransaction = async () => {
    const monto = parseAmount(formData.montoTransaccion);
    const originalId = formData.idContrato || contract?.idContrato;
    if (!originalId || monto <= 0) return;

    const empTrans = employees.find(e => String(e.idEmpleado) === String(formData.idEmpleadoTransaccion)) || {};
    setIsApplyingTransaction(true);
    try {
      const result = await contractService.createTransaction(
        originalId,
        formData.tipoTransaccion || 'Abono',
        monto,
        {
          idEmpleadoTransaccion: Number(formData.idEmpleadoTransaccion) || empTrans.idEmpleado || null,
          nombreEmpleadoTransaccion: empTrans.nombreEmpleado || formData.nombreEmpleadoTransaccion || ''
        }
      );
      setTransactionConfirmOpen(false);
      const newId = result?.newContract?.idContrato || result?.newContractId || '(nuevo)';
      setAlertModal({ isOpen: true, title: 'Transacción aplicada', message: `Transacción aplicada correctamente.\n\nSe creó el contrato ${newId} con el capital ajustado.\nEl contrato ${originalId} fue marcado como "Renovado".`, variant: 'success', closeParentOnClose: true });
    } catch (err) {
      setAlertModal({ isOpen: true, title: 'Error al aplicar transacción', message: err.message, variant: 'danger', closeParentOnClose: false });
    } finally {
      setIsApplyingTransaction(false);
    }
  };

  const confirmCancelContract = async () => {
    setIsCancelling(true);
    try {
      await contractService.updateState(formData.idContrato, 'Cancelado');
      setIsCancelConfirmOpen(false);
      onSave(null);
      onClose();
    } catch (err) {
      setAlertModal({ isOpen: true, title: 'Error al cancelar contrato', message: err.message, variant: 'danger', closeParentOnClose: false });
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isRenewMode
          ? `Renovación del Contrato ${renewingContractId || formData.idOriginal || ''}`
          : isDuplicateMode
            ? `Duplicar Contrato ${formData.idOriginal || ''}`
            : isViewing
              ? `Visualizar contrato ID: ${formData.idContrato}`
              : isSimplified
                ? `Añadir contrato: ${clients.find(c => String(c.idCliente) === String(formData.idCliente || preselectedClientId))?.nombreCliente || ''}`
                : 'Añadir Nuevo Contrato'
      }
      subtitle={
        isRenewMode
          ? `Vinculado al contrato original ${formData.idOriginal || ''} (Puede modificar el número si es necesario)`
          : isDuplicateMode
            ? `Copia vinculada al contrato original ${formData.idOriginal || ''} (Puede modificar el número si es necesario)`
            : isViewing
              ? `Estado: ${contract?.estado}`
              : isSimplified
                ? undefined
                : 'Complete la información requerida'
      }
      maxWidth="96vw"
      disableBackdropClose={true}
      headerCenter={
        isCreatingNew ? (
          <div className="flex items-center gap-2.5">
            <label className="text-[0.8rem] font-bold tracking-[-0.01em] text-(--text-secondary) whitespace-nowrap">
              Número de contrato
            </label>
            <input
              type="text"
              name="idOriginal"
              className="w-32 py-1.5 px-3.5 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm font-bold text-center outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
              placeholder="Número de contrato"
              value={formData.idOriginal}
              onChange={handleChange}
            />
          </div>
        ) : null
      }
    >
      <form onSubmit={handleSubmit}>
        {/* Banner for Duplicate Mode */}
        {isDuplicateMode && (
          <div className="mb-4 p-3.5 bg-blue-50 border border-blue-300 text-blue-900 rounded-2xl text-xs flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Copy size={16} className="text-blue-600 shrink-0" />
              <span>
                <strong>Modo Duplicación Activo:</strong> Se creará un nuevo contrato duplicado. El campo <strong>Original</strong> se colocó automáticamente en <strong>{formData.idOriginal || 'N/A'}</strong> (puede modificar el número original abajo si lo desea).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsDuplicateMode(false)}
              className="text-xs font-bold text-blue-700 hover:text-blue-900 border-none bg-transparent cursor-pointer ml-3 underline shrink-0"
            >
              Cancelar Duplicación
            </button>
          </div>
        )}


        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Columna Izquierda: Formulario (7-8 cols) */}
          <div className="lg:col-span-8 xl:col-span-9 min-w-0 flex flex-col gap-4">
            <div className="grid gap-x-4 gap-y-2 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
              {/* 1. Empleado */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
                  Empleado
                </label>
                <select
                  name="idEmpleado"
                  className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
                  value={formData.idEmpleado}
                  onChange={handleChange}
                  required
                >
                  {activeEmployees.map((emp) => (
                    <option key={emp.idEmpleado} value={emp.idEmpleado}>
                      {emp.nombreEmpleado} ({emp.alias})
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Cliente */}
              {!isSimplified && (
                <div className="flex flex-col gap-[0.4rem] mb-[0.6rem] relative" ref={clientDropdownRef}>
                  <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Cliente</label>
                  {formData.idCliente ? (
                    <>
                      <div className="flex justify-between items-center w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm focus-within:border-(--accent) focus-within:shadow-[0_0_0_3px_rgba(5,150,105,0.1)]">
                        <span className="truncate">
                          {(() => {
                            const c = clients.find(c => String(c.idCliente) === String(formData.idCliente));
                            return c ? `${c.nombreCliente} - DUI: ${c.duiCliente}` : 'Cliente seleccionado';
                          })()}
                        </span>
                        <div className="flex items-center gap-2 ml-2 flex-shrink-0">
                          {onOpenClientDetails && (
                            <button
                              type="button"
                              onClick={() => onOpenClientDetails(formData.idCliente)}
                              className="text-(--text-muted) hover:text-(--accent) cursor-pointer"
                              title="Ver información del cliente"
                            >
                              <User size={16} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => (setIsDirty(true), setFormData(prev => ({ ...prev, idCliente: '' })))}
                            className="text-(--text-muted) hover:text-(--rose) cursor-pointer"
                            title="Cambiar cliente"
                          >
                            <XCircle size={16} />
                          </button>
                        </div>
                      </div>

                      {/* Alerta si el cliente está en Lista Negra */}
                      {(() => {
                        const c = clients.find(c => String(c.idCliente) === String(formData.idCliente));
                        if (c?.listaNegra) {
                          return (
                            <div className="mt-2 p-3 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-950 flex items-start gap-2.5 animate-[fadeIn_0.15s_ease]">
                              <ShieldAlert size={18} className="text-rose-600 shrink-0 mt-0.5" />
                              <div>
                                <strong className="text-rose-700 block uppercase tracking-wide">
                                  ¡ADVERTENCIA: CLIENTE EN LISTA NEGRA (NO ATENDER)!
                                </strong>
                                <span className="text-[0.75rem] text-rose-900 block mt-0.5">
                                  {c.motivoListaNegra ? `Motivo registrado: "${c.motivoListaNegra}".` : 'Este cliente tiene recomendación explícita de NO ATENDER.'}
                                </span>
                                <span className="text-[0.7rem] text-rose-600 block mt-0.5 font-medium">
                                  Se aconseja suspender la transacción o consultar con gerencia antes de continuar.
                                </span>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </>
                  ) : (
                    <div className="relative">
                      <input
                        ref={clientSearchInputRef}
                        type="text"
                        required
                        className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                        placeholder="Escriba para buscar cliente..."
                        value={clientSearch}
                        onChange={(e) => {
                          e.target.setCustomValidity('');
                          setClientSearch(e.target.value);
                          setIsClientDropdownOpen(true);
                        }}
                        onFocus={() => setIsClientDropdownOpen(true)}
                      />
                      {isClientDropdownOpen && (
                        <div className="absolute top-full left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-(--bg-surface) border-[1.5px] border-(--border) rounded-xl shadow-lg z-50">
                          <div 
                            className="py-2.5 px-4 bg-(--accent-light) text-(--accent) font-bold text-sm cursor-pointer hover:bg-(--accent) hover:text-white transition-colors flex items-center gap-2 border-b border-(--border-light) sticky top-0"
                            onClick={() => {
                              setIsClientDropdownOpen(false);
                              setIsNewClientModalOpen(true);
                            }}
                          >
                            <UserPlus size={16} /> Agregar nuevo cliente
                          </div>
                          {clients.filter(cli => 
                            cli.activo !== false && cli.estado !== 'Inactivo' && (
                              (cli.nombreCliente || '').toLowerCase().includes(clientSearch.toLowerCase()) || 
                              (cli.duiCliente || '').toLowerCase().includes(clientSearch.toLowerCase())
                            )
                          ).map(cli => (
                            <div 
                              key={cli.idCliente}
                              className="py-2 px-4 hover:bg-(--bg-hover) cursor-pointer border-b border-(--border-light) last:border-b-0 text-sm text-(--text-primary) transition-colors"
                              onClick={() => {
                                setFormData(prev => ({ ...prev, idCliente: cli.idCliente }));
                                setClientSearch('');
                                setIsClientDropdownOpen(false);
                              }}
                            >
                              <div className="font-semibold flex items-center justify-between gap-2">
                                <span>{cli.nombreCliente}</span>
                                {cli.listaNegra && (
                                  <span className="text-[0.62rem] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-200 px-1.5 py-0.2 rounded-full flex items-center gap-1">
                                    <ShieldAlert size={10} className="text-rose-600" /> No Atender
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-(--text-muted)">DUI: {cli.duiCliente}</div>
                            </div>
                          ))}
                          {clients.filter(cli => (cli.nombreCliente || '').toLowerCase().includes(clientSearch.toLowerCase()) || (cli.duiCliente || '').toLowerCase().includes(clientSearch.toLowerCase())).length === 0 && (
                            <div className="py-3 px-4 text-sm text-(--text-muted) text-center">
                              No se encontraron clientes
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 3. Original (oculto al crear nuevo porque se muestra arriba centrado como "Correlativo") */}
              {!isCreatingNew && (
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <div className="flex justify-between items-center">
                  <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
                    Original
                  </label>
                  {formData.idOriginal && !isSimplified && (
                    <button
                      type="button"
                      onClick={() => (setIsDirty(true), setFormData((prev) => ({ ...prev, idOriginal: '' })))}
                      className="text-[0.7rem] font-bold text-rose-600 hover:text-rose-800 cursor-pointer bg-transparent border-none p-0"
                    >
                      Quitar
                    </button>
                  )}
                </div>
                {isSimplified ? (
                  <select
                    name="idOriginal"
                    className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] cursor-pointer"
                    value={formData.idOriginal || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const matched = clientContracts.find((c) => String(c.idContrato) === String(val));
                      setFormData((prev) => ({
                        ...prev,
                        idOriginal: val,
                        prenda: prev.prenda || matched?.prenda || prev.prenda,
                        cantidadPrestada: prev.cantidadPrestada || (matched?.cantidadPrestada ? String(matched.cantidadPrestada) : prev.cantidadPrestada)
                      }));
                    }}
                  >
                    <option value="">Sin referencia</option>
                    {clientContracts.map((c) => (
                      <option key={c.idContrato} value={c.idContrato}>
                        {c.idContrato} - {c.prenda} (${c.cantidadPrestada} - {c.estado})
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <input
                      type="number"
                      name="idOriginal"
                      className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                      placeholder="Sin referencia"
                      value={formData.idOriginal}
                      onChange={handleChange}
                    />

                    {/* Dropdown with client's previous contracts if available */}
                    {clientContracts.length > 0 && (
                      <div className="flex flex-col gap-1 mt-1">
                        <span className="text-[0.72rem] text-(--text-muted) font-medium">
                          Vincular con contrato existente de este cliente:
                        </span>
                        <select
                          className="w-full py-1.5 px-3 bg-(--bg-surface) border border-(--border) rounded-xl text-xs text-(--text-primary) outline-none focus:border-(--accent) cursor-pointer"
                          value={formData.idOriginal || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            const matched = clientContracts.find((c) => String(c.idContrato) === String(val));
                            setFormData((prev) => ({
                              ...prev,
                              idOriginal: val,
                              prenda: prev.prenda || matched?.prenda || prev.prenda,
                              cantidadPrestada: prev.cantidadPrestada || (matched?.cantidadPrestada ? String(matched.cantidadPrestada) : prev.cantidadPrestada)
                            }));
                          }}
                        >
                          <option value="">-- Sin vincular a contrato previo --</option>
                          {clientContracts.map((c) => (
                            <option key={c.idContrato} value={c.idContrato}>
                              {c.idContrato} - {c.prenda} (${c.cantidadPrestada} - {c.estado})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                )}
              </div>
              )}

              {/* 4. Plazo (días) */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Plazo (días)</label>
                <input
                  type="number"
                  name="plazo"
                  className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
                  value={formData.plazo}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* 5. Tasa de interés (%) */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Tasa de interés (%)</label>
                <input
                  type="number"
                  step="0.01"
                  name="interes"
                  className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
                  value={formData.interes}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* 6. Fecha de Contrato */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Fecha de Contrato</label>
                <DatePicker
                  name="fechaExpedicion"
                  value={formData.fechaExpedicion}
                  onChange={handleChange}
                />
              </div>

              {/* 7. Fecha de Vencimiento */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary) flex items-center justify-between">
                  <span>Fecha de Vencimiento</span>
                  <span className="text-[0.65rem] text-emerald-600 font-bold uppercase tracking-wider">
                    ({formData.plazo || 30} días)
                  </span>
                </label>
                <DatePicker
                  name="fechaVencimiento"
                  value={formData.fechaVencimiento}
                  onChange={handleChange}
                />
              </div>

              {/* 8. Fecha Estimada / Fecha Renovado / Fecha Cancelado */}
              {!isSimplified && !isCreatingNew && (
                <>
                  <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
                        {!isDuplicateMode && !isRenewMode && (formData.estado === 'Renovado' || contract?.estado === 'Renovado')
                          ? 'Fecha Renovado'
                          : (!isDuplicateMode && !isRenewMode && (formData.estado === 'Cancelado' || contract?.estado === 'Cancelado')
                              ? 'Fecha Cancelado'
                              : 'Fecha Estimada')}
                      </label>
                      {isSimulationActive && (
                        <button
                          type="button"
                          onClick={() => setSimulatedDate('')}
                          className="text-[0.7rem] font-semibold text-(--accent) hover:underline bg-transparent border-none p-0 cursor-pointer"
                        >
                          Limpiar
                        </button>
                      )}
                    </div>
                    {isSimulating ? (
                      <>
                        <DatePicker
                          name="fechaEstimadaSimulada"
                          value={simulatedDate}
                          onChange={(e) => setSimulatedDate(e?.target?.value || '')}
                          allowClear={true}
                        />
                        <span className={`text-[0.7rem] leading-tight ${isSimulationActive ? 'text-amber-700 font-medium' : 'text-(--text-muted)'}`}>
                          {isSimulationActive && simulationResult
                            ? `Simulación temporal (${simulationResult.daysPassed} ${simulationResult.daysPassed === 1 ? 'día' : 'días'}): no modifica el contrato.`
                            : 'Solo simulación de pago: no modifica el contrato.'}
                        </span>
                      </>
                    ) : (
                      <DatePicker
                        name="fechaEstimada"
                        value={formData.fechaEstimada || formData.fechaTramite || todayStr}
                        onChange={handleChange}
                      />
                    )}
                  </div>

                  {/* 9. Fecha mora */}
                  <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                    <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Fecha mora</label>
                    <DatePicker
                      name="fechaMora"
                      value={formData.fechaMora}
                      onChange={handleChange}
                    />
                  </div>

                  {/* 10. Fecha venta */}
                  <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                    <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Fecha venta</label>
                    <DatePicker
                      name="fechaVenta"
                      value={formData.fechaVenta}
                      onChange={handleChange}
                    />
                  </div>

                  {/* 11. No. Factura */}
                  <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                    <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">No. Factura</label>
                    <input
                      type="text"
                      name="factura"
                      className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
                      placeholder="Ej. 001-0001"
                      value={formData.factura}
                      onChange={handleChange}
                    />
                  </div>
                </>
              )}

              {/* 12. Cantidad Prestada */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Cantidad Prestada</label>
                <input
                  type="number"
                  step="0.01"
                  name="cantidadPrestada"
                  className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
                  value={formData.cantidadPrestada}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* 13. Renovar */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Renovar</label>
                <input
                  type="text"
                  name="renovar"
                  className={`w-full py-[0.6rem] px-4 border-[1.5px] rounded-full text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans placeholder:text-(--text-dim) ${
                    isCalcHighlightActive
                      ? `bg-amber-50/70 border-amber-300 text-amber-950 font-semibold ${isSimulationActive ? 'cursor-default' : ''}`
                      : 'bg-(--bg-input) border-(--border) text-(--text-primary) focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)]'
                  }`}
                  value={displayedRenovar}
                  onChange={handleChange}
                  readOnly={isSimulationActive}
                />
              </div>

              {/* 14. IVA */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">IVA</label>
                <input
                  type="text"
                  name="iva"
                  className={`w-full py-[0.6rem] px-4 border-[1.5px] rounded-full text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans placeholder:text-(--text-dim) ${
                    isCalcHighlightActive
                      ? `bg-amber-50/70 border-amber-300 text-amber-950 font-semibold ${isSimulationActive ? 'cursor-default' : ''}`
                      : 'bg-(--bg-input) border-(--border) text-(--text-primary) focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)]'
                  }`}
                  placeholder="0.00"
                  value={displayedIva}
                  onChange={handleChange}
                  readOnly={isSimulationActive}
                />
              </div>

              {/* 15. A pagar por renovar */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
                  A pagar por renovar
                </label>
                <input
                  type="text"
                  name="aPagarRenovar"
                  className={`w-full py-[0.6rem] px-4 border-[1.5px] rounded-full text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans placeholder:text-(--text-dim) ${
                    isCalcHighlightActive
                      ? `bg-amber-50/70 border-amber-300 text-amber-950 font-semibold ${isSimulationActive ? 'cursor-default' : ''}`
                      : 'bg-(--bg-input) border-(--border) text-(--text-primary) focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)]'
                  }`}
                  placeholder="0.00"
                  value={displayedAPagarRenovar}
                  onChange={handleChange}
                  readOnly={isSimulationActive}
                />
              </div>

              {/* 16. Interés cobrado / Cantidad a pagar */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem]">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
                  {isClosedContractView
                    ? 'Interés cobrado'
                    : 'Cantidad a pagar'}
                </label>
                <input
                  type="text"
                  name="cantidadPagar"
                  className={`w-full py-[0.6rem] px-4 border-[1.5px] rounded-full text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans placeholder:text-(--text-dim) ${
                    isCalcHighlightActive
                      ? `bg-amber-50/70 border-amber-300 text-amber-950 font-semibold ${isSimulationActive ? 'cursor-default' : ''}`
                      : 'bg-(--bg-input) border-(--border) text-(--text-primary) focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)]'
                  }`}
                  placeholder="0.00"
                  value={displayedCantidadPagar}
                  onChange={handleChange}
                  readOnly={isSimulationActive}
                />
              </div>

              {/* 17. Prendas del contrato (múltiples prendas estructuradas) */}
              <div className="flex flex-col gap-2 mb-[0.6rem] md:col-span-2 xl:col-span-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
                    Prendas del contrato
                  </label>
                  {isViewing && (!contract?.prendas || contract.prendas.length === 0) && formData.prenda && (
                    <button
                      type="button"
                      onClick={handleAnalyzeLegacyPrenda}
                      disabled={analyzingLegacy}
                      className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-full px-3 py-1 cursor-pointer transition disabled:opacity-60"
                    >
                      {analyzingLegacy ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                      Detectar y separar múltiples prendas
                    </button>
                  )}
                </div>

                {legacyHint && (
                  <div className={`text-xs px-3 py-2 rounded-xl border ${legacyHint.status === 'ambiguous' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
                    <strong>{legacyHint.proposals?.length > 1 ? "Propuesta de separación:" : "Análisis:"}</strong> {legacyHint.reason} {legacyHint.proposals?.length > 1 ? "Revise las filas y presione Guardar Cambios para confirmar." : ""}
                  </div>
                )}

                <div className="border border-(--border) rounded-2xl overflow-hidden bg-(--bg-surface)">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-(--bg-muted) text-(--text-muted) uppercase tracking-wider text-[0.68rem]">
                        <th className="py-2 px-3 w-10 text-center border-b border-(--border-light)">#</th>
                        <th className="py-2 px-3 border-b border-(--border-light)">Descripción de la prenda</th>
                        <th className="py-2 px-3 w-36 text-right border-b border-(--border-light)">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(formData.prendas || []).map((item, idx) => (
                        <tr key={item.idPrenda || idx} className="border-b border-(--border-light) last:border-b-0">
                          <td className="py-2 px-3 text-center font-bold text-(--text-muted) align-middle">{idx + 1}</td>
                          <td className="py-2 px-2 align-middle">
                            <input
                              type="text"
                              required
                              disabled={item.trasladadaAInventario}
                              className="w-full py-1.5 px-3 bg-(--bg-input) border border-(--border) rounded-full text-(--text-primary) text-sm outline-none focus:border-(--accent) focus:bg-(--bg-surface) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed"
                              placeholder="Ej. Televisor Samsung 43 pulgadas, serie..."
                              value={item.descripcion}
                              onChange={(e) => handlePrendaDescChange(idx, e.target.value)}
                            />
                          </td>
                          <td className="py-2 px-3 text-right align-middle">
                            {item.trasladadaAInventario ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[0.68rem] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                                <PackageCheck size={12} /> {item.codigoArticulo || "En Inventario"}
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={(formData.prendas || []).length <= 1}
                                onClick={() => handleRemovePrendaRow(idx)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[0.72rem] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed"
                                title="Eliminar prenda"
                              >
                                <Trash2 size={12} /> Eliminar
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="px-3 py-2 bg-(--bg-muted)/50 border-t border-(--border-light) flex items-center justify-between flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleAddPrendaRow}
                      className="inline-flex items-center gap-1.5 py-1.5 px-3.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-pointer transition"
                    >
                      <Plus size={14} /> Agregar otra prenda
                    </button>
                    <span className="text-[0.7rem] text-(--text-muted)">
                      {(formData.prendas || []).length} {(formData.prendas || []).length === 1 ? "prenda registrada" : "prendas registradas"}
                    </span>
                  </div>
                </div>
              </div>

              {/* 18. Motivo de prestamo (ancho completo) */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem] md:col-span-2 xl:col-span-3">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Motivo de prestamo</label>
                <input
                  type="text"
                  name="motivo"
                  className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
                  placeholder="Ej. Inversión en negocio, Salud"
                  value={formData.motivo}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* 19. Notas (ancho completo) */}
              <div className="flex flex-col gap-[0.4rem] mb-[0.6rem] md:col-span-2 xl:col-span-3">
                <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Notas</label>
                <input
                  type="text"
                  name="notas"
                  className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
                  placeholder="Observaciones de almacenamiento o recibo"
                  value={formData.notas}
                  onChange={handleChange}
                />
              </div>
            </div>
          </div>

          {/* Columna Derecha: Panel Lateral Sticky con Totales Financieros y Acciones Rápidas (4-5 cols) */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4 lg:sticky lg:top-0">
            {/* Panel Lateral: Abono / Sobreprestamo al editar o renovar contrato */}
            {(isViewing || isRenewMode) && (
              <div className="bg-(--bg-surface) border border-blue-200 dark:border-blue-900/40 rounded-xl p-3 flex flex-col gap-2 shadow-xs">
                <div className="flex items-center justify-between pb-1 border-b border-(--border-light)">
                  <div className="flex items-center gap-1.5">
                    <ArrowDownUp size={13} className="text-blue-600" />
                    <span className="text-[0.72rem] font-black uppercase tracking-wider text-[#0f172a]">
                      Abono o Sobrepréstamo
                    </span>
                  </div>
                  <span className="text-[0.65rem] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                    {formData.tipoTransaccion || 'Abono'}
                  </span>
                </div>

                {/* Selector Tipo de Transacción */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[0.75rem] font-semibold text-(--text-secondary)">
                    Tipo de Transacción
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 bg-(--bg-muted) p-1 rounded-xl border border-(--border-light)">
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, tipoTransaccion: 'Abono' }))}
                      className={`py-1.5 px-3 rounded-lg text-xs font-bold cursor-pointer transition-all duration-150 border-none flex items-center justify-center gap-1.5 ${
                        formData.tipoTransaccion === 'Abono'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-transparent text-(--text-muted) hover:text-(--text-secondary)'
                      }`}
                    >
                      Abono
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, tipoTransaccion: 'Sobreprestamo' }))}
                      className={`py-1.5 px-3 rounded-lg text-xs font-bold cursor-pointer transition-all duration-150 border-none flex items-center justify-center gap-1.5 ${
                        formData.tipoTransaccion === 'Sobreprestamo'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-transparent text-(--text-muted) hover:text-(--text-secondary)'
                      }`}
                    >
                      Sobrepréstamo
                    </button>
                  </div>
                </div>

                {/* Input Monto */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-[0.75rem] font-semibold text-(--text-secondary)">
                      Monto de la Transacción ($)
                    </label>
                    <span className="text-[0.65rem] text-slate-400 font-normal">
                      Punto (.) o coma (,)
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">$</span>
                    <input
                      ref={montoTransaccionInputRef}
                      type="text"
                      inputMode="decimal"
                      name="montoTransaccion"
                      className="w-full py-2 pl-7 pr-3 bg-(--bg-input) border-[1.5px] border-(--border) rounded-xl text-(--text-primary) text-sm font-semibold outline-none transition-[border-color,box-shadow,background] duration-150 focus:border-blue-500 focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(59,130,246,0.15)] placeholder:text-(--text-dim)"
                      placeholder="Ej: 50.00 ó 50,00"
                      value={formData.montoTransaccion ?? ''}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                {/* Empleado que realiza el Abono / Sobrepréstamo */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[0.75rem] font-semibold text-(--text-secondary)">
                    Empleado que realiza el {formData.tipoTransaccion === 'Abono' ? 'Abono' : 'Sobrepréstamo'}
                  </label>
                  <select
                    name="idEmpleadoTransaccion"
                    className="w-full py-2 px-3 bg-(--bg-input) border-[1.5px] border-(--border) rounded-xl text-(--text-primary) text-xs font-semibold outline-none transition-[border-color,box-shadow,background] duration-150 focus:border-blue-500 focus:bg-(--bg-surface)"
                    value={formData.idEmpleadoTransaccion}
                    onChange={handleChange}
                  >
                    {activeEmployees.map((emp) => (
                      <option key={emp.idEmpleado} value={emp.idEmpleado}>
                        {emp.nombreEmpleado} ({emp.alias})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Proyección del Capital Resultante */}
                {parseAmount(formData.montoTransaccion) > 0 && (
                  <div className={`p-2.5 rounded-xl text-xs flex flex-col gap-1 border ${
                    formData.tipoTransaccion === 'Abono'
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                      : 'bg-indigo-50/80 border-indigo-200 text-indigo-800'
                  }`}>
                    <div className="flex justify-between items-center font-bold">
                      <span>
                        {formData.tipoTransaccion === 'Abono' ? 'Abono al capital:' : 'Sobrepréstamo adicional:'}
                      </span>
                      <span>
                        {formData.tipoTransaccion === 'Abono' ? '-' : '+'}{formatCurrency(parseAmount(formData.montoTransaccion))}
                      </span>
                    </div>
                    {formData.idEmpleadoTransaccion && (
                      <div className="flex justify-between items-center text-[0.72rem] opacity-90">
                        <span>Realizado por:</span>
                        <span className="font-bold">
                          {employees.find(e => String(e.idEmpleado) === String(formData.idEmpleadoTransaccion))?.nombreEmpleado || 'Empleado'}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center text-[0.72rem] opacity-90 pt-1 border-t border-current/15">
                      <span>Capital proyectado:</span>
                      <span className="font-extrabold">
                        {formatCurrency(
                          formData.tipoTransaccion === 'Abono'
                            ? Math.max(0, (Number(formData.cantidadPrestada) || 0) - parseAmount(formData.montoTransaccion))
                            : (Number(formData.cantidadPrestada) || 0) + parseAmount(formData.montoTransaccion)
                        )}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Panel de Acciones y Guardado */}
            <div className="bg-(--bg-muted) border border-(--border-light) rounded-2xl p-4.5 flex flex-col gap-3 shadow-xs">
              <div className="flex items-center justify-between pb-1.5 border-b border-(--border-light)">
                <span className="text-xs font-black uppercase tracking-wider text-[#0f172a]">
                  Acciones Rápidas
                </span>
                <span className="text-[0.7rem] text-(--text-muted)">
                  {isViewing ? 'Modo Edición' : isRenewMode ? 'Renovando' : 'Nuevo'}
                </span>
              </div>

              {/* Botón Principal (Guardar / Actualizar / Crear / Cambios guardados) */}
              <button
                type="submit"
                disabled={isSaving || (hasSavedOnce && !isDirty) || (isViewing && !isDirty && !hasSavedOnce)}
                title={isViewing && !isDirty && !hasSavedOnce ? 'Aún no se han realizado cambios' : undefined}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border border-transparent font-extrabold py-3.5 px-4 text-sm transition-all ${
                  (hasSavedOnce && !isDirty) || (isViewing && !isDirty && !hasSavedOnce)
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
                    : 'bg-blue-600 text-white hover:bg-blue-700 active:scale-[0.99] cursor-pointer shadow-md shadow-blue-600/25 disabled:opacity-60 disabled:cursor-not-allowed'
                }`}
              >
                {isSaving ? (
                  <><Loader2 size={16} className="animate-spin" /> Guardando...</>
                ) : hasSavedOnce && !isDirty ? (
                  <><Check size={16} /> Cambios guardados</>
                ) : isRenewMode ? (
                  <><RefreshCw size={16} /> Guardar Renovación</>
                ) : isDuplicateMode ? (
                  <><Copy size={16} /> Crear Contrato Duplicado</>
                ) : isViewing || hasSavedOnce ? (
                  <><Pencil size={15} /> Guardar Cambios</>
                ) : (
                  <><Check size={16} /> Crear Contrato</>
                )}
              </button>

              {/* Botón Cerrar con mayor protagonismo */}
              <button
                type="button"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl cursor-pointer font-bold py-3 px-4 text-sm bg-slate-800 text-white hover:bg-slate-900 active:scale-[0.99] transition-all shadow-sm border-none"
              >
                <XCircle size={16} /> Cerrar
              </button>

              {/* Botón Renovar Destacado en Verde cuando se está editando */}
              {isViewing && !isRenewMode && !isDuplicateMode && (
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl cursor-pointer font-extrabold py-3 px-4 text-xs bg-emerald-600 text-white hover:bg-emerald-700 active:scale-[0.99] transition-all shadow-md shadow-emerald-600/20 border-none"
                  onClick={handleRenewClick}
                >
                  <RefreshCw size={15} /> Renovar Contrato
                </button>
              )}

              {/* Botón Trasladar a Inventario (contratos en mora o con retraso) */}
              {isViewing && !isRenewMode && !isDuplicateMode && onTransferToInventory && ['Mora', 'Activo con Retraso'].includes(formData.estado || contract?.estado) && (
                <button
                  type="button"
                  onClick={() => onTransferToInventory({ ...contract, ...formData })}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl cursor-pointer font-bold py-2.5 px-4 text-xs bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 active:scale-[0.99] transition-all"
                >
                  <PackagePlus size={15} /> Trasladar prendas a Inventario
                </button>
              )}

              {/* Botones secundarios (Cancelar Contrato / Duplicar) */}
              {(isViewing || isDuplicateMode || isRenewMode) && (
                <div className={`grid ${isViewing && !isDuplicateMode && !isRenewMode ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-1`}>
                  {isViewing && !isDuplicateMode && !isRenewMode && (
                    <button
                      type="button"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl cursor-pointer font-semibold py-2 px-3 text-xs bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 transition-all"
                      onClick={handleCancelClick}
                    >
                      <XCircle size={13} /> Cancelar Contrato
                    </button>
                  )}

                  <button
                    type="button"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl cursor-pointer font-semibold py-2 px-3 text-xs bg-(--bg-surface) text-(--text-secondary) border border-(--border) hover:bg-(--bg-hover) transition-all"
                    onClick={handleDuplicate}
                    title="Duplicar este contrato"
                  >
                    <Copy size={13} /> Duplicar
                  </button>
                </div>
              )}

              {/* Generar Documentos Word (todas las plantillas disponibles siempre) */}
              <div className="pt-2.5 border-t border-(--border-light) flex flex-col gap-2">
                <span className="text-[0.7rem] font-extrabold uppercase tracking-wider text-slate-700">
                  Generar Documentos Word
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={downloadingDoc === 'ticket'}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-semibold bg-(--accent) text-white hover:bg-(--accent-hover) cursor-pointer transition disabled:opacity-60 shadow-2xs border-none"
                    onClick={() => handleDocClick('ticket')}
                    title="Ticket de Empeño (.docx)"
                  >
                    {downloadingDoc === 'ticket' ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                    Ticket
                  </button>

                  <button
                    type="button"
                    disabled={downloadingDoc === 'declaracion'}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer transition disabled:opacity-60 shadow-2xs border-none"
                    onClick={() => handleDocClick('declaracion')}
                    title="Declaración Jurada (.docx)"
                  >
                    {downloadingDoc === 'declaracion' ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                    Declaración
                  </button>

                  <button
                    type="button"
                    disabled={downloadingDoc === 'mutuo'}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-semibold bg-cyan-600 text-white hover:bg-cyan-700 cursor-pointer transition disabled:opacity-60 shadow-2xs border-none"
                    onClick={() => handleDocClick('mutuo')}
                    title="Contrato de Mutuo (.docx)"
                  >
                    {downloadingDoc === 'mutuo' ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                    Mutuo
                  </button>

                  <button
                    type="button"
                    disabled={downloadingDoc === 'dacion'}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-semibold bg-amber-500 text-white hover:bg-amber-600 cursor-pointer transition disabled:opacity-60 shadow-2xs border-none"
                    onClick={() => handleDocClick('dacion')}
                    title="Acta de Dación (.docx)"
                  >
                    {downloadingDoc === 'dacion' ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
                    Dación
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>

      </form>

      <ClientModal
        isOpen={isNewClientModalOpen}
        onClose={() => setIsNewClientModalOpen(false)}
        client={null}
        onSave={async (cliData) => {
          try {
            const newClient = await clientService.create(cliData);
            setFormData(prev => ({ ...prev, idCliente: newClient.idCliente }));
            setIsNewClientModalOpen(false);
            if (onClientCreated) onClientCreated(newClient);
          } catch (e) {
            setAlertModal({ isOpen: true, title: 'Error al crear cliente', message: e.message, variant: 'danger', closeParentOnClose: false });
          }
        }}
      />

      {/* ── Confirmation modal for contract cancellation ── */}
      {isCancelConfirmOpen && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          style={{ backgroundColor: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
        >
          <div
            className="relative bg-white rounded-3xl shadow-[0_30px_80px_rgba(0,0,0,0.25)] p-8 w-full max-w-sm mx-4 flex flex-col items-center gap-5"
            style={{ animation: 'fadeIn 0.18s ease' }}
          >
            {/* Warning icon */}
            <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center">
              <XCircle size={36} className="text-red-500" />
            </div>

            <div className="text-center">
              <h3 className="text-lg font-bold text-slate-800 mb-1">Cancelar Contrato</h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                ¿Estás seguro de que deseas cancelar y saldar el contrato{' '}
                <span className="font-bold text-slate-800">{formData.idContrato}</span>?
              </p>
              <p className="text-xs text-red-400 mt-2 font-medium">
                Esta acción cambiará el estado a <strong>Cancelado</strong> y no se puede deshacer.
              </p>
            </div>

            <div className="flex gap-3 w-full mt-1">
              <button
                type="button"
                onClick={() => setIsCancelConfirmOpen(false)}
                disabled={isCancelling}
                className="flex-1 py-2.5 px-4 rounded-full border-[1.5px] border-slate-300 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-all cursor-pointer disabled:opacity-50"
              >
                Volver
              </button>
              <button
                type="button"
                onClick={confirmCancelContract}
                disabled={isCancelling}
                className="flex-1 py-2.5 px-4 rounded-full bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {isCancelling ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={14} />}
                {isCancelling ? 'Cancelando...' : 'Sí, Cancelar'}
              </button>
            </div>
          </div>
        </div>
      )}
      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={() => {
          const shouldClose = alertModal.closeParentOnClose;
          setAlertModal((prev) => ({ ...prev, isOpen: false, closeParentOnClose: false }));
          if (shouldClose) {
            onSave(null);
            onClose();
          }
        }}
        title={alertModal.title}
        message={alertModal.message}
        variant={alertModal.variant}
      />
    </Modal>
  );
};
