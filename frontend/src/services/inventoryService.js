import { inventoryApi } from './apiClient';
import { authService } from './authService';

const getUserContext = () => {
  const u = authService.getCurrentUser();
  return u
    ? { idEmpleado: u.idEmpleado, nombreEmpleado: u.nombreEmpleado, alias: u.alias }
    : {};
};

export const inventoryService = {
  getPaginated: async (params = {}) => {
    return await inventoryApi.getAll(params);
  },

  createManual: async (data) => {
    return await inventoryApi.createManual({
      ...data,
      usuario: getUserContext()
    });
  },

  transferFromContract: async (data) => {
    return await inventoryApi.transferFromContract({
      ...data,
      usuario: getUserContext()
    });
  },

  update: async (id, data) => {
    return await inventoryApi.update(id, data);
  },

  markSold: async (id, fechaVenta) => {
    return await inventoryApi.markSold(id, {
      fechaVenta,
      usuario: getUserContext()
    });
  },

  markAvailable: async (id) => {
    return await inventoryApi.markAvailable(id);
  },

  delete: async (id) => {
    return await inventoryApi.delete(id);
  },

  reactivate: async (id) => {
    return await inventoryApi.reactivate(id);
  }
};
