import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { friendlyError } from '../utils/friendlyError';

import {
  FileSpreadsheet, Printer, FileText, ShoppingBag, CalendarDays,
  Filter, Download, RefreshCw, ChevronDown, ChevronUp, X,
  BarChart3, TrendingUp, Coins, Package, Users, UserCheck,
  AlertTriangle, Clock, Layers, ArrowRight, Percent, PieChart,
  DollarSign, Activity, CheckCircle2, ArrowUpRight, Crown, Gift, Trophy, Award, Star, Phone, Search, Eye
} from 'lucide-react';
import { contractApi, clientApi, purchaseApi, employeeApi } from '../services/apiClient';
import { formatDate } from '../utils/formatDate';
import { formatCurrency } from '../utils/formatCurrency';
import { printReportDocument, REPORT_CONFIGS } from '../utils/printReport';
import { PrintReportModal } from '../components/modals/PrintReportModal';
import { Toast } from '../components/ui/Toast';

const today = () => new Date().toISOString().slice(0, 10);
const firstOfYear = () => new Date().getFullYear() + '-01-01';

const STATUS_COLORS = {
  'Activo': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Activo con Retraso': 'bg-amber-100 text-amber-800 border-amber-200',
  'Mora': 'bg-rose-100 text-rose-800 border-rose-200',
  'Cancelado': 'bg-slate-100 text-slate-700 border-slate-300',
  'Renovado': 'bg-blue-100 text-blue-800 border-blue-200',
  'Vendido': 'bg-purple-100 text-purple-800 border-purple-200',
  'Vencido': 'bg-stone-100 text-stone-700 border-stone-300',
  'Empeño': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Compra': 'bg-indigo-100 text-indigo-800 border-indigo-200',
  'En Stock': 'bg-sky-100 text-sky-800 border-sky-200',
  'Regalo Especial (Top 1)': 'bg-amber-100 text-amber-900 border-amber-300 font-extrabold',
  'Regalo Especial (Top 2)': 'bg-yellow-100 text-yellow-900 border-yellow-300 font-bold',
  'Regalo Especial (Top 3)': 'bg-orange-100 text-orange-900 border-orange-300 font-bold',
  'Regalo Premium (Top 10)': 'bg-purple-100 text-purple-800 border-purple-200 font-bold',
  'Detalle VIP (Top 20)': 'bg-blue-100 text-blue-800 border-blue-200 font-semibold',
  'Cliente Frecuente': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Cliente Estándar': 'bg-slate-100 text-slate-600 border-slate-200',
};

const StatusBadge = ({ status }) => {
  const cls = STATUS_COLORS[status] || 'bg-slate-100 text-slate-600 border-slate-200';
  return (
    <span className={"inline-flex items-center px-2 py-0.5 rounded-full text-[0.7rem] font-bold border " + cls}>
      {status}
    </span>
  );
};

const StatCard = ({ icon: Icon, label, value, colorClass }) => (
  <div className={"flex items-center gap-3 px-4 py-3.5 rounded-xl border " + colorClass}>
    <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-white/70 shadow-xs">
      <Icon size={18} />
    </div>
    <div>
      <div className="text-xs font-bold uppercase tracking-wider opacity-70">{label}</div>
      <div className="text-lg font-extrabold leading-tight">{value}</div>
    </div>
  </div>
);

// Grouped reports structure for the left-side navigation
export const REPORT_GROUPS = [
  {
    groupTitle: 'Análisis y Estadísticas',
    reports: [
      {
        id: 'estadisticas',
        title: 'Datos Estadísticos',
        shortTitle: 'Estadísticas',
        badge: 'KPIs y Métricas',
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        icon: BarChart3,
        description: 'Montos y porcentajes de morosidad, intereses cobrados en renovaciones y cancelaciones, y rendimiento de compras.'
      }
    ]
  },
  {
    groupTitle: 'Empeños y Cartera',
    reports: [
      {
        id: 'contratos',
        title: 'Contratos Generales',
        shortTitle: 'Contratos',
        badge: 'Finanzas',
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        icon: FileText,
        description: 'Histórico y detalle de préstamos, intereses pactados, fechas de vencimiento y estados.'
      },
      {
        id: 'mora',
        title: 'Cartera en Mora',
        shortTitle: 'Mora y Riesgo',
        badge: 'Cobranza',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
        icon: AlertTriangle,
        description: 'Contratos atrasados y en mora con teléfono para llamadas de cobro y adjudicación de prendas.'
      },
      {
        id: 'vencimientos',
        title: 'Próximos Vencimientos',
        shortTitle: 'Vencimientos',
        badge: 'Alertas',
        badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
        icon: Clock,
        description: 'Contratos próximos a vencer para recordar a clientes antes de que acumulen retrasos.'
      }
    ]
  },
  {
    groupTitle: 'Compras e Inventario',
    reports: [
      {
        id: 'compras',
        title: 'Compras Realizadas',
        shortTitle: 'Compras',
        badge: 'Adquisiciones',
        badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
        icon: ShoppingBag,
        description: 'Compras directas de artículos y prendas para inventario y stock del negocio.'
      },
      {
        id: 'prendas',
        title: 'Prendas en Custodia',
        shortTitle: 'Inventario',
        badge: 'Bóveda',
        badgeClass: 'bg-teal-100 text-teal-800 border-teal-200',
        icon: Package,
        description: 'Artículos físicos en custodia activa en bóveda procedentes de empeños y compras.'
      }
    ]
  },
  {
    groupTitle: 'Clientes y Personal',
    reports: [
      {
        id: 'clientes_vip',
        title: 'Clientes VIP (Mejores Clientes)',
        shortTitle: 'Clientes VIP',
        badge: 'Regalos / VIP',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-300 font-bold',
        icon: Crown,
        description: 'Ranking de los clientes con más contratos y mayores ganancias generadas para premiaciones y entrega de regalos.'
      },
      {
        id: 'clientes',
        title: 'Clientes y Desglose de Contratos',
        shortTitle: 'Clientes y Contratos',
        badge: 'Desglose',
        badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
        icon: Users,
        description: 'Reporte por cliente con desglose detallado de todos sus contratos, montos prestados, garantías y estados.'
      },
      {
        id: 'empleados',
        title: 'Rendimiento Personal',
        shortTitle: 'Productividad',
        badge: 'Equipo',
        badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
        icon: UserCheck,
        description: 'Operaciones tramitadas, total prestado y comprado por cada colaborador del equipo.'
      }
    ]
  }
];

export const ReportsPage = () => {
  const [searchParams] = useSearchParams();
  const validReportIds = useMemo(() => new Set(REPORT_GROUPS.flatMap(g => g.reports.map(r => r.id))), []);
  const initialTab = validReportIds.has(searchParams.get('tab')) ? searchParams.get('tab') : 'contratos';
  const [activeTab, setActiveTab] = useState(initialTab);

  // Filter parameters
  const [startDate, setStartDate] = useState(firstOfYear());
  const [endDate, setEndDate] = useState(today());
  const allStatuses = ['Activo', 'Activo con Retraso', 'Cancelado', 'Renovado', 'Mora', 'Vendido', 'Vencido'];
  const [selectedStatuses, setSelectedStatuses] = useState(new Set(allStatuses));
  const [vencimientoWindow, setVencimientoWindow] = useState('30'); // '7', '15', '30', 'all'
  const [vipSortCriteria, setVipSortCriteria] = useState('ganancias'); // 'ganancias' | 'contratos' | 'prestado'
  const [vipFilterMode, setVipFilterMode] = useState('todos'); // 'todos' | 'calificados' | 'top10' | 'top20'

  // Clientes con desglose state
  const [expandedClientIds, setExpandedClientIds] = useState(new Set());
  const [clientSearchTerm, setClientSearchTerm] = useState('');
  const [clientFilterMode, setClientFilterMode] = useState('todos'); // 'todos' | 'con_contratos' | 'activos' | 'mora' | 'sin_contratos'
  const [clientContractStatuses, setClientContractStatuses] = useState(new Set()); // empty = todos
  const [clientAccountStatus, setClientAccountStatus] = useState('todos'); // 'todos' | 'Activo' | 'Inactivo'
  const [clientMinContracts, setClientMinContracts] = useState(0); // 0 | 1 | 3 | 5 | 10
  const [clientDateFrom, setClientDateFrom] = useState('');
  const [clientDateTo, setClientDateTo] = useState('');

  // Results & UI state
  const [rows, setRows] = useState(null);
  const [statsData, setStatsData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [sortField, setSortField] = useState('id');
  const [sortAsc, setSortAsc] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Flattened reports list
  const allReportsList = useMemo(() => {
    return REPORT_GROUPS.flatMap(g => g.reports);
  }, []);

  const activeReportMeta = useMemo(() => {
    return allReportsList.find(r => r.id === activeTab) || allReportsList[0];
  }, [allReportsList, activeTab]);

  const toggleSort = (field) => {
    const targetField = field === 'ranking' ? 'rankNum' : field;
    if (sortField === targetField) setSortAsc(v => !v);
    else {
      setSortField(targetField);
      setSortAsc(targetField === 'rankNum');
    }
  };

  const toggleStatus = (s) => setSelectedStatuses(prev => {
    const n = new Set(prev);
    n.has(s) ? n.delete(s) : n.add(s);
    return n;
  });

  const handleSelectReport = (reportId) => {
    if (activeTab === reportId) return;
    setActiveTab(reportId);
    setRows(null);
    setStatsData(null);
    if (reportId === 'clientes_vip') {
      setSortField('rankNum');
      setSortAsc(true);
    } else {
      setSortField('id');
      setSortAsc(false);
    }
  };

  // Main generator for all report types
  const handleGenerate = useCallback(async () => {
    setIsLoading(true);
    setRows(null);
    try {
      const [rawClients, rawEmployees, rawContracts, rawPurchases] = await Promise.all([
        clientApi.getAll(),
        employeeApi.getAll(),
        contractApi.getAll({ limit: 10000 }),
        purchaseApi.getAll()
      ]);

      const clients = Array.isArray(rawClients) ? rawClients : (rawClients?.data || []);
      const employees = Array.isArray(rawEmployees) ? rawEmployees : (rawEmployees?.data || []);
      const contracts = Array.isArray(rawContracts) ? rawContracts : (rawContracts?.data || []);
      const purchases = Array.isArray(rawPurchases) ? rawPurchases : (rawPurchases?.data || []);

      const clientMap = new Map(clients.map(c => [c.idCliente, c]));
      const employeeMap = new Map(employees.map(e => [e.idEmpleado, e.nombreEmpleado]));

      const start = startDate ? new Date(startDate + 'T00:00:00') : null;
      const end = endDate ? new Date(endDate + 'T23:59:59') : null;
      const todayDate = new Date();
      todayDate.setHours(0, 0, 0, 0);

      // 1. Reporte General de Contratos
      if (activeTab === 'contratos') {
        const filtered = contracts.filter(c => {
          if (!c.fechaExpedicion) return false;
          const d = new Date(c.fechaExpedicion.replace(' ', 'T'));
          if (start && d < start) return false;
          if (end && d > end) return false;
          if (selectedStatuses.size > 0 && !selectedStatuses.has(c.estado)) return false;
          return true;
        });

        setRows(filtered.map(c => ({
          id: c.idContrato,
          fecha: c.fechaExpedicion,
          vencimiento: c.fechaVencimiento,
          cliente: clientMap.get(c.idCliente)?.nombreCliente || c.nombreCliente || '-',
          empleado: employeeMap.get(c.idEmpleado) || c.nombreEmpleado || '-',
          prenda: c.prenda || '-',
          prestado: parseFloat(c.cantidadPrestada) || 0,
          pagar: parseFloat(c.cantidadPagar) || 0,
          interes: parseFloat(c.interes) || 0,
          estado: c.estado || '-',
          factura: c.factura || '-',
        })));
      }

      // 2. Cartera en Mora y Riesgo
      else if (activeTab === 'mora') {
        const moraContracts = contracts.filter(c => {
          if (c.estado !== 'Mora' && c.estado !== 'Activo con Retraso') return false;
          if (!c.fechaVencimiento) return false;
          if (start || end) {
            const d = new Date(c.fechaExpedicion ? c.fechaExpedicion.replace(' ', 'T') : c.fechaVencimiento.replace(' ', 'T'));
            if (start && d < start) return false;
            if (end && d > end) return false;
          }
          return true;
        });

        setRows(moraContracts.map(c => {
          const cli = clientMap.get(c.idCliente);
          const vDate = new Date(c.fechaVencimiento.replace(' ', 'T'));
          vDate.setHours(0, 0, 0, 0);
          const diffDays = Math.max(1, Math.floor((todayDate - vDate) / (1000 * 60 * 60 * 24)));

          return {
            id: c.idContrato,
            cliente: cli?.nombreCliente || c.nombreCliente || '-',
            telefono: cli?.telefonoCliente || 'No registrado',
            prenda: c.prenda || '-',
            vencimiento: c.fechaVencimiento,
            diasRetraso: `${diffDays} días`,
            prestado: parseFloat(c.cantidadPrestada) || 0,
            pagar: parseFloat(c.cantidadPagar) || 0,
            estado: c.estado || 'Mora',
          };
        }));
      }

      // 3. Próximos Vencimientos y Cobros
      else if (activeTab === 'vencimientos') {
        const maxDays = parseInt(vencimientoWindow, 10) || 30;
        const upcoming = contracts.filter(c => {
          if (c.estado !== 'Activo') return false;
          if (!c.fechaVencimiento) return false;
          const vDate = new Date(c.fechaVencimiento.replace(' ', 'T'));
          vDate.setHours(0, 0, 0, 0);
          const diffDays = Math.ceil((vDate - todayDate) / (1000 * 60 * 60 * 24));
          if (vencimientoWindow !== 'all') {
            return diffDays >= 0 && diffDays <= maxDays;
          }
          return diffDays >= 0;
        });

        setRows(upcoming.map(c => {
          const cli = clientMap.get(c.idCliente);
          const vDate = new Date(c.fechaVencimiento.replace(' ', 'T'));
          vDate.setHours(0, 0, 0, 0);
          const diffDays = Math.ceil((vDate - todayDate) / (1000 * 60 * 60 * 24));

          return {
            id: c.idContrato,
            cliente: cli?.nombreCliente || c.nombreCliente || '-',
            telefono: cli?.telefonoCliente || 'No registrado',
            prenda: c.prenda || '-',
            fecha: c.fechaExpedicion,
            vencimiento: c.fechaVencimiento,
            diasRestantes: diffDays === 0 ? 'Hoy vence' : `${diffDays} días`,
            pagar: parseFloat(c.cantidadPagar) || 0,
          };
        }));
      }

      // 4. Reporte General de Compras
      else if (activeTab === 'compras') {
        const filtered = purchases.filter(p => {
          if (!p.fechaCompra) return false;
          const d = new Date(p.fechaCompra.replace(' ', 'T'));
          if (start && d < start) return false;
          if (end && d > end) return false;
          return true;
        });

        setRows(filtered.map(p => ({
          id: p.idCompra,
          fecha: p.fechaCompra,
          cliente: clientMap.get(p.idCliente)?.nombreCliente || p.nombreCliente || '-',
          empleado: employeeMap.get(p.idEmpleado) || p.nombreEmpleado || '-',
          prenda: p.prenda || '-',
          precio: parseFloat(p.precio) || 0,
        })));
      }

      // 5. Inventario de Prendas en Custodia
      else if (activeTab === 'prendas') {
        const activeContracts = contracts.filter(c =>
          ['Activo', 'Activo con Retraso', 'Mora'].includes(c.estado)
        );

        const prendaRows = [
          ...activeContracts.map(c => ({
            id: c.idContrato,
            ref: `#C-${c.idContrato}`,
            tipo: 'Empeño',
            prenda: c.prenda || 'Artículo',
            cliente: clientMap.get(c.idCliente)?.nombreCliente || c.nombreCliente || '-',
            fecha: c.fechaExpedicion,
            valor: parseFloat(c.cantidadPrestada) || 0,
            estado: c.estado || 'Activo',
          })),
          ...purchases.map(p => ({
            id: p.idCompra,
            ref: `#P-${p.idCompra}`,
            tipo: 'Compra',
            prenda: p.prenda || 'Artículo Adquirido',
            cliente: clientMap.get(p.idCliente)?.nombreCliente || p.nombreCliente || '-',
            fecha: p.fechaCompra,
            valor: parseFloat(p.precio) || 0,
            estado: 'En Stock',
          }))
        ];

        setRows(prendaRows);
      }

      // 6. Clientes VIP (Ranking para Regalos) & Desglose de Contratos por Cliente
      else if (activeTab === 'clientes_vip' || activeTab === 'clientes') {
        const clientStats = clients.map(cli => {
          const cliContracts = contracts.filter(c => c.idCliente === cli.idCliente);
          const sortedCliContracts = [...cliContracts].sort((a, b) => {
            const dateA = a.fechaExpedicion ? new Date(a.fechaExpedicion.replace(' ', 'T')).getTime() : 0;
            const dateB = b.fechaExpedicion ? new Date(b.fechaExpedicion.replace(' ', 'T')).getTime() : 0;
            return dateB - dateA || (b.idContrato || 0) - (a.idContrato || 0);
          });

          const totalPrestado = cliContracts.reduce((sum, c) => sum + (parseFloat(c.cantidadPrestada) || 0), 0);
          const totalPagar = cliContracts.reduce((sum, c) => sum + (parseFloat(c.cantidadPagar) || 0), 0);
          const activos = cliContracts.filter(c => ['Activo', 'Activo con Retraso', 'Mora'].includes(c.estado)).length;
          const mora = cliContracts.filter(c => ['Activo con Retraso', 'Mora', 'Vencido'].includes(c.estado)).length;
          const renovados = cliContracts.filter(c => c.estado === 'Renovado').length;
          const cancelados = cliContracts.filter(c => c.estado === 'Cancelado' || c.estado === 'Liquidado').length;

          // Ganancia / Intereses generados por este cliente
          const interesGenerado = cliContracts.reduce((sum, c) => {
            const prestado = parseFloat(c.cantidadPrestada) || 0;
            const pagar = parseFloat(c.cantidadPagar) || 0;
            return sum + Math.max(0, pagar - prestado);
          }, 0);

          return {
            id: cli.idCliente,
            nombre: cli.nombreCliente || 'Sin nombre',
            dui: cli.duiCliente || 'No reg.',
            telefono: cli.telefonoCliente || 'No reg.',
            direccion: cli.direccionCliente || cli.domicilioCliente || '-',
            totalContratos: cliContracts.length,
            totalPrestado,
            totalPagar,
            interesGenerado,
            activos,
            mora,
            renovados,
            cancelados,
            estado: cli.estado || (cli.activo ? 'Activo' : 'Inactivo'),
            contratos: sortedCliContracts.map(c => ({
              idContrato: c.idContrato,
              numeroOriginal: c.numeroOriginal,
              fechaExpedicion: c.fechaExpedicion,
              fechaVencimiento: c.fechaVencimiento,
              descripcionPrenda: c.descripcionPrenda || c.garantia || 'Sin descripción',
              cantidadPrestada: parseFloat(c.cantidadPrestada) || 0,
              cantidadPagar: parseFloat(c.cantidadPagar) || 0,
              interes: Math.max(0, (parseFloat(c.cantidadPagar) || 0) - (parseFloat(c.cantidadPrestada) || 0)),
              estado: c.estado || 'Activo',
              nombreEmpleado: employeeMap.get(c.idEmpleado) || c.nombreEmpleado || '-'
            }))
          };
        });

        if (activeTab === 'clientes_vip') {
          // Ordenar según el criterio VIP seleccionado
          const sorted = [...clientStats].sort((a, b) => {
            if (vipSortCriteria === 'contratos') {
              return b.totalContratos - a.totalContratos || b.interesGenerado - a.interesGenerado;
            }
            if (vipSortCriteria === 'prestado') {
              return b.totalPrestado - a.totalPrestado || b.interesGenerado - a.interesGenerado;
            }
            // Por defecto: 'ganancias' (mayor dinero generado en intereses)
            return b.interesGenerado - a.interesGenerado || b.totalContratos - a.totalContratos;
          });

          // Asignar ranking numérico y premio sugerido (sin emojis)
          const ranked = sorted.map((c, idx) => {
            const rank = idx + 1;
            let premioSugerido = 'Cliente Estándar';
            let rankingLabel = `#${rank}`;

            if (rank === 1) {
              rankingLabel = '#1';
              premioSugerido = 'Regalo Especial (Top 1)';
            } else if (rank === 2) {
              rankingLabel = '#2';
              premioSugerido = 'Regalo Especial (Top 2)';
            } else if (rank === 3) {
              rankingLabel = '#3';
              premioSugerido = 'Regalo Especial (Top 3)';
            } else if (rank <= 10) {
              rankingLabel = `#${rank}`;
              premioSugerido = 'Regalo Premium (Top 10)';
            } else if (rank <= 20) {
              rankingLabel = `#${rank}`;
              premioSugerido = 'Detalle VIP (Top 20)';
            } else if (c.totalContratos >= 3 || c.interesGenerado >= 30) {
              premioSugerido = 'Cliente Frecuente';
            }

            return {
              ...c,
              rankNum: rank,
              ranking: rankingLabel,
              premioSugerido
            };
          });

          let finalRows = ranked;
          if (vipFilterMode === 'top10') {
            finalRows = ranked.slice(0, 10);
          } else if (vipFilterMode === 'top20') {
            finalRows = ranked.slice(0, 20);
          } else if (vipFilterMode === 'calificados') {
            finalRows = ranked.filter(r => r.totalContratos >= 3 || r.interesGenerado >= 30);
          }

          setSortField('rankNum');
          setSortAsc(true);
          setRows(finalRows);
        } else {
          setRows(clientStats.sort((a, b) => b.totalPrestado - a.totalPrestado));
        }
      }

      // 7. Rendimiento por Empleado
      else if (activeTab === 'empleados') {
        const empStats = employees.map(emp => {
          const empContracts = contracts.filter(c => c.idEmpleado === emp.idEmpleado);
          const empPurchases = purchases.filter(p => p.idEmpleado === emp.idEmpleado);
          const sumPrestado = empContracts.reduce((sum, c) => sum + (parseFloat(c.cantidadPrestada) || 0), 0);
          const sumCompras = empPurchases.reduce((sum, p) => sum + (parseFloat(p.precio) || 0), 0);

          return {
            id: emp.idEmpleado,
            nombre: emp.nombreEmpleado || emp.alias || 'Empleado',
            rol: emp.rol || 'Operativo',
            contratosHechos: empContracts.length,
            totalPrestado: sumPrestado,
            comprasHechas: empPurchases.length,
            totalCompras: sumCompras,
            totalOperado: sumPrestado + sumCompras,
          };
        });

        setRows(empStats.sort((a, b) => b.totalOperado - a.totalOperado));
      }

      // 8. Datos Estadísticos y Métricas Financieras
      else if (activeTab === 'estadisticas') {
        // Filtrar contratos del período por fecha de expedición
        const contractsInPeriod = contracts.filter(c => {
          if (!c.fechaExpedicion) return false;
          const d = new Date(c.fechaExpedicion.replace(' ', 'T'));
          if (start && d < start) return false;
          if (end && d > end) return false;
          return true;
        });

        // Mora: Contratos que han pasado a mora o están activos con retraso
        const moraContracts = contractsInPeriod.filter(c => c.estado === 'Mora' || c.estado === 'Activo con Retraso');
        const totalContratosPeriodo = contractsInPeriod.length;
        const totalCapitalPeriodo = contractsInPeriod.reduce((sum, c) => sum + (parseFloat(c.cantidadPrestada) || 0), 0);
        const totalCapitalMora = moraContracts.reduce((sum, c) => sum + (parseFloat(c.cantidadPrestada) || 0), 0);
        const totalDeudaMora = moraContracts.reduce((sum, c) => sum + (parseFloat(c.cantidadPagar) || 0), 0);
        const totalInteresMora = Math.max(0, totalDeudaMora - totalCapitalMora);
        const pctContratosMora = totalContratosPeriodo > 0 ? (moraContracts.length / totalContratosPeriodo) * 100 : 0;
        const pctCapitalMora = totalCapitalPeriodo > 0 ? (totalCapitalMora / totalCapitalPeriodo) * 100 : 0;

        // Intereses en Renovaciones y Cancelaciones (solo el interés) filtrados por fechas
        const renovados = contracts.filter(c => {
          if (c.estado !== 'Renovado') return false;
          const dStr = c.fechaLiquidacion || c.fechaExpedicion;
          if (!dStr) return false;
          const d = new Date(dStr.replace(' ', 'T'));
          if (start && d < start) return false;
          if (end && d > end) return false;
          return true;
        });

        const cancelados = contracts.filter(c => {
          if (c.estado !== 'Cancelado' && c.estado !== 'Liquidado') return false;
          const dStr = c.fechaLiquidacion || c.fechaExpedicion;
          if (!dStr) return false;
          const d = new Date(dStr.replace(' ', 'T'));
          if (start && d < start) return false;
          if (end && d > end) return false;
          return true;
        });

        const interesRenovaciones = renovados.reduce((sum, c) => {
          const prestado = parseFloat(c.cantidadPrestada) || 0;
          const pagar = parseFloat(c.cantidadPagar) || 0;
          return sum + Math.max(0, pagar - prestado);
        }, 0);
        const capitalRenovaciones = renovados.reduce((sum, c) => sum + (parseFloat(c.cantidadPrestada) || 0), 0);

        const interesCancelaciones = cancelados.reduce((sum, c) => {
          const prestado = parseFloat(c.cantidadPrestada) || 0;
          const pagar = parseFloat(c.cantidadPagar) || 0;
          return sum + Math.max(0, pagar - prestado);
        }, 0);
        const capitalCancelaciones = cancelados.reduce((sum, c) => sum + (parseFloat(c.cantidadPrestada) || 0), 0);

        const totalInteresesCobrados = interesRenovaciones + interesCancelaciones;
        const pctInteresRenovacion = totalInteresesCobrados > 0 ? (interesRenovaciones / totalInteresesCobrados) * 100 : 0;
        const pctInteresCancelacion = totalInteresesCobrados > 0 ? (interesCancelaciones / totalInteresesCobrados) * 100 : 0;

        // Compras en el período
        const comprasPeriodo = purchases.filter(p => {
          if (!p.fechaCompra) return false;
          const d = new Date(p.fechaCompra.replace(' ', 'T'));
          if (start && d < start) return false;
          if (end && d > end) return false;
          return true;
        });

        const totalInvertidoCompras = comprasPeriodo.reduce((sum, p) => sum + (parseFloat(p.precioCompra || p.precio) || 0), 0);
        const comprasVendidas = comprasPeriodo.filter(p => p.valorVenta !== null && p.valorVenta !== undefined && parseFloat(p.valorVenta) > 0);
        const totalVendidoCompras = comprasVendidas.reduce((sum, p) => sum + (parseFloat(p.valorVenta) || 0), 0);
        const costoComprasVendidas = comprasVendidas.reduce((sum, p) => sum + (parseFloat(p.precioCompra || p.precio) || 0), 0);
        const gananciaBrutaCompras = Math.max(0, totalVendidoCompras - costoComprasVendidas);
        const roiCompras = costoComprasVendidas > 0 ? (gananciaBrutaCompras / costoComprasVendidas) * 100 : 0;
        const comprasEnStock = comprasPeriodo.filter(p => !p.valorVenta || parseFloat(p.valorVenta) === 0);
        const montoEnStockCompras = comprasEnStock.reduce((sum, p) => sum + (parseFloat(p.precioCompra || p.precio) || 0), 0);

        setStatsData({
          mora: {
            totalContratosPeriodo,
            moraCount: moraContracts.length,
            totalCapitalPeriodo,
            totalCapitalMora,
            totalDeudaMora,
            totalInteresMora,
            pctContratosMora,
            pctCapitalMora,
          },
          intereses: {
            renovadosCount: renovados.length,
            interesRenovaciones,
            capitalRenovaciones,
            pctInteresRenovacion,
            canceladosCount: cancelados.length,
            interesCancelaciones,
            capitalCancelaciones,
            pctInteresCancelacion,
            totalInteresesCobrados,
          },
          compras: {
            totalCompras: comprasPeriodo.length,
            totalInvertidoCompras,
            comprasVendidasCount: comprasVendidas.length,
            costoComprasVendidas,
            totalVendidoCompras,
            gananciaBrutaCompras,
            roiCompras,
            comprasEnStockCount: comprasEnStock.length,
            montoEnStockCompras
          }
        });

        const statRows = [
          {
            id: 1,
            categoria: '1. Cartera en Mora',
            detalle: 'Contratos que han pasado a mora / retraso',
            cantidad: moraContracts.length,
            montoPrincipal: totalCapitalMora,
            interesCobrado: totalInteresMora,
            porcentaje: `${pctContratosMora.toFixed(1)}% contratos (${pctCapitalMora.toFixed(1)}% cartera)`
          },
          {
            id: 2,
            categoria: '1. Cartera al Día',
            detalle: 'Contratos activos sin mora en el período',
            cantidad: Math.max(0, totalContratosPeriodo - moraContracts.length),
            montoPrincipal: Math.max(0, totalCapitalPeriodo - totalCapitalMora),
            interesCobrado: 0,
            porcentaje: `${(100 - pctContratosMora).toFixed(1)}% contratos`
          },
          {
            id: 3,
            categoria: '2. Intereses en Renovaciones',
            detalle: 'Solo interés cobrado por renovar contratos',
            cantidad: renovados.length,
            montoPrincipal: capitalRenovaciones,
            interesCobrado: interesRenovaciones,
            porcentaje: `${pctInteresRenovacion.toFixed(1)}% del interés total`
          },
          {
            id: 4,
            categoria: '2. Intereses en Cancelaciones',
            detalle: 'Solo interés cobrado por cancelar o liquidar',
            cantidad: cancelados.length,
            montoPrincipal: capitalCancelaciones,
            interesCobrado: interesCancelaciones,
            porcentaje: `${pctInteresCancelacion.toFixed(1)}% del interés total`
          },
          {
            id: 5,
            categoria: '2. Total Intereses Recaudados',
            detalle: 'Consolidado neto (Renovaciones + Cancelaciones)',
            cantidad: renovados.length + cancelados.length,
            montoPrincipal: capitalRenovaciones + capitalCancelaciones,
            interesCobrado: totalInteresesCobrados,
            porcentaje: '100% ingresos de interés'
          },
          {
            id: 6,
            categoria: '3. Compras Realizadas',
            detalle: 'Total compras directas adquiridas',
            cantidad: comprasPeriodo.length,
            montoPrincipal: totalInvertidoCompras,
            interesCobrado: 0,
            porcentaje: '100% compras'
          },
          {
            id: 7,
            categoria: '3. Compras Vendidas (Reventas)',
            detalle: 'Ganancia bruta en reventas de artículos',
            cantidad: comprasVendidas.length,
            montoPrincipal: costoComprasVendidas,
            interesCobrado: gananciaBrutaCompras,
            porcentaje: `${roiCompras.toFixed(1)}% margen ROI`
          },
          {
            id: 8,
            categoria: '3. Compras en Stock',
            detalle: 'Prendas adquiridas disponibles en vitrina',
            cantidad: comprasEnStock.length,
            montoPrincipal: montoEnStockCompras,
            interesCobrado: 0,
            porcentaje: `${totalInvertidoCompras > 0 ? ((montoEnStockCompras / totalInvertidoCompras) * 100).toFixed(1) : 0}% en vitrina`
          }
        ];

        setRows(statRows);
      }
    } catch (err) {
      setToast({ message: friendlyError(err, 'Generar reporte'), type: 'error' });
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, startDate, endDate, selectedStatuses, vencimientoWindow, vipSortCriteria, vipFilterMode]);

  // Sync activeTab if URL query ?tab=... changes
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && validReportIds.has(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
      setRows(null);
      setStatsData(null);
      if (tabParam === 'clientes_vip') {
        setSortField('rankNum');
        setSortAsc(true);
      } else {
        setSortField('id');
        setSortAsc(false);
      }
    }
  }, [searchParams, validReportIds]);

  // Auto-generate statistics, VIP, clients & vencimientos report in real-time
  useEffect(() => {
    if (activeTab === 'estadisticas' || activeTab === 'clientes_vip' || activeTab === 'clientes' || activeTab === 'vencimientos') {
      handleGenerate();
    }
  }, [activeTab, startDate, endDate, handleGenerate, vipSortCriteria, vipFilterMode, vencimientoWindow]);

  // Sort rows based on active field
  const sortedRows = useMemo(() => {
    if (!rows) return [];
    return [...rows].sort((a, b) => {
      let va = a[sortField] != null ? a[sortField] : '';
      let vb = b[sortField] != null ? b[sortField] : '';
      if (typeof va === 'number' && typeof vb === 'number') return sortAsc ? va - vb : vb - va;
      return sortAsc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });
  }, [rows, sortField, sortAsc]);

  // Filtered rows for display (supports search, portfolio, contract status, account status, min contracts & date range in 'clientes' tab)
  const displayRows = useMemo(() => {
    if (!sortedRows) return [];
    if (activeTab === 'clientes') {
      const hasStatusFilter = clientContractStatuses.size > 0;
      const hasDateFilter = Boolean(clientDateFrom || clientDateTo);
      const q = clientSearchTerm.trim().toLowerCase();

      return sortedRows.reduce((acc, r) => {
        if (clientAccountStatus !== 'todos' && r.estado !== clientAccountStatus) return acc;
        if (clientFilterMode === 'con_contratos' && r.totalContratos === 0) return acc;
        if (clientFilterMode === 'activos' && r.activos === 0) return acc;
        if (clientFilterMode === 'mora' && (r.mora || 0) === 0) return acc;
        if (clientFilterMode === 'sin_contratos' && r.totalContratos > 0) return acc;

        let filteredContratos = r.contratos || [];
        if (hasStatusFilter || hasDateFilter) {
          filteredContratos = filteredContratos.filter(c => {
            if (hasStatusFilter && !clientContractStatuses.has(c.estado)) return false;
            const cDate = c.fechaExpedicion ? String(c.fechaExpedicion).slice(0, 10) : '';
            if (clientDateFrom && (!cDate || cDate < clientDateFrom)) return false;
            if (clientDateTo && (!cDate || cDate > clientDateTo)) return false;
            return true;
          });
          if (filteredContratos.length === 0) return acc;
        }

        const effectiveTotal = filteredContratos.length;
        if (clientMinContracts > 0 && effectiveTotal < clientMinContracts) return acc;

        if (q) {
          const matchName = String(r.nombre || '').toLowerCase().includes(q);
          const matchDui = String(r.dui || '').toLowerCase().includes(q);
          const matchTel = String(r.telefono || '').toLowerCase().includes(q);
          const matchId = String(r.id || '').includes(q);
          const matchContract = filteredContratos.some(c =>
            String(c.idContrato || '').includes(q) ||
            String(c.descripcionPrenda || '').toLowerCase().includes(q)
          );
          if (!matchName && !matchDui && !matchTel && !matchId && !matchContract) return acc;
        }

        if (hasStatusFilter || hasDateFilter) {
          const totalPrestado = filteredContratos.reduce((s, c) => s + (c.cantidadPrestada || 0), 0);
          const totalPagar = filteredContratos.reduce((s, c) => s + (c.cantidadPagar || 0), 0);
          const interesGenerado = filteredContratos.reduce((s, c) => s + (c.interes || 0), 0);
          const activos = filteredContratos.filter(c => ['Activo', 'Activo con Retraso', 'Mora'].includes(c.estado)).length;
          const mora = filteredContratos.filter(c => ['Activo con Retraso', 'Mora', 'Vencido'].includes(c.estado)).length;
          const renovados = filteredContratos.filter(c => c.estado === 'Renovado').length;
          const cancelados = filteredContratos.filter(c => c.estado === 'Cancelado' || c.estado === 'Liquidado').length;
          acc.push({
            ...r,
            contratos: filteredContratos,
            totalContratos: effectiveTotal,
            totalPrestado,
            totalPagar,
            interesGenerado,
            activos,
            mora,
            renovados,
            cancelados,
          });
        } else {
          acc.push(r);
        }
        return acc;
      }, []);
    }
    return sortedRows;
  }, [sortedRows, activeTab, clientSearchTerm, clientFilterMode, clientContractStatuses, clientAccountStatus, clientMinContracts, clientDateFrom, clientDateTo]);

  // Compute live statistics for summary cards & printing
  const stats = useMemo(() => {
    if (!rows) return null;
    const total = rows.length;

    if (activeTab === 'estadisticas') {
      return {
        total,
        tasaMora: statsData ? `${statsData.mora.pctContratosMora.toFixed(1)}%` : '0%',
        capitalMora: statsData?.mora.totalCapitalMora || 0,
        interesRenovaciones: statsData?.intereses.interesRenovaciones || 0,
        interesCancelaciones: statsData?.intereses.interesCancelaciones || 0,
        totalIntereses: statsData?.intereses.totalInteresesCobrados || 0,
        gananciaCompras: statsData?.compras.gananciaBrutaCompras || 0,
        totalInvertidoCompras: statsData?.compras.totalInvertidoCompras || 0,
      };
    }

    if (activeTab === 'contratos') {
      return {
        total,
        sumPrestado: rows.reduce((s, r) => s + (r.prestado || 0), 0),
        sumPagar: rows.reduce((s, r) => s + (r.pagar || 0), 0),
        activos: rows.filter(r => r.estado === 'Activo' || r.estado === 'Activo con Retraso').length,
      };
    }
    if (activeTab === 'mora') {
      return {
        total,
        totalMora: total,
        sumMora: rows.reduce((s, r) => s + (r.pagar || 0), 0),
        sumPrestado: rows.reduce((s, r) => s + (r.prestado || 0), 0),
      };
    }
    if (activeTab === 'vencimientos') {
      return {
        total,
        sumPagar: rows.reduce((s, r) => s + (r.pagar || 0), 0),
      };
    }
    if (activeTab === 'compras') {
      return {
        total,
        sumPrecio: rows.reduce((s, r) => s + (r.precio || 0), 0),
      };
    }
    if (activeTab === 'prendas') {
      return {
        total,
        totalPrendas: total,
        sumValor: rows.reduce((s, r) => s + (r.valor || 0), 0),
        empenos: rows.filter(r => r.tipo === 'Empeño').length,
        compras: rows.filter(r => r.tipo === 'Compra').length,
      };
    }
    if (activeTab === 'clientes_vip') {
      const topByGanancia = [...rows].sort((a, b) => (b.interesGenerado || 0) - (a.interesGenerado || 0))[0];
      const topByContratos = [...rows].sort((a, b) => (b.totalContratos || 0) - (a.totalContratos || 0))[0];
      const calificados = rows.filter(r => (r.totalContratos >= 3 || (r.interesGenerado || 0) >= 30)).length;

      return {
        total,
        totalClientes: total,
        sumPrestado: rows.reduce((s, r) => s + (r.totalPrestado || 0), 0),
        sumIntereses: rows.reduce((s, r) => s + (r.interesGenerado || 0), 0),
        topClienteNombre: topByGanancia?.nombre || 'N/A',
        topClienteGanancia: topByGanancia?.interesGenerado || 0,
        topClienteContratosNombre: topByContratos?.nombre || 'N/A',
        topClienteContratosNum: topByContratos?.totalContratos || 0,
        vipCalificados: calificados
      };
    }
    if (activeTab === 'clientes') {
      const sumContratos = rows.reduce((s, r) => s + (r.totalContratos || 0), 0);
      const sumPagar = rows.reduce((s, r) => s + (r.totalPagar || 0), 0);
      const sumIntereses = rows.reduce((s, r) => s + (r.interesGenerado || 0), 0);
      return {
        total,
        totalClientes: total,
        sumPrestado: rows.reduce((s, r) => s + (r.totalPrestado || 0), 0),
        sumPagar,
        sumIntereses,
        totalContratos: sumContratos,
        activos: rows.filter(r => r.activos > 0).length,
      };
    }
    if (activeTab === 'empleados') {
      return {
        total,
        sumPrestado: rows.reduce((s, r) => s + (r.totalPrestado || 0), 0),
        sumPrecio: rows.reduce((s, r) => s + (r.totalCompras || 0), 0),
        totalOperado: rows.reduce((s, r) => s + (r.totalOperado || 0), 0),
      };
    }
    return { total };
  }, [rows, activeTab]);

  // Export to Excel
  const handleExportExcel = async () => {
    if (activeTab === 'estadisticas' || !rows || rows.length === 0) return;
    try {
      const XLSX = await import('xlsx');

      if (activeTab === 'clientes') {
        const wsData = [
          ['# ID Cliente', 'Nombre Cliente', 'DUI', 'Teléfono', 'Dirección', '# Contrato', 'Expedición', 'Vencimiento', 'Prenda / Garantía', 'Monto Prestado', 'Monto a Cobrar', 'Interés Pactado', 'Estado Contrato', 'Empleado']
        ];
        displayRows.forEach(cli => {
          if (cli.contratos && cli.contratos.length > 0) {
            cli.contratos.forEach(c => {
              wsData.push([
                cli.id,
                cli.nombre,
                cli.dui,
                cli.telefono,
                cli.direccion,
                c.idContrato,
                formatDate(c.fechaExpedicion),
                formatDate(c.fechaVencimiento),
                c.descripcionPrenda,
                Number((c.cantidadPrestada || 0).toFixed(2)),
                Number((c.cantidadPagar || 0).toFixed(2)),
                Number((c.interes || 0).toFixed(2)),
                c.estado,
                c.nombreEmpleado || '-'
              ]);
            });
          } else {
            wsData.push([
              cli.id,
              cli.nombre,
              cli.dui,
              cli.telefono,
              cli.direccion,
              'Sin contratos',
              '',
              '',
              '',
              0,
              0,
              0,
              cli.estado,
              ''
            ]);
          }
        });

        const ws = XLSX.utils.aoa_to_sheet(wsData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Clientes y Contratos');
        ws['!cols'] = wsData[0].map((_, i) => ({
          wch: Math.max(14, ...wsData.map(row => String(row[i] != null ? row[i] : '').length)) + 2
        }));

        const fname = `reporte_clientes_desglose_${today()}.xlsx`;
        XLSX.writeFile(wb, fname);
        setToast({ message: 'Excel descargado exitosamente: ' + fname, type: 'success' });
        return;
      }

      const cfg = REPORT_CONFIGS[activeTab] || REPORT_CONFIGS.contratos;
      const cols = cfg.colsLandscape || cfg.colsPortrait;

      const wsData = [
        cols.map(c => c.label),
        ...displayRows.map(r => cols.map(c => {
          const val = r[c.key];
          if (c.date) return formatDate(val);
          if (c.currency) return typeof val === 'number' ? val.toFixed(2) : val;
          return val != null ? val : '';
        }))
      ];

      const ws = XLSX.utils.aoa_to_sheet(wsData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, activeReportMeta.shortTitle);
      ws['!cols'] = wsData[0].map((_, i) => ({
        wch: Math.max(14, ...wsData.map(row => String(row[i] != null ? row[i] : '').length)) + 2
      }));

      const fname = `reporte_${activeTab}_${today()}.xlsx`;
      XLSX.writeFile(wb, fname);
      setToast({ message: 'Excel descargado exitosamente: ' + fname, type: 'success' });
    } catch (err) {
      setToast({ message: friendlyError(err, 'Exportar Excel'), type: 'error' });
    }
  };

  // Export to PDF
  const handleExportPDF = async () => {
    if (activeTab === 'estadisticas' || !rows || rows.length === 0) return;
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');
      const cfg = REPORT_CONFIGS[activeTab] || REPORT_CONFIGS.contratos;

      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'letter' });
      doc.setFontSize(15);
      doc.setTextColor(15, 23, 42);
      doc.text(cfg.title, 14, 15);

      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`Generado: ${formatDate(today())}   |   Registros: ${rows.length}`, 14, 21);

      if (activeTab === 'clientes') {
        const head = [['# Contrato', 'Expedición', 'Vencimiento', 'Prenda / Garantía', 'Prestado', 'A Cobrar', 'Interés', 'Estado', 'Empleado']];
        const body = [];
        displayRows.forEach(cli => {
          body.push([
            {
              content: `CLIENTE: ${cli.nombre}   |   DUI: ${cli.dui}   |   Tel: ${cli.telefono}   |   Total: ${cli.totalContratos} contrato(s)   |   Prestado: ${formatCurrency(cli.totalPrestado)}   |   A Cobrar: ${formatCurrency(cli.totalPagar)}`,
              colSpan: 9,
              styles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 7.5 }
            }
          ]);
          if (cli.contratos && cli.contratos.length > 0) {
            cli.contratos.forEach(c => {
              body.push([
                `#${c.idContrato}`,
                formatDate(c.fechaExpedicion),
                formatDate(c.fechaVencimiento),
                c.descripcionPrenda,
                formatCurrency(c.cantidadPrestada),
                formatCurrency(c.cantidadPagar),
                `+${formatCurrency(c.interes)}`,
                c.estado,
                c.nombreEmpleado || '-'
              ]);
            });
          } else {
            body.push([
              {
                content: 'Sin contratos registrados para este cliente.',
                colSpan: 9,
                styles: { textColor: [100, 116, 139], fontStyle: 'italic', fontSize: 7 }
              }
            ]);
          }
        });

        autoTable(doc, {
          startY: 26,
          head,
          body,
          headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold', fontSize: 7.5 },
          bodyStyles: { fontSize: 7, textColor: [30, 41, 59] },
          alternateRowStyles: { fillColor: [255, 255, 255] },
          margin: { left: 14, right: 14 },
          styles: { cellPadding: 2, overflow: 'linebreak' },
        });

        const fname = `reporte_clientes_desglose_${today()}.pdf`;
        doc.save(fname);
        setToast({ message: 'PDF descargado exitosamente: ' + fname, type: 'success' });
        return;
      }

      const cols = cfg.colsLandscape || cfg.colsPortrait;
      const head = [cols.map(c => c.label)];
      const body = displayRows.map(r => cols.map(c => {
        const val = r[c.key];
        if (c.date) return formatDate(val);
        if (c.currency) return formatCurrency(val);
        return val != null ? String(val) : '-';
      }));

      autoTable(doc, {
        startY: 26,
        head,
        body,
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold', fontSize: 7.5 },
        bodyStyles: { fontSize: 7, textColor: [30, 41, 59] },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 14, right: 14 },
        styles: { cellPadding: 2, overflow: 'linebreak' },
      });

      const fname = `reporte_${activeTab}_${today()}.pdf`;
      doc.save(fname);
      setToast({ message: 'PDF descargado exitosamente: ' + fname, type: 'success' });
    } catch (err) {
      setToast({ message: friendlyError(err, 'Exportar PDF'), type: 'error' });
    }
  };

  const handleReset = () => {
    setRows(null);
    setStartDate(firstOfYear());
    setEndDate(today());
    setSelectedStatuses(new Set(allStatuses));
    setSortField('id');
    setSortAsc(false);
  };

  const currentColumns = (REPORT_CONFIGS[activeTab] || REPORT_CONFIGS.contratos).colsLandscape;

  const SortIcon = ({ field }) => sortField === field
    ? (sortAsc ? <ChevronUp size={13} className="inline ml-0.5" /> : <ChevronDown size={13} className="inline ml-0.5" />)
    : <ChevronDown size={13} className="inline ml-0.5 opacity-30" />;

  const thCls = "text-(--text-muted) text-[0.7rem] font-bold uppercase tracking-wider py-3 px-4 border-b border-(--border-light) whitespace-nowrap cursor-pointer select-none hover:text-(--text-primary) transition-colors";

  return (
    <div className="w-full">
      {/* Top Title Banner */}
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-xs">
            <BarChart3 size={20} />
          </div>
          <div>
            <h1 className="text-[1.6rem] font-extrabold text-[#0f172a] leading-tight">
              Reportes y Estadísticas
            </h1>
            <p className="text-sm text-[#64748b]">
              Control administrativo, cartera en mora, inventario de prendas y balances
            </p>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          TWO-COLUMN LAYOUT: LEFT SIDEBAR SELECTOR + MAIN CONTENT
         ═══════════════════════════════════════════════════════════ */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Side: Report Selector Panel */}
        <aside className="w-full lg:w-72 shrink-0 bg-(--bg-surface) border border-(--border-light) rounded-2xl p-4 shadow-[var(--shadow-xs)] lg:sticky lg:top-4">
          <div className="mb-4 pb-3 border-b border-(--border-light) flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-(--text-primary) uppercase tracking-wide">
              <Layers size={14} className="text-emerald-600" />
              <span>Reportes Disponibles</span>
            </div>
            <span className="text-[0.7rem] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200">
              {allReportsList.length}
            </span>
          </div>

          <div className="flex flex-col gap-4">
            {REPORT_GROUPS.map((group) => (
              <div key={group.groupTitle} className="flex flex-col gap-1">
                <span className="text-[0.68rem] font-extrabold text-(--text-muted) uppercase tracking-wider px-2 py-1">
                  {group.groupTitle}
                </span>

                <div className="flex flex-col gap-1">
                  {group.reports.map((r) => {
                    const Icon = r.icon;
                    const isSelected = activeTab === r.id;

                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleSelectReport(r.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-150 ${isSelected
                            ? 'bg-emerald-50 text-emerald-950 font-bold border border-emerald-300 shadow-xs'
                            : 'text-(--text-secondary) hover:bg-(--bg-hover) hover:text-(--text-primary) border border-transparent'
                          }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${isSelected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                            }`}
                        >
                          <Icon size={16} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-xs truncate">{r.title}</div>
                          <div className="text-[0.68rem] text-(--text-muted) font-normal truncate">
                            {r.badge}
                          </div>
                        </div>

                        {isSelected && (
                          <div className="w-1.5 h-5 bg-emerald-600 rounded-full shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Right Side: Active Report Workspace */}
        <main className="flex-1 min-w-0 w-full flex flex-col gap-5">
          {/* Active Report Header & Contextual Filters */}
          <div className="bg-(--bg-surface) border border-(--border-light) rounded-2xl p-5 shadow-[var(--shadow-xs)]">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-(--border-light)">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <activeReportMeta.icon size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-(--text-primary)">
                      {activeReportMeta.title}
                    </h2>
                    <span className={`text-[0.7rem] font-bold px-2 py-0.5 rounded-full border ${activeReportMeta.badgeClass}`}>
                      {activeReportMeta.badge}
                    </span>
                  </div>
                  <p className="text-xs text-(--text-muted)">{activeReportMeta.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Filter size={14} className="text-emerald-600" />
                <span className="text-xs font-bold text-(--text-secondary) uppercase tracking-wide">Filtros</span>
              </div>
            </div>

            {/* Dynamic Filters depending on active report */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              {['contratos', 'compras', 'mora', 'empleados', 'estadisticas'].includes(activeTab) && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[0.75rem] font-semibold text-(--text-secondary) uppercase tracking-wide flex items-center gap-1.5">
                      <CalendarDays size={12} /> Fecha Inicio
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={e => setStartDate(e.target.value)}
                      className="w-full py-2 px-3.5 bg-(--bg-input) border-[1.5px] border-(--border) rounded-xl text-(--text-primary) text-sm outline-none focus:border-emerald-600 transition-all"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[0.75rem] font-semibold text-(--text-secondary) uppercase tracking-wide flex items-center gap-1.5">
                      <CalendarDays size={12} /> Fecha Fin
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={e => setEndDate(e.target.value)}
                      className="w-full py-2 px-3.5 bg-(--bg-input) border-[1.5px] border-(--border) rounded-xl text-(--text-primary) text-sm outline-none focus:border-emerald-600 transition-all"
                    />
                  </div>

                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <label className="text-[0.75rem] font-semibold text-(--text-secondary) uppercase tracking-wide">Periodo Rápido</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { label: 'Este mes', fn: () => { const n = new Date(); setStartDate(n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-01'); setEndDate(today()); } },
                        { label: 'Últimos 3 meses', fn: () => { const n = new Date(); n.setMonth(n.getMonth() - 3); setStartDate(n.toISOString().slice(0, 10)); setEndDate(today()); } },
                        { label: 'Este año', fn: () => { setStartDate(firstOfYear()); setEndDate(today()); } },
                        { label: 'Histórico Completo', fn: () => { setStartDate('2000-01-01'); setEndDate(today()); } },
                      ].map(({ label, fn }) => (
                        <button
                          key={label}
                          type="button"
                          onClick={fn}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-(--bg-muted) text-(--text-secondary) border border-(--border-light) hover:bg-(--bg-hover) hover:border-(--border) transition-all"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Vencimientos window filter */}
              {activeTab === 'vencimientos' && (
                <div className="sm:col-span-4 flex flex-col gap-1.5">
                  <label className="text-[0.75rem] font-semibold text-(--text-secondary) uppercase tracking-wide">Ventana de Vencimiento</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: '7', label: 'Próximos 7 días (Prioridad)' },
                      { id: '15', label: 'Próximos 15 días' },
                      { id: '30', label: 'Próximos 30 días (Mes actual)' },
                      { id: 'all', label: 'Todos los activos por vencer' },
                    ].map(w => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setVencimientoWindow(w.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all ${vencimientoWindow === w.id
                            ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                            : 'bg-(--bg-muted) text-(--text-secondary) border-(--border-light) hover:bg-(--bg-hover)'
                          }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Clientes VIP Controls & Gift Program */}
              {activeTab === 'clientes_vip' && (
                <div className="sm:col-span-4 bg-gradient-to-r from-amber-50 via-yellow-50/60 to-emerald-50 border border-amber-200 rounded-2xl p-4 shadow-2xs flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                        <Gift size={18} />
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase text-amber-950 tracking-wider flex items-center gap-1.5">
                          Programa de Regalos & Clientes VIP <Crown size={13} className="text-amber-600" />
                        </h4>
                        <p className="text-[0.72rem] text-amber-800">
                          Identifica a los mejores clientes por volumen de contratos y ganancias generadas para entrega de regalos y fidelización.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-amber-200/60 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-700 text-xs flex items-center gap-1">
                        <Trophy size={13} className="text-amber-600" /> Criterio Ranking:
                      </span>
                      <div className="inline-flex bg-white rounded-xl p-0.5 border border-amber-300 shadow-2xs">
                        <button
                          type="button"
                          onClick={() => setVipSortCriteria('ganancias')}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${vipSortCriteria === 'ganancias'
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                          Mayor Ganancia
                        </button>
                        <button
                          type="button"
                          onClick={() => setVipSortCriteria('contratos')}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${vipSortCriteria === 'contratos'
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                          Más Contratos
                        </button>
                        <button
                          type="button"
                          onClick={() => setVipSortCriteria('prestado')}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${vipSortCriteria === 'prestado'
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                          Mayor Capital
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-700 text-xs">Filtrar:</span>
                      <div className="inline-flex bg-white rounded-xl p-0.5 border border-slate-300 shadow-2xs">
                        <button
                          type="button"
                          onClick={() => setVipFilterMode('todos')}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${vipFilterMode === 'todos' ? 'bg-slate-800 text-white shadow-xs font-bold' : 'text-slate-600'
                            }`}
                        >
                          Todos ({rows?.length || 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => setVipFilterMode('calificados')}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${vipFilterMode === 'calificados' ? 'bg-emerald-600 text-white shadow-xs font-bold' : 'text-slate-600'
                            }`}
                        >
                          Calificados Regalo
                        </button>
                        <button
                          type="button"
                          onClick={() => setVipFilterMode('top10')}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${vipFilterMode === 'top10' ? 'bg-amber-600 text-white shadow-xs font-bold' : 'text-slate-600'
                            }`}
                        >
                          Top 10
                        </button>
                        <button
                          type="button"
                          onClick={() => setVipFilterMode('top20')}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${vipFilterMode === 'top20' ? 'bg-amber-600 text-white shadow-xs font-bold' : 'text-slate-600'
                            }`}
                        >
                          Top 20
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Clientes Desglose Controls */}
              {activeTab === 'clientes' && (
                <div className="sm:col-span-4 bg-gradient-to-r from-blue-50/90 via-slate-50 to-indigo-50 border border-blue-200 rounded-2xl p-4 shadow-2xs flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                        <Users size={18} />
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase text-slate-900 tracking-wider">
                          Reporte de Clientes y Desglose de Contratos
                        </h4>
                        <p className="text-[0.72rem] text-slate-600">
                          Explora a cada cliente y despliega el desglose detallado de todos sus contratos, montos prestados, garantías y estados.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={() => {
                          const ids = (displayRows || []).map(r => r.id);
                          setExpandedClientIds(new Set(ids));
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-blue-700 border border-blue-300 hover:bg-blue-50 transition-all shadow-2xs cursor-pointer"
                      >
                        Expandir Todos
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedClientIds(new Set())}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-600 border border-slate-300 hover:bg-slate-100 transition-all shadow-2xs cursor-pointer"
                      >
                        Colapsar Todos
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-blue-200/60 text-xs">
                    {/* Search box */}
                    <div className="relative flex-1 min-w-[240px] max-w-md">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Buscar por cliente, DUI, teléfono, prenda o # contrato..."
                        value={clientSearchTerm}
                        onChange={e => setClientSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-8 py-1.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 shadow-2xs"
                      />
                      {clientSearchTerm && (
                        <button
                          type="button"
                          onClick={() => setClientSearchTerm('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>

                    {/* Portfolio filter pills */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-700 text-xs">Cartera:</span>
                      <div className="inline-flex flex-wrap bg-white rounded-xl p-0.5 border border-slate-300 shadow-2xs">
                        <button
                          type="button"
                          onClick={() => setClientFilterMode('todos')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${clientFilterMode === 'todos' ? 'bg-slate-800 text-white shadow-xs font-bold' : 'text-slate-600'}`}
                        >
                          Todos ({rows?.length || 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => setClientFilterMode('con_contratos')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${clientFilterMode === 'con_contratos' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-slate-600'}`}
                        >
                          Con contratos ({rows?.filter(r => r.totalContratos > 0).length || 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => setClientFilterMode('activos')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${clientFilterMode === 'activos' ? 'bg-emerald-600 text-white shadow-xs font-bold' : 'text-slate-600'}`}
                        >
                          Cartera activa ({rows?.filter(r => r.activos > 0).length || 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => setClientFilterMode('mora')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${clientFilterMode === 'mora' ? 'bg-rose-600 text-white shadow-xs font-bold' : 'text-slate-600'}`}
                        >
                          Con mora/retraso ({rows?.filter(r => (r.mora || 0) > 0).length || 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => setClientFilterMode('sin_contratos')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${clientFilterMode === 'sin_contratos' ? 'bg-slate-600 text-white shadow-xs font-bold' : 'text-slate-600'}`}
                        >
                          Sin contratos ({rows?.filter(r => r.totalContratos === 0).length || 0})
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Additional Filters: Contract Status, Client Status, Min Contracts, Date Range */}
                  <div className="flex flex-col gap-2.5 pt-2.5 border-t border-blue-200/60 text-xs">
                    {/* Contract status chips */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-slate-700 mr-1">Estado de contrato:</span>
                      <button
                        type="button"
                        onClick={() => setClientContractStatuses(new Set())}
                        className={`px-2.5 py-1 rounded-full text-[0.7rem] font-bold border transition-all cursor-pointer ${
                          clientContractStatuses.size === 0
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        Todos
                      </button>
                      {['Activo', 'Activo con Retraso', 'Mora', 'Vencido', 'Renovado', 'Cancelado', 'Liquidado', 'Vendido'].map(st => {
                        const active = clientContractStatuses.has(st);
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => {
                              setClientContractStatuses(prev => {
                                const next = new Set(prev);
                                next.has(st) ? next.delete(st) : next.add(st);
                                return next;
                              });
                            }}
                            className={`px-2.5 py-1 rounded-full text-[0.7rem] font-semibold border transition-all cursor-pointer ${
                              active
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs font-bold'
                                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>

                    {/* Client status, Min contracts, Date range & Clear button */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                          <span>Estado cliente:</span>
                          <select
                            value={clientAccountStatus}
                            onChange={e => setClientAccountStatus(e.target.value)}
                            className="py-1 px-2.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:border-blue-600 cursor-pointer"
                          >
                            <option value="todos">Todos</option>
                            <option value="Activo">Activos</option>
                            <option value="Inactivo">Inactivos</option>
                          </select>
                        </label>

                        <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                          <span>Mín. contratos:</span>
                          <select
                            value={clientMinContracts}
                            onChange={e => setClientMinContracts(Number(e.target.value))}
                            className="py-1 px-2.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:border-blue-600 cursor-pointer"
                          >
                            <option value={0}>Cualquiera</option>
                            <option value={1}>1 o más</option>
                            <option value={3}>3 o más</option>
                            <option value={5}>5 o más</option>
                            <option value={10}>10 o más</option>
                          </select>
                        </label>

                        <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                          <span>Contratos desde:</span>
                          <input
                            type="date"
                            value={clientDateFrom}
                            onChange={e => setClientDateFrom(e.target.value)}
                            className="py-1 px-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 outline-none focus:border-blue-600"
                          />
                          <span>hasta:</span>
                          <input
                            type="date"
                            value={clientDateTo}
                            onChange={e => setClientDateTo(e.target.value)}
                            className="py-1 px-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>

                      {(clientSearchTerm || clientFilterMode !== 'todos' || clientContractStatuses.size > 0 || clientAccountStatus !== 'todos' || clientMinContracts > 0 || clientDateFrom || clientDateTo) && (
                        <button
                          type="button"
                          onClick={() => {
                            setClientSearchTerm('');
                            setClientFilterMode('todos');
                            setClientContractStatuses(new Set());
                            setClientAccountStatus('todos');
                            setClientMinContracts(0);
                            setClientDateFrom('');
                            setClientDateTo('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors cursor-pointer"
                        >
                          <X size={12} /> Limpiar filtros ({displayRows.length})
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}


              {/* Prendas info */}
              {activeTab === 'prendas' && (
                <div className="sm:col-span-4 text-xs text-(--text-muted) bg-teal-50/60 p-3 rounded-xl border border-teal-100 flex items-center justify-between">
                  <span>Muestra todas las prendas físicas bajo custodia activa (contratos activos, en mora y compras directas en almacén).</span>
                </div>
              )}
            </div>

            {/* Contract status tags for 'contratos' report */}
            {activeTab === 'contratos' && (
              <div className="mb-2">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[0.75rem] font-semibold text-(--text-secondary) uppercase tracking-wide">
                    Filtrar Estados ({selectedStatuses.size}/{allStatuses.length})
                  </label>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setSelectedStatuses(new Set(allStatuses))} className="text-[0.72rem] text-emerald-700 hover:text-emerald-900 font-semibold">Todos</button>
                    <span className="text-slate-300">|</span>
                    <button type="button" onClick={() => setSelectedStatuses(new Set())} className="text-[0.72rem] text-rose-600 hover:text-rose-800 font-semibold">Ninguno</button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {allStatuses.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleStatus(s)}
                      className={"inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all duration-150 " + (selectedStatuses.has(s) ? (STATUS_COLORS[s] || 'bg-emerald-100 text-emerald-800 border-emerald-200') : 'bg-(--bg-muted) text-(--text-muted) border-(--border-light) opacity-50')}
                    >
                      <span className={"w-1.5 h-1.5 rounded-full " + (selectedStatuses.has(s) ? 'bg-current' : 'bg-slate-300')} />
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Generate / Clear action buttons (hidden for estadisticas, which calculates automatically) */}
            {activeTab === 'estadisticas' ? (
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-(--border-light) text-xs text-(--text-muted)">
                <div className="flex items-center gap-2 text-emerald-700 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Métricas calculadas en tiempo real para el rango de fechas seleccionado.</span>
                </div>
                {isLoading && (
                  <span className="flex items-center gap-1.5 text-slate-500 font-semibold text-[0.72rem]">
                    <RefreshCw size={12} className="animate-spin text-emerald-600" />
                    Actualizando estadísticas...
                  </span>
                )}
              </div>
            ) : (
              <div className="flex gap-3 mt-4 pt-4 border-t border-(--border-light)">
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isLoading}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm text-white bg-emerald-600 hover:bg-emerald-700 transition-all duration-150 shadow-[0_4px_14px_rgba(5,150,105,0.3)] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isLoading ? <RefreshCw size={15} className="animate-spin" /> : <BarChart3 size={15} />}
                  {isLoading ? 'Consultando datos...' : 'Generar Reporte'}
                </button>

                {rows !== null && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-(--text-secondary) bg-(--bg-surface) border border-(--border) hover:bg-(--bg-hover) transition-all"
                  >
                    <X size={14} /> Limpiar
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ═══════════════════════════════════════════════════════════
              REPORT RESULTS & EXPORTS
             ═══════════════════════════════════════════════════════════ */}
          {rows !== null && (
            <div className="animate-[fadeIn_0.15s_ease] flex flex-col gap-4">
              {/* Dynamic KPI summary cards */}
              <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
                {activeTab !== 'estadisticas' && (
                  <StatCard icon={FileText} label="Total Registros" value={rows.length} colorClass="bg-blue-50 text-blue-700 border-blue-200" />
                )}

                {activeTab === 'contratos' && (
                  <>
                    <StatCard icon={Coins} label="Total Prestado" value={formatCurrency(stats.sumPrestado)} colorClass="bg-emerald-50 text-emerald-700 border-emerald-200" />
                    <StatCard icon={TrendingUp} label="Total a Cobrar" value={formatCurrency(stats.sumPagar)} colorClass="bg-amber-50 text-amber-700 border-amber-200" />
                    <StatCard icon={Package} label="Activos / Retraso" value={stats.activos} colorClass="bg-indigo-50 text-indigo-700 border-indigo-200" />
                  </>
                )}

                {activeTab === 'mora' && (
                  <>
                    <StatCard icon={AlertTriangle} label="En Mora / Retraso" value={stats.totalMora} colorClass="bg-rose-50 text-rose-700 border-rose-200" />
                    <StatCard icon={Coins} label="Capital en Riesgo" value={formatCurrency(stats.sumPrestado)} colorClass="bg-amber-50 text-amber-700 border-amber-200" />
                    <StatCard icon={TrendingUp} label="Deuda Total Vencida" value={formatCurrency(stats.sumMora)} colorClass="bg-rose-50 text-rose-700 border-rose-200" />
                  </>
                )}

                {activeTab === 'vencimientos' && (
                  <StatCard icon={TrendingUp} label="Total por Cobrar" value={formatCurrency(stats.sumPagar)} colorClass="bg-amber-50 text-amber-700 border-amber-200" />
                )}

                {activeTab === 'compras' && (
                  <StatCard icon={Coins} label="Total Desembolsado" value={formatCurrency(stats.sumPrecio)} colorClass="bg-emerald-50 text-emerald-700 border-emerald-200" />
                )}

                {activeTab === 'prendas' && (
                  <>
                    <StatCard icon={Package} label="Garantías Empeño" value={stats.empenos} colorClass="bg-emerald-50 text-emerald-700 border-emerald-200" />
                    <StatCard icon={ShoppingBag} label="Prendas Compras" value={stats.compras} colorClass="bg-indigo-50 text-indigo-700 border-indigo-200" />
                    <StatCard icon={Coins} label="Valor Total Garantías" value={formatCurrency(stats.sumValor)} colorClass="bg-teal-50 text-teal-700 border-teal-200" />
                  </>
                )}

                {activeTab === 'clientes_vip' && (
                  <>
                    <StatCard
                      icon={Coins}
                      label="Ganancia Negocio (VIP)"
                      value={formatCurrency(stats.sumIntereses)}
                      colorClass="bg-emerald-50 text-emerald-700 border-emerald-200"
                    />
                    <StatCard
                      icon={Crown}
                      label="Top #1 en Ganancias"
                      value={stats.topClienteNombre}
                      colorClass="bg-amber-50 text-amber-800 border-amber-300"
                    />
                    <StatCard
                      icon={Trophy}
                      label="Top #1 en Contratos"
                      value={stats.topClienteContratosNombre}
                      colorClass="bg-blue-50 text-blue-700 border-blue-200"
                    />
                    <StatCard
                      icon={Gift}
                      label="Candidatos a Regalo"
                      value={stats.vipCalificados}
                      colorClass="bg-purple-50 text-purple-700 border-purple-200"
                    />
                  </>
                )}

                {activeTab === 'clientes' && (
                  <>
                    <StatCard icon={Coins} label="Prestado Histórico" value={formatCurrency(stats.sumPrestado)} colorClass="bg-emerald-50 text-emerald-700 border-emerald-200" />
                    <StatCard icon={TrendingUp} label="Total a Cobrar" value={formatCurrency(stats.sumPagar)} colorClass="bg-blue-50 text-blue-700 border-blue-200" />
                    <StatCard icon={Coins} label="Ganancia Negocio" value={formatCurrency(stats.sumIntereses)} colorClass="bg-teal-50 text-teal-700 border-teal-200" />
                    <StatCard icon={FileText} label="Contratos Totales" value={stats.totalContratos} colorClass="bg-indigo-50 text-indigo-700 border-indigo-200" />
                  </>
                )}

                {activeTab === 'empleados' && (
                  <>
                    <StatCard icon={Coins} label="Préstamos Tramitados" value={formatCurrency(stats.sumPrestado)} colorClass="bg-emerald-50 text-emerald-700 border-emerald-200" />
                    <StatCard icon={ShoppingBag} label="Compras Hechas" value={formatCurrency(stats.sumPrecio)} colorClass="bg-indigo-50 text-indigo-700 border-indigo-200" />
                    <StatCard icon={TrendingUp} label="Total Operado" value={formatCurrency(stats.totalOperado)} colorClass="bg-purple-50 text-purple-700 border-purple-200" />
                  </>
                )}

                {activeTab === 'estadisticas' && (
                  <>
                    <StatCard icon={AlertTriangle} label="Tasa Morosidad" value={stats.tasaMora} colorClass="bg-rose-50 text-rose-700 border-rose-200" />
                    <StatCard icon={TrendingUp} label="Int. Renovaciones" value={formatCurrency(stats.interesRenovaciones)} colorClass="bg-blue-50 text-blue-700 border-blue-200" />
                    <StatCard icon={Coins} label="Int. Cancelaciones" value={formatCurrency(stats.interesCancelaciones)} colorClass="bg-emerald-50 text-emerald-700 border-emerald-200" />
                    <StatCard icon={ShoppingBag} label="Ganancia Compras" value={formatCurrency(stats.gananciaCompras)} colorClass="bg-purple-50 text-purple-700 border-purple-200" />
                  </>
                )}
              </div>

              {/* Dedicated Statistical Dashboard Analytics Panels */}
              {activeTab === 'estadisticas' && statsData && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Panel 1: Mora */}
                  <div className="bg-(--bg-surface) border border-rose-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-rose-100">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                            <AlertTriangle size={16} />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-900 uppercase">Cartera en Mora</h4>
                            <span className="text-[0.68rem] text-slate-500">Monto y porcentaje en mora</span>
                          </div>
                        </div>
                        <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                          {statsData.mora.pctContratosMora.toFixed(1)}% Mora
                        </span>
                      </div>

                      <div className="pt-3 space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Contratos en Mora:</span>
                          <span className="font-bold text-rose-700 text-sm">
                            {statsData.mora.moraCount} <span className="text-slate-400 font-normal text-xs">/ {statsData.mora.totalContratosPeriodo} contratos</span>
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Capital Prestado en Mora:</span>
                          <span className="font-bold text-rose-700 text-sm">{formatCurrency(statsData.mora.totalCapitalMora)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Deuda Total Vencida:</span>
                          <span className="font-extrabold text-slate-900">{formatCurrency(statsData.mora.totalDeudaMora)}</span>
                        </div>
                        <div className="flex justify-between items-center text-[0.7rem] text-slate-400 pt-1 border-t border-slate-100">
                          <span>Interés moratorio acumulado:</span>
                          <span className="font-semibold text-slate-700">{formatCurrency(statsData.mora.totalInteresMora)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <div className="flex justify-between text-[0.68rem] text-slate-500 mb-1">
                        <span>Al día: {(100 - statsData.mora.pctContratosMora).toFixed(1)}%</span>
                        <span className="font-bold text-rose-600">Mora: {statsData.mora.pctContratosMora.toFixed(1)}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-emerald-100 overflow-hidden flex">
                        <div className="bg-emerald-500 h-full" style={{ width: `${Math.max(0, 100 - statsData.mora.pctContratosMora)}%` }} />
                        <div className="bg-rose-500 h-full" style={{ width: `${statsData.mora.pctContratosMora}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* Panel 2: Intereses Renovaciones y Cancelaciones */}
                  <div className="bg-(--bg-surface) border border-emerald-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-emerald-100">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                            <Coins size={16} />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-900 uppercase">Intereses Cobrados</h4>
                            <span className="text-[0.68rem] text-slate-500">Solo ganancias por interés</span>
                          </div>
                        </div>
                        <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          {formatCurrency(statsData.intereses.totalInteresesCobrados)}
                        </span>
                      </div>

                      <div className="pt-3 space-y-2.5 text-xs">
                        <div className="p-2.5 bg-blue-50/70 rounded-xl border border-blue-100 flex justify-between items-center">
                          <div>
                            <span className="font-bold text-blue-900 block">Renovaciones ({statsData.intereses.renovadosCount})</span>
                            <span className="text-[0.68rem] text-blue-600">Capital: {formatCurrency(statsData.intereses.capitalRenovaciones)}</span>
                          </div>
                          <div className="text-right">
                            <span className="font-extrabold text-blue-700 text-sm block">+{formatCurrency(statsData.intereses.interesRenovaciones)}</span>
                            <span className="text-[0.68rem] text-blue-500 font-medium">{statsData.intereses.pctInteresRenovacion.toFixed(1)}% del total</span>
                          </div>
                        </div>

                        <div className="p-2.5 bg-emerald-50/70 rounded-xl border border-emerald-100 flex justify-between items-center">
                          <div>
                            <span className="font-bold text-emerald-900 block">Cancelaciones ({statsData.intereses.canceladosCount})</span>
                            <span className="text-[0.68rem] text-emerald-600">Capital: {formatCurrency(statsData.intereses.capitalCancelaciones)}</span>
                          </div>
                          <div className="text-right">
                            <span className="font-extrabold text-emerald-700 text-sm block">+{formatCurrency(statsData.intereses.interesCancelaciones)}</span>
                            <span className="text-[0.68rem] text-emerald-500 font-medium">{statsData.intereses.pctInteresCancelacion.toFixed(1)}% del total</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <div className="flex justify-between text-[0.68rem] text-slate-500 mb-1">
                        <span className="text-blue-600">Renovación: {statsData.intereses.pctInteresRenovacion.toFixed(0)}%</span>
                        <span className="text-emerald-600">Cancelación: {statsData.intereses.pctInteresCancelacion.toFixed(0)}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex">
                        <div className="bg-blue-500 h-full" style={{ width: `${statsData.intereses.pctInteresRenovacion}%` }} />
                        <div className="bg-emerald-500 h-full" style={{ width: `${statsData.intereses.pctInteresCancelacion}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* Panel 3: Rendimiento de Compras */}
                  <div className="bg-(--bg-surface) border border-indigo-200/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-indigo-100">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                            <ShoppingBag size={16} />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-900 uppercase">Métricas de Compras</h4>
                            <span className="text-[0.68rem] text-slate-500">Inversión, reventa y rendimiento</span>
                          </div>
                        </div>
                        <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                          {statsData.compras.roiCompras.toFixed(1)}% ROI
                        </span>
                      </div>

                      <div className="pt-3 space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Total Invertido en Compras:</span>
                          <span className="font-bold text-slate-900 text-sm">
                            {formatCurrency(statsData.compras.totalInvertidoCompras)}
                            <span className="text-slate-400 font-normal text-xs"> ({statsData.compras.totalCompras} art.)</span>
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Ventas Realizadas ({statsData.compras.comprasVendidasCount}):</span>
                          <span className="font-bold text-indigo-700">{formatCurrency(statsData.compras.totalVendidoCompras)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500">Ganancia Neta en Reventas:</span>
                          <span className="font-extrabold text-emerald-600 text-sm">+{formatCurrency(statsData.compras.gananciaBrutaCompras)}</span>
                        </div>
                        <div className="flex justify-between items-center text-[0.7rem] text-slate-500 pt-1 border-t border-slate-100">
                          <span>Mercadería en Vitrina ({statsData.compras.comprasEnStockCount} prendas):</span>
                          <span className="font-semibold text-slate-800">{formatCurrency(statsData.compras.montoEnStockCompras)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Margen de Retorno (ROI):</span>
                      <span className="font-extrabold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                        {statsData.compras.roiCompras.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Export Buttons & Data Table (only for tabular reports, not for estadisticas) */}
              {activeTab !== 'estadisticas' && (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-(--text-muted)">
                      <span className="font-bold text-(--text-primary)">{displayRows.length}</span> {activeTab === 'clientes' ? 'clientes encontrados' : 'registros encontrados'}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleExportExcel}
                        disabled={displayRows.length === 0}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-[0_2px_8px_rgba(5,150,105,0.25)] disabled:opacity-40"
                      >
                        <FileSpreadsheet size={15} /> Excel
                      </button>
                      <button
                        type="button"
                        onClick={handleExportPDF}
                        disabled={displayRows.length === 0}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm bg-rose-600 text-white hover:bg-rose-700 transition-all shadow-[0_2px_8px_rgba(225,29,72,0.2)] disabled:opacity-40"
                      >
                        <Download size={15} /> PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPrintModalOpen(true)}
                        disabled={displayRows.length === 0}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm bg-slate-800 text-white hover:bg-slate-900 transition-all shadow-[0_2px_8px_rgba(15,23,42,0.15)] disabled:opacity-40"
                      >
                        <Printer size={15} /> Imprimir Carta
                      </button>
                    </div>
                  </div>

                  {/* Data Table */}
                  {displayRows.length === 0 ? (
                    <div className="bg-(--bg-surface) border border-(--border-light) rounded-2xl p-14 text-center shadow-[var(--shadow-xs)]">
                      <BarChart3 size={40} className="mx-auto mb-3 text-(--text-muted) opacity-40" />
                      <p className="text-sm font-semibold text-(--text-muted)">Sin registros para los filtros seleccionados.</p>
                    </div>
                  ) : (
                    <div className="bg-(--bg-surface) border border-(--border-light) rounded-2xl overflow-hidden shadow-[var(--shadow-xs)]">
                      <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
                        <table className="w-full text-left text-sm border-collapse">
                          <thead className="sticky top-0 z-10 bg-(--bg-muted)">
                            <tr>
                              {currentColumns.map(col => (
                                <th
                                  key={col.key}
                                  className={thCls}
                                  style={col.align ? { textAlign: col.align } : undefined}
                                  onClick={() => toggleSort(col.key)}
                                >
                                  {col.label}
                                  <SortIcon field={col.key === 'ranking' ? 'rankNum' : col.key} />
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {displayRows.map((r, i) => {
                              const isExpanded = expandedClientIds.has(r.id);
                              return (
                                <React.Fragment key={r.id != null ? `${r.id}-${i}` : i}>
                                  <tr
                                    className={"transition-colors hover:bg-(--bg-muted) " + (i % 2 === 0 ? '' : 'bg-slate-50/40') + (isExpanded ? ' bg-blue-50/20' : '')}
                                  >
                                    {currentColumns.map(col => {
                                      const val = r[col.key];
                                      let formatted = val != null ? val : '-';

                                      if (activeTab === 'clientes' && col.key === 'id') {
                                        formatted = (
                                          <div className="flex items-center gap-1.5 justify-center">
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                setExpandedClientIds(prev => {
                                                  const n = new Set(prev);
                                                  n.has(r.id) ? n.delete(r.id) : n.add(r.id);
                                                  return n;
                                                });
                                              }}
                                              className="p-1 rounded hover:bg-slate-200 text-slate-500 transition-colors cursor-pointer"
                                              title={isExpanded ? 'Ocultar contratos' : 'Ver desglose de contratos'}
                                            >
                                              <ChevronDown
                                                size={14}
                                                className={`transition-transform duration-200 ${isExpanded ? 'rotate-180 text-blue-600' : '-rotate-90'}`}
                                              />
                                            </button>
                                            <span className="font-bold">#{val}</span>
                                          </div>
                                        );
                                      } else if (activeTab === 'clientes' && col.key === 'nombre') {
                                        formatted = (
                                          <div>
                                            <div className="font-bold text-slate-900">{val}</div>
                                            {r.direccion && r.direccion !== '-' && (
                                              <div className="text-[0.68rem] text-slate-400 truncate max-w-xs">{r.direccion}</div>
                                            )}
                                          </div>
                                        );
                                      } else if (activeTab === 'clientes' && col.key === 'totalContratos') {
                                        formatted = (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setExpandedClientIds(prev => {
                                                const n = new Set(prev);
                                                n.has(r.id) ? n.delete(r.id) : n.add(r.id);
                                                return n;
                                              });
                                            }}
                                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                                            title="Clic para ver desglose de contratos"
                                          >
                                            <FileText size={11} />
                                            {val} {val === 1 ? 'contrato' : 'contratos'}
                                          </button>
                                        );
                                      } else if (col.key === 'ranking') {
                                        const isTop1 = r.rankNum === 1 || String(val).includes('#1');
                                        const isTop2 = r.rankNum === 2 || String(val).includes('#2');
                                        const isTop3 = r.rankNum === 3 || String(val).includes('#3');
                                        formatted = (
                                          <span className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full font-black text-xs ${isTop1 ? 'bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs' :
                                              isTop2 ? 'bg-slate-200 text-slate-800 border border-slate-300' :
                                                isTop3 ? 'bg-orange-100 text-orange-900 border border-orange-300' :
                                                  'bg-slate-100 text-slate-600'
                                            }`}>
                                            {val}
                                          </span>
                                        );
                                      } else if (col.key === 'telefono' && val && val !== 'No reg.') {
                                        formatted = (
                                          <a
                                            href={`tel:${val}`}
                                            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-semibold"
                                            title="Llamar al cliente"
                                          >
                                            <Phone size={11} className="opacity-70" />
                                            {val}
                                          </a>
                                        );
                                      } else if (col.date) {
                                        formatted = formatDate(val);
                                      } else if (col.currency) {
                                        formatted = formatCurrency(val);
                                      } else if (col.badge) {
                                        formatted = <StatusBadge status={val} />;
                                      }

                                      return (
                                        <td
                                          key={col.key}
                                          className={`py-3 px-4 border-b border-(--border-light) text-xs ${col.bold ? 'font-bold' : ''
                                            } ${col.align === 'center' ? 'text-center' : ''} ${col.align === 'right' ? 'text-right' : ''
                                            }`}
                                          style={col.color ? { color: col.color } : undefined}
                                        >
                                          {formatted}
                                        </td>
                                      );
                                    })}
                                  </tr>

                                  {/* Sub-row with complete contracts breakdown for this client */}
                                  {activeTab === 'clientes' && isExpanded && (
                                    <tr className="bg-slate-50/90 border-b-2 border-blue-200">
                                      <td colSpan={currentColumns.length} className="p-3 sm:px-6">
                                        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                                          <div className="bg-slate-100/80 px-4 py-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                              <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                                              <span className="text-xs font-bold text-slate-900">
                                                Desglose de Contratos &mdash; {r.nombre} (ID #{r.id})
                                              </span>
                                              <span className="text-[0.7rem] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-semibold border border-blue-200">
                                                {r.totalContratos} registrado{r.totalContratos === 1 ? '' : 's'}
                                              </span>
                                            </div>
                                            <div className="text-[0.7rem] text-slate-500 flex items-center gap-3">
                                              <span>DUI: <strong className="text-slate-700">{r.dui}</strong></span>
                                              <span>Tel: <strong className="text-slate-700">{r.telefono}</strong></span>
                                              <span>Activos: <strong className="text-emerald-700">{r.activos}</strong></span>
                                              <span>Renovados: <strong className="text-blue-700">{r.renovados}</strong></span>
                                              <span>Cancelados: <strong className="text-slate-600">{r.cancelados}</strong></span>
                                            </div>
                                          </div>

                                          {(!r.contratos || r.contratos.length === 0) ? (
                                            <div className="p-5 text-center text-xs text-slate-500 italic bg-white">
                                              Este cliente no posee contratos registrados en el sistema.
                                            </div>
                                          ) : (
                                            <div className="overflow-x-auto max-h-72 overflow-y-auto">
                                              <table className="w-full text-left text-xs border-collapse">
                                                <thead className="sticky top-0 bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-[0.68rem] uppercase tracking-wider">
                                                  <tr>
                                                    <th className="py-2 px-3 text-center"># Contrato</th>
                                                    <th className="py-2 px-3 text-center">Expedición</th>
                                                    <th className="py-2 px-3 text-center">Vencimiento</th>
                                                    <th className="py-2 px-3">Prenda / Garantía</th>
                                                    <th className="py-2 px-3 text-right">Prestado</th>
                                                    <th className="py-2 px-3 text-right">A Cobrar</th>
                                                    <th className="py-2 px-3 text-right">Interés</th>
                                                    <th className="py-2 px-3 text-center">Estado</th>
                                                    <th className="py-2 px-3">Empleado</th>
                                                  </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                  {r.contratos.map(c => (
                                                    <tr key={c.idContrato} className="hover:bg-blue-50/30 transition-colors">
                                                      <td className="py-2 px-3 text-center font-bold text-slate-900">
                                                        #{c.idContrato}
                                                        {c.numeroOriginal && c.numeroOriginal !== c.idContrato && (
                                                          <span className="block text-[0.65rem] text-slate-400 font-normal">Orig: #{c.numeroOriginal}</span>
                                                        )}
                                                      </td>
                                                      <td className="py-2 px-3 text-center text-slate-600">{formatDate(c.fechaExpedicion)}</td>
                                                      <td className="py-2 px-3 text-center text-slate-600">{formatDate(c.fechaVencimiento)}</td>
                                                      <td className="py-2 px-3 text-slate-800 font-medium max-w-xs truncate" title={c.descripcionPrenda}>
                                                        {c.descripcionPrenda}
                                                      </td>
                                                      <td className="py-2 px-3 text-right font-semibold text-emerald-700">{formatCurrency(c.cantidadPrestada)}</td>
                                                      <td className="py-2 px-3 text-right font-semibold text-blue-700">{formatCurrency(c.cantidadPagar)}</td>
                                                      <td className="py-2 px-3 text-right text-slate-600 font-medium">+{formatCurrency(c.interes)}</td>
                                                      <td className="py-2 px-3 text-center">
                                                        <StatusBadge status={c.estado} />
                                                      </td>
                                                      <td className="py-2 px-3 text-slate-600 text-[0.7rem] truncate max-w-[120px]">
                                                        {c.nombreEmpleado || '-'}
                                                      </td>
                                                    </tr>
                                                  ))}
                                                </tbody>
                                              </table>
                                            </div>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Loading state for real-time estadisticas, clientes_vip, clientes & vencimientos */}
          {isLoading && (activeTab === 'estadisticas' || activeTab === 'clientes_vip' || activeTab === 'clientes' || activeTab === 'vencimientos') && rows === null && (
            <div className="bg-(--bg-surface) border border-(--border-light) rounded-2xl p-14 text-center shadow-[var(--shadow-xs)]">
              <RefreshCw size={36} className="animate-spin text-blue-500 mx-auto mb-3" />
              <h3 className="text-base font-bold text-(--text-primary) mb-1">
                {activeTab === 'clientes_vip'
                  ? 'Calculando Ranking VIP y Ganancias'
                  : activeTab === 'clientes'
                    ? 'Cargando Clientes y Desglose de Contratos'
                    : activeTab === 'vencimientos'
                      ? 'Cargando Próximos Vencimientos'
                      : 'Calculando Estadísticas'}
              </h3>
              <p className="text-sm text-(--text-muted)">
                {activeTab === 'clientes_vip'
                  ? 'Analizando historial de contratos, intereses y mejores clientes para regalos...'
                  : activeTab === 'clientes'
                    ? 'Consolidando historial de clientes y vinculando todos sus contratos...'
                    : activeTab === 'vencimientos'
                      ? 'Revisando fechas de vencimiento de contratos activos...'
                      : 'Analizando mora, intereses de renovaciones/cancelaciones y compras...'}
              </p>
            </div>
          )}

          {/* Empty State when no report has been generated yet (manual reports only) */}
          {rows === null && !isLoading && activeTab !== 'estadisticas' && activeTab !== 'clientes_vip' && activeTab !== 'clientes' && activeTab !== 'vencimientos' && (
            <div className="bg-(--bg-surface) border border-(--border-light) rounded-2xl p-14 text-center shadow-[var(--shadow-xs)]">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <activeReportMeta.icon size={30} />
              </div>
              <h3 className="text-base font-bold text-(--text-primary) mb-1">
                {activeReportMeta.title}
              </h3>
              <p className="text-sm text-(--text-muted) max-w-md mx-auto mb-4">
                Ajusta los filtros arriba y haz clic en <strong>Generar Reporte</strong> para visualizar la información y exportarla a Excel, PDF o Impresión Carta.
              </p>
            </div>
          )}
        </main>
      </div>

      {/* Print Configuration Modal with live Carta preview (not available for estadisticas) */}
      <PrintReportModal
        isOpen={isPrintModalOpen && activeTab !== 'estadisticas'}
        onClose={() => setIsPrintModalOpen(false)}
        activeTab={activeTab}
        startDate={startDate}
        endDate={endDate}
        rows={displayRows}
        stats={stats}
      />

      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'success' })} />
    </div>
  );
};

export default ReportsPage;
