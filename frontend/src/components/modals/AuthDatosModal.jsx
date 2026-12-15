import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../ui/Modal';
import { clientService } from '../../services/clientService';
import { documentApi } from '../../services/apiClient';
import { authService } from '../../services/authService';
import { printDocxBlob } from '../../utils/printDocx';
import { Search, ShieldCheck, FileText, Printer, X, Loader2 } from 'lucide-react';
import { formatDui } from '../../utils/formatDui';

const INITIAL_FORM = {
  nombreCliente: '',
  tipoDocumento: '1',
  duiCliente: '',
  nitCliente: '',
  telefonoCliente: '',
  emailCliente: '',
  domicilioCliente: 'San Salvador Centro',
  direccionCliente: ''
};

const inputCls =
  'w-full py-[0.6rem] px-4 bg-(--bg-input) border-[1.5px] border-(--border) rounded-full text-(--text-primary) text-sm outline-none transition-[border-color,box-shadow,background] duration-150 font-sans focus:border-(--accent) focus:bg-(--bg-surface) focus:shadow-[0_0_0_3px_rgba(5,150,105,0.1)] placeholder:text-(--text-dim)';

const labelCls = 'text-[0.8rem] font-semibold tracking-[-0.01em] text-(--text-secondary)';

export const AuthDatosModal = ({ isOpen, onClose, onNotify }) => {
  const [clients, setClients] = useState([]);
  const [clientSearch, setClientSearch] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [downloading, setDownloading] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [loadingClients, setLoadingClients] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoadingClients(true);
    clientService
      .getAll()
      .then((list) => setClients(Array.isArray(list) ? list : []))
      .catch(() => setClients([]))
      .finally(() => setLoadingClients(false));
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectClient = (client) => {
    if (!client) return;
    setSelectedClientId(client.idCliente);
    setClientSearch(`${client.nombreCliente}${client.duiCliente ? ` - ${client.duiCliente}` : ''}`);
    setIsDropdownOpen(false);
    setFormData({
      nombreCliente: client.nombreCliente || '',
      tipoDocumento: String(client.tipoDocumento || '1'),
      duiCliente: client.duiCliente || '',
      nitCliente: client.nitCliente || '',
      telefonoCliente: client.telefonoCliente || '',
      emailCliente: client.emailCliente || '',
      domicilioCliente: client.domicilioCliente || '',
      direccionCliente: client.direccionCliente || ''
    });
  };

  const handleClearClient = () => {
    setSelectedClientId(null);
    setClientSearch('');
    setFormData(INITIAL_FORM);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const normalizedQuery = clientSearch.trim().toLowerCase();
  const filteredClients = clients
    .filter((c) => c && c.activo !== false)
    .filter((c) => {
      if (!normalizedQuery) return true;
      return (
        (c.nombreCliente || '').toLowerCase().includes(normalizedQuery) ||
        (c.duiCliente || '').toLowerCase().includes(normalizedQuery) ||
        (c.telefonoCliente || '').toLowerCase().includes(normalizedQuery)
      );
    })
    .slice(0, 12);

  const fetchDocxBlob = async () => {
    if (!formData.nombreCliente.trim()) {
      onNotify?.({
        message: 'Seleccione un cliente o ingrese el nombre completo para generar la autorización.',
        type: 'warning'
      });
      return null;
    }

    const currentUser = authService.getCurrentUser();
    const res = await documentApi.generate({
      docType: 'autorizacion_datos',
      cliente: {
        nombreCliente: formData.nombreCliente.trim(),
        tipoDocumento: formData.tipoDocumento,
        duiCliente: formData.duiCliente.trim(),
        nitCliente: formData.nitCliente.trim(),
        telefonoCliente: formData.telefonoCliente.trim(),
        emailCliente: formData.emailCliente.trim(),
        domicilioCliente: formData.domicilioCliente.trim(),
        direccionCliente: formData.direccionCliente.trim()
      },
      empleado: currentUser || { nombreEmpleado: 'Administrador' }
    });

    if (!res.ok) {
      let msg = `Error ${res.status}`;
      try {
        const d = await res.json();
        if (d.message) msg = d.message;
      } catch (_) {}
      throw new Error(msg);
    }

    return await res.blob();
  };

  const handleDownload = async (e) => {
    e.preventDefault();
    setDownloading(true);
    try {
      const blob = await fetchDocxBlob();
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = formData.nombreCliente
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 40);
      a.href = url;
      a.download = `autorizacion_datos_${safeName || 'cliente'}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify?.({ message: 'Autorización de datos personales generada correctamente.', type: 'success' });
    } catch (err) {
      onNotify?.({ message: 'No se pudo generar el documento: ' + err.message, type: 'error' });
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = async () => {
    setPrinting(true);
    try {
      const blob = await fetchDocxBlob();
      if (!blob) return;
      await printDocxBlob(blob);
    } catch (err) {
      onNotify?.({ message: 'No se pudo imprimir el documento: ' + err.message, type: 'error' });
    } finally {
      setPrinting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Autorización de manejo de datos personales"
      subtitle="Seleccione un cliente para descargar o imprimir la autorización lista para firma"
      maxWidth="96vw"
      disableBackdropClose={true}
    >
      <form onSubmit={handleDownload} className="flex flex-col gap-5">
        {/* Buscador de clientes */}
        <div
          className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 relative"
          ref={dropdownRef}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <label className="text-xs font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
              <ShieldCheck size={15} />
              Seleccionar cliente
            </label>
            {selectedClientId && (
              <button
                type="button"
                onClick={handleClearClient}
                className="text-xs font-semibold text-rose-600 hover:underline bg-transparent border-none p-0 cursor-pointer flex items-center gap-1"
              >
                <X size={13} />
                Limpiar selección
              </button>
            )}
          </div>

          <div className="relative">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              className={`${inputCls} pl-10 pr-9 bg-white`}
              placeholder={
                loadingClients
                  ? 'Cargando clientes...'
                  : 'Buscar por nombre, DUI o teléfono...'
              }
              value={clientSearch}
              onFocus={() => setIsDropdownOpen(true)}
              onChange={(e) => {
                setClientSearch(e.target.value);
                setIsDropdownOpen(true);
              }}
            />
            {clientSearch && (
              <button
                type="button"
                onClick={handleClearClient}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 bg-transparent border-none p-0 cursor-pointer"
                title="Limpiar búsqueda"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {isDropdownOpen && filteredClients.length > 0 && (
            <div className="absolute left-4 right-4 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-y-auto z-50 divide-y divide-slate-100">
              {filteredClients.map((c) => (
                <button
                  key={c.idCliente}
                  type="button"
                  onClick={() => handleSelectClient(c)}
                  className="w-full text-left px-4 py-2.5 hover:bg-emerald-50 transition-colors cursor-pointer border-none bg-transparent flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-800 truncate">
                      {c.nombreCliente}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {c.duiCliente ? `Doc: ${c.duiCliente}` : 'Sin documento'}
                      {c.telefonoCliente ? ` · Tel: ${c.telefonoCliente}` : ''}
                    </div>
                  </div>
                  <span className="text-[0.7rem] font-semibold text-emerald-700 shrink-0">
                    Seleccionar
                  </span>
                </button>
              ))}
            </div>
          )}

          {isDropdownOpen && !loadingClients && normalizedQuery && filteredClients.length === 0 && (
            <div className="absolute left-4 right-4 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg px-4 py-3 text-xs text-slate-500 z-50">
              No se encontraron clientes con «{clientSearch}». Puede llenar los datos manualmente.
            </div>
          )}
        </div>

        {/* Datos del titular */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-2.5">
          <div className="flex flex-col gap-1 md:col-span-2 xl:col-span-3">
            <label className={labelCls}>Nombre completo</label>
            <input
              type="text"
              name="nombreCliente"
              className={inputCls}
              placeholder="Nombre completo del titular"
              value={formData.nombreCliente}
              onChange={handleChange}
              required
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className={labelCls}>Tipo de documento</label>
            <select
              name="tipoDocumento"
              className={inputCls}
              value={formData.tipoDocumento}
              onChange={handleChange}
            >
              <option value="1">DUI</option>
              <option value="2">Pasaporte</option>
              <option value="3">Carnet de Residencia</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className={labelCls}>Número de documento</label>
            <input
              type="text"
              name="duiCliente"
              className={inputCls}
              placeholder="Ej. 01234567-8"
              value={formData.duiCliente}
              onChange={(e) => handleChange({
                target: {
                  name: 'duiCliente',
                  value: String(formData.tipoDocumento) === '1' ? formatDui(e.target.value) : e.target.value
                }
              })}
              maxLength={String(formData.tipoDocumento) === '1' ? 10 : undefined}
              inputMode={String(formData.tipoDocumento) === '1' ? 'numeric' : undefined}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className={labelCls}>NIT</label>
            <input
              type="text"
              name="nitCliente"
              className={inputCls}
              placeholder="Ej. 0614-010190-101-1"
              value={formData.nitCliente}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className={labelCls}>Teléfono</label>
            <input
              type="text"
              name="telefonoCliente"
              className={inputCls}
              placeholder="Ej. 7000-0000"
              value={formData.telefonoCliente}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className={labelCls}>Correo electrónico</label>
            <input
              type="email"
              name="emailCliente"
              className={inputCls}
              placeholder="correo@ejemplo.com"
              value={formData.emailCliente}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className={labelCls}>Municipio / Domicilio</label>
            <input
              type="text"
              name="domicilioCliente"
              className={inputCls}
              value={formData.domicilioCliente}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col gap-1 md:col-span-2 xl:col-span-3">
            <label className={labelCls}>Dirección completa</label>
            <input
              type="text"
              name="direccionCliente"
              className={inputCls}
              placeholder="Colonia, calle, casa, referencias..."
              value={formData.direccionCliente}
              onChange={handleChange}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 pt-4 border-t border-(--border-light) flex-wrap">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-full border-[1.5px] border-(--border) bg-(--bg-surface) text-(--text-secondary) font-semibold py-[0.6rem] px-5 text-sm cursor-pointer hover:bg-(--bg-hover) transition-colors"
          >
            Cancelar
          </button>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handlePrint}
              disabled={printing || downloading}
              className="inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 cursor-pointer transition-all font-semibold py-[0.6rem] px-5 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {printing ? <Loader2 size={16} className="animate-spin" /> : <Printer size={16} />}
              {printing ? 'Preparando...' : 'Imprimir'}
            </button>
            <button
              type="submit"
              disabled={downloading || printing}
              className="inline-flex items-center justify-center gap-2 rounded-full border-[1.5px] border-transparent cursor-pointer transition-all font-semibold py-[0.6rem] px-6 text-sm bg-(--accent) text-white shadow-[0_4px_14px_var(--accent-shadow)] hover:bg-(--accent-hover) disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {downloading ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
              {downloading ? 'Generando...' : 'Descargar Word (.docx)'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
