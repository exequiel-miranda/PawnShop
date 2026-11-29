import { clientApi } from './apiClient';

export const calculateAge = (birthDateString) => {
  if (!birthDateString) return 0;
  const today = new Date();
  const birthDate = new Date(birthDateString);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age < 0 ? 0 : age;
};

export const clientService = {
  getAll: async () => {
    const res = await clientApi.getAll();
    const clients = Array.isArray(res) ? res : res?.data || [];
    return (clients || []).slice().sort((a, b) => (Number(b.idCliente) || 0) - (Number(a.idCliente) || 0));
  },

  getPaginated: async ({ page = 1, limit = 25, search = '', status = 'activos' } = {}) => {
    const res = await clientApi.getAll({ page, limit, search, status });
    if (res && res.pagination) {
      return res;
    }
    const list = Array.isArray(res) ? res : res?.data || [];
    return {
      data: list,
      pagination: {
        total: list.length,
        page: 1,
        limit: list.length || 25,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
        startRange: list.length > 0 ? 1 : 0,
        endRange: list.length
      },
      counts: {
        activos: list.filter((c) => c.activo !== false && c.estado !== 'Inactivo').length,
        inactivos: list.filter((c) => c.activo === false || c.estado === 'Inactivo').length,
        listaNegra: list.filter((c) => c.listaNegra).length,
        activeListaNegra: list.filter((c) => c.listaNegra && c.activo !== false && c.estado !== 'Inactivo').length,
        todos: list.length
      }
    };
  },

  getById: async (idCliente) => {
    return await clientApi.getById(idCliente);
  },

  create: async (clientData) => {
    // clientData is FormData (includes optional DUI images)
    return await clientApi.create(clientData);
  },

  update: async (idCliente, updatedData) => {
    const targetId = idCliente || (updatedData instanceof FormData ? updatedData.get('idCliente') : updatedData?.idCliente);
    return await clientApi.update(targetId, updatedData);
  },

  delete: async (idCliente) => {
    return await clientApi.delete(idCliente);
  },

  reactivate: async (idCliente) => {
    return await clientApi.reactivate(idCliente);
  },

  toggleListaNegra: async (idCliente, { listaNegra, motivoListaNegra }) => {
    return await clientApi.toggleListaNegra(idCliente, { listaNegra, motivoListaNegra });
  },

  getDepurarCount: async () => {
    return await clientApi.getDepurarCount();
  },

  depurarListaNegra: async () => {
    return await clientApi.depurarListaNegra();
  },

  search: async (query) => {
    const clients = await clientService.getAll();
    if (!query) return clients;
    const term = query.toLowerCase();
    return clients.filter(
      (c) =>
        (c.nombreCliente && c.nombreCliente.toLowerCase().includes(term)) ||
        (c.duiCliente && c.duiCliente.includes(term)) ||
        (c.nitCliente && c.nitCliente.includes(term)) ||
        (c.telefonoCliente && c.telefonoCliente.includes(term))
    );
  }
};
