// Base URL comes from the .env file (VITES_API_URL)
const BASE_URL = import.meta.env.VITES_API_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/**
 * Returns auth headers based on current logged in user
 */
function getAuthHeaders() {
  const headers = {};
  try {
    const userStr = typeof window !== 'undefined' ? localStorage.getItem('PAWNSHOP_LOGGED_USER') : null;
    if (userStr) {
      const u = JSON.parse(userStr);
      if (u.idEmpleado) headers['x-user-id'] = String(u.idEmpleado);
      if (u.alias) headers['x-user-alias'] = encodeURIComponent(u.alias);
      if (u.sessionVersion != null) headers['x-session-version'] = String(u.sessionVersion);
    }
  } catch (_) {}
  return headers;
}

/**
 * Generic fetch wrapper with error handling.
 */
async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
      ...options.headers,
    },
  });

  if (!res.ok) {
    let message = `Error ${res.status}`;
    let sessionInvalidated = false;
    try {
      const data = await res.json();
      if (data.message) message = data.message;
      else if (data.error) message = data.error;
      if (data.sessionInvalidated) sessionInvalidated = true;
    } catch (_) {}
    if (res.status === 401 && sessionInvalidated && typeof window !== 'undefined') {
      localStorage.removeItem('PAWNSHOP_LOGGED_USER');
      if (!window.location.hash.includes('/login')) {
        window.location.hash = '#/login';
      }
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  // 204 No Content
  if (res.status === 204) return null;

  return res.json();
}

/**
 * Generic fetch wrapper for multipart/form-data (no Content-Type header set, browser handles boundary).
 */
async function requestFormData(path, method, formData) {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      ...getAuthHeaders(),
    },
    body: formData
  });

  if (!res.ok) {
    let message = `Error ${res.status}`;
    let sessionInvalidated = false;
    try {
      const data = await res.json();
      if (data.message) message = data.message;
      else if (data.error) message = data.error;
      if (data.sessionInvalidated) sessionInvalidated = true;
    } catch (_) {}
    if (res.status === 401 && sessionInvalidated && typeof window !== 'undefined') {
      localStorage.removeItem('PAWNSHOP_LOGGED_USER');
      if (!window.location.hash.includes('/login')) {
        window.location.hash = '#/login';
      }
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

// ─── Clientes ────────────────────────────────────────────────────────────────

export const clientApi = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
    ).toString();
    return request(`/clientes${qs ? `?${qs}` : ''}`);
  },
  getById: (id) => request(`/clientes/${id}`),
  create: (formData) => requestFormData('/clientes', 'POST', formData),
  update: (id, formData) => requestFormData(`/clientes/${id}`, 'PUT', formData),
  delete: (id) => request(`/clientes/${id}`, { method: 'DELETE' }),
  reactivate: (id) => request(`/clientes/${id}/reactivar`, { method: 'PATCH' }),
  toggleListaNegra: (id, data) => request(`/clientes/${id}/lista-negra`, { method: 'PATCH', body: JSON.stringify(data) }),
  getDepurarCount: () => request('/clientes/depurar-lista-negra/count'),
  depurarListaNegra: () => request('/clientes/depurar-lista-negra', { method: 'POST' }),
};

// ─── Contratos ───────────────────────────────────────────────────────────────

export const contractApi = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
    ).toString();
    return request(`/contratos${qs ? `?${qs}` : ''}`);
  },
  getById: (id) => request(`/contratos/${id}`),
  create: (data) => request('/contratos', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/contratos/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id) => request(`/contratos/${id}`, { method: 'DELETE' }),
  createTransaction: (id, data) => request(`/contratos/${id}/transaction`, { method: 'POST', body: JSON.stringify(data) }),
  analyzePrendas: (id) => request(`/contratos/${id}/analizar-prendas`, { method: 'POST' }),
  convertPrendas: (id, prendas) => request(`/contratos/${id}/convertir-prendas`, { method: 'POST', body: JSON.stringify({ prendas }) }),
};

// ─── Inventario ──────────────────────────────────────────────────────────────

export const inventoryApi = {
  getAll: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
    ).toString();
    return request(`/inventario${qs ? `?${qs}` : ''}`);
  },
  createManual: (data) => request('/inventario', { method: 'POST', body: JSON.stringify(data) }),
  transferFromContract: (data) => request('/inventario/trasladar', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/inventario/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  markSold: (id, data) => request(`/inventario/${id}/vender`, { method: 'PATCH', body: JSON.stringify(data) }),
  markAvailable: (id) => request(`/inventario/${id}/disponible`, { method: 'PATCH' }),
  delete: (id) => request(`/inventario/${id}`, { method: 'DELETE' }),
  reactivate: (id) => request(`/inventario/${id}/reactivar`, { method: 'PATCH' }),
};

// ─── Empleados ───────────────────────────────────────────────────────────────

export const employeeApi = {
  login: (alias, clave) => request('/empleados/login', { method: 'POST', body: JSON.stringify({ alias, clave }) }),
  getAll: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))
    ).toString();
    return request(`/empleados${qs ? `?${qs}` : ''}`);
  },
  getById: (id) => request(`/empleados/${id}`),
  create: (data) => request('/empleados', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/empleados/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id) => request(`/empleados/${id}`, { method: 'DELETE' }),
  reactivate: (id) => request(`/empleados/${id}/reactivar`, { method: 'PATCH' }),
  setRecoveryPin: (id, pin, confirmPin) => request(`/empleados/${id}/recovery-pin`, {
    method: 'PUT',
    body: JSON.stringify({ pin, confirmPin }),
  }),
  verifyRecoveryPin: (alias, pin) => request('/empleados/recovery/verify-pin', {
    method: 'POST',
    body: JSON.stringify({ alias, pin }),
  }),
  resetPasswordWithRecovery: (alias, recoveryToken, newPassword, confirmPassword) => request('/empleados/recovery/reset-password', {
    method: 'POST',
    body: JSON.stringify({ alias, recoveryToken, newPassword, confirmPassword }),
  }),
  getSetupStatus: () => request('/empleados/setup-status'),
  setupFirstUser: (data) => request('/empleados/setup-first-user', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
};

// ─── Compras ─────────────────────────────────────────────────────────────────

export const purchaseApi = {
  getAll: () => request('/compras'),
  getById: (id) => request(`/compras/${id}`),
  create: (data) =>
    data instanceof FormData
      ? requestFormData('/compras', 'POST', data)
      : request('/compras', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) =>
    data instanceof FormData
      ? requestFormData(`/compras/${id}`, 'PUT', data)
      : request(`/compras/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id) => request(`/compras/${id}`, { method: 'DELETE' }),
  reactivate: (id) => request(`/compras/${id}/reactivar`, { method: 'PATCH' }),
};

// ─── Configuración ───────────────────────────────────────────────────────────

export const configApi = {
  get: () => request('/config'),
  update: (data) => request('/config', { method: 'PUT', body: JSON.stringify(data) }),
};

// ─── Documentos ──────────────────────────────────────────────────────────────

export const documentApi = {
  generate: (data) => fetch(`${BASE_URL}/documentos/generar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }),

  /**
   * Genera el recibo de compra (.docx) y devuelve su Blob para imprimir o previsualizar.
   * @param {object} compra - Datos de la compra guardada
   */
  getReciboCompraBlob: async (compra) => {
    const res = await fetch(`${BASE_URL}/documentos/generar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ docType: 'recibo_compra', compra }),
    });

    if (!res.ok) {
      let msg = `Error ${res.status}`;
      try { const d = await res.json(); if (d.message) msg = d.message; } catch (_) {}
      throw new Error(msg);
    }

    return await res.blob();
  },

  /**
   * Genera y descarga automáticamente el recibo de compra (.docx).
   * @param {object} compra - Datos de la compra guardada
   */
  downloadReciboCompra: async (compra) => {
    const blob = await documentApi.getReciboCompraBlob(compra);
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `recibo_compra_${compra.numeroRecibo || compra.idCompra || 'nuevo'}.docx`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  },
};

// ─── Backup ──────────────────────────────────────────────────────────────────

export const backupApi = {
  export: (headers = {}) => request('/backup', { headers }),
  restore: (data, headers = {}) => request('/backup/restore', {
    method: 'POST',
    body: JSON.stringify(data),
    headers,
  }),
};

// ─── Plantillas de Word ───────────────────────────────────────────────────────

export const plantillaApi = {
  getAll: () => request('/plantillas'),
  upload: (formData) => requestFormData('/plantillas/upload', 'POST', formData),
  update: (id, formData) => requestFormData(`/plantillas/${id}`, 'PUT', formData),
  delete: (id) => request(`/plantillas/${id}`, { method: 'DELETE' }),
  getDownloadUrl: (id) => `${BASE_URL}/plantillas/${id}/descargar`,
};

// ─── Apartados (Prendas Reservadas) ─────────────────────────────────────────

export const apartadoApi = {
  getAll: () => request('/apartados'),
  getById: (id) => request(`/apartados/${id}`),
  create: (data) => request('/apartados', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/apartados/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  addAbono: (id, data) => request(`/apartados/${id}/abono`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id) => request(`/apartados/${id}`, { method: 'DELETE' }),
};

// ─── Diagnóstico / Desarrollador ─────────────────────────────────────────────

export const devApi = {
  baseUrl: BASE_URL,
  health: () => request('/health'),
  getDiagnostics: () => request('/dev/diagnostics'),
  testCloudinary: () => request('/dev/test-cloudinary', { method: 'POST' }),
  migrateDuisToCloudinary: (folderPath) => request('/dev/migrate-duis-cloudinary', {
    method: 'POST',
    body: JSON.stringify(folderPath ? { folderPath } : {}),
  }),
  getDuiFolderStatus: (folderPath) => request('/dev/dui-folder-status', {
    method: 'POST',
    body: JSON.stringify(folderPath ? { folderPath } : {}),
  }),
  deleteLocalDuis: (folderPath) => request('/dev/delete-local-duis', {
    method: 'POST',
    body: JSON.stringify(folderPath ? { folderPath } : {}),
  }),
  getCustomDuiDir: () => request('/dev/custom-dui-dir'),
  setCustomDuiDir: (folderPath) => request('/dev/custom-dui-dir', {
    method: 'POST',
    body: JSON.stringify({ folderPath: folderPath || '' }),
  }),
};
