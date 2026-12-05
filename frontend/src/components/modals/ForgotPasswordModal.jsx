import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { authService } from '../../services/authService';
import { User, KeyRound, Lock, ArrowRight, CheckCircle2, ShieldCheck, Loader2 } from 'lucide-react';

export const ForgotPasswordModal = ({ isOpen, onClose, initialAlias = '', onRecovered }) => {
  const [step, setStep] = useState('verify'); // 'verify' | 'reset' | 'done'
  const [alias, setAlias] = useState('');
  const [pin, setPin] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setStep('verify');
      setAlias(initialAlias ? String(initialAlias).toUpperCase() : '');
      setPin('');
      setRecoveryToken('');
      setNewPassword('');
      setConfirmPassword('');
      setError('');
      setLoading(false);
    }
  }, [isOpen, initialAlias]);

  const handleVerifyPin = async (e) => {
    e.preventDefault();
    setError('');
    const cleanAlias = alias.trim();
    const cleanPin = pin.trim();

    if (!cleanAlias) {
      setError('Ingresa tu nombre de usuario.');
      return;
    }
    if (!/^\d{4,6}$/.test(cleanPin)) {
      setError('El PIN de seguridad debe tener entre 4 y 6 dígitos numéricos.');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.verifyRecoveryPin(cleanAlias, cleanPin);
      setRecoveryToken(res.recoveryToken);
      setPin('');
      setStep('reset');
    } catch (err) {
      setError(err?.message || 'No se pudo verificar el PIN de recuperación.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    const pwd = newPassword.trim();
    const confirm = confirmPassword.trim();

    if (pwd.length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (pwd !== confirm) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      await authService.resetPasswordWithRecovery(alias.trim(), recoveryToken, pwd, confirm);
      setRecoveryToken('');
      setNewPassword('');
      setConfirmPassword('');
      setStep('done');
    } catch (err) {
      setError(err?.message || 'No se pudo restablecer la contraseña.');
    } finally {
      setLoading(false);
    }
  };

  const handleFinish = () => {
    if (onRecovered) onRecovered(alias.trim().toUpperCase());
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={loading ? () => {} : onClose}
      title="Recuperar contraseña"
      subtitle={
        step === 'verify'
          ? 'Verifica tu identidad con tu PIN personal de seguridad'
          : step === 'reset'
            ? 'Establece una nueva contraseña para tu cuenta'
            : 'Contraseña restablecida correctamente'
      }
      maxWidth="460px"
      disableBackdropClose={loading}
    >
      {error && (
        <div className="bg-(--rose-light) border border-(--rose-border) text-(--rose) py-2.5 px-4 rounded-(--r-xl) text-xs mb-4 font-medium">
          {error}
        </div>
      )}

      {step === 'verify' && (
        <form onSubmit={handleVerifyPin} className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-(--bg-muted) border border-(--border-light) text-xs text-(--text-secondary)">
            <ShieldCheck size={18} className="text-(--accent) shrink-0" />
            <span>Ingresa tu usuario y el PIN de seguridad de hasta 6 dígitos asignado a tu cuenta.</span>
          </div>

          <div className="flex flex-col gap-[0.4rem]">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              Nombre de usuario
            </label>
            <div className="relative">
              <User size={16} color="var(--text-muted)" className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                className="pl-10! w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="Ej. ADMIN"
                value={alias}
                onChange={(e) => setAlias(e.target.value.toUpperCase())}
                required
                autoComplete="username"
                disabled={loading}
              />
            </div>
          </div>

          <div className="flex flex-col gap-[0.4rem]">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              PIN de seguridad (6 dígitos)
            </label>
            <div className="relative">
              <KeyRound size={16} color="var(--text-muted)" className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                className="pl-10! w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) tracking-widest"
                placeholder="••••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
                autoComplete="one-time-code"
                disabled={loading}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 mt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="inline-flex items-center justify-center rounded-full border-[1.5px] border-(--border) bg-(--bg-surface) text-(--text-secondary) font-semibold py-[0.6rem] px-5 text-sm cursor-pointer hover:bg-(--bg-hover) disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border-[1.5px] border-transparent bg-(--accent) text-white font-semibold py-[0.6rem] px-5 text-sm cursor-pointer shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) disabled:opacity-60"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {loading ? 'Verificando...' : 'Verificar PIN'}
              {!loading && <ArrowRight size={15} />}
            </button>
          </div>
        </form>
      )}

      {step === 'reset' && (
        <form onSubmit={handleResetPassword} className="flex flex-col gap-4">
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>Identidad verificada para <strong>{alias}</strong>. Ingresa tu nueva contraseña.</span>
          </div>

          <div className="flex flex-col gap-[0.4rem]">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              Nueva contraseña
            </label>
            <div className="relative">
              <Lock size={16} color="var(--text-muted)" className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                className="pl-10! w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="Mínimo 6 caracteres"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                disabled={loading}
              />
            </div>
          </div>

          <div className="flex flex-col gap-[0.4rem]">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              Confirmar nueva contraseña
            </label>
            <div className="relative">
              <Lock size={16} color="var(--text-muted)" className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                className="pl-10! w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="Repite tu nueva contraseña"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                disabled={loading}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 mt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="inline-flex items-center justify-center rounded-full border-[1.5px] border-(--border) bg-(--bg-surface) text-(--text-secondary) font-semibold py-[0.6rem] px-5 text-sm cursor-pointer hover:bg-(--bg-hover) disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border-[1.5px] border-transparent bg-(--accent) text-white font-semibold py-[0.6rem] px-5 text-sm cursor-pointer shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) disabled:opacity-60"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {loading ? 'Guardando...' : 'Restablecer contraseña'}
            </button>
          </div>
        </form>
      )}

      {step === 'done' && (
        <div className="flex flex-col items-center text-center gap-4 py-2">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={26} />
          </div>
          <div>
            <h4 className="text-base font-bold text-(--text-primary)">¡Contraseña actualizada!</h4>
            <p className="text-xs text-(--text-secondary) mt-1 leading-relaxed">
              Tu nueva contraseña ha sido guardada y las sesiones anteriores fueron cerradas por seguridad. Ya puedes iniciar sesión.
            </p>
          </div>
          <button
            type="button"
            onClick={handleFinish}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border-[1.5px] border-transparent bg-(--accent) text-white font-semibold py-[0.65rem] px-5 text-sm cursor-pointer shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover)"
          >
            Ir al inicio de sesión
          </button>
        </div>
      )}
    </Modal>
  );
};
