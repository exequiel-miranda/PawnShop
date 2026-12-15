import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { contractService } from '../services/contractService';
import { clientService } from '../services/clientService';
import { purchaseService } from '../services/purchaseService';
import { formatDate } from '../utils/formatDate';
import { formatCurrency } from '../utils/formatCurrency';
import {
  FileText, Users, ShoppingBag, ArrowRight,
  ChevronLeft, ChevronRight, CheckCircle2, AlertCircle,
  Calendar
} from 'lucide-react';

const cardHover = { type: "spring", damping: 10, stiffness: 100 };

const StatCard = ({ label, value, color, link, linkLabel, note }) => (
  <motion.div whileHover={{ y: -3 }} transition={cardHover} className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-xl) p-4 flex flex-col justify-between gap-1 shadow-(--shadow-xs) transition-shadow duration-200 relative overflow-hidden hover:shadow-(--shadow-md) h-full">
    <div>
      <div className="text-[0.68rem] font-bold text-(--text-muted) uppercase tracking-[0.05em]">{label}</div>
      <div className="text-[1.65rem] font-extrabold [font-family:var(--font-heading)] text-(--text-primary) tracking-[-0.03em] leading-none mt-1.5" style={{ color }}>{value}</div>
      {note && <div className="text-[0.68rem] text-(--text-muted) mt-1 leading-tight">{note}</div>}
    </div>
    {link && (
      <Link to={link} className="text-[0.75rem] font-semibold text-(--accent) cursor-pointer mt-auto flex items-center gap-1 transition-[gap] duration-150 hover:gap-[0.35rem] pt-1.5">
        {linkLabel} <ArrowRight size={12} />
      </Link>
    )}
  </motion.div>
);

const ContractsStatCard = ({ activeContracts, moraContracts, onClickActive, onClickMora, link, linkLabel }) => (
  <motion.div
    whileHover={{ y: -3 }}
    transition={cardHover}
    className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-xl) p-4 flex flex-col justify-between shadow-(--shadow-xs) transition-shadow duration-200 relative overflow-hidden hover:shadow-(--shadow-md) h-full"
  >
    <div>
      <div className="flex items-center justify-between">
        <div className="text-[0.68rem] font-bold text-(--text-muted) uppercase tracking-[0.05em]">
          Contratos
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-2">
        {/* Contratos Activos */}
        <div
          onClick={onClickActive}
          className="bg-[#ecfdf5] border border-[#a7f3d0]/70 rounded-lg p-2.5 flex flex-col justify-between cursor-pointer transition hover:border-[#34d399] hover:shadow-xs"
          title="Ver contratos activos al día"
        >
          <div className="flex items-center gap-1.5 text-[0.65rem] font-bold text-[#065f46] uppercase tracking-[0.02em]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#059669] shrink-0" />
            <span className="truncate">Activos</span>
          </div>
          <div className="text-[1.4rem] font-extrabold [font-family:var(--font-heading)] text-[#047857] tracking-[-0.03em] leading-none mt-1">
            {activeContracts}
          </div>
          <div className="text-[0.65rem] text-[#065f46]/80 font-medium mt-1 truncate">
            Al día
          </div>
        </div>

        {/* Contratos en Mora */}
        <div
          onClick={onClickMora}
          className="bg-[#fff1f2] border border-[#fecdd3]/70 rounded-xl p-2.5 flex flex-col justify-between cursor-pointer transition hover:border-[#fb7185] hover:shadow-xs"
          title="Clic para ver contratos en estado de Mora"
        >
          <div className="flex items-center gap-1.5 text-[0.65rem] font-bold text-[#9f1239] uppercase tracking-[0.02em]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#e11d48] shrink-0" />
            <span className="truncate">En Mora</span>
          </div>
          <div className="text-[1.4rem] font-extrabold [font-family:var(--font-heading)] text-[#be123c] tracking-[-0.03em] leading-none mt-1">
            {moraContracts}
          </div>
          <div className="text-[0.65rem] text-[#be123c]/80 font-medium mt-1 truncate flex items-center gap-1">
            Ver en mora <ArrowRight size={10} />
          </div>
        </div>
      </div>
    </div>

    {link && (
      <Link
        to={link}
        className="text-[0.75rem] font-semibold text-(--accent) cursor-pointer mt-auto flex items-center gap-1 transition-[gap] duration-150 hover:gap-[0.35rem] pt-2"
      >
        {linkLabel} <ArrowRight size={12} />
      </Link>
    )}
  </motion.div>
);

const ClientsStatCard = ({ totalClients, activeClients, lateClients, link, linkLabel }) => (
  <motion.div
    whileHover={{ y: -3 }}
    transition={cardHover}
    className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-xl) p-4 flex flex-col justify-between shadow-(--shadow-xs) transition-shadow duration-200 relative overflow-hidden hover:shadow-(--shadow-md) h-full"
  >
    <div>
      <div className="flex items-center justify-between">
        <div className="text-[0.68rem] font-bold text-(--text-muted) uppercase tracking-[0.05em]">
          Clientes
        </div>
        <span
          className="text-[0.65rem] font-bold px-1.5 py-0.5 rounded-full bg-(--bg-muted) text-(--text-secondary) border border-(--border)"
          title="Total de clientes registrados en el directorio"
        >
          {totalClients} en total
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-2">
        {/* Clientes Activos */}
        <div
          className="bg-[#ecfdf5] border border-[#a7f3d0]/70 rounded-lg p-2.5 flex flex-col justify-between"
          title="Clientes con contratos activos al día"
        >
          <div className="flex items-center gap-1.5 text-[0.65rem] font-bold text-[#065f46] uppercase tracking-[0.02em]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#059669] shrink-0" />
            <span className="truncate">Activos</span>
          </div>
          <div className="text-[1.4rem] font-extrabold [font-family:var(--font-heading)] text-[#047857] tracking-[-0.03em] leading-none mt-1">
            {activeClients}
          </div>
          <div className="text-[0.65rem] text-[#065f46]/80 font-medium mt-1 truncate">
            Al día
          </div>
        </div>

        {/* Activos con Retraso */}
        <div
          className="bg-[#fff1f2] border border-[#fecdd3]/70 rounded-xl p-2.5 flex flex-col justify-between"
          title="Clientes con contratos activos con retraso o mora"
        >
          <div className="flex items-center gap-1.5 text-[0.65rem] font-bold text-[#9f1239] uppercase tracking-[0.02em]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#e11d48] shrink-0" />
            <span className="truncate">Con Retraso</span>
          </div>
          <div className="text-[1.4rem] font-extrabold [font-family:var(--font-heading)] text-[#be123c] tracking-[-0.03em] leading-none mt-1">
            {lateClients}
          </div>
          <div className="text-[0.65rem] text-[#be123c]/80 font-medium mt-1 truncate">
            Activos con mora
          </div>
        </div>
      </div>
    </div>

    {link && (
      <Link
        to={link}
        className="text-[0.75rem] font-semibold text-(--accent) cursor-pointer mt-auto flex items-center gap-1 transition-[gap] duration-150 hover:gap-[0.35rem] pt-2"
      >
        {linkLabel} <ArrowRight size={12} />
      </Link>
    )}
  </motion.div>
);

// ── Pure SVG Donut Chart ─────────────────────────────────────────────────────
const SvgDonutChart = ({ data, colors }) => {
  const [hovered, setHovered] = useState(null);
  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-(--text-muted) text-sm">
        Sin datos disponibles aún
      </div>
    );
  }

  const total = data.reduce((s, d) => s + d.value, 0);
  const cx = 100, cy = 100, R = 72, r = 48;

  let cumulative = 0;
  const slices = data.map((d, i) => {
    const startAngle = (cumulative / total) * 2 * Math.PI - Math.PI / 2;
    cumulative += d.value;
    const endAngle = (cumulative / total) * 2 * Math.PI - Math.PI / 2;
    const gap = 0.04;
    const x1 = cx + R * Math.cos(startAngle + gap);
    const y1 = cy + R * Math.sin(startAngle + gap);
    const x2 = cx + R * Math.cos(endAngle - gap);
    const y2 = cy + R * Math.sin(endAngle - gap);
    const ix1 = cx + r * Math.cos(startAngle + gap);
    const iy1 = cy + r * Math.sin(startAngle + gap);
    const ix2 = cx + r * Math.cos(endAngle - gap);
    const iy2 = cy + r * Math.sin(endAngle - gap);
    const large = endAngle - startAngle > Math.PI ? 1 : 0;
    const path = `M ${x1} ${y1} A ${R} ${R} 0 ${large} 1 ${x2} ${y2} L ${ix2} ${iy2} A ${r} ${r} 0 ${large} 0 ${ix1} ${iy1} Z`;
    return { ...d, path, color: colors[d.name] || '#94a3b8', i };
  });

  const hov = hovered !== null ? slices[hovered] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5 h-full justify-center w-full">
      <svg viewBox="0 0 200 200" className="w-[180px] h-[180px] shrink-0">
        {slices.map((s, i) => (
          <path
            key={i} d={s.path} fill={s.color}
            opacity={hovered === null || hovered === i ? 1 : 0.45}
            style={{ cursor: 'pointer', transition: 'opacity 0.15s' }}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
            transform={hovered === i ? `translate(${Math.cos((slices[i].startAngle + slices[i].endAngle) / 2) * 4}, ${Math.sin((slices[i].startAngle + slices[i].endAngle) / 2) * 4})` : ''}
          />
        ))}
        {hov ? (
          <>
            <text x={cx} y={cy - 8} textAnchor="middle" fontSize="18" fontWeight="800" fill="#0f172a">{hov.value}</text>
            <text x={cx} y={cy + 10} textAnchor="middle" fontSize="9" fill="#64748b">{hov.name}</text>
          </>
        ) : (
          <>
            <text x={cx} y={cy - 8} textAnchor="middle" fontSize="22" fontWeight="800" fill="#0f172a">{total}</text>
            <text x={cx} y={cy + 10} textAnchor="middle" fontSize="9" fill="#64748b">contratos</text>
          </>
        )}
      </svg>

      {/* Legend */}
      <div className="flex flex-col gap-2 w-full max-w-[200px]">
        {slices.map((s, i) => (
          <div
            key={i}
            className="flex items-center justify-between text-[0.8rem] cursor-default"
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
          >
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
              <span className="text-(--text-secondary) font-medium">{s.name}</span>
            </div>
            <span className="font-extrabold text-(--text-primary)">{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Activity Calendar ────────────────────────────────────────────────────────
const ActivityCalendar = ({ contracts }) => {
  const [currentDate, setCurrentDate] = useState(new Date());

  // generate days of the month
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 is Sunday
  
  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };
  
  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // Group contracts by date
  const contractCounts = {};
  contracts.forEach(c => {
    if (!c.fechaExpedicion) return;
    const d = new Date(c.fechaExpedicion.replace(' ', 'T'));
    if (d.getFullYear() === year && d.getMonth() === month) {
      const day = d.getDate();
      contractCounts[day] = (contractCounts[day] || 0) + 1;
    }
  });

  // Calculate intensity colors based on contract volume
  const getColor = (count) => {
    if (!count || count === 0) return 'bg-white border border-gray-200 shadow-sm'; 
    if (count === 1) return 'bg-emerald-100 border border-emerald-200 text-emerald-800';
    if (count <= 3) return 'bg-emerald-300 border border-emerald-400 text-emerald-900 shadow-sm';
    if (count <= 6) return 'bg-emerald-500 border border-emerald-600 text-white shadow-sm';
    if (count <= 10) return 'bg-emerald-700 border border-emerald-800 text-white shadow-sm';
    return 'bg-emerald-900 border border-emerald-950 text-white shadow-sm';
  };

  const monthNames = ['Enero', 'Febrero', 'Marzos', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  
  const blanks = Array.from({ length: firstDayOfMonth }, (_, i) => i);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-8 shadow-(--shadow-xs) transition-shadow duration-200 hover:shadow-(--shadow-md) h-full flex flex-col">
       <div className="flex justify-between items-center mb-6">
         <div>
           <h2 className="text-base font-extrabold text-gray-900">Calendario de Actividad</h2>
           <p className="text-sm text-gray-500 mt-1">Días con mayor generación de contratos</p>
         </div>
         <div className="flex items-center gap-4 bg-gray-50 rounded-full px-2 py-1 border border-gray-200">
           <button onClick={handlePrevMonth} className="w-8 h-8 flex items-center justify-center hover:bg-white hover:shadow-sm rounded-full cursor-pointer border-none bg-transparent transition-all">
             <ChevronLeft size={18} className="text-gray-600" />
           </button>
           <span className="font-bold text-gray-800 min-w-[130px] text-center text-sm">
             {monthNames[month]} {year}
           </span>
           <button onClick={handleNextMonth} className="w-8 h-8 flex items-center justify-center hover:bg-white hover:shadow-sm rounded-full cursor-pointer border-none bg-transparent transition-all">
             <ChevronRight size={18} className="text-gray-600" />
           </button>
         </div>
       </div>

       <div className="grid grid-cols-7 gap-3 mt-auto mb-auto">
         {dayNames.map(d => (
           <div key={d} className="text-center text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">{d}</div>
         ))}
         {blanks.map(b => (
           <div key={`b-${b}`} className="aspect-square bg-transparent"></div>
         ))}
         {days.map(day => {
           const count = contractCounts[day] || 0;
           return (
             <motion.div 
               whileHover={{ scale: 1.05 }}
               key={day} 
               className={`aspect-square rounded-xl flex flex-col items-center justify-center relative group cursor-default transition-colors ${getColor(count)}`}
             >
               <span className="text-[1.1rem] font-bold">{day}</span>
               
               {/* Tooltip */}
               <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-gray-900 text-white text-xs font-medium rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity z-10 shadow-lg">
                 {count} {count === 1 ? 'contrato' : 'contratos'}
                 <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
               </div>
             </motion.div>
           );
         })}
       </div>
    </div>
  )
}


// ── Timeline date helpers & GroupedTimeline ──────────────────────────────────
const MONTHS_ES = ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
const DAYS_ES   = ['DOM','LUN','MAR','MIÉ','JUE','VIE','SÁB'];

const getContractDateKey = (dateStr) => {
  if (!dateStr) return 'unknown';
  const raw = String(dateStr).trim();
  const datePart = raw.split(/[ T]/)[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    return datePart;
  }
  const d = new Date(raw.replace(' ', 'T'));
  if (isNaN(d.getTime())) return 'unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseDateKey = (dateKey) => {
  if (!dateKey || dateKey === 'unknown') return null;
  const parts = dateKey.split('-');
  if (parts.length < 3) return null;
  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const d = new Date(year, monthIdx, day);
  return {
    day,
    month: MONTHS_ES[monthIdx] || '',
    year,
    dow: DAYS_ES[d.getDay()] || '',
    fullDateStr: `${day} de ${MONTHS_ES[monthIdx]} ${year}`
  };
};

const GroupedTimeline = ({ groups, statusColors, navigate, maxHeight = '640px' }) => {
  if (!groups || groups.length === 0) {
    return (
      <div className="text-center py-10 px-4 text-(--text-muted)">
        <p className="text-sm">No hay contratos registrados recientemente.</p>
      </div>
    );
  }

  return (
    <div
      className="overflow-y-auto pr-2 flex flex-col space-y-5"
      style={{ maxHeight }}
    >
      {groups.map((group, groupIdx) => {
        const isLastGroup = groupIdx === groups.length - 1;
        return (
          <div key={group.dateKey} className="flex gap-4 items-start group/date relative">
            {/* Left: Single Date Circle for all contracts on this date + connecting line */}
            <div className="flex flex-col items-center shrink-0 pt-0.5" style={{ width: '64px' }}>
              <div
                className="w-16 h-16 rounded-full bg-white border-2 border-slate-200 shadow-xs flex flex-col items-center justify-center shrink-0 group-hover/date:border-(--accent) group-hover/date:shadow-sm transition-all duration-200 select-none"
                title={group.dateInfo?.fullDateStr || 'Fecha'}
              >
                {group.dateInfo ? (
                  <>
                    <span className="text-[1.4rem] font-black text-[#0f172a] leading-none tracking-tight">
                      {String(group.dateInfo.day).padStart(2, '0')}
                    </span>
                    <span className="text-[0.66rem] font-extrabold text-slate-600 leading-none mt-1 tracking-wider uppercase">
                      {group.dateInfo.month}
                    </span>
                    <span className="text-[0.54rem] font-black text-amber-600 leading-none mt-0.5 tracking-widest uppercase">
                      {group.dateInfo.dow}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-slate-400 font-medium">N/A</span>
                )}
              </div>

              {/* Vertical connector line leading to next date */}
              {!isLastGroup && (
                <div
                  className="w-0.5 flex-1 bg-slate-200 my-1"
                  style={{ minHeight: '36px' }}
                />
              )}
            </div>

            {/* Right: Contracts for this date (in the same row / aligned next to the bubble) */}
            <div className="flex-1 min-w-0 flex flex-col gap-2.5">
              {group.contracts.map((c) => {
                const sc = statusColors[c.estado] || { bg: '#f1f5f9', color: '#475569' };
                return (
                  <div
                    key={c.idContrato}
                    onClick={() => navigate('/contratos', { state: { selectedContractId: c.idContrato } })}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate('/contratos', { state: { selectedContractId: c.idContrato } });
                      }
                    }}
                    title={`Click para abrir Contrato ${c.idContrato} en la tabla de contratos`}
                    className="group/card bg-(--bg-muted) hover:bg-(--bg-hover) border border-(--border-light) hover:border-(--accent) rounded-(--r-xl) px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-all duration-150 shadow-(--shadow-xs) hover:shadow-(--shadow-sm) relative overflow-hidden"
                  >
                    {/* Status color left stripe */}
                    <div
                      className="absolute left-0 top-0 bottom-0 w-1"
                      style={{ backgroundColor: sc.color }}
                    />

                    <div className="min-w-0 flex-1 pl-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-[0.88rem] text-(--text-primary) group-hover/card:text-(--accent) transition-colors truncate">
                          {c.nombreCliente}
                        </span>
                        <span className="text-[0.66rem] font-bold text-(--text-muted) px-1.5 py-0.5 rounded bg-(--bg-surface) border border-(--border-light) shrink-0">
                          {c.idContrato}
                        </span>
                        {c.idOriginal && (
                          <span className="text-[0.62rem] font-medium text-(--text-muted) px-1.5 py-0.5 rounded bg-(--bg-surface) border border-(--border-light) shrink-0">
                            Renueva {c.idOriginal}
                          </span>
                        )}
                      </div>
                      <div className="text-[0.74rem] text-(--text-secondary) mt-1 truncate">
                        {c.prenda || 'Sin descripción'}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="font-extrabold text-(--accent) text-[1.05rem] leading-none">
                          {formatCurrency(c.cantidadPrestada)}
                        </div>
                        <div className="mt-1">
                          <span
                            className="text-[0.62rem] font-bold px-2 py-0.5 rounded-full inline-block"
                            style={{ background: sc.bg, color: sc.color }}
                          >
                            {c.estado}
                          </span>
                        </div>
                      </div>
                      <div className="w-7 h-7 rounded-full bg-(--bg-surface) border border-(--border-light) group-hover/card:border-(--accent) group-hover/card:bg-(--accent-light) flex items-center justify-center text-(--text-muted) group-hover/card:text-(--accent) transition-all">
                        <ArrowRight size={13} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────────────────────
export const DashboardPage = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    activeContracts: 0,
    moraContracts: 0,
    lateContracts: 0,
    totalInvestment: 0,
    totalClients: 0,
    activeClients: 0,
    lateClients: 0,
    totalPurchases: 0,
    totalPurchasesAmount: 0,
  });
  
  const [contractsList, setContractsList] = useState([]);
  const [recentContracts, setRecentContracts] = useState([]);
  const [pieData, setPieData] = useState([]);
  const [showCalendar, setShowCalendar] = useState(false);

  const statusColors = {
    'Activo':             { bg: '#ecfdf5', color: '#047857' },
    'Activo con Retraso': { bg: '#fffbeb', color: '#b45309' },
    'Mora':               { bg: '#fff1f2', color: '#be123c' },
    'Cancelado':          { bg: '#f1f5f9', color: '#475569' },
    'Renovado':           { bg: '#eff6ff', color: '#1d4ed8' },
  };
  const donutColors = Object.fromEntries(
    Object.entries(statusColors).map(([k, v]) => [k, v.color])
  );

  useEffect(() => {
    const load = async () => {
      const [contracts, clients, purchases] = await Promise.all([
        contractService.getAll(),
        clientService.getAll(),
        purchaseService.getAll(),
      ]);

      const active = contracts.filter((c) => c.estado === 'Activo');
      const mora   = contracts.filter((c) => c.estado === 'Mora');
      const late   = contracts.filter((c) => ['Activo con Retraso', 'Mora'].includes(c.estado));
      const investment = contractService.calculateTotalInvestment(contracts);

      const lateClientIds = new Set(
        late
          .map((c) => (c.idCliente !== undefined && c.idCliente !== null ? String(c.idCliente) : null))
          .filter(Boolean)
      );

      const activeClientIds = new Set(
        active
          .map((c) => (c.idCliente !== undefined && c.idCliente !== null ? String(c.idCliente) : null))
          .filter(Boolean)
      );

      const purchasesList = Array.isArray(purchases) ? purchases : [];
      const purchasesAmount = purchasesList.reduce(
        (sum, p) => sum + (parseFloat(p.precio) || 0),
        0
      );

      setStats({
        activeContracts: active.length,
        moraContracts: mora.length,
        lateContracts: late.length,
        totalInvestment: investment,
        totalClients: clients.length,
        activeClients: activeClientIds.size,
        lateClients: lateClientIds.size,
        totalPurchases: purchasesList.length,
        totalPurchasesAmount: purchasesAmount,
      });

      setContractsList(contracts);

      // Sort contracts descending by contract number (and date) and show 25 recent ones
      const sorted = [...contracts].sort((a, b) => {
        const idDiff = (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0);
        if (idDiff !== 0) return idDiff;
        const timeA = a.fechaExpedicion ? new Date(String(a.fechaExpedicion).replace(' ', 'T')).getTime() : 0;
        const timeB = b.fechaExpedicion ? new Date(String(b.fechaExpedicion).replace(' ', 'T')).getTime() : 0;
        return timeB - timeA;
      });
      setRecentContracts(sorted.slice(0, 25));

      // Pie data: grouped by status
      const statusCounts = {};
      contracts.forEach(c => {
        const s = c.estado || 'Desconocido';
        statusCounts[s] = (statusCounts[s] || 0) + 1;
      });
      setPieData(Object.keys(statusCounts).map(key => ({ name: key, value: statusCounts[key] })));
    };
    load();
  }, []);

  // Group contracts by date for the timeline
  const groupedContracts = useMemo(() => {
    const groups = [];
    const map = new Map();

    recentContracts.forEach((c) => {
      const key = getContractDateKey(c.fechaExpedicion);
      if (!map.has(key)) {
        const g = {
          dateKey: key,
          dateInfo: parseDateKey(key),
          contracts: []
        };
        map.set(key, g);
        groups.push(g);
      }
      map.get(key).contracts.push(c);
    });

    return groups;
  }, [recentContracts]);

  return (
    <div>
      {/* Greeting */}
      <div className="mb-8">
        <h1 className="text-[1.65rem] font-extrabold text-[#0f172a] tracking-[-0.03em]">
          Resumen General
        </h1>
        <p className="text-sm text-(--text-muted) mt-1">
          Visión global del estado operativo e inversión activa de la tienda
        </p>
      </div>

      {/* Top Section: Compact 2x2 Grid + Donut Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_370px] gap-4 mb-6">
        
        {/* Left: 2x2 Grid for StatCards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <StatCard
            label="Inversión Activa"
            value={formatCurrency(stats.totalInvestment)}
            color="#d97706"
            note="Monto total prestado en curso"
          />
          <ContractsStatCard
            activeContracts={stats.activeContracts}
            moraContracts={stats.moraContracts}
            onClickActive={() => navigate('/contratos', { state: { statusFilter: 'Activo' } })}
            onClickMora={() => navigate('/contratos', { state: { statusFilter: 'Mora' } })}
            link="/contratos"
            linkLabel="Ver contratos al día"
          />
          <StatCard
            label="Compras Directas"
            value={stats.totalPurchases}
            color="#7c3aed"
            link="/compras"
            linkLabel="Ver compras directas"
            note={`${formatCurrency(stats.totalPurchasesAmount)} total invertido`}
          />
          <ClientsStatCard
            totalClients={stats.totalClients}
            activeClients={stats.activeClients}
            lateClients={stats.lateClients}
            link="/clientes"
            linkLabel="Ver directorio"
          />
        </div>

        {/* Right: Donut Chart with prominence */}
        <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-xl) p-4.5 shadow-(--shadow-xs) flex flex-col justify-between">
          <h2 className="text-[0.95rem] font-extrabold mb-2 self-start">Estado de Contratos</h2>
          <div className="flex-1 w-full flex items-center justify-center">
            <SvgDonutChart data={pieData} colors={donutColors} />
          </div>
        </div>

      </div>

      {/* Main Content Layout (Recent Contracts & Optional Calendar) */}
      <div>
        {showCalendar ? (
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_420px] gap-6 items-start">
            {/* Activity Calendar */}
            <div className="w-full">
              <ActivityCalendar contracts={contractsList} />
            </div>

            {/* Recent Contracts (when calendar is active) */}
            <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-5 shadow-(--shadow-xs) flex flex-col">
              <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-bold">Últimos Registros</h2>
                  <p className="text-xs text-(--text-muted) mt-0.5">Contratos recientes ordenados por fecha</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCalendar(false)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-(--accent) bg-(--accent-light) text-(--accent) py-[0.35rem] px-3 text-xs font-semibold cursor-pointer transition-colors hover:bg-(--accent) hover:text-white"
                  >
                    <Calendar size={13} />
                    Ocultar Calendario
                  </button>
                  <Link to="/contratos" className="inline-flex items-center justify-center gap-[0.35rem] rounded-full border border-(--border) cursor-pointer font-semibold py-[0.35rem] px-3 text-xs bg-(--bg-surface) text-(--text-secondary) shadow-(--shadow-xs) hover:bg-(--bg-hover)">
                    Ver todos <ArrowRight size={12} />
                  </Link>
                </div>
              </div>

              {/* Grouped Timeline */}
              <GroupedTimeline
                groups={groupedContracts}
                statusColors={statusColors}
                navigate={navigate}
                maxHeight="580px"
              />
            </div>
          </div>
        ) : (
          /* Full Width Recent Contracts (giving maximum space to últimos registros) */
          <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-6 shadow-(--shadow-xs)">
            <div className="flex justify-between items-center mb-5 flex-wrap gap-3">
              <div>
                <h2 className="text-[1.1rem] font-bold text-(--text-primary)">Últimos Registros</h2>
                <p className="text-xs text-(--text-muted) mt-0.5">Línea de tiempo detallada de contratos recientes</p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCalendar(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-(--border) bg-(--bg-muted) text-(--text-secondary) py-[0.45rem] px-4 text-xs font-semibold cursor-pointer shadow-(--shadow-xs) transition-all hover:border-(--accent) hover:text-(--accent) hover:bg-(--accent-light)"
                >
                  <Calendar size={14} className="text-(--accent)" />
                  Activar Calendario de Actividad
                </button>
                <Link to="/contratos" className="inline-flex items-center justify-center gap-[0.4rem] rounded-full border border-(--border) cursor-pointer font-semibold py-[0.45rem] px-4 text-xs bg-(--bg-surface) text-(--text-secondary) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1]">
                  Ver todos los contratos <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            {/* Single column timeline with plenty of room downwards */}
            <div className="max-w-4xl mx-auto w-full">
              <GroupedTimeline
                groups={groupedContracts}
                statusColors={statusColors}
                navigate={navigate}
                maxHeight="780px"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
