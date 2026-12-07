import React, { useState, useEffect } from 'react';
import { friendlyError } from '../utils/friendlyError';

import { useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import { Lock, User, ArrowRight, UserPlus } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { ForgotPasswordModal } from '../components/modals/ForgotPasswordModal';
import { FirstSetupModal } from '../components/modals/FirstSetupModal';

export const LoginPage = ({ onLoginSuccess }) => {
  const [alias, setAlias] = useState('ADMIN');
  const [clave, setClave] = useState('123456');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const { mode } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    authService.getSetupStatus()
      .then((res) => {
        if (!active) return;
        const shouldSetup = Boolean(res?.needsSetup);
        setNeedsSetup(shouldSetup);
        if (shouldSetup) {
          setAlias('');
          setClave('');
        }
      })
      .catch(() => {
        if (active) setNeedsSetup(false);
      });
    return () => { active = false; };
  }, []);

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

  return (
    <div className='relative min-h-screen w-screen flex items-center justify-center bg-[var(--bg-app)]'>
      <div className="bg-[var(--bg-surface)] rounded-(--r-3xl) border border-[var(--border)] shadow-sm w-full max-w-[400px] p-10 relative z-10">
        {/* Brand */}
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold text-(--text-primary) tracking-[-0.03em]">
            Bienvenido
            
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

        {needsSetup && (
          <div className="mt-4 p-3.5 rounded-2xl bg-(--accent)/10 border border-(--accent)/30 text-center space-y-2">
            <p className="text-xs font-medium text-(--text-secondary) m-0">
              Primer uso detectado: no hay empleados registrados en la base de datos.
            </p>
            <button
              type="button"
              onClick={() => setIsSetupOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-(--accent) hover:bg-(--accent-hover) border-none cursor-pointer transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Crear usuario Administrador inicial
            </button>
          </div>
        )}

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setIsForgotOpen(true)}
            className="text-xs font-semibold text-(--accent) hover:text-(--accent-hover) hover:underline bg-transparent border-none cursor-pointer transition-colors"
          >
            ¿Olvidaste tu contraseña?
          </button>
        </div>

        <div className="mt-6 text-center text-[0.72rem] text-(--text-dim)">
          Money PawnShop &copy; {new Date().getFullYear()} · El Salvador
        </div>
      </div>

      <ForgotPasswordModal
        isOpen={isForgotOpen}
        onClose={() => setIsForgotOpen(false)}
        initialAlias={alias}
        onRecovered={(recoveredAlias) => {
          if (recoveredAlias) setAlias(recoveredAlias);
          setClave('');
          setError('');
        }}
      />

      {needsSetup && (
        <FirstSetupModal
          isOpen={isSetupOpen}
          onClose={() => setIsSetupOpen(false)}
          onSetupSuccess={(user) => {
            setNeedsSetup(false);
            setIsSetupOpen(false);
            onLoginSuccess(user);
            navigate('/');
          }}
        />
      )}
    </div>
  );
};
