import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../ui/Modal';
import { DatePicker } from '../ui/DatePicker';
import { calculateAge } from '../../services/clientService';
import { Check, Upload, Trash2, AlertCircle, Image as ImageIcon, Camera, ZoomIn, X, RotateCw, ShieldAlert, FileText, Loader2, Printer } from 'lucide-react';
import { CameraCaptureModal } from './CameraCaptureModal';
import { getDuiUrl } from '../../utils/duiUrl';
import { documentApi } from '../../services/apiClient';
import { authService } from '../../services/authService';
import { printDocxBlob } from '../../utils/printDocx';
import { formatDui } from '../../utils/formatDui';

const PRESET_FRECUENCIAS = ['Semanal', 'Quincenal', 'Mensual', 'Bimestral', 'Trimestral', 'Al vencimiento'];

export const ClientModal = ({ isOpen, onClose, client = null, onSave, disableBackdropClose = true }) => {
  const isEditing = !!client;
  const prevOpenRef = useRef(false);
  const nombreInputRef = useRef(null);

  const [formData, setFormData] = useState({
    idCliente: '',
    nombreCliente: '',
    tipoDocumento: '1', // 1: DUI, 2: Pasaporte, 3: Residencia
    duiCliente: '',
    nitCliente: '',
    telefonoCliente: '',
    generoCliente: true,
    fechaNacimientoCliente: '',
    edadCliente: 0,
    oficioCliente: '',
    domicilioCliente: 'San Salvador Centro',
    direccionCliente: '',
    fechaExpedicionDocCliente: '',
    emailCliente: '',
    ciudadaniaCliente: 'Salvadoreña',
    ocupacionActualCliente: '',
    lugarTrabajo: '',
    origenIngresosCliente: '',
    fechaEsperadaPago: '',
    frecuenciaPago: '',
    frecuenciaPagoOtra: '',
    duiFrente: '',
    duiVuelto: '',
    comentarios: '',
    listaNegra: false,
    motivoListaNegra: ''
  });

  const [activeDocAction, setActiveDocAction] = useState(null);
  const [kycAlert, setKycAlert] = useState({ isOpen: false, title: '', message: '', variant: 'warning' });
  const [duiFrenteFile, setDuiFrenteFile] = useState(null);
  const [duiVueltoFile, setDuiVueltoFile] = useState(null);
  const [duiFrentePreview, setDuiFrentePreview] = useState('');
  const [duiVueltoPreview, setDuiVueltoPreview] = useState('');
  const [fileError, setFileError] = useState('');
  const [expandedPreview, setExpandedPreview] = useState(null);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraTargetField, setCameraTargetField] = useState('duiFrente');

  const frenteInputRef = useRef(null);
  const vueltoInputRef = useRef(null);

  // Initialize form only when the modal transitions from closed → open, or when the target record changes.
  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (!justOpened) return;

    setFileError('');
    if (client) {
      const age = calculateAge(client.fechaNacimientoCliente);
      setFormData({
        idCliente: client.idCliente,
        nombreCliente: client.nombreCliente || '',
        tipoDocumento: client.tipoDocumento || '1',
        duiCliente: client.duiCliente || '',
        nitCliente: client.nitCliente || '',
        telefonoCliente: client.telefonoCliente || '',
        generoCliente: client.generoCliente !== undefined ? client.generoCliente : true,
        fechaNacimientoCliente: client.fechaNacimientoCliente || '',
        edadCliente: age,
        oficioCliente: client.oficioCliente || '',
        domicilioCliente: client.domicilioCliente || '',
        direccionCliente: client.direccionCliente || '',
        fechaExpedicionDocCliente: client.fechaExpedicionDocCliente || '',
        emailCliente: client.emailCliente || '',
        ciudadaniaCliente: client.ciudadaniaCliente || '',
        ocupacionActualCliente: client.ocupacionActualCliente || '',
        lugarTrabajo: client.lugarTrabajo || '',
        origenIngresosCliente: client.origenIngresosCliente || '',
        fechaEsperadaPago: client.fechaEsperadaPago ? String(client.fechaEsperadaPago).split(' ')[0] : '',
        frecuenciaPago: !client.frecuenciaPago
          ? ''
          : (PRESET_FRECUENCIAS.includes(client.frecuenciaPago) ? client.frecuenciaPago : 'Otra'),
        frecuenciaPagoOtra: client.frecuenciaPago && !PRESET_FRECUENCIAS.includes(client.frecuenciaPago) && client.frecuenciaPago !== 'Otra'
          ? client.frecuenciaPago
          : '',
        duiFrente: client.duiFrente || '',
        duiVuelto: client.duiVuelto || '',
        comentarios: client.comentarios || '',
        listaNegra: !!client.listaNegra,
        motivoListaNegra: client.motivoListaNegra || ''
      });
      setDuiFrentePreview(getDuiUrl(client.duiFrente) || '');
      setDuiVueltoPreview(getDuiUrl(client.duiVuelto) || '');
      setDuiFrenteFile(null);
      setDuiVueltoFile(null);
    } else {
      setFormData({
        idCliente: '',
        nombreCliente: '',
        tipoDocumento: '1',
        duiCliente: '',
        nitCliente: '',
        telefonoCliente: '',
        generoCliente: true,
        fechaNacimientoCliente: '',
        edadCliente: 0,
        oficioCliente: '',
        domicilioCliente: 'San Salvador Centro',
        direccionCliente: '',
        fechaExpedicionDocCliente: '',
        emailCliente: '',
        ciudadaniaCliente: 'Salvadoreña',
        ocupacionActualCliente: '',
        lugarTrabajo: '',
        origenIngresosCliente: '',
    fechaEsperadaPago: '',
    frecuenciaPago: '',
    frecuenciaPagoOtra: '',
        duiFrente: '',
        duiVuelto: '',
        comentarios: '',
        listaNegra: false,
        motivoListaNegra: ''
      });
      setDuiFrentePreview('');
      setDuiVueltoPreview('');
      setDuiFrenteFile(null);
      setDuiVueltoFile(null);
    }
  }, [isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'duiCliente' && String(next.tipoDocumento) === '1') {
        next.duiCliente = formatDui(value);
      } else if (name === 'tipoDocumento' && String(value) === '1' && next.duiCliente) {
        next.duiCliente = formatDui(next.duiCliente);
      }
      if (name === 'fechaNacimientoCliente') {
        next.edadCliente = calculateAge(value);
      }
      return next;
    });
  };

  const handleFileChange = (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (max 5 MB)
    if (file.size > 5 * 1024 * 1024) {
      setFileError(`El archivo seleccionado supera el límite de 5 MB.`);
      return;
    }

    // Validate mime type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!validTypes.includes(file.type)) {
      setFileError('Solo se permiten imágenes en formato JPEG, PNG o WEBP.');
      return;
    }

    setFileError('');
    const previewUrl = URL.createObjectURL(file);

    if (field === 'duiFrente') {
      setDuiFrenteFile(file);
      setDuiFrentePreview(previewUrl);
    } else {
      setDuiVueltoFile(file);
      setDuiVueltoPreview(previewUrl);
    }
  };

  const handleRemoveFile = (field) => {
    if (field === 'duiFrente') {
      setDuiFrenteFile(null);
      setDuiFrentePreview('');
      setFormData((prev) => ({ ...prev, duiFrente: '' }));
      if (frenteInputRef.current) frenteInputRef.current.value = '';
    } else {
      setDuiVueltoFile(null);
      setDuiVueltoPreview('');
      setFormData((prev) => ({ ...prev, duiVuelto: '' }));
      if (vueltoInputRef.current) vueltoInputRef.current.value = '';
    }
  };

  const handleOpenCamera = (field) => {
    setCameraTargetField(field);
    setIsCameraOpen(true);
  };

  const handleCameraCapture = (file) => {
    const previewUrl = URL.createObjectURL(file);
    if (cameraTargetField === 'duiFrente') {
      setDuiFrenteFile(file);
      setDuiFrentePreview(previewUrl);
    } else {
      setDuiVueltoFile(file);
      setDuiVueltoPreview(previewUrl);
    }
    setFileError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    // Validation for new client: require both DUI images
    if (!isEditing && (!duiFrenteFile || !duiVueltoFile)) {
      setFileError('Debe seleccionar ambas imágenes del DUI (frente y reverso) del cliente.');
      return;
    }

    const submission = new FormData();
    submission.append('nombreCliente', formData.nombreCliente.trim());
    submission.append('tipoDocumento', formData.tipoDocumento || '1');
    submission.append('duiCliente', formData.duiCliente.trim());
    submission.append('nitCliente', formData.nitCliente.trim());
    submission.append('telefonoCliente', formData.telefonoCliente.trim());
    submission.append('generoCliente', String(formData.generoCliente));
    submission.append('fechaNacimientoCliente', formData.fechaNacimientoCliente || '');
    submission.append('edadCliente', String(formData.edadCliente || 0));
    submission.append('oficioCliente', formData.oficioCliente.trim());
    submission.append('domicilioCliente', formData.domicilioCliente.trim());
    submission.append('direccionCliente', formData.direccionCliente.trim());
    submission.append('fechaExpedicionDocCliente', formData.fechaExpedicionDocCliente || '');
    submission.append('emailCliente', formData.emailCliente.trim());
    submission.append('ciudadaniaCliente', formData.ciudadaniaCliente.trim());
    submission.append('ocupacionActualCliente', formData.ocupacionActualCliente.trim());
    submission.append('lugarTrabajo', formData.lugarTrabajo.trim());
    submission.append('origenIngresosCliente', formData.origenIngresosCliente.trim());
    submission.append('fechaEsperadaPago', (formData.fechaEsperadaPago || '').trim());
    const effectiveFrecuencia = formData.frecuenciaPago === 'Otra'
      ? (formData.frecuenciaPagoOtra.trim() || 'Otra')
      : (formData.frecuenciaPago || '').trim();
    submission.append('frecuenciaPago', effectiveFrecuencia);
    submission.append('comentarios', formData.comentarios.trim());
    submission.append('listaNegra', String(!!formData.listaNegra));
    submission.append('motivoListaNegra', (formData.motivoListaNegra || '').trim());

    if (formData.idCliente) {
      submission.append('idCliente', String(formData.idCliente));
    }

    if (duiFrenteFile) {
      submission.append('duiFrente', duiFrenteFile);
    } else if (formData.duiFrente) {
      submission.append('duiFrente', formData.duiFrente);
    }

    if (duiVueltoFile) {
      submission.append('duiVuelto', duiVueltoFile);
    } else if (formData.duiVuelto) {
      submission.append('duiVuelto', formData.duiVuelto);
    }

    onSave(submission);
  };

  const handleDocAction = async (docType, mode) => {
    if (!formData.nombreCliente.trim()) {
      if (nombreInputRef.current) {
        nombreInputRef.current.reportValidity();
        nombreInputRef.current.focus();
      }
      return;
    }

    setActiveDocAction({ docType, mode });
    try {
      const currentUser = authService.getCurrentUser();
      const res = await documentApi.generate({
        docType,
        cliente: {
          ...formData,
          nombreCliente: formData.nombreCliente.trim(),
          duiCliente: formData.duiCliente.trim(),
          nitCliente: formData.nitCliente.trim(),
          telefonoCliente: formData.telefonoCliente.trim(),
          emailCliente: formData.emailCliente.trim(),
          ciudadaniaCliente: formData.ciudadaniaCliente.trim(),
          domicilioCliente: formData.domicilioCliente.trim(),
          direccionCliente: formData.direccionCliente.trim(),
          oficioCliente: formData.oficioCliente.trim(),
          ocupacionActualCliente: formData.ocupacionActualCliente.trim(),
          origenIngresosCliente: formData.origenIngresosCliente.trim(),
          lugarTrabajo: formData.lugarTrabajo.trim(),
          frecuenciaPago: formData.frecuenciaPago === 'Otra'
            ? (formData.frecuenciaPagoOtra.trim() || 'Otra')
            : formData.frecuenciaPago
        },
        empleado: currentUser || { nombreEmpleado: 'Administrador' }
      });

      if (!res.ok) {
        let msg = `Error ${res.status}`;
        try { const d = await res.json(); if (d.message) msg = d.message; } catch (_) {}
        throw new Error(msg);
      }

      const blob = await res.blob();
      if (mode === 'print') {
        await printDocxBlob(blob);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const safeName = formData.nombreCliente.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
        a.href = url;
        a.download = `${docType}_${safeName || 'cliente'}.docx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      setKycAlert({
        isOpen: true,
        title: mode === 'print' ? 'Error al imprimir plantilla' : 'Error al generar plantilla',
        message: 'No se pudo procesar la plantilla: ' + err.message,
        variant: 'danger'
      });
    } finally {
      setActiveDocAction(null);
    }
  };

  const isBusyDoc = (docType, mode) =>
    activeDocAction?.docType === docType && activeDocAction?.mode === mode;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Editar Cliente ${formData.idCliente}` : 'Añadir Nuevo Cliente'}
      subtitle="Complete los datos personales e identificación del cliente"
      maxWidth="96vw"
      disableBackdropClose={disableBackdropClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 xl:col-span-9 min-w-0">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-2.5">
          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Nombre Completo</label>
            <input
              type="text"
              ref={nombreInputRef}
              name="nombreCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. Carlos Alberto Mendoza"
              value={formData.nombreCliente}
              onChange={handleChange}
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Tipo de Documento</label>
            <select
              name="tipoDocumento"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              value={formData.tipoDocumento}
              onChange={handleChange}
            >
              <option value="1">DUI (El Salvador)</option>
              <option value="2">Pasaporte</option>
              <option value="3">Tarjeta de Residencia</option>
            </select>
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Número de DUI / Documento</label>
            <input
              type="text"
              name="duiCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="00000000-0"
              value={formData.duiCliente}
              onChange={handleChange}
              maxLength={String(formData.tipoDocumento) === '1' ? 10 : undefined}
              inputMode={String(formData.tipoDocumento) === '1' ? 'numeric' : undefined}
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              Fecha de Expedición del Documento <span className="text-[0.7rem] text-(--text-muted) font-normal">(Opcional)</span>
            </label>
            <DatePicker
              name="fechaExpedicionDocCliente"
              value={formData.fechaExpedicionDocCliente}
              onChange={handleChange}
              minYear={1980}
              maxYear={new Date().getFullYear()}
              max={new Date().toISOString().slice(0, 10)}
              quickShortcuts={false}
              placeholder="DD/MM/AAAA"
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              Ciudadanía <span className="text-[0.7rem] text-(--text-muted) font-normal">(Opcional)</span>
            </label>
            <input
              type="text"
              name="ciudadaniaCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. Salvadoreña"
              value={formData.ciudadaniaCliente}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Número de NIT</label>
            <input
              type="text"
              name="nitCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="0000-000000-000-0"
              value={formData.nitCliente}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Teléfonos / Contacto</label>
            <input
              type="text"
              name="telefonoCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. 7845-1209"
              value={formData.telefonoCliente}
              onChange={handleChange}
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              Correo Electrónico (E-Mail) <span className="text-[0.7rem] text-(--text-muted) font-normal">(Opcional)</span>
            </label>
            <input
              type="email"
              name="emailCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="cliente@ejemplo.com"
              value={formData.emailCliente}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Fecha de Nacimiento</label>
            <DatePicker
              name="fechaNacimientoCliente"
              value={formData.fechaNacimientoCliente}
              onChange={handleChange}
              minYear={1920}
              maxYear={new Date().getFullYear()}
              max={new Date().toISOString().slice(0, 10)}
              defaultViewYear={1990}
              quickShortcuts={false}
              placeholder="DD/MM/AAAA"
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Edad Calculada</label>
            <input
              type="number"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              value={formData.edadCliente}
              readOnly
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Oficio / Profesión</label>
            <input
              type="text"
              name="oficioCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. Comerciante, Contador"
              value={formData.oficioCliente}
              onChange={handleChange}
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              Ocupación Actual <span className="text-[0.7rem] text-(--text-muted) font-normal">(Opcional)</span>
            </label>
            <input
              type="text"
              name="ocupacionActualCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. Empleado de empresa privada, Negocio propio"
              value={formData.ocupacionActualCliente}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              Lugar de trabajo <span className="text-[0.7rem] text-(--text-muted) font-normal">(Opcional)</span>
            </label>
            <input
              type="text"
              name="lugarTrabajo"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. Nombre de la empresa o negocio"
              value={formData.lugarTrabajo}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              De dónde provienen sus ingresos <span className="text-[0.7rem] text-(--text-muted) font-normal">(Opcional)</span>
            </label>
            <input
              type="text"
              name="origenIngresosCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. Salario, Ventas de comercio, Remesas familiares"
              value={formData.origenIngresosCliente}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              Frecuencia con la que espera pagar <span className="text-[0.7rem] text-(--text-muted) font-normal">(Opcional)</span>
            </label>
            <select
              name="frecuenciaPago"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)]"
              value={formData.frecuenciaPago}
              onChange={handleChange}
            >
              <option value="">-- Seleccionar --</option>
              <option value="Semanal">Semanal</option>
              <option value="Quincenal">Quincenal</option>
              <option value="Mensual">Mensual</option>
              <option value="Bimestral">Bimestral</option>
              <option value="Trimestral">Trimestral</option>
              <option value="Al vencimiento">Al vencimiento</option>
              <option value="Otra">Otra</option>
            </select>
            {formData.frecuenciaPago === 'Otra' && (
              <input
                type="text"
                name="frecuenciaPagoOtra"
                className="w-full mt-1.5 py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="Especifique (ej. Todos los lunes)"
                value={formData.frecuenciaPagoOtra}
                onChange={handleChange}
              />
            )}
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">
              ¿Cuándo espera pagar el monto? <span className="text-[0.7rem] text-(--text-muted) font-normal">(Opcional)</span>
            </label>
            <DatePicker
              name="fechaEsperadaPago"
              value={formData.fechaEsperadaPago}
              onChange={handleChange}
              placeholder="DD/MM/AAAA"
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Municipio / Domicilio</label>
            <input
              type="text"
              name="domicilioCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed read-only:bg-(--bg-muted) read-only:text-(--text-muted) read-only:cursor-not-allowed"
              placeholder="Ej. San Salvador"
              value={formData.domicilioCliente}
              onChange={handleChange}
              required
            />
          </div>

          <div className="flex flex-col gap-[0.4rem] mb-0.5 md:col-span-2 xl:col-span-3">
            <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Dirección Completa</label>
            <textarea
              name="direccionCliente"
              className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-2xl min-h-22.5 resize-y text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed"
              placeholder="Colonia, calle, pasaje, # casa..."
              value={formData.direccionCliente}
              onChange={handleChange}
            />
          </div>
        </div>

        {/* DUI Image Upload Area */}
        <div className="mt-3.5 p-3.5 bg-(--bg-surface) rounded-2xl border border-(--border-light) shadow-(--shadow-xs)">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-sm font-bold text-(--text-primary)">Fotografías del Documento DUI</h4>
              <p className="text-xs text-(--text-muted) mt-0.5">Seleccione las imágenes del frente y reverso del documento (JPG, PNG o WEBP, máx. 5 MB)</p>
            </div>
          </div>

          {fileError && (
            <div className="mb-3.5 p-2.5 px-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{fileError}</span>
            </div>
          )}

          <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
            {/* DUI Frente */}
            <div className="flex flex-col gap-2">
              <span className="text-[0.8rem] font-semibold text-(--text-secondary) flex items-center justify-between">
                <span>DUI Frente {!isEditing && <span className="text-rose-500">*</span>}</span>
                {duiFrentePreview && (
                  <span className="text-[0.7rem] font-medium text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    {duiFrenteFile ? 'Nueva imagen' : 'Imagen guardada'}
                  </span>
                )}
              </span>

              <input
                ref={frenteInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/jpg"
                className="hidden"
                onChange={(e) => handleFileChange(e, 'duiFrente')}
              />

              {duiFrentePreview ? (
                <div className="relative group border border-(--border-light) rounded-xl overflow-hidden bg-slate-900/5 h-36 sm:h-40 flex items-center justify-center">
                  <img
                    src={duiFrentePreview}
                    alt="DUI Frente Preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center gap-2 p-2">
                    <button
                      type="button"
                      onClick={() => setExpandedPreview({ src: duiFrentePreview, title: 'DUI Frente' })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 text-white rounded-full text-xs font-semibold hover:bg-slate-900 transition cursor-pointer shadow-sm border-none"
                    >
                      <ZoomIn size={13} /> Ampliar
                    </button>
                    <button
                      type="button"
                      onClick={() => frenteInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-slate-800 rounded-full text-xs font-semibold hover:bg-slate-100 transition cursor-pointer shadow-sm border-none"
                    >
                      <Upload size={13} /> Cambiar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile('duiFrente')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 text-white rounded-full text-xs font-semibold hover:bg-rose-700 transition cursor-pointer shadow-sm border-none"
                    >
                      <Trash2 size={13} /> Quitar
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => frenteInputRef.current?.click()}
                  className="border-2 border-dashed border-(--border) hover:border-(--accent) rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-(--bg-input)/50 hover:bg-(--bg-surface) group h-36 sm:h-40"
                >
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-(--text-muted) group-hover:bg-emerald-50 group-hover:text-(--accent) flex items-center justify-center transition-colors mb-2">
                    <Upload size={18} />
                  </div>
                  <span className="text-xs font-bold text-(--text-primary) group-hover:text-(--accent) transition-colors">
                    Subir DUI Frente
                  </span>
                  <span className="text-[0.7rem] text-(--text-muted) mt-0.5">Haga clic para seleccionar archivo</span>
                </div>
              )}
              {/* Subtle camera option */}
              <button
                type="button"
                onClick={() => handleOpenCamera('duiFrente')}
                className="self-center inline-flex items-center justify-center gap-1.5 text-[0.74rem] text-(--text-muted) hover:text-(--text-primary) transition-colors py-1 px-3 rounded-full hover:bg-(--bg-input) border border-transparent hover:border-(--border) cursor-pointer"
              >
                <Camera size={13} className="text-(--text-muted)" /> Tomar foto con cámara
              </button>
            </div>

            {/* DUI Reverso */}
            <div className="flex flex-col gap-2">
              <span className="text-[0.8rem] font-semibold text-(--text-secondary) flex items-center justify-between">
                <span>DUI Reverso {!isEditing && <span className="text-rose-500">*</span>}</span>
                {duiVueltoPreview && (
                  <span className="text-[0.7rem] font-medium text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    {duiVueltoFile ? 'Nueva imagen' : 'Imagen guardada'}
                  </span>
                )}
              </span>

              <input
                ref={vueltoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/jpg"
                className="hidden"
                onChange={(e) => handleFileChange(e, 'duiVuelto')}
              />

              {duiVueltoPreview ? (
                <div className="relative group border border-(--border-light) rounded-xl overflow-hidden bg-slate-900/5 h-36 sm:h-40 flex items-center justify-center">
                  <img
                    src={duiVueltoPreview}
                    alt="DUI Reverso Preview"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center gap-2 p-2">
                    <button
                      type="button"
                      onClick={() => setExpandedPreview({ src: duiVueltoPreview, title: 'DUI Reverso' })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 text-white rounded-full text-xs font-semibold hover:bg-slate-900 transition cursor-pointer shadow-sm border-none"
                    >
                      <ZoomIn size={13} /> Ampliar
                    </button>
                    <button
                      type="button"
                      onClick={() => vueltoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-slate-800 rounded-full text-xs font-semibold hover:bg-slate-100 transition cursor-pointer shadow-sm border-none"
                    >
                      <Upload size={13} /> Cambiar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile('duiVuelto')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 text-white rounded-full text-xs font-semibold hover:bg-rose-700 transition cursor-pointer shadow-sm border-none"
                    >
                      <Trash2 size={13} /> Quitar
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => vueltoInputRef.current?.click()}
                  className="border-2 border-dashed border-(--border) hover:border-(--accent) rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-(--bg-input)/50 hover:bg-(--bg-surface) group h-36 sm:h-40"
                >
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-(--text-muted) group-hover:bg-emerald-50 group-hover:text-(--accent) flex items-center justify-center transition-colors mb-2">
                    <Upload size={18} />
                  </div>
                  <span className="text-xs font-bold text-(--text-primary) group-hover:text-(--accent) transition-colors">
                    Subir DUI Reverso
                  </span>
                  <span className="text-[0.7rem] text-(--text-muted) mt-0.5">Haga clic para seleccionar archivo</span>
                </div>
              )}

              {/* Subtle camera option */}
              <button
                type="button"
                onClick={() => handleOpenCamera('duiVuelto')}
                className="self-center inline-flex items-center justify-center gap-1.5 text-[0.74rem] text-(--text-muted) hover:text-(--text-primary) transition-colors py-1 px-3 rounded-full hover:bg-(--bg-input) border border-transparent hover:border-(--border) cursor-pointer"
              >
                <Camera size={13} className="text-(--text-muted)" /> Tomar foto con cámara
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-[0.4rem] mb-0.5 mt-4">
          <label className="text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)">Comentarios u Observaciones</label>
          <textarea
            name="comentarios"
            className="w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-2xl min-h-22.5 resize-y text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim) disabled:bg-(--bg-muted) disabled:text-(--text-muted) disabled:cursor-not-allowed"
            placeholder="Notas del récord crediticio o comportamiento"
            value={formData.comentarios}
            onChange={handleChange}
          />
        </div>

          </div>

          {/* Columna Derecha: Acciones y Plantillas (estilo ContractModal) */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4 lg:sticky lg:top-0">
            {/* Tarjeta: Acciones del Cliente */}
            <div className="bg-(--bg-surface) border border-(--border-light) rounded-xl p-4 flex flex-col gap-2.5 shadow-xs">
              <span className="text-[0.72rem] font-black uppercase tracking-wider text-(--text-muted)">
                Guardar Registro
              </span>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-transparent cursor-pointer transition-all duration-180 ease-in-out font-sans font-semibold py-2.5 px-5 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) hover:shadow-[0_6px_20px_var(--accent-shadow)]"
              >
                <Check size={18} /> {isEditing ? 'Guardar Cambios' : 'Registrar Cliente'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] cursor-pointer transition-all duration-180 ease-in-out font-sans font-semibold py-2 px-5 text-sm bg-(--bg-surface) text-(--text-secondary) border-(--border) shadow-(--shadow-xs) hover:bg-(--bg-hover) hover:border-[#cbd5e1]"
              >
                Cancelar
              </button>
            </div>

            {/* Tarjeta: Plantillas Word e Impresión */}
            <div className="bg-(--bg-surface) border border-(--border-light) rounded-xl p-4 flex flex-col gap-3.5 shadow-xs">
              <div className="flex items-center gap-1.5 pb-2 border-b border-(--border-light)">
                <FileText size={15} className="text-emerald-700" />
                <span className="text-[0.72rem] font-black uppercase tracking-wider text-emerald-800">
                  Plantillas del Cliente
                </span>
              </div>

              {/* Conoce a tu cliente */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-(--text-primary)">Conoce a tu cliente</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDocAction('conoce_tu_cliente', 'download')}
                    disabled={!!activeDocAction}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-300 cursor-pointer transition-all font-semibold py-2 px-3 text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                    title="Descargar Word Conoce a tu cliente (.docx)"
                  >
                    {isBusyDoc('conoce_tu_cliente', 'download') ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                    {isBusyDoc('conoce_tu_cliente', 'download') ? 'Generando...' : 'Word'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDocAction('conoce_tu_cliente', 'print')}
                    disabled={!!activeDocAction}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 cursor-pointer transition-all font-semibold py-2 px-3 text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                    title="Imprimir directamente Conoce a tu cliente"
                  >
                    {isBusyDoc('conoce_tu_cliente', 'print') ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
                    {isBusyDoc('conoce_tu_cliente', 'print') ? 'Preparando...' : 'Imprimir'}
                  </button>
                </div>
              </div>

              {/* Autorización de manejo de datos */}
              <div className="flex flex-col gap-1.5 pt-2.5 border-t border-(--border-light)">
                <span className="text-xs font-bold text-(--text-primary)">Autorización de manejo de datos</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDocAction('autorizacion_datos', 'download')}
                    disabled={!!activeDocAction}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-300 cursor-pointer transition-all font-semibold py-2 px-3 text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                    title="Descargar Word Autorización de datos personales (.docx)"
                  >
                    {isBusyDoc('autorizacion_datos', 'download') ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                    {isBusyDoc('autorizacion_datos', 'download') ? 'Generando...' : 'Word'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDocAction('autorizacion_datos', 'print')}
                    disabled={!!activeDocAction}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 cursor-pointer transition-all font-semibold py-2 px-3 text-xs disabled:opacity-60 disabled:cursor-not-allowed"
                    title="Imprimir directamente Autorización de datos personales"
                  >
                    {isBusyDoc('autorizacion_datos', 'print') ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
                    {isBusyDoc('autorizacion_datos', 'print') ? 'Preparando...' : 'Imprimir'}
                  </button>
                </div>
              </div>
            </div>

            {/* Sección Lista Negra / No Atender */}
        <div className={`p-4 rounded-xl border transition-all shadow-xs ${
          formData.listaNegra 
            ? 'bg-rose-50/80 border-rose-300 shadow-xs' 
            : 'bg-slate-50/70 border-slate-200'
        }`}>
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                formData.listaNegra ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-600'
              }`}>
                <ShieldAlert size={18} />
              </div>
              <div>
                <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  Lista Negra (No Atender)
                  {formData.listaNegra && (
                    <span className="text-[0.68rem] bg-rose-600 text-white font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
                      Activado
                    </span>
                  )}
                </span>
                <p className="text-xs text-slate-500 m-0">
                  Advierte al personal que no se debe realizar contratos ni transacciones con este cliente.
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                name="listaNegra"
                checked={formData.listaNegra}
                onChange={(e) => setFormData(prev => ({ ...prev, listaNegra: e.target.checked }))}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600"></div>
            </label>
          </div>

          {formData.listaNegra && (
            <div className="mt-3.5 pt-3 border-t border-rose-200 flex flex-col gap-1.5 animate-[fadeIn_0.15s_ease]">
              <label className="text-[0.78rem] font-bold text-rose-900 flex items-center gap-1.5">
                <AlertCircle size={14} className="text-rose-600" />
                Motivo de inclusión en lista negra:
              </label>
              <input
                type="text"
                name="motivoListaNegra"
                value={formData.motivoListaNegra}
                onChange={handleChange}
                placeholder="Ej. Intento de empeño con prenda no legítima, morosidad extrema, agresión..."
                className="w-full py-2 px-3.5 bg-white border border-rose-300 rounded-xl text-xs text-slate-800 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200 placeholder:text-slate-400"
              />
              <span className="text-[0.7rem] text-rose-700 italic">
                Este motivo se mostrará en las advertencias del expediente y en la selección de contratos.
              </span>
            </div>
          )}
        </div>
          </div>
        </div>
      </form>

      <Modal
        isOpen={kycAlert.isOpen}
        onClose={() => setKycAlert((prev) => ({ ...prev, isOpen: false }))}
        title={kycAlert.title}
        maxWidth="440px"
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              kycAlert.variant === 'danger'
                ? 'bg-rose-50 text-rose-600 border border-rose-200'
                : 'bg-amber-50 text-amber-600 border border-amber-200'
            }`}>
              <AlertCircle size={20} />
            </div>
            <p className="text-sm text-(--text-secondary) leading-relaxed m-0 pt-1">
              {kycAlert.message}
            </p>
          </div>
          <div className="flex justify-end pt-2 border-t border-(--border-light)">
            <button
              type="button"
              onClick={() => setKycAlert((prev) => ({ ...prev, isOpen: false }))}
              className="inline-flex items-center justify-center rounded-full border-[1.5px] border-transparent cursor-pointer transition-all font-semibold py-2 px-5 text-sm bg-(--accent) text-white hover:bg-(--accent-hover)"
            >
              Entendido
            </button>
          </div>
        </div>
      </Modal>

      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        title={cameraTargetField === 'duiFrente' ? 'Tomar Foto - DUI Frente' : 'Tomar Foto - DUI Reverso'}
        onCapture={handleCameraCapture}
      />

      {/* Lightbox Modal de Previsualización */}
      {expandedPreview && (
        <div
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-600 flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease]"
          onClick={() => setExpandedPreview(null)}
        >
          <div
            className="bg-(--bg-surface) rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full flex flex-col overflow-hidden max-h-[90vh] animate-[modalIn_0.2s_ease]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 px-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <h3 className="text-base font-extrabold text-slate-800">{expandedPreview.title}</h3>
              <button
                type="button"
                onClick={() => setExpandedPreview(null)}
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-6 flex items-center justify-center overflow-auto max-h-[75vh] bg-slate-900/5">
              <img
                src={expandedPreview.src}
                alt={expandedPreview.title}
                className="max-w-full max-h-[70vh] object-contain rounded-xl shadow-md border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};
