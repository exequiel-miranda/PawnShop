import { employeeApi } from './apiClient';

const AUTH_USER_KEY = 'PAWNSHOP_LOGGED_USER';

export const authService = {
  login: async (alias, clave) => {
    const res = await employeeApi.login(alias, clave);
    const user = res.user || res;
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    return user;
  },

  loginDev: async (alias = 'ADMIN') => {
    try {
      const res = await employeeApi.loginDev(alias);
      const user = res.user || res;
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
      return user;
    } catch (_) {
      // Fallback in development if network / backend fails
      const fallbackUser = {
        idEmpleado: 1,
        nombreEmpleado: 'Administrador (Desarrollo)',
        alias: alias || 'ADMIN',
        activo: true,
        estado: true
      };
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(fallbackUser));
      return fallbackUser;
    }
  },

  logout: () => {
    localStorage.removeItem(AUTH_USER_KEY);
  },

  getCurrentUser: () => {
    const userStr = localStorage.getItem(AUTH_USER_KEY);
    if (!userStr) return null;
    try {
      return JSON.parse(userStr);
    } catch {
      return null;
    }
  },

  isAuthenticated: () => {
    return !!authService.getCurrentUser();
  }
};
