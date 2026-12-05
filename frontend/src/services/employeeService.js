import { employeeApi } from './apiClient';

export const isActiveEmployee = (emp) => {
  if (!emp) return false;
  return emp.estado !== false && emp.activo !== false && emp.estado !== 'Inactivo';
};

export const employeeService = {
  getAll: async (params = {}) => {
    const employees = await employeeApi.getAll(params);
    return (employees || []).slice().sort((a, b) => (Number(b.idEmpleado) || 0) - (Number(a.idEmpleado) || 0));
  },

  getActive: async () => {
    const employees = await employeeService.getAll({ activo: true });
    return (employees || []).filter(isActiveEmployee);
  },

  getById: async (idEmpleado) => {
    return await employeeApi.getById(idEmpleado);
  },

  create: async (employeeData) => {
    return await employeeApi.create(employeeData);
  },

  update: async (idEmpleado, updatedFields) => {
    return await employeeApi.update(idEmpleado, updatedFields);
  },

  delete: async (idEmpleado) => {
    return await employeeApi.delete(idEmpleado);
  },

  reactivate: async (idEmpleado) => {
    return await employeeApi.reactivate(idEmpleado);
  },

  setRecoveryPin: async (idEmpleado, pin, confirmPin) => {
    return await employeeApi.setRecoveryPin(idEmpleado, pin, confirmPin);
  }
};
