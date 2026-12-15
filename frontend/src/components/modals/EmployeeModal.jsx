import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../ui/Modal';
import { DatePicker } from '../ui/DatePicker';
import { Check, ShieldCheck, KeyRound, Lock } from 'lucide-react';
import { formatDui } from '../../utils/formatDui';

export const EmployeeModal = ({ isOpen, onClose, employee = null, currentUser = null, onSave }) => {
  const isEditing = !!employee;
  const prevOpenRef = useRef(false);

  const isAdminUser = Boolean(
    currentUser && (
      currentUser.isAdmin ||
      String(currentUser.alias || '').trim().toUpperCase() === 'ADMIN' ||
      /admin/i.test(String(currentUser.oficioEmpleado || '')) ||
      Number(currentUser.idEmpleado) === 1
    )
  );
  const isSelf = Boolean(
    currentUser && employee && (
      (currentUser.idEmpleado && employee.idEmpleado && String(currentUser.idEmpleado) === String(employee.idEmpleado)) ||
      (currentUser.alias && employee.alias && String(currentUser.alias).toLowerCase() === String(employee.alias).toLowerCase())
    )
  );
  const canManagePin = isEditing ? (isAdminUser || isSelf) : isAdminUser;
  const hasExistingPin = Boolean(employee?.hasRecoveryPin);

  const [recoveryPin, setRecoveryPin] = useState('');
  const [confirmRecoveryPin, setConfirmRecoveryPin] = useState('');
  const [showChangePin, setShowChangePin] = useState(false);
  const [pinError, setPinError] = useState('');

  const [formData, setFormData] = useState({
    idEmpleado: '',
    alias: '',
    clave: '',
    nombreEmpleado: '',
    generoEmpleado: true,
    fechaNacimientoEmpleado: '',
    duiEmpleado: '',
    nitEmpleado: '',
    oficioEmpleado: '',
    telefonoEmpleado: '',
    correoEmpleado: ''
  });

  // Initialize form only when the modal transitions from closed → open.
  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (!justOpened) return;
    setRecoveryPin('');
    setConfirmRecoveryPin('');
    setPinError('');
    setShowChangePin(!employee || !employee.hasRecoveryPin);
    if (employee) {
      setFormData({
        idEmpleado: employee.idEmpleado,
        alias: employee.alias || '',
        clave: '', // Leave blank when editing unless changing password
        nombreEmpleado: employee.nombreEmpleado || '',
        generoEmpleado: employee.generoEmpleado !== undefined ? employee.generoEmpleado : true,
        fechaNacimientoEmpleado: employee.fechaNacimientoEmpleado || '',
        duiEmpleado: employee.duiEmpleado || '',
        nitEmpleado: employee.nitEmpleado || '',
        oficioEmpleado: employee.oficioEmpleado || 'Cajero',
        telefonoEmpleado: employee.telefonoEmpleado || '',
        correoEmpleado: employee.correoEmpleado || ''
      });
    } else {
      setFormData({
        idEmpleado: '',
        alias: '',
        clave: '',
        nombreEmpleado: '',
        generoEmpleado: true,
        fechaNacimientoEmpleado: '',
        duiEmpleado: '',
        nitEmpleado: '',
        oficioEmpleado: '',
        telefonoEmpleado: '',
        correoEmpleado: ''
      });
    }
  }, [isOpen]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setPinError('');
    const pinTrim = recoveryPin.trim();
    const confirmTrim = confirmRecoveryPin.trim();

    if (pinTrim || confirmTrim) {
      if (!/^\d{4,6}$/.test(pinTrim)) {
        setPinError('El PIN de recuperación debe tener entre 4 y 6 dígitos numéricos (más de 3 dígitos).');
        return;
      }
      if (pinTrim !== confirmTrim) {
        setPinError('La confirmación del PIN no coincide.');
        return;
      }
    }

    const payload = { ...formData };
    if (pinTrim && canManagePin) {
      payload.recoveryPin = pinTrim;
      payload.confirmRecoveryPin = confirmTrim;
    }
    onSave(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Editar Empleado ${formData.idEmpleado}` : 'Añadir Nuevo Empleado'}
      subtitle="Ingrese los datos del usuario del sistema"
      maxWidth="96vw"
      disableBackdropClose={true}
    >
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 xl:col-span-9 min-w-0">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-3">
          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Alias / Nombre de Usuario</label>
            <input
              type="text"
              name="alias"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. ADMIN, MHERNANDEZ"
              value={formData.alias}
              onChange={handleChange}
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Contraseña {isEditing && '(Dejar en blanco para no cambiar)'}</label>
            <input
              type="password"
              name="clave"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="••••••••"
              value={formData.clave}
              onChange={handleChange}
              required={!isEditing}
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Nombre Completo</label>
            <input
              type="text"
              name="nombreEmpleado"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Nombre y Apellidos"
              value={formData.nombreEmpleado}
              onChange={handleChange}
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Cargo / Puesto (Opcional)</label>
            <input
              type="text"
              name="oficioEmpleado"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. Cajero, Administrador (opcional)"
              value={formData.oficioEmpleado}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Género</label>
            <select
              name="generoEmpleado"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              value={formData.generoEmpleado ? 'true' : 'false'}
              onChange={(e) => setFormData({ ...formData, generoEmpleado: e.target.value === 'true' })}
            >
              <option value="true">Masculino</option>
              <option value="false">Femenino</option>
            </select>
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Fecha de Nacimiento</label>
            <DatePicker
              name="fechaNacimientoEmpleado"
              value={formData.fechaNacimientoEmpleado}
              onChange={handleChange}
              minYear={1930}
              maxYear={new Date().getFullYear()}
              max={new Date().toISOString().slice(0, 10)}
              defaultViewYear={1995}
              quickShortcuts={false}
              placeholder="DD/MM/AAAA"
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">DUI Empleado</label>
            <input
              type="text"
              name="duiEmpleado"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="00000000-0"
              value={formData.duiEmpleado}
              onChange={(e) => handleChange({ target: { name: 'duiEmpleado', value: formatDui(e.target.value) } })}
              maxLength={10}
              inputMode="numeric"
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">NIT Empleado</label>
            <input
              type="text"
              name="nitEmpleado"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="0000-000000-000-0"
              value={formData.nitEmpleado}
              onChange={handleChange}
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Teléfono (Opcional)</label>
            <input
              type="text"
              name="telefonoEmpleado"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. 7000-0000"
              value={formData.telefonoEmpleado}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Correo Electrónico (Opcional)</label>
            <input
              type="email"
              name="correoEmpleado"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="empleado@correo.com"
              value={formData.correoEmpleado}
              onChange={handleChange}
            />
          </div>
        </div>

        {/* Sección: Seguridad y recuperación de cuenta */}
        <div className="mt-4 pt-5 border-t border-(--border-light)">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-(--accent-light) text-(--accent) flex items-center justify-center shrink-0">
                <ShieldCheck size={17} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-(--text-primary)">Seguridad y recuperación de cuenta</h4>
                <p className="text-[0.74rem] text-(--text-muted)">
                  PIN personal para restablecer la contraseña si el empleado la olvida (opcional).
                </p>
              </div>
            </div>

            {isEditing && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[0.72rem] font-bold border ${
                  hasExistingPin
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                <KeyRound size={12} />
                {hasExistingPin ? 'PIN configurado' : 'Sin PIN configurado'}
              </span>
            )}
          </div>

          {!canManagePin ? (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
              <Lock size={14} className="text-slate-400 shrink-0" />
              <span>Solo los usuarios con permisos administrativos autorizados pueden configurar o modificar el PIN de otros empleados.</span>
            </div>
          ) : (
            <div className="bg-(--bg-muted) border border-(--border-light) rounded-2xl p-4">
              {isEditing && hasExistingPin && !showChangePin ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-(--text-secondary)">
                    Este empleado ya tiene un PIN de seguridad configurado (oculto por seguridad).
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowChangePin(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white border border-(--border) text-(--text-primary) hover:bg-(--bg-hover) cursor-pointer transition-colors"
                  >
                    <KeyRound size={13} /> Cambiar PIN
                  </button>
                </div>
              ) : (
                <>
                  {pinError && (
                    <div className="mb-3 p-2.5 rounded-xl bg-(--rose-light) border border-(--rose-border) text-(--rose) text-xs font-medium">
                      {pinError}
                    </div>
                  )}
                  <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
                    <div className="flex flex-col gap-[0.4rem]">
                      <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
                        {isEditing && hasExistingPin ? 'Nuevo PIN de recuperación' : 'PIN de recuperación (opcional)'}
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        autoComplete="new-password"
                        className="w-full py-[0.6rem] px-4 bg-(--bg-surface) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] duration-150 font-sans focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                        placeholder="4 a 6 dígitos numéricos"
                        value={recoveryPin}
                        onChange={(e) => setRecoveryPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      />
                    </div>

                    <div className="flex flex-col gap-[0.4rem]">
                      <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
                        Confirmar PIN
                      </label>
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        autoComplete="new-password"
                        className="w-full py-[0.6rem] px-4 bg-(--bg-surface) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] duration-150 font-sans focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                        placeholder="Repite el PIN"
                        value={confirmRecoveryPin}
                        onChange={(e) => setConfirmRecoveryPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-2.5 gap-2">
                    <span className="text-[0.72rem] text-(--text-muted)">
                      Debe contener más de 3 dígitos numéricos (recomendado: 6 dígitos). No afecta la contraseña actual.
                    </span>
                    {isEditing && hasExistingPin && (
                      <button
                        type="button"
                        onClick={() => {
                          setRecoveryPin('');
                          setConfirmRecoveryPin('');
                          setPinError('');
                          setShowChangePin(false);
                        }}
                        className="text-xs font-semibold text-(--text-muted) hover:text-(--text-primary) cursor-pointer bg-transparent border-none shrink-0"
                      >
                        Cancelar cambio
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
          </div>

          {/* Columna Derecha: Acciones */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4 lg:sticky lg:top-0">
            <div className="bg-(--bg-surface) border border-(--border-light) rounded-xl p-4 flex flex-col gap-2.5 shadow-xs">
              <span className="text-[0.72rem] font-black uppercase tracking-wider text-(--text-muted)">
                Guardar Registro
              </span>
              <button type="submit" className="w-full inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-2.5 px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]">
                <Check size={18} /> {isEditing ? 'Guardar Cambios' : 'Registrar Empleado'}
              </button>
              <button type="button" className="w-full inline-flex items-center justify-center gap-[0.4rem] rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out no-underline whitespace-nowrap tracking-[-0.01em] hover:-translate-y-px active:translate-y-0 font-sans font-semibold py-2 px-5 text-sm bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1]" onClick={onClose}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
};
