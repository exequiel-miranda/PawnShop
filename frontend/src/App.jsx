import React, { useState, useEffect } from 'react';
import { HashRouter , Routes, Route, Navigate } from 'react-router-dom';

import { authService } from './services/authService';

import { MainLayout } from './components/layout/MainLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ContractsPage } from './pages/ContractsPage';
import { ClientsPage } from './pages/ClientsPage';
import { ClientContractsPage } from './pages/ClientContractsPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { ApartadosPage } from './pages/ApartadosPage';
import { InventoryPage } from './pages/InventoryPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { SettingsPage } from './pages/SettingsPage';
import { ReportsPage } from './pages/ReportsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ThemeProvider } from './context/ThemeContext';
import { ZoomProvider } from './context/ZoomContext';

// Protected Route Component Wrapper
const ProtectedRoute = ({ children, onLogout }) => {
  const isAuth = authService.isAuthenticated();
  if (!isAuth) {
    return <Navigate to="/login" replace />;
  }
  return <MainLayout onLogout={onLogout}>{children}</MainLayout>;
};

export function App() {
  const [currentUser, setCurrentUser] = useState(authService.getCurrentUser());

  // Prevent mouse wheel from inadvertently changing values on number inputs
  useEffect(() => {
    const handleWheel = () => {
      if (document.activeElement && document.activeElement.type === 'number') {
        document.activeElement.blur();
      }
    };
    window.addEventListener('wheel', handleWheel, { passive: true });
    return () => window.removeEventListener('wheel', handleWheel);
  }, []);

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
  };

  const handleLogout = () => {
    authService.logout();
    setCurrentUser(null);
  };

  return (
    <HashRouter>
      <ThemeProvider>
        <ZoomProvider>
        <Routes>
          {/* Public Login Route */}
          <Route path="/login" element={<LoginPage onLoginSuccess={handleLoginSuccess} />} />

          {/* Protected Application Routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute onLogout={handleLogout}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/contratos"
            element={
              <ProtectedRoute onLogout={handleLogout}>
                <ContractsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/clientes"
            element={
              <ProtectedRoute onLogout={handleLogout}>
                <ClientsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/clientes/:idCliente/contratos"
            element={
              <ProtectedRoute onLogout={handleLogout}>
                <ClientContractsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/compras"
            element={
              <ProtectedRoute onLogout={handleLogout}>
                <PurchasesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/prendas"
            element={
              <ProtectedRoute onLogout={handleLogout}>
                <ApartadosPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/apartados"
            element={<Navigate to="/prendas" replace />}
          />

          <Route
            path="/inventario"
            element={
              <ProtectedRoute onLogout={handleLogout}>
                <InventoryPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/empleados"
            element={
              <ProtectedRoute onLogout={handleLogout}>
                <EmployeesPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/reportes"
            element={
              <ProtectedRoute onLogout={handleLogout}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/configuraciones"
            element={
              <ProtectedRoute onLogout={handleLogout}>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          {/* Catch-all 404 Route */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </ZoomProvider>
      </ThemeProvider>
    </HashRouter>
  );
}

export default App;
