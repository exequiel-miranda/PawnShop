import React, { useState, useEffect } from 'react';
import {
  FileText,
  Upload,
  Download,
  Trash2,
  RefreshCw,
  Plus,
  AlertCircle,
  CheckCircle2,
  Cloud,
  Edit2,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Search
} from 'lucide-react';
import { plantillaApi } from '../../services/apiClient';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ActionBtn } from '../ui/ActionBtn';
import { formatDate } from '../../utils/formatDate';

const PLANTILLAS_PREDEFINIDAS = [
  { clave: 'mutuo_base', label: 'Contrato de Mutuo (mutuo_base)' },
  { clave: 'declaracion_jurada_base', label: 'Declaración Jurada (declaracion_jurada_base)' },
  { clave: 'dacion_base', label: 'Contrato de Dación en Pago (dacion_base)' },
  { clave: 'ticket_base', label: 'Ticket de Contrato (ticket_base)' },
  { clave: 'recibo_apartado', label: 'Recibo de Apartado (recibo_apartado)' },
  { clave: 'recibo_compra', label: 'Recibo de Compra (recibo_compra)' },
  { clave: 'conoce_tu_cliente', label: 'Conoce a tu cliente (conoce_tu_cliente)' },
  { clave: 'autorizacion_datos', label: 'Autorización de Datos Personales (autorizacion_datos)' },
  { clave: 'personalizada', label: 'Otra / Personalizada...' },
];

const GLOSARIO_VARIABLES = {
  contrato: [
    { name: '${idContrato}', desc: 'ID del contrato, se generará en números para tickets.' },
    { name: '${idContratoLetras}', desc: 'ID del contrato, se generará en letras para mutuos y daciones.' },
    { name: '${prenda}', desc: 'Descripción de la prenda o artículo del contrato.' },
    { name: '${motivoPrestamo}', desc: 'Motivo o destino del préstamo ingresado.' },
    { name: '${plazo}', desc: 'Plazo del contrato en días (número).' },
    { name: '${plazoLetras}', desc: 'Plazo del contrato en letras.' },
    { name: '${fechaExpedicion}', desc: 'La fecha de expedición en formato dd/mm/aaaa.' },
    { name: '${fechaContratacion}', desc: 'Fecha de contratación/expedición en formato dd/mm/aaaa.' },
    { name: '${diaExpedicion}', desc: 'Día de expedición (2 dígitos).' },
    { name: '${mesExpedicion}', desc: 'Mes de expedición en letras (ej: noviembre).' },
    { name: '${yearExpedicion}', desc: 'Año de expedición (4 dígitos).' },
    { name: '${horasExpedicion}', desc: 'Hora de expedición (hh:mm).' },
    { name: '${fechaVencimiento}', desc: 'Fecha de vencimiento en formato dd/mm/aaaa.' },
    { name: '${diaVencimiento}', desc: 'Día de vencimiento (2 dígitos).' },
    { name: '${mesVencimiento}', desc: 'Mes de vencimiento en letras.' },
    { name: '${yearVencimiento}', desc: 'Año de vencimiento (4 dígitos).' },
    { name: '${cantidadPrestada}', desc: 'La cantidad prestada en números ($X.XX).' },
    { name: '${cantidadPrestadaLetras}', desc: 'La cantidad prestada en letras.' },
    { name: '${cantidadRenovar}', desc: 'Cantidad a pagar para renovar según el plazo del contrato.' },
    { name: '${cantidadRenovarLetras}', desc: 'Cantidad a pagar para renovar según el plazo del contrato en letras.' },
    { name: '${cantidadCancelar}', desc: 'Cantidad total para liquidar o cancelar el contrato ($X.XX).' },
    { name: '${cantidadPrestadaMasInteresLetras}', desc: 'La suma de la cantidad prestada más los intereses en letras.' },
    { name: '${interes}', desc: 'Porcentaje de interés pactado (ej: 9.4%).' },
    { name: '${interesLetras}', desc: 'Porcentaje o tasa de interés en letras.' },
    { name: '${cantidadHojas}', desc: 'Cantidad de hojas en letras (dos (2)).' },
    { name: '${nombreCliente}', desc: 'Nombre completo del cliente.' },
    { name: '${edadClienteLetras}', desc: 'Edad calculada del cliente en letras.' },
    { name: '${oficioCliente}', desc: 'Oficio o profesión del cliente.' },
    { name: '${domicilioCliente}', desc: 'Domicilio o departamento del cliente.' },
    { name: '${direccionCliente}', desc: 'Dirección completa de residencia del cliente.' },
    { name: '${tipoDocumentoNombre}', desc: 'Nombre del documento (Documento Único de Identidad).' },
    { name: '${duiCliente}', desc: 'Número de DUI del cliente.' },
    { name: '${duiClienteLetras}', desc: 'Dígitos del DUI del cliente escritos en letras uno a uno.' },
    { name: '${fechaExpedicionDocCliente}', desc: 'Fecha de expedición del DUI del cliente.' },
    { name: '${emailCliente}', desc: 'Correo electrónico del cliente.' },
    { name: '${ciudadaniaCliente}', desc: 'Nacionalidad o ciudadanía del cliente.' },
    { name: '${ocupacionActualCliente}', desc: 'Ocupación actual del cliente.' },
    { name: '${origenIngresosCliente}', desc: 'Origen de ingresos declarado por el cliente.' },
    { name: '${nombreEmpleado}', desc: 'Nombre completo del empleado responsable.' },
    { name: '${edadEmpleadoLetras}', desc: 'Edad del empleado en letras.' },
    { name: '${oficioEmpleado}', desc: 'Cargo u oficio del empleado.' },
    { name: '${duiEmpleado}', desc: 'Número de DUI del empleado.' },
    { name: '${duiEmpleadoLetras}', desc: 'Número de DUI del empleado en letras.' },
    { name: '${nitEmpleado}', desc: 'NIT del empleado.' }
  ],
  recibo_apartado: [
    { name: '${numeroRecibo}', desc: 'Número de recibo de apartado (ej: APT-0001).' },
    { name: '${nombreCliente}', desc: 'Nombre completo del cliente que aparta.' },
    { name: '${telefonoCliente}', desc: 'Teléfono de contacto del cliente.' },
    { name: '${descripcionProducto}', desc: 'Descripción detallada de la prenda o artículo reservado.' },
    { name: '${precioVenta}', desc: 'Precio total de venta del producto ($X.XX).' },
    { name: '${saldoAnterior}', desc: 'Saldo pendiente anterior antes de este abono ($X.XX).' },
    { name: '${abono}', desc: 'Monto del abono o anticipo entregado ($X.XX).' },
    { name: '${abonoLetras}', desc: 'Monto del abono o anticipo en letras.' },
    { name: '${saldoActual}', desc: 'Saldo actual restante por pagar para retirar el artículo ($X.XX).' },
    { name: '${cobroPorDesistir}', desc: 'Monto a descontar si el cliente desiste de la compra ($X.XX).' },
    { name: '${fechaApartado}', desc: 'Fecha en que se realizó el apartado o reserva.' },
    { name: '${fechaLarga}', desc: 'Fecha formateada larga (ej: 10 de Agosto de 2026).' },
    { name: '${fechaVencimientoReserva}', desc: 'Fecha límite para liquidar y retirar la prenda.' },
    { name: '${nombreEmpleado}', desc: 'Nombre del empleado que atendió el apartado.' }
  ],
  recibo_compra: [
    { name: '${NumeroRecibo}', desc: 'Número identificador del recibo de compra (ej: REC-00001).' },
    { name: '${fecha}', desc: 'Fecha extendida de la compraventa (ej: 10 de Noviembre de 2026).' },
    { name: '${precioCompra}', desc: 'Monto pagado al vendedor por el artículo ($X.XX).' },
    { name: '${precioLetras}', desc: 'Precio de compra expresado en letras con centavos.' },
    { name: '${descripcionProducto}', desc: 'Descripción, marca y características del artículo adquirido.' },
    { name: '${nombreCliente}', desc: 'Nombre del cliente vendedor.' },
    { name: '${DUICliente}', desc: 'Número de DUI del cliente vendedor.' },
    { name: '${fechaExpedicionDUICliente}', desc: 'Fecha de expedición del DUI del cliente.' },
    { name: '${NITCliente}', desc: 'NIT del cliente vendedor.' },
    { name: '${telefonoCliente}', desc: 'Teléfono de contacto del cliente vendedor.' },
    { name: '${direccionCliente}', desc: 'Dirección de residencia del cliente vendedor.' },
    { name: '${nombreEmpleado}', desc: 'Nombre del empleado que registró la compra.' }
  ],
  conoce_tu_cliente: [
    { name: '${fecha}', desc: 'Fecha extendida de emisión del formulario.' },
    { name: '${nombreCliente}', desc: 'Nombre completo del cliente.' },
    { name: '${tipoDocumento}', desc: 'Tipo de documento (DUI, Pasaporte, Carnet de Residencia).' },
    { name: '${duiCliente}', desc: 'Número de documento del cliente.' },
    { name: '${nitCliente}', desc: 'NIT del cliente.' },
    { name: '${telefonoCliente}', desc: 'Teléfono de contacto del cliente.' },
    { name: '${emailCliente}', desc: 'Correo electrónico del cliente.' },
    { name: '${fechaNacimientoCliente}', desc: 'Fecha de nacimiento del cliente.' },
    { name: '${edadCliente}', desc: 'Edad calculada del cliente.' },
    { name: '${generoCliente}', desc: 'Género del cliente.' },
    { name: '${ciudadaniaCliente}', desc: 'Nacionalidad o ciudadanía.' },
    { name: '${domicilioCliente}', desc: 'Municipio o domicilio.' },
    { name: '${direccionCliente}', desc: 'Dirección completa del cliente.' },
    { name: '${oficioCliente}', desc: 'Oficio o profesión del cliente.' },
    { name: '${ocupacionActualCliente}', desc: 'Ocupación actual del cliente.' },
    { name: '${origenIngresosCliente}', desc: 'Procedencia de los ingresos del cliente.' },
    { name: '${lugarTrabajo}', desc: 'Lugar de trabajo del cliente.' },
    { name: '${fechaEsperadaPago}', desc: 'Fecha en que el cliente espera pagar el monto.' },
    { name: '${frecuenciaPago}', desc: 'Frecuencia con la que espera pagar.' },
    { name: '${nombreEmpleado}', desc: 'Nombre del empleado que atiende.' }
  ],
  autorizacion_datos: [
    { name: '${fecha}', desc: 'Fecha extendida de emisión del documento.' },
    { name: '${nombreCliente}', desc: 'Nombre completo del titular / cliente.' },
    { name: '${tipoDocumento}', desc: 'Tipo de documento (DUI, Pasaporte, Carnet de Residencia).' },
    { name: '${duiCliente}', desc: 'Número de documento del cliente.' },
    { name: '${nitCliente}', desc: 'NIT del cliente.' },
    { name: '${telefonoCliente}', desc: 'Teléfono de contacto del cliente.' },
    { name: '${emailCliente}', desc: 'Correo electrónico del cliente.' },
    { name: '${domicilioCliente}', desc: 'Municipio o domicilio.' },
    { name: '${direccionCliente}', desc: 'Dirección completa del cliente.' },
    { name: '${nombreEmpleado}', desc: 'Nombre del empleado que atiende.' }
  ]
};

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 KB';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export const WordTemplatesManager = ({ onNotify }) => {
  const [plantillas, setPlantillas] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorConexion, setErrorConexion] = useState(null);

  // Upload/Edit modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [formNombre, setFormNombre] = useState('');
  const [formDescripcion, setFormDescripcion] = useState('');
  const [formClavePreset, setFormClavePreset] = useState('mutuo_base');
  const [formClaveCustom, setFormClaveCustom] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Glosario desplegable state
  const [isGlosarioOpen, setIsGlosarioOpen] = useState(false);
  const [glosarioFilter, setGlosarioFilter] = useState('');

  // Confirm delete state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Downloading indicator
  const [downloadingId, setDownloadingId] = useState(null);

  const fetchPlantillas = async () => {
    setIsLoading(true);
    setErrorConexion(null);
    try {
      const data = await plantillaApi.getAll();
      setPlantillas(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar plantillas:', err);
      setErrorConexion(err.message || 'No se pudo conectar con el servidor.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPlantillas();
  }, []);

  const openNewModal = () => {
    setIsEditing(false);
    setEditingId(null);
    setFormNombre('');
    setFormDescripcion('');
    setFormClavePreset('mutuo_base');
    setFormClaveCustom('');
    setSelectedFile(null);
    setFileError('');
    setIsGlosarioOpen(false);
    setGlosarioFilter('');
    setIsModalOpen(true);
  };

  const openEditModal = (tpl) => {
    setIsEditing(true);
    setEditingId(tpl._id);
    setFormNombre(tpl.nombre);
    setFormDescripcion(tpl.descripcion || '');
    const presetFound = PLANTILLAS_PREDEFINIDAS.some(p => p.clave === tpl.clave);
    if (presetFound) {
      setFormClavePreset(tpl.clave);
      setFormClaveCustom('');
    } else {
      setFormClavePreset('personalizada');
      setFormClaveCustom(tpl.clave);
    }
    setSelectedFile(null);
    setFileError('');
    // Al editar plantilla de Word, abrimos el glosario desplegable por defecto
    setIsGlosarioOpen(true);
    setGlosarioFilter('');
    setIsModalOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setFileError('');
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!file.name.toLowerCase().endsWith('.docx')) {
      setFileError('Solo se permiten archivos de Word con extensión .docx.');
      setSelectedFile(null);
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setFileError('El archivo excede el tamaño máximo permitido de 10 MB.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);

    // If nombre is empty, prefill with file base name
    if (!formNombre) {
      const cleanName = file.name.replace(/\.docx$/i, '').replace(/[_-]/g, ' ');
      setFormNombre(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const claveFinal = formClavePreset === 'personalizada'
      ? formClaveCustom.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_')
      : formClavePreset;

    if (!formNombre.trim()) {
      onNotify?.({ message: 'Por favor ingrese el nombre de la plantilla.', type: 'error' });
      return;
    }

    if (!claveFinal) {
      onNotify?.({ message: 'Por favor defina la clave identificadora de la plantilla.', type: 'error' });
      return;
    }

    if (!isEditing && !selectedFile) {
      setFileError('Debe seleccionar un archivo .docx para subir.');
      return;
    }

    // Check for duplicate name or key if creating
    if (!isEditing) {
      const existingName = plantillas.find(
        p => p.nombre.trim().toLowerCase() === formNombre.trim().toLowerCase()
      );
      const existingKey = plantillas.find(p => p.clave === claveFinal);

      if (existingName || existingKey) {
        const item = existingName || existingKey;
        const confirmOverwrite = window.confirm(
          `Ya existe una plantilla registrada con ${existingName ? 'el nombre "' + item.nombre + '"' : 'la clave "' + item.clave + '"'}.\n\n¿Desea actualizar y reemplazar el archivo existente en Cloudinary?`
        );
        if (!confirmOverwrite) return;

        // Upgrade to update
        setIsSubmitting(true);
        try {
          const formData = new FormData();
          formData.append('nombre', formNombre.trim());
          formData.append('descripcion', formDescripcion.trim());
          if (selectedFile) formData.append('archivo', selectedFile);

          await plantillaApi.update(item._id, formData);
          onNotify?.({ message: 'Plantilla actualizada y reemplazada exitosamente en Cloudinary.', type: 'success' });
          setIsModalOpen(false);
          await fetchPlantillas();
        } catch (err) {
          onNotify?.({ message: 'Error al actualizar plantilla: ' + err.message, type: 'error' });
        } finally {
          setIsSubmitting(false);
        }
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('nombre', formNombre.trim());
      formData.append('descripcion', formDescripcion.trim());

      if (isEditing) {
        if (selectedFile) formData.append('archivo', selectedFile);
        await plantillaApi.update(editingId, formData);
        onNotify?.({ message: 'Plantilla actualizada exitosamente.', type: 'success' });
      } else {
        formData.append('clave', claveFinal);
        formData.append('archivo', selectedFile);
        await plantillaApi.upload(formData);
        onNotify?.({ message: 'Plantilla subida y guardada exitosamente en Cloudinary.', type: 'success' });
      }

      setIsModalOpen(false);
      await fetchPlantillas();
    } catch (err) {
      onNotify?.({ message: 'Error: ' + err.message, type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownload = async (tpl) => {
    try {
      setDownloadingId(tpl._id);
      const url = plantillaApi.getDownloadUrl(tpl._id);

      const res = await fetch(url);
      if (!res.ok) {
        let msg = `Error ${res.status}`;
        try { const d = await res.json(); if (d.message) msg = d.message; } catch (_) {}
        throw new Error(msg);
      }

      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${tpl.clave || 'plantilla'}.docx`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        window.URL.revokeObjectURL(blobUrl);
        a.remove();
      }, 1000);

      onNotify?.({ message: `Descarga iniciada: ${tpl.clave}.docx`, type: 'success' });
    } catch (err) {
      onNotify?.({ message: 'Error al descargar plantilla: ' + err.message, type: 'error' });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await plantillaApi.delete(deleteTarget._id);
      onNotify?.({
        message: `Plantilla "${deleteTarget.nombre}" eliminada correctamente de Cloudinary y del sistema.`,
        type: 'success'
      });
      setDeleteTarget(null);
      await fetchPlantillas();
    } catch (err) {
      onNotify?.({ message: 'Error al eliminar plantilla: ' + err.message, type: 'error' });
    } finally {
      setIsDeleting(false);
    }
  };

  // Determinar qué variables corresponden a la plantilla actual
  const currentKey = formClavePreset === 'personalizada' ? formClaveCustom : formClavePreset;
  const getVariablesForCurrent = () => {
    if (currentKey === 'recibo_apartado') {
      return { categoria: 'Recibo de Apartado', vars: GLOSARIO_VARIABLES.recibo_apartado };
    }
    if (currentKey === 'recibo_compra') {
      return { categoria: 'Recibo de Compra', vars: GLOSARIO_VARIABLES.recibo_compra };
    }
    if (currentKey === 'conoce_tu_cliente') {
      return { categoria: 'Conoce a tu cliente', vars: GLOSARIO_VARIABLES.conoce_tu_cliente };
    }
    if (currentKey === 'autorizacion_datos') {
      return { categoria: 'Autorización de Datos Personales', vars: GLOSARIO_VARIABLES.autorizacion_datos };
    }
    return { categoria: 'Contrato de Empeño / Declaración', vars: GLOSARIO_VARIABLES.contrato };
  };

  const currentGlosario = getVariablesForCurrent();
  const filteredVariables = currentGlosario.vars.filter(
    (v) =>
      v.name.toLowerCase().includes(glosarioFilter.toLowerCase()) ||
      v.desc.toLowerCase().includes(glosarioFilter.toLowerCase())
  );

  return (
    <div className="bg-(--bg-surface) border border-(--border-light) rounded-(--r-2xl) p-6 shadow-(--shadow-xs) mb-8">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 pb-4 border-b border-(--border-light)">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
              <Cloud size={18} />
            </span>
            <h2 className="text-[1.1rem] font-bold text-[#0f172a]">
              Gestión de Plantillas de Word
            </h2>
          </div>
          <p className="text-[0.85rem] text-[#64748b] mt-1">
            Plantillas oficiales (.docx) alojadas en Cloudinary para contratos de empeño, recibos y declaraciones.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchPlantillas}
            disabled={isLoading}
            title="Recargar lista"
            className="w-9 h-9 rounded-full border border-(--border) bg-(--bg-surface) text-[#64748b] hover:text-[#0f172a] hover:bg-(--bg-hover) flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
          >
            <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-transparent cursor-pointer transition-all font-sans font-semibold py-2 px-4 text-xs bg-(--accent) text-white shadow-sm hover:bg-(--accent-hover)"
          >
            <Plus size={15} />
            Subir Nueva Plantilla
          </button>
        </div>
      </div>

      {/* Error state */}
      {errorConexion && (
        <div className="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-start gap-3">
          <AlertCircle size={18} className="shrink-0 mt-0.5 text-amber-600" />
          <div className="text-xs">
            <p className="font-semibold">Error al conectar con el servicio de plantillas</p>
            <p className="mt-0.5 text-amber-700">{errorConexion}</p>
          </div>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="py-12 flex flex-col items-center justify-center text-[#64748b] gap-2">
          <RefreshCw size={24} className="animate-spin text-emerald-600" />
          <p className="text-sm">Consultando plantillas en Cloudinary y base de datos...</p>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && plantillas.length === 0 && !errorConexion && (
        <div className="py-10 text-center border-2 border-dashed border-(--border-light) rounded-2xl p-8">
          <FileText size={36} className="mx-auto text-[#94a3b8] mb-3" />
          <h3 className="text-sm font-bold text-[#0f172a]">No hay plantillas registradas</h3>
          <p className="text-xs text-[#64748b] mt-1 max-w-md mx-auto">
            Haga clic en "Subir Nueva Plantilla" para cargar sus archivos .docx a Cloudinary.
          </p>
        </div>
      )}

      {/* Table list */}
      {!isLoading && plantillas.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-(--border-light) text-[0.75rem] font-bold uppercase tracking-wider text-[#64748b]">
                <th className="pb-3 pl-2">Documento / Clave</th>
                <th className="pb-3">Descripción</th>
                <th className="pb-3">Tamaño</th>
                <th className="pb-3">Última Actualización</th>
                <th className="pb-3 pr-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--border-light) text-sm">
              {plantillas.map((tpl) => (
                <tr key={tpl._id} className="hover:bg-(--bg-hover) transition-colors">
                  <td className="py-3.5 pl-2 font-medium text-[#0f172a]">
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <FileText size={16} />
                      </span>
                      <div>
                        <div className="font-semibold text-[0.875rem] text-[#0f172a]">{tpl.nombre}</div>
                        <div className="text-[0.75rem] font-mono text-[#64748b]">{tpl.clave}.docx</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 text-xs text-[#64748b] max-w-xs truncate">
                    {tpl.descripcion || '—'}
                  </td>
                  <td className="py-3.5 text-xs text-[#64748b] font-mono">
                    {formatBytes(tpl.tamanioBytes)}
                  </td>
                  <td className="py-3.5 text-xs text-[#64748b]">
                    {formatDate(tpl.updatedAt || tpl.createdAt)}
                  </td>
                  <td className="py-3.5 pr-2 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <ActionBtn
                        variant="doc"
                        tip="Descargar plantilla original (.docx)"
                        onClick={() => handleDownload(tpl)}
                        disabled={downloadingId === tpl._id}
                      >
                        <Download size={16} className={downloadingId === tpl._id ? 'animate-bounce' : ''} />
                      </ActionBtn>
                      <ActionBtn
                        variant="edit"
                        tip="Editar información o reemplazar archivo"
                        onClick={() => openEditModal(tpl)}
                      >
                        <Edit2 size={16} />
                      </ActionBtn>
                      <ActionBtn
                        variant="danger"
                        tip="Eliminar plantilla"
                        onClick={() => setDeleteTarget(tpl)}
                      >
                        <Trash2 size={16} />
                      </ActionBtn>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Subir / Editar con Glosario Desplegable */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => !isSubmitting && setIsModalOpen(false)}
        maxWidth="760px"
        title={isEditing ? 'Editar Plantilla de Word' : 'Subir Nueva Plantilla a Cloudinary'}
        subtitle={
          isEditing
            ? 'Actualice la información, reemplace el archivo o consulte el glosario de variables soportadas.'
            : 'Seleccione el archivo .docx y asigne su identificador del sistema.'
        }
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Nombre */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-(--text-secondary)">
              Nombre de la Plantilla *
            </label>
            <input
              type="text"
              required
              value={formNombre}
              onChange={(e) => setFormNombre(e.target.value)}
              placeholder="Ej: Contrato de Mutuo con Garantía"
              className="py-2 px-3 bg-(--bg-input) border border-(--border) rounded-xl text-sm outline-none focus:border-(--accent) focus:bg-(--bg-surface)"
            />
          </div>

          {/* Clave identificadora (solo visible al crear plantilla nueva) */}
          {!isEditing && (
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-(--text-secondary)">
                Tipo de Documento / Clave del Sistema *
              </label>
              <select
                value={formClavePreset}
                onChange={(e) => setFormClavePreset(e.target.value)}
                className="py-2 px-3 bg-(--bg-input) border border-(--border) rounded-xl text-sm outline-none focus:border-(--accent) focus:bg-(--bg-surface)"
              >
                {PLANTILLAS_PREDEFINIDAS.map((p) => (
                  <option key={p.clave} value={p.clave}>{p.label}</option>
                ))}
              </select>

              {formClavePreset === 'personalizada' && (
                <input
                  type="text"
                  required
                  value={formClaveCustom}
                  onChange={(e) => setFormClaveCustom(e.target.value)}
                  placeholder="identificador_en_minusculas"
                  className="mt-1 py-2 px-3 bg-(--bg-input) border border-(--border) rounded-xl text-xs font-mono outline-none focus:border-(--accent)"
                />
              )}
              <p className="text-[0.72rem] text-[#64748b]">
                Identifica el tipo de documento generado por el sistema (contratos, recibos, etc.).
              </p>
            </div>
          )}

          {/* Descripción */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-(--text-secondary)">
              Descripción (Opcional)
            </label>
            <textarea
              rows={2}
              value={formDescripcion}
              onChange={(e) => setFormDescripcion(e.target.value)}
              placeholder="Notas sobre el uso o versión de esta plantilla..."
              className="py-2 px-3 bg-(--bg-input) border border-(--border) rounded-xl text-sm outline-none focus:border-(--accent) focus:bg-(--bg-surface) resize-none"
            />
          </div>

          {/* File input */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-(--text-secondary)">
              {isEditing ? 'Reemplazar Archivo Word (.docx) (Opcional)' : 'Archivo de Word (.docx) *'}
            </label>
            <div className="border border-dashed border-(--border) rounded-xl p-4 text-center hover:bg-(--bg-hover) transition-colors">
              <input
                type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                className="block w-full text-xs text-[#64748b] file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
              />
              {selectedFile && (
                <p className="text-xs text-emerald-600 font-semibold mt-2 flex items-center justify-center gap-1">
                  <CheckCircle2 size={14} /> {selectedFile.name} ({formatBytes(selectedFile.size)})
                </p>
              )}
            </div>
            {fileError && (
              <p className="text-xs text-rose-600 mt-0.5">{fileError}</p>
            )}
          </div>

          {/* Glosario de Variables Desplegable */}
          <div className="border border-(--border-light) rounded-2xl bg-(--bg-surface) shadow-xs overflow-hidden mt-1">
            <button
              type="button"
              onClick={() => setIsGlosarioOpen(!isGlosarioOpen)}
              className="w-full flex items-center justify-between py-3 px-4 bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer text-left border-b border-transparent data-[open=true]:border-(--border-light)"
              data-open={isGlosarioOpen}
            >
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <BookOpen size={15} />
                </span>
                <div>
                  <div className="text-xs font-bold text-[#0f172a] flex items-center gap-2">
                    Glosario de Variables Disponibles ({currentGlosario.categoria})
                    <span className="text-[0.68rem] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.2 rounded-full">
                      {filteredVariables.length} disponibles
                    </span>
                  </div>
                  <p className="text-[0.7rem] text-[#64748b]">
                    Marcadores que puede incluir en el archivo .docx para ser reemplazados automáticamente.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 text-[#64748b] shrink-0 pl-2">
                <span className="text-[0.72rem] hidden sm:inline font-medium">
                  {isGlosarioOpen ? 'Ocultar glosario' : 'Mostrar glosario'}
                </span>
                {isGlosarioOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </div>
            </button>

            {isGlosarioOpen && (
              <div className="p-4 bg-(--bg-surface) flex flex-col gap-3">
                {/* Search bar & instructions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
                  <p className="text-[0.72rem] text-[#64748b]">
                    Variables que se sustituirán automáticamente con los datos del sistema.
                  </p>
                  <div className="relative w-full sm:w-56">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                    <input
                      type="text"
                      value={glosarioFilter}
                      onChange={(e) => setGlosarioFilter(e.target.value)}
                      placeholder="Buscar variable..."
                      className="w-full pl-7 pr-3 py-1 bg-(--bg-input) border border-(--border) rounded-lg text-xs outline-none focus:border-(--accent)"
                    />
                  </div>
                </div>

                {/* Variable items list */}
                <div className="max-h-64 overflow-y-auto divide-y divide-(--border-light) border border-(--border-light) rounded-xl">
                  {filteredVariables.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#94a3b8]">
                      No se encontraron variables con el término de búsqueda.
                    </div>
                  ) : (
                    filteredVariables.map((v) => (
                      <div
                        key={v.name}
                        className="p-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3"
                      >
                        <span className="font-mono text-[0.8rem] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60 shrink-0">
                          {v.name}
                        </span>
                        <span className="text-[0.76rem] text-[#475569] leading-snug">
                          {v.desc}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="flex justify-end gap-2 pt-3 border-t border-(--border-light) mt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setIsModalOpen(false)}
              className="py-2 px-4 rounded-full text-xs font-semibold text-[#64748b] hover:bg-(--bg-hover) transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-5 rounded-full text-xs font-semibold bg-(--accent) text-white shadow-sm hover:bg-(--accent-hover) transition-all cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  {isEditing ? 'Guardando...' : 'Subiendo a Cloudinary...'}
                </>
              ) : (
                <>
                  <Upload size={14} />
                  {isEditing ? 'Guardar Cambios' : 'Subir Plantilla'}
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !isDeleting && setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Eliminar Plantilla de Word"
        message={`¿Está seguro de eliminar la plantilla "${deleteTarget?.nombre}" (${deleteTarget?.clave}.docx)? Esta acción eliminará permanentemente el archivo en Cloudinary y el registro en la base de datos.`}
        danger={true}
        confirmLabel={isDeleting ? 'Eliminando...' : 'Sí, eliminar plantilla'}
      />
    </div>
  );
};
