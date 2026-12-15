import { Contract } from '../models/Contract.js';
import { friendlyError } from '../utils/errorHandler.js';
import { Employee } from '../models/Employee.js';
import { getIsMongoConnected } from '../config/db.js';
import { fallbackStore } from '../services/fallbackStore.js';
import { analyzeLegacyPrendaText, normalizePrendasPayload } from '../utils/prendaParser.js';
import {
  applyContractFinancials,
  computeContractFinancials,
  omitBlankFinancials,
  presentContractFinancials
} from '../utils/contractFinancials.js';

/**
 * Returns a unique next idContrato that is guaranteed not to already exist in MongoDB.
 * Uses optimistic concurrency: reads the current max, then checks for collision and retries.
 * This prevents the E11000 duplicate key error that occurs when multiple contracts are
 * created concurrently (e.g. batch renewals) and they all read the same last idContrato.
 *
 * @param {number} [offset=0] - Add a fixed offset (useful when calling in a known sequence)
 * @returns {Promise<number>}
 */
const nextContractId = async (offset = 0) => {
  const MAX_RETRIES = 10;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const last = await Contract.findOne().sort({ idContrato: -1 }).select('idContrato').lean();
    const candidate = (Number(last?.idContrato) || 100) + 1 + offset;
    const exists = await Contract.exists({ idContrato: candidate });
    if (!exists) return candidate;
    // Collision detected – wait a small random jitter and retry with a fresh read
    await new Promise(r => setTimeout(r, 10 + Math.random() * 20));
  }
  // Fallback: use timestamp-based ID (practically unique)
  return Date.now() % 1_000_000_000;
};

const syncEmployeeNames = async (data) => {
  if (data.idEmpleado) {
    try {
      if (getIsMongoConnected()) {
        const emp = await Employee.findOne({ idEmpleado: Number(data.idEmpleado) }).lean();
        if (emp) data.nombreEmpleado = emp.nombreEmpleado;
      }
    } catch (_) {}
  }
  const idTrans = data.idEmpleadoTransaccion || data.idEmpleadoSobreprestamo || data.idEmpleadoAbono;
  if (idTrans) {
    try {
      if (getIsMongoConnected()) {
        const empTrans = await Employee.findOne({ idEmpleado: Number(idTrans) }).lean();
        if (empTrans) {
          data.nombreEmpleadoTransaccion = empTrans.nombreEmpleado;
          if (data.idEmpleadoSobreprestamo || data.sobreprestamo > 0) {
            data.nombreEmpleadoSobreprestamo = empTrans.nombreEmpleado;
          }
          if (data.idEmpleadoAbono || data.abono > 0) {
            data.nombreEmpleadoAbono = empTrans.nombreEmpleado;
          }
        }
      }
    } catch (_) {}
  }
  return data;
};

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

const getMonthsAgoCutoff = (months) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setMonth(d.getMonth() - months);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const buildPossibleMoraBounds = (moraMeses = '2+') => {
  const raw = String(moraMeses || '2+').trim();
  if (raw === '1') return { upper: getMonthsAgoCutoff(1), lower: getMonthsAgoCutoff(2) };
  if (raw === '2') return { upper: getMonthsAgoCutoff(2), lower: getMonthsAgoCutoff(3) };
  if (raw === '3') return { upper: getMonthsAgoCutoff(3), lower: getMonthsAgoCutoff(4) };
  if (raw === '4') return { upper: getMonthsAgoCutoff(4), lower: getMonthsAgoCutoff(5) };
  if (raw === '5') return { upper: getMonthsAgoCutoff(5), lower: getMonthsAgoCutoff(6) };
  if (raw === '6+') return { upper: getMonthsAgoCutoff(6), lower: null };
  return { upper: getMonthsAgoCutoff(2), lower: null };
};

export const getContracts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 25,
      search = '',
      startDate = '',
      endDate = '',
      idCliente = '',
      estado = '',
      moraMeses = '2+'
    } = req.query;

    const numPage = Math.max(1, parseInt(page, 10) || 1);
    const numLimit = Math.max(1, parseInt(limit, 10) || 25);
    const skip = (numPage - 1) * numLimit;

    if (!getIsMongoConnected()) {
      let result = fallbackStore.getContractsPaginated({
        page: numPage,
        limit: numLimit,
        search,
        startDate,
        endDate,
        estado,
        moraMeses
      });

      if (idCliente) {
        let list = fallbackStore.getAllContracts().filter((c) => String(c.idCliente) === String(idCliente));
        if (estado === 'posible_mora') {
          const { upper, lower } = buildPossibleMoraBounds(moraMeses);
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
        list.sort((a, b) => (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0));
        return res.json({
          data: list.map(presentContractFinancials),
          pagination: {
            total: list.length,
            page: 1,
            limit: list.length || 1,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
            startRange: 1,
            endRange: list.length
          },
          counts: {
            activos: fallbackStore.getAllContracts().filter((c) => String(c.idCliente) === String(idCliente) && c.estado !== 'Inactivo' && c.activo !== false).length,
            inactivos: fallbackStore.getAllContracts().filter((c) => String(c.idCliente) === String(idCliente) && (c.estado === 'Inactivo' || c.activo === false)).length,
            todos: list.length,
            posibleMora: fallbackStore.getAllContracts().filter((c) => {
              if (String(c.idCliente) !== String(idCliente)) return false;
              if (!['Activo', 'Activo con Retraso'].includes(c.estado) || c.activo === false) return false;
              const v = String(c.fechaVencimiento || '').trim();
              return v && v <= `${getMonthsAgoCutoff(2)} 23:59:59`;
            }).length
          },
          summary: (() => {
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
            return {
              totalInvestment: parseFloat(totalInvestment.toFixed(2)),
              totalRenovar: parseFloat(totalRenovar.toFixed(2)),
              totalRecover: parseFloat((totalInvestment + totalRenovar).toFixed(2)),
              totalMora,
              montoMora: parseFloat(montoMora.toFixed(2)),
              totalActivos,
              totalRetraso
            };
          })()
        });
      }

      return res.json({
        ...result,
        data: (result.data || []).map(presentContractFinancials)
      });
    }

    // MongoDB Connected: Optimized Database Query
    // Auto-update overdue 'Activo' contracts to 'Activo con Retraso' (matching legacy system)
    const todayStr = new Date().toISOString().slice(0, 10);
    try {
      await Contract.updateMany(
        { estado: 'Activo', fechaVencimiento: { $lt: todayStr, $ne: null } },
        { $set: { estado: 'Activo con Retraso' } }
      );
    } catch (_) {}

    const baseConditions = [];

    if (idCliente) {
      baseConditions.push({ idCliente: Number(idCliente) });
    }

    if (search && search.trim()) {
      const term = search.trim();
      const isNum = !isNaN(term) && !isNaN(parseFloat(term));
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const orConditions = [
        { nombreCliente: { $regex: escaped, $options: 'i' } },
        { prenda: { $regex: escaped, $options: 'i' } },
        {
          $expr: {
            $regexMatch: {
              input: { $toString: '$idContrato' },
              regex: escaped
            }
          }
        },
        {
          $expr: {
            $regexMatch: {
              input: { $toString: { $ifNull: ['$idOriginal', ''] } },
              regex: escaped
            }
          }
        }
      ];

      if (isNum) {
        orConditions.push({ idContrato: Number(term) });
        orConditions.push({ idOriginal: Number(term) });
      }

      baseConditions.push({ $or: orConditions });
    }

    if (startDate && endDate) {
      baseConditions.push({
        fechaExpedicion: {
          $gte: startDate,
          $lte: `${endDate} 23:59:59`
        }
      });
    }

    if (estado === 'posible_mora') {
      const { upper, lower } = buildPossibleMoraBounds(moraMeses);
      const vencFilter = { $nin: ['', null], $lte: `${upper} 23:59:59` };
      if (lower) {
        vencFilter.$gt = `${lower} 23:59:59`;
      }
      baseConditions.push({
        estado: { $in: ['Activo', 'Activo con Retraso'] },
        activo: { $ne: false },
        fechaVencimiento: vencFilter
      });
    } else if (estado === 'Inactivo' || estado === 'inactivos') {
      baseConditions.push({
        $or: [{ estado: 'Inactivo' }, { activo: false }]
      });
    } else if (estado && estado !== 'Todos' && estado !== 'todos' && estado !== 'Todos_Con_Inactivos' && estado !== '') {
      baseConditions.push({ estado, activo: { $ne: false } });
    } else if (estado !== 'Todos_Con_Inactivos') {
      // Por defecto: no mostrar contratos inactivos en la tabla principal
      baseConditions.push({
        estado: { $ne: 'Inactivo' },
        activo: { $ne: false }
      });
    }

    const query = baseConditions.length > 0 ? { $and: baseConditions } : {};

    let total;
    let contracts;
    let summaryAgg;

    if (search && search.trim()) {
      const term = search.trim();
      const isNum = !isNaN(term) && !isNaN(parseFloat(term));
      const numVal = isNum ? Number(term) : -999999999;
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      const pipeline = [
        { $match: query },
        {
          $addFields: {
            searchPriority: {
              $cond: [
                { $eq: ['$idContrato', numVal] },
                1,
                {
                  $cond: [
                    { $eq: ['$idOriginal', numVal] },
                    2,
                    {
                      $cond: [
                        {
                          $regexMatch: {
                            input: { $toString: '$idContrato' },
                            regex: `^${escaped}`
                          }
                        },
                        3,
                        {
                          $cond: [
                            {
                              $regexMatch: {
                                input: { $toString: '$idContrato' },
                                regex: escaped
                              }
                            },
                            4,
                            5
                          ]
                        }
                      ]
                    }
                  ]
                }
              ]
            }
          }
        },
        { $sort: { searchPriority: 1, idContrato: -1 } },
        { $skip: skip },
        { $limit: numLimit }
      ];

      [total, contracts, summaryAgg] = await Promise.all([
        Contract.countDocuments(query),
        Contract.aggregate(pipeline),
        Contract.aggregate([
          { $match: query },
          {
            $group: {
              _id: null,
              totalInvestment: {
                $sum: {
                  $cond: [
                    { $and: [ { $not: { $in: ['$estado', ['Renovado', 'Cancelado', 'Liquidado', 'Vendido', 'Anulado', 'Inactivo']] } }, { $ne: ['$activo', false] } ] },
                    { $ifNull: ['$cantidadPrestada', 0] },
                    0
                  ]
                }
              },
              totalRenovar: {
                $sum: {
                  $cond: [
                    { $and: [ { $not: { $in: ['$estado', ['Renovado', 'Cancelado', 'Liquidado', 'Vendido', 'Anulado', 'Inactivo']] } }, { $ne: ['$activo', false] } ] },
                    { $ifNull: ['$aPagarRenovar', 0] },
                    0
                  ]
                }
              },
              totalMora: {
                $sum: {
                  $cond: [
                    { $and: [ { $eq: ['$estado', 'Mora'] }, { $ne: ['$activo', false] } ] },
                    1,
                    0
                  ]
                }
              },
              montoMora: {
                $sum: {
                  $cond: [
                    { $and: [ { $eq: ['$estado', 'Mora'] }, { $ne: ['$activo', false] } ] },
                    { $ifNull: ['$cantidadPrestada', 0] },
                    0
                  ]
                }
              },
              totalActivos: {
                $sum: {
                  $cond: [
                    { $and: [ { $eq: ['$estado', 'Activo'] }, { $ne: ['$activo', false] } ] },
                    1,
                    0
                  ]
                }
              },
              totalRetraso: {
                $sum: {
                  $cond: [
                    { $and: [ { $eq: ['$estado', 'Activo con Retraso'] }, { $ne: ['$activo', false] } ] },
                    1,
                    0
                  ]
                }
              }
            }
          }
        ])
      ]);
    } else {
      [total, contracts, summaryAgg] = await Promise.all([
        Contract.countDocuments(query),
        Contract.find(query)
          .sort({ idContrato: -1 })
          .skip(skip)
          .limit(numLimit)
          .lean(),
        Contract.aggregate([
          { $match: query },
          {
            $group: {
              _id: null,
              totalInvestment: {
                $sum: {
                  $cond: [
                    { $and: [ { $not: { $in: ['$estado', ['Renovado', 'Cancelado', 'Liquidado', 'Vendido', 'Anulado', 'Inactivo']] } }, { $ne: ['$activo', false] } ] },
                    { $ifNull: ['$cantidadPrestada', 0] },
                    0
                  ]
                }
              },
              totalRenovar: {
                $sum: {
                  $cond: [
                    { $and: [ { $not: { $in: ['$estado', ['Renovado', 'Cancelado', 'Liquidado', 'Vendido', 'Anulado', 'Inactivo']] } }, { $ne: ['$activo', false] } ] },
                    { $ifNull: ['$aPagarRenovar', 0] },
                    0
                  ]
                }
              },
              totalMora: {
                $sum: {
                  $cond: [
                    { $and: [ { $eq: ['$estado', 'Mora'] }, { $ne: ['$activo', false] } ] },
                    1,
                    0
                  ]
                }
              },
              montoMora: {
                $sum: {
                  $cond: [
                    { $and: [ { $eq: ['$estado', 'Mora'] }, { $ne: ['$activo', false] } ] },
                    { $ifNull: ['$cantidadPrestada', 0] },
                    0
                  ]
                }
              },
              totalActivos: {
                $sum: {
                  $cond: [
                    { $and: [ { $eq: ['$estado', 'Activo'] }, { $ne: ['$activo', false] } ] },
                    1,
                    0
                  ]
                }
              },
              totalRetraso: {
                $sum: {
                  $cond: [
                    { $and: [ { $eq: ['$estado', 'Activo con Retraso'] }, { $ne: ['$activo', false] } ] },
                    1,
                    0
                  ]
                }
              }
            }
          }
        ])
      ]);
    }

    const totalPages = Math.ceil(total / numLimit) || 1;
    const startRange = total === 0 ? 0 : skip + 1;
    const endRange = Math.min(skip + numLimit, total);
    const totalInvestment = summaryAgg[0]?.totalInvestment || 0;
    const totalRenovar = summaryAgg[0]?.totalRenovar || 0;
    const totalMora = summaryAgg[0]?.totalMora || 0;
    const montoMora = summaryAgg[0]?.montoMora || 0;
    const totalActivos = summaryAgg[0]?.totalActivos || 0;
    const totalRetraso = summaryAgg[0]?.totalRetraso || 0;

    const sortedContracts = (search && search.trim())
      ? sortContractsWithSearchPriority(contracts, search)
      : (contracts || []).sort((a, b) => (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0));

    const countScope = idCliente ? { idCliente: Number(idCliente) } : {};
    const twoMonthsCutoff = `${getMonthsAgoCutoff(2)} 23:59:59`;
    const [countActivos, countInactivos, countTodos, countPosibleMora] = await Promise.all([
      Contract.countDocuments({ ...countScope, estado: { $ne: 'Inactivo' }, activo: { $ne: false } }),
      Contract.countDocuments({ ...countScope, $or: [{ estado: 'Inactivo' }, { activo: false }] }),
      Contract.countDocuments(countScope),
      Contract.countDocuments({
        ...countScope,
        estado: { $in: ['Activo', 'Activo con Retraso'] },
        activo: { $ne: false },
        fechaVencimiento: { $nin: ['', null], $lte: twoMonthsCutoff }
      })
    ]);

    return res.json({
      data: sortedContracts.map(presentContractFinancials),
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
        todos: countTodos,
        posibleMora: countPosibleMora
      },
      summary: {
        totalInvestment: parseFloat(totalInvestment.toFixed(2)),
        totalRenovar: parseFloat(totalRenovar.toFixed(2)),
        totalRecover: parseFloat((totalInvestment + totalRenovar).toFixed(2)),
        totalMora,
        montoMora: parseFloat(montoMora.toFixed(2)),
        totalActivos,
        totalRetraso
      }
    });
  } catch (error) {
    console.error('Error al obtener contratos paginados:', error);
    return res.status(500).json({ message: friendlyError(error) });
  }
};

export const getContractById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!getIsMongoConnected()) {
      const c = fallbackStore.getContractById(id);
      return c ? res.json(presentContractFinancials(c)) : res.status(404).json({ message: 'Contrato no encontrado' });
    }

    const contract = await Contract.findOne({ idContrato: Number(id) }).lean();
    if (!contract) {
      return res.status(404).json({ message: 'Contrato no encontrado' });
    }
    return res.json(presentContractFinancials(contract));
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
};

export const createContract = async (req, res) => {
  try {
    const contractData = req.body;
    if (Array.isArray(contractData.prendas) || contractData.prenda) {
      const norm = normalizePrendasPayload(contractData.prendas, contractData.prenda);
      contractData.prendas = norm.prendas;
      if (norm.prendaText) contractData.prenda = norm.prendaText;
    }
    await syncEmployeeNames(contractData);
    if ('idOriginal' in contractData) {
      contractData.idOriginal = contractData.idOriginal !== '' && contractData.idOriginal != null ? Number(contractData.idOriginal) : null;
    }

    // Auto-completar fecha de vencimiento si no se especificó (fechaExpedicion + plazo)
    if (!contractData.fechaVencimiento && contractData.fechaExpedicion) {
      try {
        const d = new Date(contractData.fechaExpedicion.replace(' ', 'T'));
        if (!isNaN(d.getTime())) {
          d.setDate(d.getDate() + (Number(contractData.plazo) || 30));
          contractData.fechaVencimiento = d.toISOString().slice(0, 10);
        }
      } catch (_) {}
    }

    omitBlankFinancials(contractData);
    applyContractFinancials(contractData);

    // Sincronizar fechaEstimada y fechaTramite
    const finalEstimada = contractData.fechaEstimada || contractData.fechaTramite || null;
    contractData.fechaTramite = finalEstimada;
    contractData.fechaEstimada = finalEstimada;

    // Sincronizar fechaRenovado si el estado es Renovado
    if (contractData.estado === 'Renovado' && !contractData.fechaRenovado && finalEstimada) {
      contractData.fechaRenovado = finalEstimada;
    }

    if (!getIsMongoConnected()) {
      const created = fallbackStore.createContract(contractData);
      return res.status(201).json(presentContractFinancials(created));
    }

    // Always remove MongoDB internal fields sent from the frontend to avoid E11000 on _id
    delete contractData._id;
    delete contractData.__v;

    if (!contractData.idContrato) {
      contractData.idContrato = await nextContractId();
    } else {
      contractData.idContrato = Number(contractData.idContrato);
    }

    // Retry-safe create: if a concurrent insert slipped in, recalculate and retry once
    let contract;
    try {
      contract = await Contract.create(contractData);
    } catch (dupErr) {
      if (dupErr.code === 11000) {
        // Could be _id or idContrato collision from race condition - retry with fresh IDs
        delete contractData._id;
        contractData.idContrato = await nextContractId();
        contract = await Contract.create(contractData);
      } else {
        throw dupErr;
      }
    }
    return res.status(201).json(presentContractFinancials(contract.toObject()));
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
};

export const updateContract = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    if (Array.isArray(updates.prendas) && updates.prendas.length > 0) {
      const existingDoc = getIsMongoConnected()
        ? await Contract.findOne({ idContrato: Number(id) }).lean()
        : fallbackStore.getContractById(id);
      const existingById = new Map((existingDoc?.prendas || []).map((p) => [String(p.idPrenda), p]));
      const mergedInput = updates.prendas.map((item, idx) => {
        const pid = String(item?.idPrenda || `P${idx + 1}`);
        const prev = existingById.get(pid);
        return prev ? { ...prev, ...item, idPrenda: pid, trasladadaAInventario: prev.trasladadaAInventario, idInventario: prev.idInventario, codigoArticulo: prev.codigoArticulo, fechaTraslado: prev.fechaTraslado } : item;
      });
      const norm = normalizePrendasPayload(mergedInput, updates.prenda);
      updates.prendas = norm.prendas;
      if (norm.prendaText) updates.prenda = norm.prendaText;
    }
    await syncEmployeeNames(updates);
    if ('idOriginal' in updates) {
      updates.idOriginal = updates.idOriginal !== '' && updates.idOriginal != null ? Number(updates.idOriginal) : null;
    }

    if (!updates.fechaVencimiento && updates.fechaExpedicion) {
      try {
        const d = new Date(updates.fechaExpedicion.replace(' ', 'T'));
        if (!isNaN(d.getTime())) {
          d.setDate(d.getDate() + (Number(updates.plazo) || 30));
          updates.fechaVencimiento = d.toISOString().slice(0, 10);
        }
      } catch (_) {}
    }

    omitBlankFinancials(updates);
    // Recalcular y persistir desglose si se envían capital o tasa
    if ((updates.cantidadPrestada != null && updates.cantidadPrestada !== '') ||
        (updates.interes != null && updates.interes !== '')) {
      if (updates.cantidadPrestada == null || updates.cantidadPrestada === '' ||
          updates.interes == null || updates.interes === '') {
        const existing = getIsMongoConnected()
          ? await Contract.findOne({ idContrato: Number(id) }).lean()
          : fallbackStore.getContractById(id);
        if (existing) {
          if (updates.cantidadPrestada == null || updates.cantidadPrestada === '') {
            updates.cantidadPrestada = existing.cantidadPrestada;
          }
          if (updates.interes == null || updates.interes === '') {
            updates.interes = existing.interes;
          }
        }
      }
      applyContractFinancials(updates);
    }

    if (updates.fechaEstimada !== undefined || updates.fechaTramite !== undefined) {
      const finalEstimada = updates.fechaEstimada || updates.fechaTramite || null;
      updates.fechaTramite = finalEstimada;
      updates.fechaEstimada = finalEstimada;
    }

    if (updates.estado === 'Renovado' && !updates.fechaRenovado && updates.fechaTramite) {
      updates.fechaRenovado = updates.fechaTramite;
    }

    if (updates.estado) {
      if (updates.estado === 'Inactivo') {
        updates.activo = false;
      } else if (updates.activo === undefined) {
        updates.activo = true;
      }
    }

    if (!getIsMongoConnected()) {
      const updated = fallbackStore.updateContract(id, updates);
      return updated ? res.json(presentContractFinancials(updated)) : res.status(404).json({ message: 'Contrato no encontrado' });
    }

    const updated = await Contract.findOneAndUpdate({ idContrato: Number(id) }, updates, {
      new: true
    }).lean();

    if (!updated) {
      return res.status(404).json({ message: 'Contrato no encontrado' });
    }
    return res.json(presentContractFinancials(updated));
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
};

export const updateContractStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { estado } = req.body;

    if (!getIsMongoConnected()) {
      const updated = fallbackStore.updateContract(id, { estado });
      return updated ? res.json(presentContractFinancials(updated)) : res.status(404).json({ message: 'Contrato no encontrado' });
    }

    const updated = await Contract.findOneAndUpdate(
      { idContrato: Number(id) },
      { estado },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ message: 'Contrato no encontrado' });
    }
    return res.json(presentContractFinancials(updated));
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
};

export const createTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    const { tipoTransaccion, montoTransaccion, idEmpleadoTransaccion, nombreEmpleadoTransaccion } = req.body;

    const monto = parseFloat(montoTransaccion) || 0;
    if (!tipoTransaccion || monto <= 0) {
      return res.status(400).json({ message: 'Tipo de transacción y monto son requeridos.' });
    }
    if (tipoTransaccion !== 'Abono' && tipoTransaccion !== 'Sobreprestamo') {
      return res.status(400).json({ message: 'Tipo de transacción inválido. Use Abono o Sobreprestamo.' });
    }

    if (!getIsMongoConnected()) {
      return res.status(503).json({ message: 'Base de datos no disponible.' });
    }

    // 1. Find the original contract
    const original = await Contract.findOne({ idContrato: Number(id) }).lean();
    if (!original) {
      return res.status(404).json({ message: 'Contrato no encontrado' });
    }

    // 2. Validate that the original is in an active state
    if (!['Activo', 'Activo con Retraso', 'En Espera'].includes(original.estado)) {
      return res.status(400).json({ message: `No se puede aplicar una transacción a un contrato en estado "${original.estado}".` });
    }

    // 3. Calculate new amount
    let newAmount = parseFloat(original.cantidadPrestada) || 0;
    if (tipoTransaccion === 'Abono') {
      newAmount = newAmount - monto;
      if (newAmount < 0) {
        return res.status(400).json({ message: `El abono ($${monto.toFixed(2)}) excede la cantidad prestada ($${parseFloat(original.cantidadPrestada).toFixed(2)}).` });
      }
    } else {
      newAmount = newAmount + monto;
    }

    // 4. Get next idContrato (atomic – avoids E11000 on batch renewals)
    const newId = await nextContractId();

    // 5. Build employee info
    let empTransName = nombreEmpleadoTransaccion || '';
    if (idEmpleadoTransaccion && !empTransName) {
      try {
        const emp = await Employee.findOne({ idEmpleado: Number(idEmpleadoTransaccion) }).lean();
        if (emp) empTransName = emp.nombreEmpleado;
      } catch (_) {}
    }

    // 6. Calculate new financial fields (misma fórmula que el alta de contratos)
    const interes = parseFloat(original.interes) || 0;
    const fin = computeContractFinancials(newAmount, interes);

    // 7. Build dates for new contract
    const hoy = new Date().toISOString().slice(0, 10);
    const plazo = original.plazo || 30;
    const vencD = new Date();
    vencD.setDate(vencD.getDate() + plazo);
    const vencimiento = vencD.toISOString().slice(0, 10);

    // 8. Build the new contract (preserve root idOriginal)
    const rootOriginalId = original.idOriginal || original.idContrato;
    const newContractData = {
      idContrato: newId,
      idOriginal: rootOriginalId,
      idCliente: original.idCliente,
      nombreCliente: original.nombreCliente || '',
      idEmpleado: original.idEmpleado || 1,
      nombreEmpleado: original.nombreEmpleado || '',
      prenda: original.prenda,
      motivo: original.motivo || '',
      factura: '',
      plazo,
      interes,
      cantidadPrestada: newAmount,
      aPagarRenovar: fin.aPagarRenovar,
      renovar: fin.renovar,
      iva: fin.iva,
      cantidadPagar: fin.cantidadPagar,
      fechaExpedicion: hoy,
      fechaVencimiento: vencimiento,
      fechaTramite: hoy,
      fechaEstimada: hoy,
      fechaRenovado: null,
      fechaMora: null,
      fechaVenta: null,
      estado: 'Activo',
      activo: true,
      abono: tipoTransaccion === 'Abono' ? monto : 0,
      sobreprestamo: tipoTransaccion === 'Sobreprestamo' ? monto : 0,
      idEmpleadoTransaccion: idEmpleadoTransaccion ? Number(idEmpleadoTransaccion) : null,
      nombreEmpleadoTransaccion: empTransName,
      idEmpleadoAbono: tipoTransaccion === 'Abono' && idEmpleadoTransaccion ? Number(idEmpleadoTransaccion) : null,
      nombreEmpleadoAbono: tipoTransaccion === 'Abono' ? empTransName : '',
      idEmpleadoSobreprestamo: tipoTransaccion === 'Sobreprestamo' && idEmpleadoTransaccion ? Number(idEmpleadoTransaccion) : null,
      nombreEmpleadoSobreprestamo: tipoTransaccion === 'Sobreprestamo' ? empTransName : '',
      notas: `${tipoTransaccion === 'Abono' ? 'Abono' : 'Sobrepréstamo'} de $${monto.toFixed(2)} sobre contrato #${original.idContrato}`,
      comentarios: '',
      imagenes: []
    };

    // 9. Mark original as 'Renovado'
    await Contract.findOneAndUpdate(
      { idContrato: Number(id) },
      { estado: 'Renovado', fechaRenovado: hoy }
    );

    // 10. Create the new contract (retry-safe against concurrent inserts)
    let created;
    try {
      created = await Contract.create(newContractData);
    } catch (dupErr) {
      if (dupErr.code === 11000 && String(dupErr.message).includes('idContrato')) {
        newContractData.idContrato = await nextContractId();
        created = await Contract.create(newContractData);
      } else {
        throw dupErr;
      }
    }
    return res.status(201).json({ newContract: created, originalId: original.idContrato });

  } catch (error) {
    console.error('[PawnShop] Error en createTransaction:', error?.name, error?.code);
    return res.status(500).json({ message: friendlyError(error) });
  }
};

export const deleteContract = async (req, res) => {
  try {
    const { id } = req.params;
    if (!getIsMongoConnected()) {
      const ok = fallbackStore.deleteContract(id);
      return ok ? res.json({ message: 'Contrato desactivado correctamente' }) : res.status(404).json({ message: 'No encontrado' });
    }

    const result = await Contract.findOneAndUpdate(
      { idContrato: Number(id) },
      { activo: false, estado: 'Inactivo' },
      { new: true }
    );
    if (!result) {
      return res.status(404).json({ message: 'Contrato no encontrado' });
    }
    return res.json({ message: 'Contrato desactivado correctamente', contract: result });
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
};


export const analyzeContractPrendas = async (req, res) => {
  try {
    const idNum = Number(req.params.id);
    const contract = getIsMongoConnected()
      ? await Contract.findOne({ idContrato: idNum }).lean()
      : fallbackStore.getContractById(idNum);
    if (!contract) {
      return res.status(404).json({ message: 'Contrato no encontrado.' });
    }
    const alreadyStructured = Array.isArray(contract.prendas) && contract.prendas.length > 0;
    const analysis = analyzeLegacyPrendaText(contract.prendaOriginalRespaldo || contract.prenda);
    return res.json({
      idContrato: contract.idContrato,
      original: contract.prendaOriginalRespaldo || contract.prenda || '',
      alreadyStructured,
      prendasConvertidas: Boolean(contract.prendasConvertidas),
      prendas: contract.prendas || [],
      analysis
    });
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
};

export const convertContractPrendas = async (req, res) => {
  try {
    const idNum = Number(req.params.id);
    const { prendas = [] } = req.body || {};
    if (!Array.isArray(prendas) || prendas.length === 0) {
      return res.status(400).json({ message: 'Debe proporcionar al menos una prenda para convertir.' });
    }
    const contract = await Contract.findOne({ idContrato: idNum });
    if (!contract) {
      return res.status(404).json({ message: 'Contrato no encontrado.' });
    }
    if ((contract.prendas || []).some((p) => p.trasladadaAInventario)) {
      return res.status(400).json({ message: 'Este contrato ya tiene prendas trasladadas al inventario y no puede reestructurarse automáticamente.' });
    }
    if (!contract.prendaOriginalRespaldo) {
      contract.prendaOriginalRespaldo = contract.prenda || '';
    }
    const norm = normalizePrendasPayload(prendas, contract.prenda);
    contract.prendas = norm.prendas;
    contract.prendasConvertidas = true;
    if (norm.prendaText) contract.prenda = norm.prendaText;
    await contract.save();
    return res.json(presentContractFinancials(contract.toObject()));
  } catch (error) {
    return res.status(500).json({ message: friendlyError(error) });
  }
};