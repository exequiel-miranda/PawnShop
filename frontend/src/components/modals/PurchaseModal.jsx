import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../ui/Modal';
import { DatePicker } from '../ui/DatePicker';
import { Check, UserPlus, Upload, Camera, ZoomIn, Trash2, X, AlertCircle, ShoppingBag, Info } from 'lucide-react';
import { ClientModal } from './ClientModal';
import { CameraCaptureModal } from './CameraCaptureModal';
import { clientService } from '../../services/clientService';
import { Toast } from '../ui/Toast';
import { getDuiUrl } from '../../utils/duiUrl';
import { formatDui } from '../../utils/formatDui';

export const PurchaseModal = ({ isOpen, onClose, purchase = null, clients = [], employees = [], onSave, onClientCreated }) => {
  const isEditing = !!purchase;
  const prevOpenRef = useRef(false);

  const activeEmployees = (employees || []).filter(
    (e) => e && e.estado !== false && e.activo !== false && e.estado !== 'Inactivo'
  );

  /**
   * Normaliza un valor de precio ingresado por el usuario.
   * Acepta formatos: "1985", "1.985", "1,985", "1985.50", "1985,50"
   * Regla: si hay exactamente un separador con 3 dígitos al final → separador de miles.
   *        si hay exactamente un separador con 1 o 2 dígitos al final → separador decimal.
   * Devuelve siempre un número con punto decimal (ej. 1985, 1985.50).
   */
  const parsePriceInput = (raw) => {
    if (raw === '' || raw === null || raw === undefined) return '';
    const str = String(raw).trim();
    // Remove currency symbol if present
    const cleaned = str.replace(/^\$\s*/, '');
    // Count separators
    const commas = (cleaned.match(/,/g) || []).length;
    const dots = (cleaned.match(/\./g) || []).length;

    let normalized = cleaned;

    if (commas === 0 && dots === 0) {
      // Plain integer like "1985"
      normalized = cleaned;
    } else if (commas === 0 && dots === 1) {
      // Could be thousands "1.985" or decimal "1985.50"
      const parts = cleaned.split('.');
      if (parts[1].length === 3) {
        // Thousands separator → remove dot
        normalized = parts.join('');
      } else {
        // Decimal separator → keep as is
        normalized = cleaned;
      }
    } else if (dots === 0 && commas === 1) {
      // Could be thousands "1,985" or decimal "1985,50"
      const parts = cleaned.split(',');
      if (parts[1].length === 3) {
        // Thousands separator → remove comma
        normalized = parts.join('');
      } else {
        // Decimal comma → convert to dot
        normalized = parts.join('.');
      }
    } else if (commas > 0 && dots > 0) {
      // Mixed: e.g. "1,985.50" or "1.985,50"
      if (cleaned.indexOf(',') < cleaned.indexOf('.')) {
        // Comma as thousands, dot as decimal: "1,985.50"
        normalized = cleaned.replace(/,/g, '');
      } else {
        // Dot as thousands, comma as decimal: "1.985,50"
        normalized = cleaned.replace(/\./g, '').replace(',', '.');
      }
    } else if (dots > 1) {
      // Multiple dots as thousands separators: "1.985.000"
      normalized = cleaned.replace(/\./g, '');
    } else if (commas > 1) {
      // Multiple commas as thousands separators: "1,985,000"
      normalized = cleaned.replace(/,/g, '');
    }

    const num = parseFloat(normalized);
    return isNaN(num) ? '' : String(num);
  };

  const getTodayDateStr = () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const [formData, setFormData] = useState({
    idCompra: '',
    numeroRecibo: '',
    idEmpleado: activeEmployees[0]?.idEmpleado || employees[0]?.idEmpleado || '',
    nombreEmpleado: activeEmployees[0]?.nombreEmpleado || employees[0]?.nombreEmpleado || '',
    idCliente: '',
    nombreCliente: '',
    duiCliente: '',
    fechaExpedicionDocCliente: '',
    nitCliente: '',
    direccionCliente: '',
    telefonoCliente: '',
    fotoDocumento: '',
    duiFrente: '',
    duiVuelto: '',
    prenda: '',
    descripcion: '',
    precio: '',
    precioCompra: '',
    fechaCompra: getTodayDateStr(),
    valorVenta: '',
    fechaVenta: ''
  });

  const [duiFrenteFile, setDuiFrenteFile] = useState(null);
  const [duiVueltoFile, setDuiVueltoFile] = useState(null);
  const [duiFrentePreview, setDuiFrentePreview] = useState('');
  const [duiVueltoPreview, setDuiVueltoPreview] = useState('');
  const [cameraTargetField, setCameraTargetField] = useState('duiFrente');
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [expandedPreview, setExpandedPreview] = useState(null);
  const [fileError, setFileError] = useState('');

  const frenteInputRef = useRef(null);
  const vueltoInputRef = useRef(null);

  const [clientSearch, setClientSearch] = useState('');
  const [isClientDropdownOpen, setIsClientDropdownOpen] = useState(false);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [localClients, setLocalClients] = useState(clients);

  useEffect(() => {
    setLocalClients(clients);
  }, [clients]);

  // Sync client search when idCliente changes or is cleared
  useEffect(() => {
    if (formData.idCliente) {
      const selectedClient = localClients.find(c => String(c.idCliente) === String(formData.idCliente));
      if (selectedClient && !clientSearch) {
        setClientSearch(`${selectedClient.nombreCliente}${selectedClient.duiCliente ? ` - DUI: ${selectedClient.duiCliente}` : ''}`);
      }
    }
  }, [formData.idCliente, localClients]);

  const filteredClients = localClients.filter(c =>
    c.activo !== false && c.estado !== 'Inactivo' &&
    ((c.nombreCliente && c.nombreCliente.toLowerCase().includes(clientSearch.toLowerCase())) ||
      (c.duiCliente && c.duiCliente.includes(clientSearch)))
  );

  // Initialize form only when the modal opens
  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (!justOpened) return;

    setFileError('');
    if (purchase) {
      const pCompra = purchase.precioCompra !== undefined && purchase.precioCompra !== null ? purchase.precioCompra : (purchase.precio || '');
      const pDesc = purchase.descripcion || purchase.prenda || '';
      const pFechaCompra = purchase.fechaCompra ? purchase.fechaCompra.slice(0, 10) : getTodayDateStr();
      const pFrente = purchase.duiFrente || purchase.fotoDocumento || '';
      const pVuelto = purchase.duiVuelto || '';

      setFormData({
        idCompra: purchase.idCompra || '',
        numeroRecibo: purchase.numeroRecibo || (purchase.idCompra ? `REC-${String(purchase.idCompra).padStart(5, '0')}` : ''),
        idEmpleado: purchase.idEmpleado || activeEmployees[0]?.idEmpleado || employees[0]?.idEmpleado || '',
        nombreEmpleado: purchase.nombreEmpleado || '',
        idCliente: purchase.idCliente || '',
        nombreCliente: purchase.nombreCliente || '',
        duiCliente: purchase.duiCliente || '',
        fechaExpedicionDocCliente: purchase.fechaExpedicionDocCliente || '',
        nitCliente: purchase.nitCliente || '',
        direccionCliente: purchase.direccionCliente || '',
        telefonoCliente: purchase.telefonoCliente || '',
        fotoDocumento: pFrente,
        duiFrente: pFrente,
        duiVuelto: pVuelto,
        prenda: pDesc,
        descripcion: pDesc,
        precio: pCompra,
        precioCompra: pCompra,
        fechaCompra: pFechaCompra,
        valorVenta: purchase.valorVenta !== undefined && purchase.valorVenta !== null ? purchase.valorVenta : '',
        fechaVenta: purchase.fechaVenta ? purchase.fechaVenta.slice(0, 10) : ''
      });

      setDuiFrentePreview(getDuiUrl(pFrente));
      setDuiVueltoPreview(getDuiUrl(pVuelto));
      setDuiFrenteFile(null);
      setDuiVueltoFile(null);

      if (purchase.nombreCliente) {
        setClientSearch(`${purchase.nombreCliente}${purchase.duiCliente ? ` - DUI: ${purchase.duiCliente}` : ''}`);
      } else {
        setClientSearch('');
      }
    } else {
      setFormData({
        idCompra: '',
        numeroRecibo: '',
        idEmpleado: activeEmployees[0]?.idEmpleado || employees[0]?.idEmpleado || '',
        nombreEmpleado: activeEmployees[0]?.nombreEmpleado || employees[0]?.nombreEmpleado || '',
        idCliente: '',
        nombreCliente: '',
        duiCliente: '',
        fechaExpedicionDocCliente: '',
        nitCliente: '',
        direccionCliente: '',
        telefonoCliente: '',
        fotoDocumento: '',
        duiFrente: '',
        duiVuelto: '',
        prenda: '',
        descripcion: '',
        precio: '',
        precioCompra: '',
        fechaCompra: getTodayDateStr(),
        valorVenta: '',
        fechaVenta: ''
      });
      setDuiFrentePreview('');
      setDuiVueltoPreview('');
      setDuiFrenteFile(null);
      setDuiVueltoFile(null);
      setClientSearch('');
    }
  }, [isOpen]);

  const PRICE_FIELDS = ['precioCompra', 'precio', 'valorVenta'];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      // For price fields, store the raw text while typing (normalize on blur/save)
      const next = { ...prev, [name]: value };
      if (name === 'prenda') next.descripcion = value;
      if (name === 'descripcion') next.prenda = value;
      if (name === 'precioCompra') next.precio = value;
      if (name === 'precio') next.precioCompra = value;
      if (name === 'idEmpleado') {
        const emp = employees.find(x => String(x.idEmpleado) === String(value));
        if (emp) next.nombreEmpleado = emp.nombreEmpleado;
      }
      return next;
    });
  };

  // Normalizes price when the user leaves the field (on blur)
  const handlePriceBlur = (e) => {
    const { name, value } = e.target;
    if (!PRICE_FIELDS.includes(name)) return;
    const parsed = parsePriceInput(value);
    setFormData((prev) => {
      const next = { ...prev, [name]: parsed };
      if (name === 'precioCompra') next.precio = parsed;
      if (name === 'precio') next.precioCompra = parsed;
      return next;
    });
  };

  const handleSelectClient = (cli) => {
    if (!cli) return;
    const frente = cli.duiFrente || cli.fotoDocumento || '';
    const vuelto = cli.duiVuelto || '';

    setFormData((prev) => ({
      ...prev,
      idCliente: cli.idCliente,
      nombreCliente: cli.nombreCliente || '',
      duiCliente: cli.duiCliente || '',
      fechaExpedicionDocCliente: cli.fechaExpedicionDocCliente || '',
      nitCliente: cli.nitCliente || '',
      direccionCliente: cli.direccionCliente || '',
      telefonoCliente: cli.telefonoCliente || '',
      fotoDocumento: frente,
      duiFrente: frente,
      duiVuelto: vuelto
    }));

    setDuiFrentePreview(frente ? getDuiUrl(frente) : '');
    setDuiVueltoPreview(vuelto ? getDuiUrl(vuelto) : '');
    setDuiFrenteFile(null);
    setDuiVueltoFile(null);
    setFileError('');

    setClientSearch(`${cli.nombreCliente}${cli.duiCliente ? ` - DUI: ${cli.duiCliente}` : ''}`);
    setIsClientDropdownOpen(false);
  };

  const handleFileChange = (e, field) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!allowed.includes(file.type)) {
      setFileError('Tipo de archivo no permitido. Solo se aceptan imágenes JPG, PNG o WEBP.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFileError('La imagen no debe superar los 5 MB de tamaño.');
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
      setFormData(prev => ({ ...prev, duiFrente: '', fotoDocumento: '' }));
      if (frenteInputRef.current) frenteInputRef.current.value = '';
    } else {
      setDuiVueltoFile(null);
      setDuiVueltoPreview('');
      setFormData(prev => ({ ...prev, duiVuelto: '' }));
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
    setIsCameraOpen(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.nombreCliente?.trim()) {
      setToast({ message: 'El nombre del cliente es obligatorio.', type: 'error' });
      return;
    }

    if (!formData.descripcion?.trim() && !formData.prenda?.trim()) {
      setToast({ message: 'La descripción del bien o producto es obligatoria.', type: 'error' });
      return;
    }

    const precioFinal = parsePriceInput(formData.precioCompra || formData.precio);
    const valorVentaFinal = parsePriceInput(formData.valorVenta);
    if (!precioFinal || Number(precioFinal) <= 0) {
      setToast({ message: 'El precio de compra debe ser mayor a 0.', type: 'error' });
      return;
    }

    if (!formData.fechaExpedicionDocCliente) {
      setToast({ message: 'La fecha de expedición del DUI es obligatoria para el recibo de compra.', type: 'error' });
      return;
    }

    const hasNewFiles = duiFrenteFile || duiVueltoFile;

    // Build submission
    if (hasNewFiles) {
      const submission = new FormData();
      if (formData.idCompra) submission.append('idCompra', String(formData.idCompra));
      if (formData.numeroRecibo) submission.append('numeroRecibo', formData.numeroRecibo.trim());
      if (formData.idEmpleado) submission.append('idEmpleado', String(formData.idEmpleado));
      if (formData.nombreEmpleado) submission.append('nombreEmpleado', formData.nombreEmpleado.trim());
      if (formData.idCliente) submission.append('idCliente', String(formData.idCliente));
      submission.append('nombreCliente', formData.nombreCliente.trim());
      submission.append('duiCliente', formData.duiCliente?.trim() || '');
      submission.append('fechaExpedicionDocCliente', formData.fechaExpedicionDocCliente || '');
      submission.append('nitCliente', formData.nitCliente?.trim() || '');
      submission.append('direccionCliente', formData.direccionCliente?.trim() || '');
      submission.append('telefonoCliente', formData.telefonoCliente?.trim() || '');
      submission.append('prenda', (formData.prenda || formData.descripcion).trim());
      submission.append('descripcion', (formData.descripcion || formData.prenda).trim());
      submission.append('precio', String(precioFinal));
      submission.append('precioCompra', String(precioFinal));
      submission.append('fechaCompra', formData.fechaCompra || getTodayDateStr());
      if (valorVentaFinal !== '' && valorVentaFinal !== null) {
        submission.append('valorVenta', String(valorVentaFinal));
      }
      if (formData.fechaVenta) {
        submission.append('fechaVenta', formData.fechaVenta);
      }

      if (duiFrenteFile) {
        submission.append('duiFrente', duiFrenteFile);
        submission.append('fotoDocumento', duiFrenteFile);
      } else if (formData.duiFrente || formData.fotoDocumento) {
        submission.append('duiFrente', formData.duiFrente || formData.fotoDocumento);
        submission.append('fotoDocumento', formData.duiFrente || formData.fotoDocumento);
      }

      if (duiVueltoFile) {
        submission.append('duiVuelto', duiVueltoFile);
      } else if (formData.duiVuelto) {
        submission.append('duiVuelto', formData.duiVuelto);
      }

      onSave(submission);
    } else {
      const finalFrente = formData.duiFrente || formData.fotoDocumento || duiFrentePreview || '';
      const finalVuelto = formData.duiVuelto || duiVueltoPreview || '';

      const payload = {
        ...formData,
        numeroRecibo: formData.numeroRecibo?.trim(),
        nombreCliente: formData.nombreCliente?.trim(),
        duiCliente: formData.duiCliente?.trim() || '',
        fechaExpedicionDocCliente: formData.fechaExpedicionDocCliente || '',
        nitCliente: formData.nitCliente?.trim() || '',
        direccionCliente: formData.direccionCliente?.trim() || '',
        telefonoCliente: formData.telefonoCliente?.trim() || '',
        prenda: (formData.prenda || formData.descripcion).trim(),
        descripcion: (formData.descripcion || formData.prenda).trim(),
        precio: Number(precioFinal),
        precioCompra: Number(precioFinal),
        fechaCompra: formData.fechaCompra || getTodayDateStr(),
        valorVenta: valorVentaFinal !== '' && valorVentaFinal !== null ? Number(valorVentaFinal) : null,
        fechaVenta: formData.fechaVenta || '',
        fotoDocumento: finalFrente,
        duiFrente: finalFrente,
        duiVuelto: finalVuelto
      };
      onSave(payload);
    }
  };

  const handleSaveClient = async (cliData) => {
    try {
      const newClient = await clientService.create(cliData);
      setToast({ message: 'Cliente registrado correctamente.', type: 'success' });
      setIsClientModalOpen(false);

      if (newClient) {
        setLocalClients(prev => [newClient, ...prev.filter(c => c.idCliente !== newClient.idCliente)]);
        handleSelectClient(newClient);
        if (onClientCreated) onClientCreated(newClient);
      }
    } catch (e) {
      setToast({ message: e.message || 'Error al guardar cliente.', type: 'error' });
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Editar Compra ${formData.idCompra}` : 'Registrar Nueva Compra Directa'}
      subtitle="Complete los datos del recibo, cliente vendedor, documento y producto"
      maxWidth="96vw"
      disableBackdropClose={true}
    >
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 xl:col-span-9 min-w-0 flex flex-col gap-4">
        {/* SECCIÓN 1: Datos del Recibo y Empleado */}
        <div className="bg-(--bg-muted)/40 border border-(--border-light) rounded-2xl p-4.5">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-(--border-light)">
            <span className="w-2.5 h-2.5 rounded-full bg-(--accent)" />
            <h4 className="text-xs font-bold text-(--text-primary) uppercase tracking-wider">
              Datos del Recibo y Empleado
            </h4>
          </div>

          <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
                No. De Recibo <span className="text-[0.68rem] text-(--text-muted) font-normal">(Opcional)</span>
              </label>
              <input
                type="text"
                name="numeroRecibo"
                className="w-full py-[0.55rem] px-3.5 bg-(--bg-surface) border border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="Ej. REC-00123"
                value={formData.numeroRecibo}
                onChange={handleChange}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
                Empleado Emisor <span className="text-rose-500">*</span>
              </label>
              <select
                name="idEmpleado"
                className="w-full py-[0.55rem] px-3.5 bg-(--bg-surface) border border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)]"
                value={formData.idEmpleado}
                onChange={handleChange}
                required
              >
                {activeEmployees.map((emp) => (
                  <option key={emp.idEmpleado} value={emp.idEmpleado}>
                    {emp.nombreEmpleado} {emp.alias ? `(${emp.alias})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
                Fecha de Compra <span className="text-rose-500">*</span>
              </label>
              <DatePicker
                name="fechaCompra"
                value={formData.fechaCompra}
                onChange={handleChange}
                placeholder="DD/MM/AAAA"
                required
              />
            </div>
          </div>
        </div>

        {/* SECCIÓN 2: Cliente Vendedor */}
        <div className="bg-(--bg-muted)/40 border border-(--border-light) rounded-2xl p-4.5">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-(--border-light)">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-(--accent)" />
              <h4 className="text-xs font-bold text-(--text-primary) uppercase tracking-wider">
                Cliente Vendedor
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setIsClientModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-(--accent) hover:text-(--accent-hover) cursor-pointer"
            >
              <UserPlus size={14} /> Registrar Nuevo Cliente
            </button>
          </div>

          {/* Autocomplete buscador de cliente */}
          <div className="relative mb-3.5">
            <label className="text-[0.78rem] font-semibold text-(--text-secondary) block mb-1">
              Buscar Cliente Existente
            </label>
            <input
              type="text"
              className="w-full py-[0.55rem] px-3.5 bg-(--bg-surface) border border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
              placeholder="Escriba el nombre o DUI para autocompletar..."
              value={clientSearch}
              onChange={(e) => {
                setClientSearch(e.target.value);
                setIsClientDropdownOpen(true);
              }}
              onFocus={() => setIsClientDropdownOpen(true)}
            />
            {isClientDropdownOpen && (
              <ul className="absolute left-0 right-0 top-full mt-1 bg-(--bg-surface) border-[1.5px] border-(--border) rounded-xl shadow-lg max-h-60 overflow-y-auto z-50">
                <li
                  onClick={() => {
                    setIsClientDropdownOpen(false);
                    setIsClientModalOpen(true);
                  }}
                  className="py-2.5 px-4 bg-(--accent-light) text-(--accent) font-bold text-sm cursor-pointer hover:bg-(--accent) hover:text-white transition-colors flex items-center gap-2 border-b border-(--border-light) sticky top-0"
                >
                  <UserPlus size={16} /> Agregar nuevo cliente
                </li>
                {filteredClients.map((cli) => (
                  <li
                    key={cli.idCliente}
                    onClick={() => handleSelectClient(cli)}
                    className="p-2.5 px-3.5 hover:bg-(--bg-hover) cursor-pointer flex justify-between items-center text-xs border-b border-(--border-light) last:border-none"
                  >
                    <span className="font-semibold text-(--text-primary)">{cli.nombreCliente}</span>
                    <span className="text-(--text-muted) font-mono">{cli.duiCliente || 'Sin DUI'}</span>
                  </li>
                ))}
                {filteredClients.length === 0 && (
                  <li className="py-3 px-4 text-sm text-(--text-muted) text-center">
                    No se encontraron clientes
                  </li>
                )}
              </ul>
            )}
          </div>

          <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
                Nombre Completo del Cliente <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="nombreCliente"
                className="w-full py-[0.55rem] px-3.5 bg-(--bg-surface) border border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="Nombre del vendedor"
                value={formData.nombreCliente}
                onChange={handleChange}
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
                Número de DUI
              </label>
              <input
                type="text"
                name="duiCliente"
                className="w-full py-[0.55rem] px-3.5 bg-(--bg-surface) border border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="00000000-0"
                value={formData.duiCliente}
                onChange={(e) => handleChange({ target: { name: 'duiCliente', value: formatDui(e.target.value) } })}
                maxLength={10}
                inputMode="numeric"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
                Fecha de Expedición del DUI{' '}
                <span className="text-rose-500">*</span>
              </label>
              <DatePicker
                name="fechaExpedicionDocCliente"
                value={formData.fechaExpedicionDocCliente}
                onChange={handleChange}
                placeholder="DD/MM/AAAA"
                maxDate={new Date().toISOString().slice(0, 10)}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
                Teléfono de Contacto
              </label>
              <input
                type="text"
                name="telefonoCliente"
                className="w-full py-[0.55rem] px-3.5 bg-(--bg-surface) border border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="0000-0000"
                value={formData.telefonoCliente}
                onChange={handleChange}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
                Dirección Residencial
              </label>
              <input
                type="text"
                name="direccionCliente"
                className="w-full py-[0.55rem] px-3.5 bg-(--bg-surface) border border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="Municipio, colonia, calle..."
                value={formData.direccionCliente}
                onChange={handleChange}
              />
            </div>
          </div>
        </div>

        {/* SECCIÓN 3: Fotografías del Documento DUI (Frente y Reverso) */}
        <div className="bg-(--bg-muted)/40 border border-(--border-light) rounded-2xl p-4.5">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-(--border-light)">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-(--accent)" />
              <div>
                <h4 className="text-xs font-bold text-(--text-primary) uppercase tracking-wider">
                  Fotografías del Documento DUI
                </h4>
                <p className="text-[0.72rem] text-(--text-muted) mt-0.5">
                  Seleccione las imágenes del frente y reverso del documento (JPG, PNG o WEBP, máx. 5 MB)
                </p>
              </div>
            </div>
            {(duiFrentePreview || duiVueltoPreview) && (
              <span className="text-[0.7rem] font-medium text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                {duiFrenteFile || duiVueltoFile ? 'Nuevas imágenes' : 'Imágenes registradas'}
              </span>
            )}
          </div>

          {fileError && (
            <div className="mb-3.5 p-2.5 px-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{fileError}</span>
            </div>
          )}

          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
            {/* DUI Frente */}
            <div className="flex flex-col gap-2">
              <span className="text-[0.8rem] font-semibold text-(--text-secondary) flex items-center justify-between">
                <span>DUI Frente</span>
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
                <div className="relative group border border-(--border-light) rounded-xl overflow-hidden bg-slate-900/5 aspect-4/2 flex items-center justify-center">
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
                  className="border-2 border-dashed border-(--border) hover:border-(--accent) rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-(--bg-surface) hover:bg-emerald-50/20 group aspect-4/2"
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
                className="self-center inline-flex items-center justify-center gap-1.5 text-[0.74rem] text-(--text-muted) hover:text-(--text-primary) transition-colors py-1 px-3 rounded-full hover:bg-(--bg-surface) border border-transparent hover:border-(--border) cursor-pointer"
              >
                <Camera size={13} className="text-(--text-muted)" /> Tomar foto con cámara
              </button>
            </div>

            {/* DUI Reverso */}
            <div className="flex flex-col gap-2">
              <span className="text-[0.8rem] font-semibold text-(--text-secondary) flex items-center justify-between">
                <span>DUI Reverso</span>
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
                <div className="relative group border border-(--border-light) rounded-xl overflow-hidden bg-slate-900/5 aspect-4/2 flex items-center justify-center">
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
                  className="border-2 border-dashed border-(--border) hover:border-(--accent) rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-(--bg-surface) hover:bg-emerald-50/20 group aspect-4/2"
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
                className="self-center inline-flex items-center justify-center gap-1.5 text-[0.74rem] text-(--text-muted) hover:text-(--text-primary) transition-colors py-1 px-3 rounded-full hover:bg-(--bg-surface) border border-transparent hover:border-(--border) cursor-pointer"
              >
                <Camera size={13} className="text-(--text-muted)" /> Tomar foto con cámara
              </button>
            </div>
          </div>
        </div>

        {/* SECCIÓN 4: Descripción del Bien y Valores */}
        <div className="bg-(--bg-muted)/40 border border-(--border-light) rounded-2xl p-4.5">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-(--border-light)">
            <span className="w-2.5 h-2.5 rounded-full bg-(--accent)" />
            <h4 className="text-xs font-bold text-(--text-primary) uppercase tracking-wider">
              Descripción del Bien o Producto y Valores
            </h4>
          </div>

          <div className="flex flex-col gap-1 mb-3.5">
            <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
              Descripción del Bien o Producto <span className="text-rose-500">*</span>
            </label>
            <textarea
              name="descripcion"
              className="w-full py-[0.55rem] px-3.5 bg-(--bg-surface) border border-(--border) rounded-2xl min-h-20 resize-y text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
              rows="3"
              placeholder="Detalle de la prenda o artículo (marca, modelo, número de serie, estado físico, etc.)..."
              value={formData.descripcion}
              onChange={handleChange}
              required
            />
          </div>

          <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
                Precio de Compra ($) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                inputMode="decimal"
                name="precioCompra"
                className="w-full py-[0.55rem] px-3.5 bg-(--bg-surface) border border-(--border) rounded-full text-(--text-primary) font-bold text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="Ej: 1985 o 1,985 o 1.985"
                value={formData.precioCompra}
                onChange={handleChange}
                onBlur={handlePriceBlur}
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary) flex items-center gap-1.5">
                <span>
                  Valor de Venta ($) <span className="text-[0.68rem] text-(--text-muted) font-normal">(Opcional)</span>
                </span>
                <span
                  className="relative group inline-flex items-center"
                  title="Este campo se llena únicamente hasta que el artículo ya se vendió"
                >
                  <Info size={14} className="text-sky-600 cursor-help shrink-0" />
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-56 p-2 rounded-xl bg-slate-900 text-white text-[0.7rem] font-normal leading-snug shadow-lg z-50 text-center">
                    Este campo se llena únicamente hasta que el artículo ya se vendió. También puedes usar el botón <strong>Vender</strong> en Acciones.
                  </span>
                </span>
              </label>
              <input
                type="text"
                inputMode="decimal"
                name="valorVenta"
                className="w-full py-[0.55rem] px-3.5 bg-(--bg-surface) border border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow] focus:border-(--accent) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)"
                placeholder="Ej: 2500 o 2,500 o 2.500"
                value={formData.valorVenta}
                onChange={handleChange}
                onBlur={handlePriceBlur}
              />
              <span className="text-[0.68rem] text-slate-500 flex items-center gap-1 pl-1">
                <Info size={11} className="text-sky-600 shrink-0" />
                Dejar vacío si aún está en inventario; llenar hasta que ya se vendió.
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[0.78rem] font-semibold text-(--text-secondary)">
                Fecha de Venta <span className="text-[0.68rem] text-(--text-muted) font-normal">(Opcional)</span>
              </label>
              <DatePicker
                name="fechaVenta"
                value={formData.fechaVenta}
                onChange={handleChange}
                placeholder="DD/MM/AAAA"
              />
            </div>
          </div>
        </div>
          </div>

          {/* Columna Derecha: Acciones */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4 lg:sticky lg:top-0">
            <div className="bg-(--bg-surface) border border-(--border-light) rounded-xl p-4 flex flex-col gap-2.5 shadow-xs">
              <span className="text-[0.72rem] font-black uppercase tracking-wider text-(--text-muted)">
                Guardar Registro
              </span>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-transparent cursor-pointer transition-all font-semibold py-2.5 px-6 text-sm bg-(--accent) text-white shadow-md hover:bg-(--accent-hover)"
              >
                <Check size={18} /> {isEditing ? 'Guardar Cambios' : 'Registrar Compra'}
              </button>
              <button
                type="button"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-(--border) cursor-pointer transition-all font-semibold py-2 px-5 text-sm bg-(--bg-surface) text-(--text-secondary) hover:bg-(--bg-hover)"
                onClick={onClose}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Modal para Crear Cliente al Vuelo */}
      <ClientModal
        isOpen={isClientModalOpen}
        onClose={() => setIsClientModalOpen(false)}
        client={null}
        onSave={handleSaveClient}
        disableBackdropClose={true}
      />

      {/* Modal de Cámara */}
      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        title={cameraTargetField === 'duiFrente' ? 'Tomar Foto - DUI Frente' : 'Tomar Foto - DUI Reverso'}
        onCapture={handleCameraCapture}
      />

      {/* Lightbox para previsualización ampliada */}
      {expandedPreview && (
        <div
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-600 flex items-center justify-center p-4"
          onClick={() => setExpandedPreview(null)}
        >
          <div
            className="bg-(--bg-surface) rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full flex flex-col overflow-hidden max-h-[90vh]"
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

      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'success' })} />
    </Modal>
  );
};
