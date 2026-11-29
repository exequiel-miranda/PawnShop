import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useLocation } from 'react-router-dom';
import { authService } from '../../services/authService';

const routeLabels = {
  '/':               'Inicio',
  '/contratos':      'Contratos',
  '/compras':        'Compras Directas',
  '/clientes':       'Clientes',
  '/empleados':      'Empleados',
  '/configuraciones':'Configuración',
};

export const Navbar = () => {
  const [time, setTime] = useState(new Date());
  const currentUser = authService.getCurrentUser();
  const location = useLocation();

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const formattedTime = time.toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit', hour12: true });
  const formattedDate = time.toLocaleDateString('es-SV', { weekday: 'long', month: 'long', day: 'numeric' });

  const currentLabel = routeLabels[location.pathname]
    || (location.pathname.includes('/clientes/') ? 'Expediente de Cliente' : 'PawnShop');

  const initials = currentUser?.alias?.charAt(0)?.toUpperCase() || 'U';

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", damping: 12, stiffness: 100 }}
      className="relative mt-5 rounded-2xl bg-(--bg-sidebar) border border-(--border-light) py-[0.9rem] px-10 flex items-center justify-between gap-4 w-full shadow-(--shadow-xs)"
    >
      {/* Left: date/time pill */}
      <div className="bg-(--bg-muted) border border-(--border-light) rounded-(--r-full) py-[0.35rem] px-[0.85rem] text-[0.78rem] text-(--text-secondary) font-medium flex items-center gap-2">
        <span className="capitalize">{formattedDate}</span>
        <span className="text-(--text-dim)">·</span>
        <span className="font-mono font-bold text-(--text-primary)">{formattedTime}</span>
      </div>

      {/* Right: user */}
      <div className="flex items-center gap-[0.6rem]">
        {/* User avatar */}
        {currentUser && (
          <div className="flex items-center gap-2">
            <div className="w-8.5 h-8.5 rounded-full bg-(--accent-light) text-(--accent) flex items-center justify-center text-xs font-bold border-2 border-(--accent-border)">
              {initials}
            </div>
            <div className="text-left leading-tight">
              <div className="text-[0.82rem] font-bold text-(--text-primary)">
                {currentUser.nombreEmpleado?.split(' ')[0]}
              </div>
              <div className="text-[0.7rem] text-(--text-muted) font-medium">
                {currentUser.alias}
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.header>
  );
};
