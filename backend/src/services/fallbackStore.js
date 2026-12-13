import { DEFAULT_TEMPLATES } from '../config/defaultTemplates.js';

let store = {
  config: { interesPredeterminado: 9.4 },
  empleados: [
    {
      idEmpleado: 1,
      alias: 'ADMIN',
      clave: '$2b$10$wT8K8U1yZ1oG7VdE9pQzXe8g7h6j5k4l3m2n1o0p9q8r7s6t5u4v',
      nombreEmpleado: 'Administrador del Sistema',
      generoEmpleado: true,
      fechaNacimientoEmpleado: '1990-01-01',
      duiEmpleado: '00000000-0',
      nitEmpleado: '0000-000000-000-0',
      oficioEmpleado: 'Administrador',
      correoEmpleado: 'admin@pawnshop.local',
      telefonoEmpleado: '7000-0000',
      estado: true
    }
  ],
  clientes: [],
  contratos: [],
  compras: [],
  apartados: [],
  plantillas: DEFAULT_TEMPLATES.map((t, idx) => ({
    ...t,
    _id: `fallback_tpl_${idx + 1}`
  }))
};

// Pre-enrich contracts with client and employee names for fast queries
const enrichStore = () => {
  const clientMap = new Map((store.clientes || []).map((c) => [c.idCliente, c.nombreCliente]));
  const employeeMap = new Map();
  (store.empleados || []).forEach((e) => {
    employeeMap.set(e.idEmpleado, e.nombreEmpleado);
    employeeMap.set(String(e.idEmpleado), e.nombreEmpleado);
  });

  store.contratos = (store.contratos || []).map((c) => ({
    ...c,
    nombreCliente: c.nombreCliente || clientMap.get(c.idCliente) || `Cliente #${c.idCliente}`,
    nombreEmpleado: c.nombreEmpleado || employeeMap.get(c.idEmpleado) || 'Administrador'
  }));
};

enrichStore();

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

export const fallbackStore = {
  getContractsPaginated: ({ page = 1, limit = 25, search = '', startDate = '', endDate = '', estado = '', moraMeses = '2+' }) => {
    let list = [...(store.contratos || [])];

    // Search filter
    if (search && search.trim()) {
      const term = search.toLowerCase().trim();
      list = list.filter((c) => {
        return (
          (c.nombreCliente && c.nombreCliente.toLowerCase().includes(term)) ||
          (c.prenda && c.prenda.toLowerCase().includes(term)) ||
          String(c.idOriginal || '').includes(term) ||
          String(c.idContrato || '').includes(term)
        );
      });
      list = sortContractsWithSearchPriority(list, search);
    } else {
      list.sort((a, b) => (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0));
    }

    // Date range filter
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      list = list.filter((c) => {
        if (!c.fechaExpedicion) return true;
        const exp = new Date(c.fechaExpedicion.replace(' ', 'T'));
        return exp >= start && exp <= end;
      });
    }

    const getMonthsAgoStr = (months) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setMonth(d.getMonth() - months);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };
    const twoMonthsCutoff = `${getMonthsAgoStr(2)} 23:59:59`;
    const allForCounts = store.contratos || [];
    const countActivos = allForCounts.filter(c => c.estado !== 'Inactivo' && c.activo !== false).length;
    const countInactivos = allForCounts.filter(c => c.estado === 'Inactivo' || c.activo === false).length;
    const counts = {
      activos: countActivos,
      inactivos: countInactivos,
      todos: allForCounts.length,
      posibleMora: allForCounts.filter((c) => {
        if (!['Activo', 'Activo con Retraso'].includes(c.estado) || c.activo === false) return false;
        const v = String(c.fechaVencimiento || '').trim();
        return Boolean(v) && v <= twoMonthsCutoff;
      }).length
    };

    // Status filter
    if (estado === 'posible_mora') {
      const raw = String(moraMeses || '2+').trim();
      let upper = getMonthsAgoStr(2);
      let lower = null;
      if (raw === '1') { upper = getMonthsAgoStr(1); lower = getMonthsAgoStr(2); }
      else if (raw === '2') { upper = getMonthsAgoStr(2); lower = getMonthsAgoStr(3); }
      else if (raw === '3') { upper = getMonthsAgoStr(3); lower = getMonthsAgoStr(4); }
      else if (raw === '4') { upper = getMonthsAgoStr(4); lower = getMonthsAgoStr(5); }
      else if (raw === '5') { upper = getMonthsAgoStr(5); lower = getMonthsAgoStr(6); }
      else if (raw === '6+') { upper = getMonthsAgoStr(6); lower = null; }
      const upperCmp = `${upper} 23:59:59`;
      const lowerCmp = lower ? `${lower} 23:59:59` : null;
      list = list.filter((c) => {
        if (!['Activo', 'Activo con Retraso'].includes(c.estado) || c.activo === false) return false;
        const v = String(c.fechaVencimiento || '').trim();
        if (!v) return false;
        if (v > upperCmp) return false;
        if (lowerCmp && v <= lowerCmp) return false;
        return true;
      });
    } else if (estado === 'Inactivo' || estado === 'inactivos') {
      list = list.filter((c) => c.estado === 'Inactivo' || c.activo === false);
    } else if (estado && estado !== 'Todos' && estado !== 'todos' && estado !== 'Todos_Con_Inactivos' && estado !== '') {
      list = list.filter((c) => c.estado === estado && c.activo !== false);
    } else if (estado !== 'Todos_Con_Inactivos') {
      list = list.filter((c) => c.estado !== 'Inactivo' && c.activo !== false);
    }

    // Calculate summary statistics (only open/active contracts, excluding closed/inactive)
    const CLOSED = new Set(['Renovado', 'Cancelado', 'Liquidado', 'Vendido', 'Anulado', 'Inactivo']);
    const totalInvestment = list.reduce((sum, c) => {
      if (CLOSED.has(c.estado) || c.activo === false) return sum;
      return sum + (parseFloat(c.cantidadPrestada) || 0);
    }, 0);
    const totalRenovar = list.reduce((sum, c) => {
      if (CLOSED.has(c.estado) || c.activo === false) return sum;
      return sum + (parseFloat(c.aPagarRenovar) || 0);
    }, 0);
    const moraContracts = list.filter((c) => c.estado === 'Mora' && c.activo !== false);
    const totalMora = moraContracts.length;
    const montoMora = moraContracts.reduce((sum, c) => sum + (parseFloat(c.cantidadPrestada) || 0), 0);
    const totalActivos = list.filter((c) => c.estado === 'Activo' && c.activo !== false).length;
    const totalRetraso = list.filter((c) => c.estado === 'Activo con Retraso' && c.activo !== false).length;

    const total = list.length;
    const numPage = Math.max(1, parseInt(page, 10) || 1);
    const numLimit = Math.max(1, parseInt(limit, 10) || 25);
    const totalPages = Math.ceil(total / numLimit) || 1;
    const skip = (numPage - 1) * numLimit;

    // Slice for pagination
    const data = list.slice(skip, skip + numLimit);

    const startRange = total === 0 ? 0 : skip + 1;
    const endRange = Math.min(skip + numLimit, total);

    return {
      data,
      pagination: {
        total,
        page: numPage,
        limit: numLimit,
        totalPages,
        hasNextPage: numPage < totalPages,
        hasPrevPage: numPage > 1,
        startRange,
        endRange
      },
      counts,
      summary: {
        totalInvestment: parseFloat(totalInvestment.toFixed(2)),
        totalRenovar: parseFloat(totalRenovar.toFixed(2)),
        totalRecover: parseFloat((totalInvestment + totalRenovar).toFixed(2)),
        totalMora,
        montoMora: parseFloat(montoMora.toFixed(2)),
        totalActivos,
        totalRetraso
      }
    };
  },

  getAllContracts: () => [...(store.contratos || [])].sort((a, b) => (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0)),
  getContractById: (id) => store.contratos.find((c) => String(c.idContrato) === String(id)),
  createContract: (newItem) => {
    if (!newItem.idContrato) {
      const maxId = (store.contratos || []).reduce((max, c) => Math.max(max, Number(c.idContrato) || 0), 100);
      newItem.idContrato = maxId + 1;
    } else {
      newItem.idContrato = Number(newItem.idContrato);
    }
    store.contratos.unshift(newItem);
    store.contratos.sort((a, b) => (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0));
    return newItem;
  },
  updateContract: (id, fields) => {
    const idx = store.contratos.findIndex((c) => String(c.idContrato) === String(id));
    if (idx === -1) return null;
    store.contratos[idx] = { ...store.contratos[idx], ...fields };
    return store.contratos[idx];
  },
  deleteContract: (id) => {
    const c = (store.contratos || []).find((x) => String(x.idContrato) === String(id));
    if (!c) return false;
    c.activo = false;
    c.estado = 'Inactivo';
    return true;
  },

  // Clients
  getClients: () => [...(store.clientes || [])].sort((a, b) => (Number(b.idCliente) || 0) - (Number(a.idCliente) || 0)),
  getClientsPaginated: ({ page = 1, limit = 25, search = '', status = 'activos' }) => {
    let all = [...(store.clientes || [])];
    all.sort((a, b) => (Number(b.idCliente) || 0) - (Number(a.idCliente) || 0));

    const countActivos = all.filter((c) => c.activo !== false && c.estado !== 'Inactivo').length;
    const countInactivos = all.filter((c) => c.activo === false || c.estado === 'Inactivo').length;
    const countListaNegra = all.filter((c) => c.listaNegra).length;
    const countActiveListaNegra = all.filter((c) => c.listaNegra && c.activo !== false && c.estado !== 'Inactivo').length;
    const countTodos = all.length;

    let filtered = all;
    if (status === 'activos') {
      filtered = filtered.filter((c) => c.activo !== false && c.estado !== 'Inactivo');
    } else if (status === 'inactivos') {
      filtered = filtered.filter((c) => c.activo === false || c.estado === 'Inactivo');
    } else if (status === 'lista-negra') {
      filtered = filtered.filter((c) => c.listaNegra);
    }

    if (search && search.trim()) {
      const term = search.toLowerCase().trim();
      filtered = filtered.filter((c) =>
        (c.nombreCliente && c.nombreCliente.toLowerCase().includes(term)) ||
        (c.duiCliente && c.duiCliente.includes(term)) ||
        (c.nitCliente && c.nitCliente.includes(term)) ||
        (c.telefonoCliente && c.telefonoCliente.includes(term)) ||
        (c.emailCliente && c.emailCliente.toLowerCase().includes(term)) ||
        String(c.idCliente || '').includes(term)
      );
    }

    const total = filtered.length;
    const numPage = Math.max(1, parseInt(page, 10) || 1);
    const numLimit = Math.max(1, parseInt(limit, 10) || 25);
    const totalPages = Math.ceil(total / numLimit) || 1;
    const skip = (numPage - 1) * numLimit;
    const data = filtered.slice(skip, skip + numLimit);
    const startRange = total === 0 ? 0 : skip + 1;
    const endRange = Math.min(skip + numLimit, total);

    return {
      data,
      pagination: {
        total,
        page: numPage,
        limit: numLimit,
        totalPages,
        hasNextPage: numPage < totalPages,
        hasPrevPage: numPage > 1,
        startRange,
        endRange
      },
      counts: {
        activos: countActivos,
        inactivos: countInactivos,
        listaNegra: countListaNegra,
        activeListaNegra: countActiveListaNegra,
        todos: countTodos
      }
    };
  },
  getClientById: (id) => store.clientes.find((c) => String(c.idCliente) === String(id)),
  createClient: (item) => {
    if (!item.idCliente) {
      const maxId = (store.clientes || []).reduce((max, c) => Math.max(max, Number(c.idCliente) || 0), 100);
      item.idCliente = maxId + 1;
    }
    if (item.activo === undefined) item.activo = true;
    if (!item.estado) item.estado = 'Activo';
    store.clientes.unshift(item);
    return item;
  },
  updateClient: (id, fields) => {
    const idx = store.clientes.findIndex((c) => String(c.idCliente) === String(id));
    if (idx === -1) return null;
    store.clientes[idx] = { ...store.clientes[idx], ...fields };
    return store.clientes[idx];
  },
  deleteClient: (id) => {
    const c = (store.clientes || []).find((x) => String(x.idCliente) === String(id));
    if (!c) return false;
    c.activo = false;
    c.estado = 'Inactivo';
    return true;
  },
  depurarListaNegra: () => {
    let count = 0;
    (store.clientes || []).forEach((c) => {
      if (c.listaNegra && (c.activo !== false && c.estado !== 'Inactivo')) {
        c.activo = false;
        c.estado = 'Inactivo';
        count++;
      }
    });
    return count;
  },

  // Employees & Config
  getEmployees: () => [...(store.empleados || [])].sort((a, b) => (Number(b.idEmpleado) || 0) - (Number(a.idEmpleado) || 0)),
  createEmployee: (emp) => {
    if (!emp.idEmpleado) {
      const maxId = (store.empleados || []).reduce((max, e) => Math.max(max, Number(e.idEmpleado) || 0), 0);
      emp.idEmpleado = maxId + 1;
    }
    if (emp.estado === undefined) emp.estado = true;
    if (emp.activo === undefined) emp.activo = true;
    if (!store.empleados) store.empleados = [];
    store.empleados.unshift(emp);
    return emp;
  },
  updateEmployee: (id, fields) => {
    const idx = (store.empleados || []).findIndex((e) => String(e.idEmpleado) === String(id));
    if (idx === -1) return null;
    store.empleados[idx] = { ...store.empleados[idx], ...fields };
    return store.empleados[idx];
  },
  deleteEmployee: (id) => {
    const e = (store.empleados || []).find((x) => String(x.idEmpleado) === String(id));
    if (!e) return false;
    e.estado = false;
    e.activo = false;
    return true;
  },

  // Purchases
  getPurchases: () => [...(store.compras || [])].sort((a, b) => (Number(b.idCompra) || 0) - (Number(a.idCompra) || 0)),
  createPurchase: (item) => {
    if (!item.idCompra) {
      const maxId = (store.compras || []).reduce((max, p) => Math.max(max, Number(p.idCompra) || 0), 0);
      item.idCompra = maxId + 1;
    }
    if (item.activo === undefined) item.activo = true;
    if (!item.estado) item.estado = 'Activo';
    if (!store.compras) store.compras = [];
    store.compras.unshift(item);
    return item;
  },
  updatePurchase: (id, fields) => {
    const idx = (store.compras || []).findIndex((p) => String(p.idCompra) === String(id));
    if (idx === -1) return null;
    store.compras[idx] = { ...store.compras[idx], ...fields };
    return store.compras[idx];
  },
  deletePurchase: (id) => {
    const p = (store.compras || []).find((x) => String(x.idCompra) === String(id));
    if (!p) return false;
    p.activo = false;
    p.estado = 'Inactivo';
    return true;
  },
  reactivatePurchase: (id) => {
    const p = (store.compras || []).find((x) => String(x.idCompra) === String(id));
    if (!p) return null;
    p.activo = true;
    p.estado = 'Activo';
    return p;
  },

  // Apartados (prendas reservadas/apartadas)
  getApartados: () => [...(store.apartados || [])].sort((a, b) => (Number(b.idApartado) || 0) - (Number(a.idApartado) || 0)),
  getApartadoById: (id) => (store.apartados || []).find((a) => String(a.idApartado) === String(id)),
  createApartado: (item) => {
    if (!item.idApartado) {
      const maxId = (store.apartados || []).reduce((max, a) => Math.max(max, Number(a.idApartado) || 0), 0);
      item.idApartado = maxId + 1;
    }
    if (!item.numeroRecibo) item.numeroRecibo = `APT-${String(item.idApartado).padStart(4, '0')}`;
    if (item.activo === undefined) item.activo = true;
    if (!item.estado) item.estado = 'Activo';
    if (!store.apartados) store.apartados = [];
    store.apartados.unshift(item);
    return item;
  },
  updateApartado: (id, fields) => {
    const idx = (store.apartados || []).findIndex((a) => String(a.idApartado) === String(id));
    if (idx === -1) return null;
    store.apartados[idx] = { ...store.apartados[idx], ...fields };
    return store.apartados[idx];
  },
  deleteApartado: (id) => {
    const a = (store.apartados || []).find((x) => String(x.idApartado) === String(id));
    if (!a) return false;
    a.activo = false;
    a.estado = 'Cancelado';
    return true;
  },

  // Plantillas de Word
  getPlantillas: () => [...(store.plantillas || DEFAULT_TEMPLATES)],
  createPlantilla: (tpl) => {
    if (!tpl._id) tpl._id = `fallback_tpl_${Date.now()}`;
    if (!store.plantillas) store.plantillas = [...DEFAULT_TEMPLATES];
    store.plantillas.push(tpl);
    return tpl;
  },
  updatePlantilla: (id, fields) => {
    const idx = (store.plantillas || []).findIndex(p => String(p._id) === String(id) || p.clave === id);
    if (idx === -1) return null;
    store.plantillas[idx] = { ...store.plantillas[idx], ...fields };
    return store.plantillas[idx];
  },
  deletePlantilla: (id) => {
    const idx = (store.plantillas || []).findIndex(p => String(p._id) === String(id) || p.clave === id);
    if (idx === -1) return false;
    store.plantillas.splice(idx, 1);
    return true;
  },

  getConfig: () => store.config || { interesPredeterminado: 9.4 },
  updateConfig: (cfg) => {
    store.config = { ...store.config, ...cfg };
    return store.config;
  },

  getAllData: () => ({
    config: store.config || { interesPredeterminado: 9.4 },
    empleados: [...(store.empleados || [])],
    clientes: [...(store.clientes || [])],
    contratos: [...(store.contratos || [])],
    compras: [...(store.compras || [])],
    apartados: [...(store.apartados || [])]
  }),

  restoreAll: (data) => {
    if (data.config) store.config = { ...data.config };
    if (Array.isArray(data.empleados)) store.empleados = [...data.empleados];
    if (Array.isArray(data.clientes)) store.clientes = [...data.clientes];
    if (Array.isArray(data.contratos)) store.contratos = [...data.contratos];
    if (Array.isArray(data.compras)) store.compras = [...data.compras];
    if (Array.isArray(data.apartados)) store.apartados = [...data.apartados];
    if (Array.isArray(data.plantillas)) store.plantillas = [...data.plantillas];
    enrichStore();
    return {
      clientes: (store.clientes || []).length,
      contratos: (store.contratos || []).length,
      empleados: (store.empleados || []).length,
      compras: (store.compras || []).length,
      apartados: (store.apartados || []).length,
      plantillas: (store.plantillas || []).length
    };
  }
};
