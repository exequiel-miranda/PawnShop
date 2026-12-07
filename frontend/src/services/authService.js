import { employeeApi } from './apiClient';

const AUTH_USER_KEY = 'PAWNSHOP_LOGGED_USER';

export const authService = {
  login: async (alias, clave) => {
    const res = await employeeApi.login(alias, clave);
    const user = res.user || res;
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    return user;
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
  },

  verifyRecoveryPin: async (alias, pin) => {
    return await employeeApi.verifyRecoveryPin(alias, pin);
  },

  resetPasswordWithRecovery: async (alias, recoveryToken, newPassword, confirmPassword) => {
    return await employeeApi.resetPasswordWithRecovery(alias, recoveryToken, newPassword, confirmPassword);
  },

  getSetupStatus: async () => {
    return await employeeApi.getSetupStatus();
  },

  setupFirstUser: async (payload) => {
    const user = await employeeApi.setupFirstUser(payload);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    return user;
  }
};
