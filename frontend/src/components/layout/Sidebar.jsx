import { NavLink, useNavigate } from "react-router-dom";
import { authService } from "../../services/authService";
import { LogoutModal } from "../modals/LogoutModal";
import { motion, AnimatePresence, hover, color } from "motion/react";
import logoImg from "../../assets/logo3.png";

import { useState } from "react";

const iconSpring = { type: "spring", damping: 10, stiffness: 100 };
const drawIn = {
  initial: { pathLength: 0 },
  animate: { pathLength: 1 },
  transition: iconSpring,
};

const navItems = [
  {
    to: "/",
    label: "Inicio",
    end: true,
    icon: (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lucide lucide-layout-dashboard"
      >
        <motion.rect {...drawIn} width="7" height="9" x="3" y="3" rx="1" />
        <motion.rect {...drawIn} width="7" height="5" x="14" y="3" rx="1" />
        <motion.rect {...drawIn} width="7" height="9" x="14" y="12" rx="1" />
        <motion.rect {...drawIn} width="7" height="5" x="3" y="16" rx="1" />
      </motion.svg>
    ),
  },
  {
    to: "/contratos",
    label: "Contratos",
    icon: (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lucide lucide-file-text"
      >
        <motion.path
          {...drawIn}
          d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"
        />
        <motion.path {...drawIn} d="M14 2v4a2 2 0 0 0 2 2h4" />
        <motion.path {...drawIn} d="M10 9H8" />
        <motion.path {...drawIn} d="M16 13H8" />
        <motion.path {...drawIn} d="M16 17H8" />
      </motion.svg>
    ),
  },
  {
    to: "/compras",
    label: "Compras",
    icon: (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lucide lucide-shopping-bag"
      >
        <motion.path
          {...drawIn}
          d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"
        />
        <motion.path {...drawIn} d="M3 6h18" />
        <motion.path {...drawIn} d="M16 10a4 4 0 0 1-8 0" />
      </motion.svg>
    ),
  },
  {
    to: "/prendas",
    label: "Reservas",
    icon: (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lucide lucide-tag"
      >
        <motion.path
          {...drawIn}
          d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"
        />
        <motion.circle {...drawIn} cx="7.5" cy="7.5" r=".5" fill="currentColor" />
      </motion.svg>
    ),
  },
  {
    to: "/inventario",
    label: "Inventario",
    icon: (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lucide lucide-package"
      >
        <motion.path {...drawIn} d="M16.5 9.4 7.55 4.24" />
        <motion.path
          {...drawIn}
          d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
        />
        <motion.polyline {...drawIn} points="3.29 7 12 12 20.71 7" />
        <motion.line {...drawIn} x1="12" x2="12" y1="22" y2="12" />
      </motion.svg>
    ),
  },
  {
    to: "/clientes",
    label: "Clientes",
    icon: (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lucide lucide-users"
      >
        <motion.path
          {...drawIn}
          d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
        />
        <motion.circle {...drawIn} cx="9" cy="7" r="4" />
        <motion.path {...drawIn} d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <motion.path {...drawIn} d="M16 3.13a4 4 0 0 1 0 7.75" />
      </motion.svg>
    ),
  },
  {
    to: "/empleados",
    label: "Empleados",
    icon: (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lucide lucide-user-check"
      >
        <motion.path
          {...drawIn}
          d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
        />
        <motion.circle {...drawIn} cx="9" cy="7" r="4" />
        <motion.polyline {...drawIn} points="16 11 18 13 22 9" />
      </motion.svg>
    ),
  },
  {
    to: "/reportes",
    label: "Reportes",
    icon: (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lucide lucide-bar-chart-3"
      >
        <motion.path {...drawIn} d="M3 3v18h18" />
        <motion.path {...drawIn} d="M18 17V9" />
        <motion.path {...drawIn} d="M13 17V5" />
        <motion.path {...drawIn} d="M8 17v-3" />
      </motion.svg>
    ),
  },
  {
    to: "/configuraciones",
    label: "Configuración",
    icon: (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lucide lucide-settings"
      >
        <motion.path
          {...drawIn}
          d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
        />
        <motion.circle {...drawIn} cx="12" cy="12" r="3" />
      </motion.svg>
    ),
  },
];

export const Sidebar = ({ onLogout }) => {
  const [hoverLogOut, setHoverLogOut] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const navigate = useNavigate();

  const handleConfirmLogout = async () => {
    setIsLogoutModalOpen(false);
    authService.logout();
    if (onLogout) onLogout();
    navigate("/login");
  };

  return (
    <div className="w-(--sidebar-w) shrink-0">
      <motion.aside
        initial={{ x: -20 }}
        animate={{ x: 0 }}
        whileHover={{ x: 5 }}
        transition={{ type: "spring", damping: 10, stiffness: 100 }}
        className="fixed top-5 left-5 bottom-5 rounded-2xl bg-(--bg-sidebar) border-r border-(--border-light) flex flex-col items-center w-(--sidebar-w) py-5 z-[200] shadow-(--shadow-sm)"
      >
        {/* Logo mark */}
        <img
          src={logoImg}
          alt="Money Pawn Shop"
          className="w-36 h-36 object-contain mb-4 shrink-0"
        />

        {/* Nav items */}
        <nav className="flex flex-col items-center gap-[0.4rem] flex-1 w-full px-3">
          {navItems.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `w-full h-11.5 gap-5 px-3 text-sm rounded-(--r-md) border-none flex items-center justify-start cursor-pointer bg-transparent transition-all duration-[180ms] ease-in-out relative no-underline shrink-0 ${isActive ? "bg-(--accent-light) text-(--accent) shadow-[0_4px_14px_var(--accent-shadow)]" : "text-(--text-muted) hover:bg-(--bg-hover) hover:text-(--text-secondary)"}`
              }
            >
              {icon}
              <h1>{label}</h1>
            </NavLink>
          ))}
        </nav>

        {/* Bottom actions */}
        <div className="flex flex-col items-center gap-[0.4rem] px-3 w-full">
          <button
            className="w-full h-11.5 gap-5 rounded-(--r-md) border-none flex items-center justify-start px-3 cursor-pointer bg-transparent transition-all duration-[180ms] ease-in-out relative no-underline shrink-0 text-(--text-muted) hover:bg-(--rose-light) hover:text-(--rose)"
            onClick={() => setIsLogoutModalOpen(true)}
            onMouseEnter={() => setHoverLogOut(true)}
            onMouseLeave={() => setHoverLogOut(false)}
          >
            <motion.svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="lucide lucide-log-out"
            >
              <motion.path
                animate={{ pathLength: hoverLogOut ? [0, 1] : 1 }}
                transition={{ type: "spring", damping: 10, stiffness: 100 }}
                d="m16 17 5-5-5-5"
              />
              <motion.path
                animate={{ pathLength: hoverLogOut ? [0, 1] : 1 }}
                transition={{ type: "spring", damping: 10, stiffness: 100 }}
                d="M21 12H9"
              />
              <motion.path
                animate={{ pathLength: hoverLogOut ? [0, 1] : 1 }}
                transition={{ type: "spring", damping: 10, stiffness: 100 }}
                d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
              />
            </motion.svg>
            <h1
              className={`text-sm transition-all ${hoverLogOut ? "text-(--rose)" : "text-(--text-muted)"}`}
            >
              Cerrar Sesión
            </h1>
          </button>
        </div>
      </motion.aside>

      <LogoutModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
};
