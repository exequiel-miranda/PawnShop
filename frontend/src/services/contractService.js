import { contractApi, clientApi, employeeApi, documentApi } from './apiClient';

/**
 * Robust date parser supporting YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, YYYY/MM/DD, ISO strings and Date objects.
 * Guarantees local time 00:00:00 without UTC timezone shifts or off-by-one errors.
 */
export const parseDateSafely = (dateStr) => {
  if (!dateStr) return null;
  if (dateStr instanceof Date) return isNaN(dateStr.getTime()) ? null : dateStr;

  const str = String(dateStr).trim().split(/[ T]/)[0];
  if (str.includes('/')) {
    const parts = str.split('/');
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        // YYYY/MM/DD
        return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      } else {
        // DD/MM/YYYY
        return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
      }
    }
  } else if (str.includes('-')) {
    const parts = str.split('-');
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        // YYYY-MM-DD
        return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      } else {
        // DD-MM-YYYY
        return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
      }
    }
  }

  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
};

export const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);

export const getDaysInYear = (dateStr) => {
  const d = parseDateSafely(dateStr) || new Date();
  return isLeapYear(d.getFullYear()) ? 366 : 365;
};

/**
 * Extracts the initial contract date from any known field alias (fecha_contrato, fecha_inicio, fechaExpedicion, etc.).
 */
export const getContractStartDate = (contract) => {
  if (!contract) return null;
  return (
    contract.fechaExpedicion ||
    contract.fecha_contrato ||
    contract.fechaContrato ||
    contract.fecha_inicio ||
    contract.fechaInicio ||
    contract.fecha ||
    (contract.createdAt ? String(contract.createdAt).slice(0, 10) : null)
  );
};

export const isContractClosed = (contract) => {
  if (!contract) return false;
  const st = (contract.estado || '').toLowerCase().trim();
  return st === 'cancelado' || st === 'renovado' || st === 'vendido' || st === 'liquidado' || st === 'anulado';
};

/**
 * Calculates calendar days elapsed between startDate and endDate (defaults to today).
 * Always starts from the initial contract date as requested by Sistema 2.
 */
export const calculateDaysPassed = (startDateStr, endDateStr = null) => {
  const start = parseDateSafely(startDateStr);
  if (!start) return 0;
  start.setHours(0, 0, 0, 0);

  const end = endDateStr ? parseDateSafely(endDateStr) : new Date();
  if (!end) return 0;
  end.setHours(0, 0, 0, 0);

  const diffTime = end.getTime() - start.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
};

// Returns contract financial breakdown based on standard 30-day agreement
// Formulas:
//   suma (aPagarRenovar) = capital × tasa/100   ← total interest WITH IVA
//   iva                  = suma × (13 / 113)
//   cantidadRenovar      = suma − iva            ← interest WITHOUT IVA (campo "Renovar")
//   cantidadPagar        = capital + suma
export const calculateContractFields = (cantidadPrestada, interesRate) => {
  const acuerdo = parseFloat(cantidadPrestada) || 0;
  const interes = parseFloat(interesRate) || 0;

  const suma = parseFloat(((acuerdo * interes) / 100).toFixed(2));
  const iva = parseFloat((suma * (13 / 113)).toFixed(2));
  const cantidadRenovar = parseFloat((suma - iva).toFixed(2));
  const cantidadPagar = parseFloat((suma + acuerdo).toFixed(2));

  return {
    acuerdo: acuerdo.toFixed(2),
    interes: interes.toFixed(2),
    cantidadRenovar: cantidadRenovar.toFixed(2),   // "Renovar" (sin IVA)
    iva: iva.toFixed(2),                            // IVA
    suma: suma.toFixed(2),                          // "A pagar por renovar" (con IVA)
    cantidadPagar: cantidadPagar.toFixed(2)         // "Cantidad a pagar"
  };
};

/**
 * Calculates prorated daily interest for renewal/cancellation based on days elapsed (Sistema 2).
 *
 * Formula:
 *   baseSuma = capital × (tasa / 100)           [interés nominal mensual de 30 días]
 *   renuevo  = baseSuma × 12 × (días / 365)     [interés prorrateado diario]
 *   suma     = round(renuevo)                   [A pagar por renovar (con IVA)]
 *   iva      = round(suma × 13 / 113)           [IVA 13% incluido]
 *   renovar  = round(suma − iva)                [Subtotal interés sin IVA]
 *   cancelar = capital + suma                   [Total a cancelar / liquidar]
 */
export const calculateProratedInterest = (
  cantidadPrestada,
  interesRate,
  fechaInicio,
  fechaCorte = null
) => {
  const capital = parseFloat(cantidadPrestada) || 0;
  const tasa = parseFloat(interesRate) || 0;

  if (capital <= 0 || tasa <= 0) {
    return {
      capital: '0.00',
      acuerdo: '0.00',
      tasa: '0.00',
      interes: '0.00',
      daysPassed: 0,
      cantidadRenovar: '0.00',
      renovar: '0.00',
      iva: '0.00',
      suma: '0.00',
      aPagarRenovar: '0.00',
      cantidadPagar: capital.toFixed(2),
      cancelar: capital.toFixed(2)
    };
  }

  const baseSuma = (capital * tasa) / 100;
  const daysPassed = calculateDaysPassed(fechaInicio, fechaCorte);
  const daysInYear = getDaysInYear(fechaCorte || fechaInicio);

  const renuevo = baseSuma * 12 * (daysPassed / daysInYear);
  const suma = parseFloat(renuevo.toFixed(2));                            // aPagarRenovar (con IVA)
  const iva = parseFloat((suma * (13 / 113)).toFixed(2));                 // IVA incluido (13%)
  const cantidadRenovar = parseFloat((suma - iva).toFixed(2));            // Renovar (sin IVA)
  const cantidadPagarTotal = parseFloat((capital + suma).toFixed(2));     // Total a pagar / Cancelar

  return {
    capital: capital.toFixed(2),
    acuerdo: capital.toFixed(2),
    tasa: tasa.toFixed(2),
    interes: tasa.toFixed(2),
    daysPassed,
    cantidadRenovar: cantidadRenovar.toFixed(2),                           // Interés sin IVA
    renovar: cantidadRenovar.toFixed(2),
    iva: iva.toFixed(2),
    suma: suma.toFixed(2),                                                // A pagar por renovar (con IVA)
    aPagarRenovar: suma.toFixed(2),
    cantidadPagar: cantidadPagarTotal.toFixed(2),                         // Total a pagar / Cancelar
    cancelar: cantidadPagarTotal.toFixed(2)
  };
};

/**
 * Single centralized function to obtain current financial values for any contract.
 * - For active contracts: calculates live prorated interest based on initial start date.
 * - For closed contracts: returns the stored historical settlement amounts.
 */
export const getLiveContractFinancials = (contract, cutoffDate = null) => {
  if (!contract) {
    return {
      capitalNum: 0,
      aPagarRenovarNum: 0,
      renovarNum: 0,
      ivaNum: 0,
      cantidadPagarNum: 0,
      daysPassed: 0,
      isClosed: false
    };
  }

  const capitalNum = parseFloat(contract.cantidadPrestada ?? contract.acuerdo ?? 0) || 0;
  const closed = isContractClosed(contract);

  if (closed) {
    const aPagarRenovar = parseFloat(contract.aPagarRenovar ?? contract.suma ?? 0) || 0;
    const iva = parseFloat(contract.iva ?? 0) || 0;
    const renovar = parseFloat(contract.renovar ?? contract.cantidadRenovar ?? (aPagarRenovar - iva)) || 0;
    const cantidadPagar = parseFloat(contract.cantidadPagar ?? (capitalNum + aPagarRenovar)) || (capitalNum + aPagarRenovar);
    const startDate = getContractStartDate(contract);
    const endDate = contract.fechaLiquidacion || contract.fechaRenovado || contract.fechaTramite || cutoffDate;

    return {
      capitalNum,
      aPagarRenovarNum: aPagarRenovar,
      renovarNum: renovar,
      ivaNum: iva,
      cantidadPagarNum: cantidadPagar,
      daysPassed: calculateDaysPassed(startDate, endDate),
      isClosed: true
    };
  }

  const tasa = parseFloat(contract.interes ?? contract.porcentajeInteres ?? 9.4) || 9.4;
  const startDate = getContractStartDate(contract);
  const prorated = calculateProratedInterest(capitalNum, tasa, startDate, cutoffDate);

  return {
    capitalNum,
    aPagarRenovarNum: parseFloat(prorated.suma),
    renovarNum: parseFloat(prorated.cantidadRenovar),
    ivaNum: parseFloat(prorated.iva),
    cantidadPagarNum: parseFloat(prorated.cantidadPagar),
    daysPassed: prorated.daysPassed,
    isClosed: false
  };
};

/**
 * Returns the exact amount to renew an active contract ("A pagar por renovar", interest with IVA).
 * For closed contracts (Renovado, Cancelado, etc.), returns 0.
 */
export const getContractRenovar = (contract, cutoffDate = null) => {
  if (!contract || isContractClosed(contract)) return 0;
  return getLiveContractFinancials(contract, cutoffDate).aPagarRenovarNum;
};

/**
 * Returns the exact amount to cancel / settle an active contract (Capital + "A pagar por renovar").
 * For closed contracts (Renovado, Cancelado, etc.), returns 0.
 */
export const getContractCancelar = (contract, cutoffDate = null) => {
  if (!contract || isContractClosed(contract)) return 0;
  return getLiveContractFinancials(contract, cutoffDate).cantidadPagarNum;
};

/**
 * Prioritizes search results so that exact contract ID matches appear first,
 * followed by exact idOriginal, startsWith ID, partial ID, and general matches.
 */
export const sortContractsWithSearchPriority = (contracts, search = '') => {
  if (!contracts || !Array.isArray(contracts)) return [];
  const term = (search || '').trim();
  if (!term) {
    return [...contracts].sort((a, b) => (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0));
  }

  const isNum = !isNaN(term) && !isNaN(parseFloat(term));
  const numVal = isNum ? Number(term) : null;
  const termLower = term.toLowerCase();

  const getPriority = (c) => {
    const idC = Number(c.idContrato);
    const idO = Number(c.idOriginal);
    const strC = String(c.idContrato != null ? c.idContrato : '');
    const strO = String(c.idOriginal != null ? c.idOriginal : '');

    // Priority 1: Exact match on idContrato (e.g. 84 === 84)
    if (isNum && idC === numVal) return 1;
    if (strC.toLowerCase() === termLower) return 1;

    // Priority 2: Exact match on idOriginal
    if (isNum && idO === numVal) return 2;
    if (strO.toLowerCase() === termLower) return 2;

    // Priority 3: idContrato starts with search term
    if (strC.startsWith(term)) return 3;

    // Priority 4: idContrato contains search term
    if (strC.includes(term)) return 4;

    // Priority 5: idOriginal starts with search term
    if (strO.startsWith(term)) return 5;

    // Priority 6: idOriginal contains search term
    if (strO.includes(term)) return 6;

    // Priority 7: Name or prenda starts with term
    const nombre = (c.nombreCliente || '').toLowerCase();
    const prenda = (c.prenda || '').toLowerCase();
    if (nombre.startsWith(termLower) || prenda.startsWith(termLower)) return 7;

    // Priority 8: Name or prenda contains term
    if (nombre.includes(termLower) || prenda.includes(termLower)) return 8;

    return 9;
  };

  return [...contracts].sort((a, b) => {
    const prioA = getPriority(a);
    const prioB = getPriority(b);
    if (prioA !== prioB) return prioA - prioB;
    return (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0);
  });
};

// Attach client/employee names to a list of contracts
async function enrichContracts(contracts) {
  const [clients, employees] = await Promise.all([
    clientApi.getAll(),
    employeeApi.getAll(),
  ]);

  const clientMap = new Map((clients || []).map((c) => [c.idCliente, c.nombreCliente]));
  const employeeMap = new Map();
  (employees || []).forEach((e) => {
    employeeMap.set(e.idEmpleado, e.nombreEmpleado);
    employeeMap.set(String(e.idEmpleado), e.nombreEmpleado);
    if (e.alias) employeeMap.set(e.alias, e.nombreEmpleado);
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (contracts || []).map((contract) => {
    const vencimiento = contract.fechaVencimiento
      ? new Date(contract.fechaVencimiento.replace(' ', 'T'))
      : null;
    if (vencimiento) vencimiento.setHours(0, 0, 0, 0);

    let estado = contract.estado;
    if (estado === 'Activo' && vencimiento && today > vencimiento) {
      estado = 'Activo con Retraso';
    }

    return {
      ...contract,
      estado,
      nombreCliente: clientMap.get(contract.idCliente) || contract.nombreCliente || 'Cliente Desconocido',
      nombreEmpleado: employeeMap.get(contract.idEmpleado) || contract.nombreEmpleado || 'Empleado'
    };
  });
}

export const contractService = {
  getAll: async () => {
    const res = await contractApi.getAll({ limit: 1000 });
    const contracts = Array.isArray(res) ? res : res?.data || [];
    const enriched = await enrichContracts(contracts);
    return enriched.sort((a, b) => {
      const idDiff = (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0);
      if (idDiff !== 0) return idDiff;
      const dateA = a.fechaExpedicion ? new Date(a.fechaExpedicion.replace(' ', 'T')).getTime() : 0;
      const dateB = b.fechaExpedicion ? new Date(b.fechaExpedicion.replace(' ', 'T')).getTime() : 0;
      return dateB - dateA;
    });
  },

  getPaginated: async ({ page = 1, limit = 25, search = '', startDate = '', endDate = '', estado = '', moraMeses = '' } = {}) => {
    const params = { page, limit, search, startDate, endDate, estado };
    if (moraMeses) params.moraMeses = moraMeses;
    const data = await contractApi.getAll(params);
    // If backend returns paginated shape {data, pagination, summary} use it directly
    if (data && data.pagination) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const processedData = (data.data || []).map((c) => {
        let estado = c.estado;
        if (estado === 'Activo' && c.fechaVencimiento) {
          const v = new Date(String(c.fechaVencimiento).replace(' ', 'T'));
          if (!isNaN(v.getTime())) {
            v.setHours(0, 0, 0, 0);
            if (today > v) estado = 'Activo con Retraso';
          }
        }
        return { ...c, estado };
      });

      const sortedData = (search && search.trim())
        ? sortContractsWithSearchPriority(processedData, search)
        : processedData.sort((a, b) => {
            const idDiff = (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0);
            if (idDiff !== 0) return idDiff;
            const dateA = a.fechaExpedicion ? new Date(String(a.fechaExpedicion).replace(' ', 'T')).getTime() : 0;
            const dateB = b.fechaExpedicion ? new Date(String(b.fechaExpedicion).replace(' ', 'T')).getTime() : 0;
            return dateB - dateA;
          });
      return {
        ...data,
        data: sortedData
      };
    }
    // Otherwise wrap plain array
    let list = await enrichContracts(Array.isArray(data) ? data : []);
    if (search && search.trim()) {
      list = sortContractsWithSearchPriority(list, search);
    } else {
      list.sort((a, b) => {
        const idDiff = (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0);
        if (idDiff !== 0) return idDiff;
        const dateA = a.fechaExpedicion ? new Date(String(a.fechaExpedicion).replace(' ', 'T')).getTime() : 0;
        const dateB = b.fechaExpedicion ? new Date(String(b.fechaExpedicion).replace(' ', 'T')).getTime() : 0;
        return dateB - dateA;
      });
    }
    const total = list.length;
    const numPage = Math.max(1, parseInt(page, 10) || 1);
    const numLimit = Math.max(1, parseInt(limit, 10) || 25);
    const totalPages = Math.ceil(total / numLimit) || 1;
    const skip = (numPage - 1) * numLimit;
    const slice = list.slice(skip, skip + numLimit);
    return {
      data: slice,
      pagination: {
        total, page: numPage, limit: numLimit, totalPages,
        hasNextPage: numPage < totalPages,
        hasPrevPage: numPage > 1,
        startRange: total === 0 ? 0 : skip + 1,
        endRange: Math.min(skip + numLimit, total)
      },
      summary: {
        totalInvestment: parseFloat(list.reduce((s, c) => s + (parseFloat(c.cantidadPrestada) || 0), 0).toFixed(2))
      }
    };
  },

  getById: async (idContrato) => {
    return await contractApi.getById(idContrato);
  },

  getByCliente: async (idCliente) => {
    const res = await contractApi.getAll({ idCliente, limit: 1000, estado: 'Todos_Con_Inactivos' });
    const contracts = Array.isArray(res) ? res : res?.data || [];
    const enriched = await enrichContracts(contracts);
    return enriched.sort((a, b) => {
      const idDiff = (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0);
      if (idDiff !== 0) return idDiff;
      const dateA = a.fechaExpedicion ? new Date(a.fechaExpedicion.replace(' ', 'T')).getTime() : 0;
      const dateB = b.fechaExpedicion ? new Date(b.fechaExpedicion.replace(' ', 'T')).getTime() : 0;
      return dateB - dateA;
    });
  },

  create: async (contractData) => {
    const now = new Date();
    const formattedNow = now.toISOString().slice(0, 10) + ' ' + now.toTimeString().slice(0, 8);
    const plazoDays = Number(contractData.plazo) || 30;
    const vencimientoDate = new Date(now.getTime() + plazoDays * 24 * 60 * 60 * 1000);
    const formattedVencimiento = vencimientoDate.toISOString().slice(0, 10) + ' ' + vencimientoDate.toTimeString().slice(0, 8);

    const payload = {
      ...contractData,
      idOriginal: contractData.idOriginal !== '' && contractData.idOriginal != null ? Number(contractData.idOriginal) : null,
      fechaExpedicion: contractData.fechaExpedicion || formattedNow,
      fechaVencimiento: contractData.fechaVencimiento || formattedVencimiento,
      estado: contractData.estado || 'Activo',
      abono: Number(contractData.abono) || 0,
      sobreprestamo: Number(contractData.sobreprestamo) || 0
    };

    return await contractApi.create(payload);
  },

  analyzePrendas: async (idContrato) => {
    return await contractApi.analyzePrendas(idContrato);
  },

  convertPrendas: async (idContrato, prendas) => {
    return await contractApi.convertPrendas(idContrato, prendas);
  },

  update: async (idContrato, updatedFields) => {
    const fields = { ...updatedFields };
    if ('idOriginal' in fields) {
      fields.idOriginal = fields.idOriginal !== '' && fields.idOriginal != null ? Number(fields.idOriginal) : null;
    }
    return await contractApi.update(idContrato, fields);
  },

  updateState: async (idContrato, estado) => {
    return await contractApi.update(idContrato, { estado });
  },

  renewContract: async (originalContractId, transactionType = 'Ninguno', montoTransaccion = 0, newContractData = {}) => {
    // 1. Set original contract to 'Renovado'
    await contractService.updateState(originalContractId, 'Renovado');

    const original = await contractService.getById(originalContractId);
    let newAmount = parseFloat(original?.cantidadPrestada || newContractData.cantidadPrestada || 0);

    const monto = parseFloat(montoTransaccion) || 0;
    if (transactionType === 'Abono') {
      newAmount -= monto;
    } else if (transactionType === 'Sobreprestamo') {
      newAmount += monto;
    }

    const rootOriginalId = original?.idOriginal || originalContractId;
    const chosenOriginalId = (newContractData.idOriginal !== '' && newContractData.idOriginal != null)
      ? Number(newContractData.idOriginal)
      : rootOriginalId;

    // 2. Create new contract linking back to original
    // Strip _id, __v, idContrato so MongoDB generates a fresh _id and backend assigns a new idContrato
    // eslint-disable-next-line no-unused-vars
    const { _id: _stripped, __v: _strippedV, idContrato: _strippedId, ...cleanData } = newContractData;
    const newContract = await contractService.create({
      ...cleanData,
      idOriginal: chosenOriginalId,
      idCliente: original?.idCliente || newContractData.idCliente,
      idEmpleado: newContractData.idEmpleado || original?.idEmpleado || 1,
      nombreEmpleado: newContractData.nombreEmpleado || original?.nombreEmpleado || '',
      idEmpleadoTransaccion: newContractData.idEmpleadoTransaccion || null,
      nombreEmpleadoTransaccion: newContractData.nombreEmpleadoTransaccion || '',
      idEmpleadoAbono: newContractData.idEmpleadoAbono || null,
      nombreEmpleadoAbono: newContractData.nombreEmpleadoAbono || '',
      idEmpleadoSobreprestamo: newContractData.idEmpleadoSobreprestamo || null,
      nombreEmpleadoSobreprestamo: newContractData.nombreEmpleadoSobreprestamo || '',
      cantidadPrestada: newAmount > 0 ? newAmount : parseFloat(newContractData.cantidadPrestada || 0),
      prenda: newContractData.prenda || original?.prenda,
      motivo: newContractData.motivo || original?.motivo || 'Renovación de contrato',
      notas: newContractData.notas || (monto > 0
        ? `Renovación del contrato ${originalContractId}. ${transactionType}: $${monto.toFixed(2)}`
        : `Renovación del contrato ${originalContractId}`),
      abono: transactionType === 'Abono' ? monto : 0,
      sobreprestamo: transactionType === 'Sobreprestamo' ? monto : 0
    });

    return newContract;
  },

  cancelContract: async (originalContractId, montoCancelar = 0, additionalUpdates = {}) => {
    const now = new Date();
    const nowFormatted = now.toISOString().slice(0, 10) + ' ' + now.toTimeString().slice(0, 8);

    // Updates the contract to Cancelado in-place (no new correlativo created)
    return await contractService.update(originalContractId, {
      ...additionalUpdates,
      estado: 'Cancelado',
      fechaTramite: nowFormatted,
      fechaLiquidacion: nowFormatted,
      aPagarRenovar: 0,
      renovar: '0.00',
      iva: 0,
      cantidadPagar: 0,
      tipoTransaccion: 'Cancelacion',
      montoTransaccion: parseFloat(montoCancelar) || 0
    });
  },

  /**
   * Creates a new contract as a result of an Abono or Sobreprestamo on an existing contract.
   * The original contract is marked as 'Renovado' and a new one is created with the adjusted amount.
   * @param {number|string} originalId - ID of the original contract
   * @param {'Abono'|'Sobreprestamo'} tipoTransaccion
   * @param {number} montoTransaccion
   * @param {object} empleadoInfo - { idEmpleadoTransaccion, nombreEmpleadoTransaccion }
   * @returns {{ newContract, originalId }}
   */
  createTransaction: async (originalId, tipoTransaccion, montoTransaccion, empleadoInfo = {}) => {
    return await contractApi.createTransaction(originalId, {
      tipoTransaccion,
      montoTransaccion: parseFloat(montoTransaccion) || 0,
      idEmpleadoTransaccion: empleadoInfo.idEmpleadoTransaccion || null,
      nombreEmpleadoTransaccion: empleadoInfo.nombreEmpleadoTransaccion || ''
    });
  },

  delete: async (idContrato) => {
    return await contractApi.delete(idContrato);
  },

  calculateTotalInvestment: (contractsList) => {
    return contractsList
      .filter((c) => ['Activo', 'Activo con Retraso', 'Mora'].includes(c.estado))
      .reduce((sum, c) => sum + (parseFloat(c.cantidadPrestada) || 0), 0);
  },

  /**
   * Generates a .docx document from a backend template and triggers download.
   * @param {'declaracion'|'mutuo'|'dacion'|'ticket'} docType
   * @param {Object} contrato - Contract data
   * @param {Object} cliente - Client data
   * @param {Object} [empleado] - Employee data (optional)
   */
  generateDocument: async (docType, contrato, cliente, empleado = {}) => {
    const res = await documentApi.generate({ docType, contrato, cliente, empleado });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: 'Error desconocido' }));
      throw new Error(err.message || `Error ${res.status}`);
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;

    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    a.download = match ? match[1] : `${docType}_contrato_${contrato.idContrato || ''}.docx`;

    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
};
