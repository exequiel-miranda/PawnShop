import React, { useState } from 'react';
import { friendlyError } from '../utils/friendlyError';

import { useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import { Lock, User, ArrowRight, Sparkles, Zap } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export const LoginPage = ({ onLoginSuccess }) => {
  const [alias, setAlias] = useState('ADMIN');
  const [clave, setClave] = useState('123456');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { mode } = useTheme();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await authService.login(alias, clave);
      if (onLoginSuccess) onLoginSuccess(user);
      navigate('/');
    } catch (err) {
      setError(friendlyError(err, 'Login'));
    } finally {
      setLoading(false);
    }
  };

  const handleDevLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const user = await authService.loginDev(alias || 'ADMIN');
      if (onLoginSuccess) onLoginSuccess(user);
      navigate('/');
    } catch (err) {
      setError(friendlyError(err, 'Login dev'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='relative min-h-screen w-screen flex items-center justify-center bg-[var(--bg-app)]'>
      <div className="bg-[var(--bg-surface)] rounded-(--r-3xl) border border-[var(--border)] shadow-sm w-full max-w-[400px] p-10 relative z-10">
        {/* Brand */}
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold text-(--text-primary) tracking-[-0.03em]">
            Bienvenido a mi app
          </h1>
          <p className="text-sm text-(--text-muted) mt-1">
            Inicia sesión en Money PawnShop
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-(--rose-light) border border-(--rose-border) text-(--rose) py-3 px-4 rounded-(--r-xl) text-[0.85rem] mb-5 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Usuario */}
          <div className="flex flex-col gap-[0.4rem] mb-[1.1rem]">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Usuario / Alias</label>
            <div className="relative">
              <User size={16} color="var(--text-muted)"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                className="pl-10! w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="Ej. ADMIN"
                value={alias}
                onChange={(e) => setAlias(e.target.value.toUpperCase())}
                required
                autoComplete="username"
              />
            </div>
          </div>

          {/* Contraseña */}
          <div className="mb-6! flex flex-col gap-[0.4rem]">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Contraseña</label>
            <div className="relative">
              <Lock size={16} color="var(--text-muted)"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                className="pl-10! w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="••••••••"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3! text-[0.925rem]! justify-center inline-flex items-center gap-[0.4rem] rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold border-transparent bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]"
            disabled={loading}
          >
            {loading ? 'Ingresando...' : 'Ingresar al sistema'}
            {!loading && <ArrowRight size={16} />}
          </button>
        </form>

        {/* Separador */}
        <div className="relative my-5 flex items-center justify-center">
          <div className="border-t border-(--border) w-full"></div>
          <span className="bg-(--bg-surface) px-2.5 text-[0.68rem] text-(--text-muted) uppercase font-bold tracking-wider absolute">
            o acceso rápido
          </span>
        </div>

        {/* Opción solo para desarrollo */}
        <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/50 rounded-2xl flex flex-col gap-2">
          <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200 text-xs">
            <div className="leading-snug">
              <span className="font-bold">Solo para desarrollo:</span> ingresa directamente sin contraseña (luego se arreglará / retirará).
            </div>
          </div>

          <button
            type="button"
            onClick={handleDevLogin}
            disabled={loading}
            className="w-full py-2 px-3 text-xs font-bold rounded-full border border-amber-400/60 bg-amber-400 hover:bg-amber-500 active:scale-[0.99] text-amber-950 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60"
          >
            {loading ? 'Ingresando...' : 'Iniciar sesión sin contraseña (Desarrollo)'}
          </button>
        </div>

        <div className="mt-7 text-center text-[0.72rem] text-(--text-dim)">
          Money PawnShop &copy; {new Date().getFullYear()} · El Salvador
        </div>
      </div>
    </div>
  );
};
