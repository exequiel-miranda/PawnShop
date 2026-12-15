import { configApi, backupApi, contractApi, clientApi } from './apiClient';

export const configService = {
  getConfig: async () => {
    return await configApi.get();
  },

  updateDefaultInterest: async (interesValue) => {
    const parsed = parseFloat(interesValue);
    const rate = !isNaN(parsed) ? parsed : 9.4;
    return await configApi.update({ interesPredeterminado: rate });
  },

  generateContractReport: async (startDate, endDate, selectedStatuses) => {
    const [contracts, clients] = await Promise.all([
      contractApi.getAll(),
      clientApi.getAll(),
    ]);
    const clientMap = new Map((clients || []).map((c) => [c.idCliente, c.nombreCliente]));

    const filtered = (contracts || []).filter((contract) => {
      if (!contract.fechaExpedicion) return false;
      const expedicion = new Date(contract.fechaExpedicion.replace(' ', 'T'));
      const start = startDate ? new Date(startDate) : new Date('2000-01-01');
      const end = endDate ? new Date(endDate) : new Date('2100-01-01');

      const dateMatch = expedicion >= start && expedicion <= end;
      const statusMatch = selectedStatuses.length === 0 || selectedStatuses.includes(contract.estado);

      return dateMatch && statusMatch;
    });

    return filtered
      .map((c) => ({
        ...c,
        nombreCliente: clientMap.get(c.idCliente) || c.nombreCliente || 'Desconocido'
      }))
      .sort((a, b) => (Number(b.idContrato) || 0) - (Number(a.idContrato) || 0));
  },

  exportDatabaseBackup: async (currentUser) => {
    if (!currentUser) {
      throw new Error('Debe iniciar sesión para descargar un respaldo de datos.');
    }

    const headers = {
      'x-user-id': String(currentUser.idEmpleado || ''),
      'x-user-alias': String(currentUser.alias || ''),
      'Authorization': `Bearer ${currentUser.idEmpleado || currentUser.alias || ''}`
    };

    const backupData = await backupApi.export(headers);

    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const timeStr = `${pad(now.getHours())}-${pad(now.getMinutes())}`;
    const filename = `respaldo_${dateStr}_${timeStr}.json`;

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return {
      success: true,
      filename,
      summary: backupData.summary
    };
  },

  createPreRestoreBackup: async (currentUser) => {
    if (!currentUser) return;
    try {
      const headers = {
        'x-user-id': String(currentUser.idEmpleado || ''),
        'x-user-alias': String(currentUser.alias || ''),
        'Authorization': `Bearer ${currentUser.idEmpleado || currentUser.alias || ''}`
      };
      const backupData = await backupApi.export(headers);

      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const timeStr = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
      const filename = `backup_pre_restauracion_${dateStr}_${timeStr}.json`;

      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.warn('No se pudo generar respaldo pre-restauración:', e.message);
    }
  },

  validateBackupFile: (jsonString) => {
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch {
      throw new Error('El archivo seleccionado está corrupto o no contiene un formato JSON válido.');
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('El contenido del archivo no tiene una estructura JSON válida.');
    }

    const version = String(parsed.backupVersion || '1.0').trim();
    if (!version.startsWith('1.')) {
      throw new Error(`Versión de respaldo incompatible (${version}). Solo se admite la versión 1.x.`);
    }

    const clientes = Array.isArray(parsed.clientes) ? parsed.clientes : [];
    const contratos = Array.isArray(parsed.contratos) ? parsed.contratos : [];
    const compras = Array.isArray(parsed.compras) ? parsed.compras : [];
    const empleados = Array.isArray(parsed.empleados) ? parsed.empleados : [];
    const apartados = Array.isArray(parsed.apartados) ? parsed.apartados : [];
    const inventario = Array.isArray(parsed.inventario) ? parsed.inventario : [];
    const auditoria = Array.isArray(parsed.auditoria) ? parsed.auditoria : [];
    const plantillas = Array.isArray(parsed.plantillas) ? parsed.plantillas : [];
    const config = parsed.config || { interesPredeterminado: 9.4 };

    const hasApartados = Object.prototype.hasOwnProperty.call(parsed, 'apartados');
    const hasInventario = Object.prototype.hasOwnProperty.call(parsed, 'inventario');
    const hasAuditoria = Object.prototype.hasOwnProperty.call(parsed, 'auditoria');

    if (
      clientes.length === 0 &&
      contratos.length === 0 &&
      compras.length === 0 &&
      apartados.length === 0 &&
      inventario.length === 0 &&
      plantillas.length === 0
    ) {
      throw new Error('El archivo no contiene registros reconocibles de clientes, contratos, compras, reservas, inventario o plantillas para restaurar.');
    }

    const dataPayload = {
      backupVersion: version,
      createdAt: parsed.createdAt || new Date().toISOString(),
      exportedBy: parsed.exportedBy || null,
      config,
      clientes,
      contratos,
      compras,
      empleados,
      plantillas
    };
    if (hasApartados) dataPayload.apartados = apartados;
    if (hasInventario) dataPayload.inventario = inventario;
    if (hasAuditoria) dataPayload.auditoria = auditoria;

    return {
      isValid: true,
      backupVersion: version,
      createdAt: parsed.createdAt || null,
      exportedBy: parsed.exportedBy || null,
      summary: {
        clientes: clientes.length,
        contratos: contratos.length,
        compras: compras.length,
        apartados: apartados.length,
        inventario: inventario.length,
        auditoria: auditoria.length,
        empleados: empleados.length,
        plantillas: plantillas.length
      },
      data: dataPayload
    };
  },

  importDatabaseBackup: async (backupInput, currentUser) => {
    if (!currentUser) {
      throw new Error('Debe iniciar sesión para restaurar un respaldo de datos.');
    }

    let backupData;
    if (typeof backupInput === 'string') {
      const validated = configService.validateBackupFile(backupInput);
      backupData = validated.data;
    } else if (backupInput && typeof backupInput === 'object') {
      backupData = backupInput;
    } else {
      throw new Error('Datos de respaldo no válidos para procesar la restauración.');
    }

    const { clientes = [], contratos = [], compras = [], empleados = [], plantillas = [], config = { interesPredeterminado: 9.4 } } = backupData;

    const headers = {
      'x-user-id': String(currentUser.idEmpleado || ''),
      'x-user-alias': String(currentUser.alias || ''),
      'Authorization': `Bearer ${currentUser.idEmpleado || currentUser.alias || ''}`
    };

    const backendResult = await backupApi.restore(
      { backupVersion: backupData.backupVersion || '1.0', clientes, contratos, compras, empleados, plantillas, config },
      headers
    );

    return {
      success: true,
      clientesCount: clientes.length,
      contratosCount: contratos.length,
      comprasCount: compras.length,
      empleadosCount: empleados.length,
      plantillasCount: plantillas.length,
      empleadosList: empleados,
      backendResult
    };
  }
};
