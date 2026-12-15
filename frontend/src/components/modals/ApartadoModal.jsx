import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X, Calendar, User, Phone, Tag, DollarSign, Clock, CheckCircle2, UserPlus,
  Package, ShoppingBag, ArrowLeft, Search, Loader2, Check
} from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import { ClientModal } from './ClientModal';
import { clientService } from '../../services/clientService';
import { inventoryService } from '../../services/inventoryService';
import { purchaseService } from '../../services/purchaseService';

export const ApartadoModal = ({
  isOpen,
  onClose,
  onSave,
  apartado = null,
  clients = [],
  employees = [],
  onClientCreated = null,
}) => {
  const activeEmployees = (employees || []).filter(
    (e) => e && e.estado !== false && e.activo !== false && e.estado !== 'Inactivo'
  );
  const [formData, setFormData] = useState({
    idOriginal: '',
    idCliente: '',
    nombreCliente: '',
    telefonoCliente: '',
    descripcionProducto: '',
    marca: '',
    precioVenta: '',
    saldoAnterior: '',
    abono: '',
    saldoActual: 0,
    cobroPorDesistir: '5.00',
    fechaApartado: '',
    fechaVencimientoReserva: '',
    idEmpleado: '',
    nombreEmpleado: '',
    notas: '',
  });

  const [clientSearch, setClientSearch] = useState('');
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);
  const [localClients, setLocalClients] = useState(clients);
  const [isNewClientModalOpen, setIsNewClientModalOpen] = useState(false);
  const [errors, setErrors] = useState({});

  // Product picker state (choose between Inventario and Compras Directas)
  const productPickerRef = useRef(null);
  const [isProductPickerOpen, setIsProductPickerOpen] = useState(false);
  const [productPickerSource, setProductPickerSource] = useState(null); // null | 'inventario' | 'compras'
  const [productPickerSearch, setProductPickerSearch] = useState('');
  const [inventoryItems, setInventoryItems] = useState(null);
  const [purchaseItems, setPurchaseItems] = useState(null);
  const [loadingSource, setLoadingSource] = useState(false);
  const [sourceError, setSourceError] = useState('');

  useEffect(() => {
    if (!isProductPickerOpen) return;
    const handleOutside = (e) => {
      if (productPickerRef.current && !productPickerRef.current.contains(e.target)) {
        setIsProductPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isProductPickerOpen]);

  const handleChooseProductSource = async (source) => {
    setProductPickerSource(source);
    setProductPickerSearch('');
    setSourceError('');

    if (source === 'inventario' && inventoryItems === null) {
      setLoadingSource(true);
      try {
        const res = await inventoryService.getPaginated({ page: 1, limit: 200, estado: 'Disponible' });
        const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
        setInventoryItems(list.filter((it) => it && it.activo !== false && it.estado === 'Disponible'));
      } catch (err) {
        setSourceError(err.message || 'No se pudo cargar el inventario.');
        setInventoryItems([]);
      } finally {
        setLoadingSource(false);
      }
    } else if (source === 'compras' && purchaseItems === null) {
      setLoadingSource(true);
      try {
        const list = await purchaseService.getAll();
        const available = (Array.isArray(list) ? list : []).filter(
          (p) =>
            p &&
            p.activo !== false &&
            p.estado !== 'Inactivo' &&
            p.estado !== 'Cancelado' &&
            (p.valorVenta === undefined || p.valorVenta === null || p.valorVenta === '')
        );
        setPurchaseItems(available);
      } catch (err) {
        setSourceError(err.message || 'No se pudieron cargar las compras directas.');
        setPurchaseItems([]);
      } finally {
        setLoadingSource(false);
      }
    }
  };

  const handlePickInventoryItem = (item) => {
    setFormData((prev) => ({
      ...prev,
      descripcionProducto: item.descripcion || '',
    }));
    setErrors((prev) => ({ ...prev, descripcionProducto: undefined }));
    setIsProductPickerOpen(false);
    setProductPickerSource(null);
    setProductPickerSearch('');
  };

  const handlePickPurchaseItem = (p) => {
    const desc = p.descripcionProducto || p.descripcion || p.prenda || '';
    const brandParts = [p.marca, p.modelo].filter((v) => v && String(v).trim());
    setFormData((prev) => ({
      ...prev,
      descripcionProducto: desc,
      marca: brandParts.length > 0 ? brandParts.join(' ') : prev.marca,
    }));
    setErrors((prev) => ({ ...prev, descripcionProducto: undefined }));
    setIsProductPickerOpen(false);
    setProductPickerSource(null);
    setProductPickerSearch('');
  };

  const filteredPickerItems = (() => {
    const q = productPickerSearch.trim().toLowerCase();
    if (productPickerSource === 'inventario') {
      const list = inventoryItems || [];
      if (!q) return list;
      return list.filter(
        (it) =>
          (it.descripcion || '').toLowerCase().includes(q) ||
          (it.codigoArticulo || '').toLowerCase().includes(q) ||
          (it.nombreCliente || '').toLowerCase().includes(q) ||
          String(it.idContrato || '').includes(q)
      );
    }
    if (productPickerSource === 'compras') {
      const list = purchaseItems || [];
      if (!q) return list;
      return list.filter(
        (p) =>
          (p.descripcionProducto || p.descripcion || p.prenda || '').toLowerCase().includes(q) ||
          (p.marca || '').toLowerCase().includes(q) ||
          (p.modelo || '').toLowerCase().includes(q) ||
          (p.numeroRecibo || '').toLowerCase().includes(q) ||
          String(p.idCompra || '').includes(q)
      );
    }
    return [];
  })();

  useEffect(() => {
    setLocalClients(clients);
  }, [clients]);

  useEffect(() => {
    if (apartado) {
      setFormData({
        idApartado: apartado.idApartado,
        idOriginal: apartado.idOriginal || '',
        numeroRecibo: apartado.numeroRecibo || '',
        idCliente: apartado.idCliente || '',
        nombreCliente: apartado.nombreCliente || '',
        telefonoCliente: apartado.telefonoCliente || '',
        descripcionProducto: apartado.descripcionProducto || '',
        marca: apartado.marca || '',
        precioVenta: apartado.precioVenta || '',
        saldoAnterior: apartado.saldoAnterior !== undefined ? apartado.saldoAnterior : (apartado.precioVenta || ''),
        abono: apartado.abono || '',
        saldoActual: apartado.saldoActual || 0,
        cobroPorDesistir: apartado.cobroPorDesistir !== undefined ? apartado.cobroPorDesistir : '5.00',
        fechaApartado: apartado.fechaApartado || '',
        fechaVencimientoReserva: apartado.fechaVencimientoReserva || '',
        idEmpleado: apartado.idEmpleado || '',
        nombreEmpleado: apartado.nombreEmpleado || '',
        notas: apartado.notas || '',
        estado: apartado.estado || 'Activo',
        activo: apartado.activo !== undefined ? apartado.activo : (apartado.estado !== 'Cancelado'),
      });
      setClientSearch(apartado.nombreCliente || '');
    } else {
      const today = new Date();
      const todayStr = today.toISOString().slice(0, 10);
      const expiry = new Date();
      expiry.setDate(expiry.getDate() + 30);
      const expiryStr = expiry.toISOString().slice(0, 10);

      const defaultEmp = activeEmployees.length > 0 ? activeEmployees[0] : (employees[0] || null);

      setFormData({
        idOriginal: '',
        idCliente: '',
        nombreCliente: '',
        telefonoCliente: '',
        descripcionProducto: '',
        marca: '',
        precioVenta: '',
        saldoAnterior: '',
        abono: '',
        saldoActual: 0,
        cobroPorDesistir: '5.00',
        fechaApartado: todayStr,
        fechaVencimientoReserva: expiryStr,
        idEmpleado: defaultEmp ? defaultEmp.idEmpleado : 1,
        nombreEmpleado: defaultEmp ? defaultEmp.nombreEmpleado : 'Administrador',
        notas: '',
        estado: 'Activo',
        activo: true,
      });
      setClientSearch('');
    }
    setErrors({});
  }, [apartado, isOpen, employees]);

  if (!isOpen) return null;

  // Auto calculate saldoActual
  const handleFinancialChange = (field, value) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };
      const precio = parseFloat(field === 'precioVenta' ? value : updated.precioVenta) || 0;
      const abono = parseFloat(field === 'abono' ? value : updated.abono) || 0;
      const saldoAnt = updated.saldoAnterior !== '' ? (parseFloat(field === 'saldoAnterior' ? value : updated.saldoAnterior) || precio) : precio;

      updated.saldoActual = Math.max(0, saldoAnt - abono);
      if (field === 'precioVenta' && (!prev.saldoAnterior || prev.saldoAnterior === prev.precioVenta)) {
        updated.saldoAnterior = value;
      }
      return updated;
    });
  };

  const handleSelectClient = (c) => {
    setFormData((prev) => ({
      ...prev,
      idCliente: c.idCliente,
      nombreCliente: c.nombreCliente,
      telefonoCliente: c.telefonoCliente || c.telefono || prev.telefonoCliente,
    }));
    setClientSearch(c.nombreCliente);
    setShowClientSuggestions(false);
  };

  const filteredClients = localClients.filter((c) =>
    (c.nombreCliente && c.nombreCliente.toLowerCase().includes(clientSearch.toLowerCase())) ||
    (c.duiCliente && c.duiCliente.includes(clientSearch)) ||
    (c.telefonoCliente && c.telefonoCliente.includes(clientSearch))
  ).slice(0, 5);

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!formData.nombreCliente.trim()) {
      newErrors.nombreCliente = 'El nombre del cliente es requerido';
    }
    if (!formData.descripcionProducto.trim()) {
      newErrors.descripcionProducto = 'La descripción de la prenda es requerida';
    }
    const precio = parseFloat(formData.precioVenta);
    if (isNaN(precio) || precio <= 0) {
      newErrors.precioVenta = 'Ingrese un precio de venta válido mayor a 0';
    }
    const abonoStr = String(formData.abono ?? '').trim();
    let parsedAbono = null;
    if (abonoStr !== '') {
      parsedAbono = parseFloat(abonoStr);
      if (isNaN(parsedAbono) || parsedAbono < 0) {
        newErrors.abono = 'El abono debe ser mayor o igual a 0';
      } else if (parsedAbono > precio) {
        newErrors.abono = 'El abono no puede ser superior al precio de venta';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    onSave({
      ...formData,
      precioVenta: parseFloat(formData.precioVenta) || 0,
      saldoAnterior: parseFloat(formData.saldoAnterior || formData.precioVenta) || 0,
      abono: parsedAbono,
      saldoActual: parseFloat(formData.saldoActual) || 0,
      cobroPorDesistir: parseFloat(formData.cobroPorDesistir) || 0,
    });
  };

  return (
    <>
    <AnimatePresence>
      <div className="fixed inset-0 z-[450] flex items-center justify-center p-0 sm:p-3 md:p-4 bg-black/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-none sm:rounded-2xl shadow-2xl border-0 sm:border border-slate-200 w-full max-w-[96vw] overflow-hidden flex flex-col h-dvh sm:h-auto max-h-dvh sm:max-h-[95vh]"
        >
          {/* Header */}
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-[#ecfdf5] text-[#059669] rounded-xl border border-[#a7f3d0]">
                <Tag size={18} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#0f172a]">
                  {apartado ? 'Editar Prenda' : 'Nueva Prenda (Reserva / Apartado)'}
                </h3>
                <p className="text-xs text-[#64748b]">
                  Complete los datos de la prenda y se generará su recibo correspondiente
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
            >
              <X size={18} />
            </button>
          </div>

          {/* Form Content */}
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto overscroll-contain flex-1">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 xl:col-span-9 min-w-0 space-y-3.5">
            {/* Cliente */}
            <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200 space-y-3">
              <span className="text-xs font-bold text-[#059669] uppercase tracking-wider flex items-center gap-1.5">
                <User size={14} /> Datos del Cliente
              </span>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 relative">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nombre del Cliente *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => {
                        setClientSearch(e.target.value);
                        setFormData((prev) => ({ ...prev, nombreCliente: e.target.value }));
                        setShowClientSuggestions(true);
                      }}
                      onFocus={() => setShowClientSuggestions(true)}
                      placeholder="Escriba o busque cliente..."
                      className={`w-full px-3 py-2 text-sm rounded-lg border ${
                        errors.nombreCliente ? 'border-red-500' : 'border-slate-300'
                      } bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]`}
                    />
                    {showClientSuggestions && (
                      <div className="absolute left-0 right-0 top-full mt-1 bg-(--bg-surface) border-[1.5px] border-(--border) rounded-xl shadow-lg z-50 max-h-60 overflow-y-auto">
                        <div
                          onClick={() => {
                            setShowClientSuggestions(false);
                            setIsNewClientModalOpen(true);
                          }}
                          className="py-2.5 px-4 bg-(--accent-light) text-(--accent) font-bold text-sm cursor-pointer hover:bg-(--accent) hover:text-white transition-colors flex items-center gap-2 border-b border-(--border-light) sticky top-0"
                        >
                          <UserPlus size={16} /> Agregar nuevo cliente
                        </div>
                        {filteredClients.map((c) => (
                          <div
                            key={c.idCliente}
                            onClick={() => handleSelectClient(c)}
                            className="py-2 px-4 hover:bg-(--bg-hover) cursor-pointer border-b border-(--border-light) last:border-b-0 text-sm text-(--text-primary) transition-colors"
                          >
                            <div className="font-semibold text-slate-900">{c.nombreCliente}</div>
                            <div className="text-xs text-(--text-muted)">
                              {c.duiCliente ? `DUI: ${c.duiCliente}` : (c.telefonoCliente ? `Tel: ${c.telefonoCliente}` : 'Sin DUI')}
                            </div>
                          </div>
                        ))}
                        {filteredClients.length === 0 && (
                          <div className="py-3 px-4 text-sm text-(--text-muted) text-center">
                            No se encontraron clientes
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  {errors.nombreCliente && (
                    <p className="text-xs text-red-500 mt-1">{errors.nombreCliente}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Teléfono de Contacto
                  </label>
                  <div className="relative">
                    <Phone size={14} className="text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={formData.telefonoCliente}
                      onChange={(e) => setFormData({ ...formData, telefonoCliente: e.target.value })}
                      placeholder="Ej: 7890-1234"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Producto / Prenda */}
            <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200 space-y-3">
              <span className="text-xs font-bold text-[#059669] uppercase tracking-wider flex items-center gap-1.5">
                <Tag size={14} /> Datos de la Prenda
              </span>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2 relative" ref={productPickerRef}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Descripción de la Prenda / Producto *
                  </label>
                  <input
                    type="text"
                    value={formData.descripcionProducto}
                    onFocus={() => setIsProductPickerOpen(true)}
                    onClick={() => setIsProductPickerOpen(true)}
                    onChange={(e) => {
                      setFormData({ ...formData, descripcionProducto: e.target.value });
                      if (errors.descripcionProducto) {
                        setErrors((prev) => ({ ...prev, descripcionProducto: undefined }));
                      }
                    }}
                    placeholder="Escribe una descripción o elige de Inventario / Compras..."
                    className={`w-full px-3 py-2 text-sm rounded-lg border ${
                      errors.descripcionProducto ? 'border-red-500' : 'border-slate-300'
                    } bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]`}
                  />

                  {isProductPickerOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                      {!productPickerSource ? (
                        <div className="p-3.5">
                          <div className="flex items-center justify-between mb-2.5">
                            <span className="text-[0.7rem] font-extrabold uppercase tracking-wider text-slate-500">
                              ¿Traer producto existente?
                            </span>
                            <button
                              type="button"
                              onClick={() => setIsProductPickerOpen(false)}
                              className="w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer transition"
                              aria-label="Cerrar selector"
                            >
                              <X size={13} />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleChooseProductSource('inventario')}
                              className="group flex items-start gap-3 p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/80 hover:border-emerald-400 text-left cursor-pointer transition-all"
                            >
                              <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                                <Package size={18} />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold text-emerald-900">Desde Inventario</div>
                                <div className="text-[0.7rem] text-emerald-700/80 leading-snug mt-0.5">
                                  Prendas de contratos en mora o manuales
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleChooseProductSource('compras')}
                              className="group flex items-start gap-3 p-3 rounded-xl border border-violet-200 bg-violet-50/60 hover:bg-violet-100/80 hover:border-violet-400 text-left cursor-pointer transition-all"
                            >
                              <div className="w-9 h-9 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                                <ShoppingBag size={18} />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold text-violet-900">Desde Compras Directas</div>
                                <div className="text-[0.7rem] text-violet-700/80 leading-snug mt-0.5">
                                  Artículos disponibles comprados directamente
                                </div>
                              </div>
                            </button>
                          </div>

                          <p className="text-[0.68rem] text-slate-400 mt-2.5 text-center">
                            O sigue escribiendo arriba para ingresar una prenda manualmente.
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col max-h-72">
                          {/* Sticky Header */}
                          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                            <div className="flex items-center gap-2 min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setProductPickerSource(null);
                                  setProductPickerSearch('');
                                  setSourceError('');
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[0.7rem] font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer transition"
                              >
                                <ArrowLeft size={12} /> Volver
                              </button>
                              <span
                                className={`text-[0.7rem] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                                  productPickerSource === 'inventario'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-violet-100 text-violet-800'
                                }`}
                              >
                                {productPickerSource === 'inventario' ? 'Inventario disponible' : 'Compras directas disponibles'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsProductPickerOpen(false)}
                              className="w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer transition shrink-0"
                              aria-label="Cerrar selector"
                            >
                              <X size={13} />
                            </button>
                          </div>

                          {/* Filter Input */}
                          <div className="px-3 py-2 border-b border-slate-100 bg-white shrink-0">
                            <div className="relative">
                              <Search size={13} className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={productPickerSearch}
                                onChange={(e) => setProductPickerSearch(e.target.value)}
                                placeholder={
                                  productPickerSource === 'inventario'
                                    ? 'Filtrar por código (M1, 883-A), descripción...'
                                    : 'Filtrar por descripción, marca, recibo...'
                                }
                                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full bg-slate-50 border border-slate-200 text-slate-800 outline-none focus:border-[#059669] focus:bg-white"
                                autoFocus
                              />
                            </div>
                          </div>

                          {/* Results List */}
                          <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
                            {loadingSource ? (
                              <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
                                <Loader2 size={18} className="animate-spin text-[#059669]" />
                                <span>Cargando productos...</span>
                              </div>
                            ) : sourceError ? (
                              <div className="py-6 px-4 text-center text-xs text-rose-600 font-medium">
                                {sourceError}
                              </div>
                            ) : filteredPickerItems.length === 0 ? (
                              <div className="py-6 px-4 text-center text-xs text-slate-400">
                                No se encontraron productos disponibles.
                              </div>
                            ) : productPickerSource === 'inventario' ? (
                              filteredPickerItems.map((it) => (
                                <button
                                  key={it.idInventario}
                                  type="button"
                                  onClick={() => handlePickInventoryItem(it)}
                                  className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50/70 cursor-pointer transition flex items-center justify-between gap-3 group"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-mono text-[0.68rem] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                                        {it.codigoArticulo}
                                      </span>
                                      <span className="text-[0.68rem] text-slate-400 font-medium">
                                        {it.origen === 'manual' ? 'Manual' : `Contrato #${it.idContrato || ''}`}
                                      </span>
                                    </div>
                                    <div className="text-xs font-semibold text-slate-800 mt-0.5 line-clamp-1 group-hover:text-emerald-900">
                                      {it.descripcion}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-xs font-bold text-slate-700">
                                      {formatCurrency(it.costo || 0)}
                                    </span>
                                    <span className="inline-flex items-center gap-0.5 text-[0.68rem] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full opacity-80 group-hover:opacity-100 group-hover:bg-emerald-600 group-hover:text-white group-hover:border-emerald-600 transition">
                                      <Check size={10} /> Elegir
                                    </span>
                                  </div>
                                </button>
                              ))
                            ) : (
                              filteredPickerItems.map((p) => {
                                const desc = p.descripcionProducto || p.descripcion || p.prenda || 'Producto sin descripción';
                                const precio = parseFloat(p.precioCompra || p.precio) || 0;
                                return (
                                  <button
                                    key={p.idCompra}
                                    type="button"
                                    onClick={() => handlePickPurchaseItem(p)}
                                    className="w-full px-3.5 py-2.5 text-left hover:bg-violet-50/70 cursor-pointer transition flex items-center justify-between gap-3 group"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-mono text-[0.68rem] font-bold px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 border border-violet-200">
                                          {p.numeroRecibo || `COMP-${p.idCompra}`}
                                        </span>
                                        {(p.marca || p.modelo) && (
                                          <span className="text-[0.68rem] text-slate-500 font-medium">
                                            {[p.marca, p.modelo].filter(Boolean).join(' · ')}
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-xs font-semibold text-slate-800 mt-0.5 line-clamp-1 group-hover:text-violet-900">
                                        {desc}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <span className="text-xs font-bold text-slate-700">
                                        {formatCurrency(precio)}
                                      </span>
                                      <span className="inline-flex items-center gap-0.5 text-[0.68rem] font-bold text-violet-700 bg-violet-50 border border-violet-200 px-2 py-0.5 rounded-full opacity-80 group-hover:opacity-100 group-hover:bg-violet-600 group-hover:text-white group-hover:border-violet-600 transition">
                                        <Check size={10} /> Elegir
                                      </span>
                                    </div>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {errors.descripcionProducto && (
                    <p className="text-xs text-red-500 mt-1">{errors.descripcionProducto}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Marca / Modelo
                  </label>
                  <input
                    type="text"
                    value={formData.marca}
                    onChange={(e) => setFormData({ ...formData, marca: e.target.value })}
                    placeholder="Ej: LG, Sony..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                  />
                </div>
              </div>
            </div>

            {/* Valores Financieros */}
            <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-3.5">
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/80">
                <span className="text-xs font-bold text-[#059669] uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign size={15} /> Valores Financieros y Anticipo
                </span>
                <span className="text-[0.7rem] text-slate-400 font-medium">
                  Cálculo automático de saldos
                </span>
              </div>

              {/* Fila 1: Montos y Saldo Resultante */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-start">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Precio de Venta *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs select-none">$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.precioVenta}
                      onChange={(e) => handleFinancialChange('precioVenta', e.target.value)}
                      placeholder="0.00"
                      className={`w-full pl-7 pr-3 py-2 text-sm font-semibold rounded-lg border ${
                        errors.precioVenta ? 'border-red-500' : 'border-slate-300'
                      } bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                    />
                  </div>
                  {errors.precioVenta && (
                    <p className="text-xs text-red-500 mt-1">{errors.precioVenta}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Saldo Anterior
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs select-none">$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.saldoAnterior}
                      onChange={(e) => handleFinancialChange('saldoAnterior', e.target.value)}
                      placeholder="0.00"
                      className="w-full pl-7 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Abono / Anticipo ($)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600 font-bold text-xs select-none">$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.abono}
                      onChange={(e) => handleFinancialChange('abono', e.target.value)}
                      placeholder="0.00"
                      className={`w-full pl-7 pr-3 py-2 text-sm font-bold text-[#059669] rounded-lg border ${
                        errors.abono ? 'border-red-500' : 'border-slate-300'
                      } bg-white outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                    />
                  </div>
                  {errors.abono && (
                    <p className="text-xs text-red-500 mt-1">{errors.abono}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Saldo Pendiente
                  </label>
                  <div className="h-[38px] px-3.5 rounded-lg border border-rose-200 bg-rose-50/70 flex items-center justify-center shadow-2xs">
                    <span className="text-sm font-black text-rose-700 tracking-tight">
                      {formatCurrency(formData.saldoActual)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Fila 2: Reserva Original (solo al editar), Cobro Desistir y Empleado */}
              <div className={`grid grid-cols-1 ${apartado ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-3 pt-1 border-t border-slate-200/60`}>
                {apartado && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 whitespace-nowrap">
                      Reserva Original <span className="font-normal text-slate-400">(Opcional)</span>
                    </label>
                    <input
                      type="number"
                      value={formData.idOriginal}
                      onChange={(e) => setFormData({ ...formData, idOriginal: e.target.value })}
                      placeholder="Ej: 101"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Dejar vacío si es una reserva inicial
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 whitespace-nowrap">
                    Cobro por Desistir
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs select-none">$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.cobroPorDesistir}
                      onChange={(e) => setFormData({ ...formData, cobroPorDesistir: e.target.value })}
                      placeholder="5.00"
                      className="w-full pl-7 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Penalización si el cliente desiste (en recibo)
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 whitespace-nowrap">
                    Empleado Responsable
                  </label>
                  <select
                    value={formData.idEmpleado}
                    onChange={(e) => {
                      const empId = e.target.value;
                      const emp = activeEmployees.find((x) => String(x.idEmpleado) === String(empId)) || employees.find((x) => String(x.idEmpleado) === String(empId));
                      setFormData({
                        ...formData,
                        idEmpleado: empId,
                        nombreEmpleado: emp ? emp.nombreEmpleado : formData.nombreEmpleado,
                      });
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                  >
                    {activeEmployees.map((emp) => (
                      <option key={emp.idEmpleado} value={emp.idEmpleado}>
                        {emp.nombreEmpleado}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Personal que atiende el registro
                  </p>
                </div>
              </div>
            </div>

            {/* Fechas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Fecha del Apartado *
                </label>
                <div className="relative">
                  <Calendar size={14} className="text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="date"
                    value={formData.fechaApartado}
                    onChange={(e) => setFormData({ ...formData, fechaApartado: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Fecha de Vencimiento de la Reserva *
                </label>
                <div className="relative">
                  <Clock size={14} className="text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="date"
                    value={formData.fechaVencimientoReserva}
                    onChange={(e) => setFormData({ ...formData, fechaVencimientoReserva: e.target.value })}
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                  />
                </div>
              </div>
            </div>

            {/* Estado de la Reserva (al editar) */}
            {apartado && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Estado de la Reserva
                </label>
                <select
                  value={formData.estado || 'Activo'}
                  onChange={(e) => {
                    const newEstado = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      estado: newEstado,
                      activo: newEstado !== 'Cancelado',
                    }));
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                >
                  <option value="Activo">Activo</option>
                  <option value="Cancelado">Cancelado</option>
                  <option value="Pagado">Pagado</option>
                  <option value="Vencido">Vencido</option>
                  <option value="Desistido">Desistido</option>
                </select>
              </div>
            )}

            {/* Notas opcionales */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Notas / Observaciones
              </label>
              <textarea
                value={formData.notas}
                onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                rows="2"
                placeholder="Detalles sobre el estado físico de la prenda o condiciones de entrega..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
              />
            </div>
              </div>

              {/* Columna Derecha: Acciones */}
              <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4 lg:sticky lg:top-0">
                <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 flex flex-col gap-2.5 shadow-xs">
                  <span className="text-[0.72rem] font-black uppercase tracking-wider text-slate-500">
                    Guardar Registro
                  </span>
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-bold rounded-full bg-(--accent) text-white shadow-md hover:bg-(--accent-hover) transition-all cursor-pointer"
                  >
                    <CheckCircle2 size={15} />
                    {apartado ? 'Guardar Cambios' : 'Registrar Prenda'}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full px-5 py-2 text-xs font-semibold rounded-full border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>

    <ClientModal
      isOpen={isNewClientModalOpen}
      onClose={() => setIsNewClientModalOpen(false)}
      client={null}
      onSave={async (cliData) => {
        const newClient = await clientService.create(cliData);
        setLocalClients((prev) => [newClient, ...prev.filter((c) => String(c.idCliente) !== String(newClient.idCliente))]);
        handleSelectClient(newClient);
        setIsNewClientModalOpen(false);
        if (onClientCreated) onClientCreated(newClient);
      }}
    />
    </>
  );
};
