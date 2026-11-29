import { purchaseApi, clientApi, employeeApi } from './apiClient';

async function enrichPurchases(purchases) {
  const [clients, employees] = await Promise.all([
    clientApi.getAll(),
    employeeApi.getAll(),
  ]);
  const clientMap = new Map();
  (clients || []).forEach((c) => {
    clientMap.set(c.idCliente, c);
    clientMap.set(String(c.idCliente), c);
    clientMap.set(Number(c.idCliente), c);
  });
  const employeeMap = new Map((employees || []).map((e) => [String(e.idEmpleado), e.nombreEmpleado]));
  (employees || []).forEach(e => {
    if (e.alias) employeeMap.set(e.alias, e.nombreEmpleado);
  });

  return (purchases || [])
    .map((p) => {
      const cli = p.idCliente ? clientMap.get(p.idCliente) : null;
      return {
        ...p,
        nombreCliente: p.nombreCliente || (cli ? cli.nombreCliente : 'Cliente Desconocido'),
        duiCliente: p.duiCliente || (cli ? cli.duiCliente : ''),
        telefonoCliente: p.telefonoCliente || (cli ? cli.telefonoCliente : ''),
        direccionCliente: p.direccionCliente || (cli ? cli.direccionCliente : ''),
        nitCliente: p.nitCliente || (cli ? cli.nitCliente : ''),
        fechaExpedicionDocCliente: p.fechaExpedicionDocCliente || (cli ? cli.fechaExpedicionDocCliente : ''),
        fotoDocumento: p.fotoDocumento || p.duiFrente || (cli ? cli.duiFrente : ''),
        duiFrente: p.duiFrente || p.fotoDocumento || (cli ? cli.duiFrente : ''),
        duiVuelto: p.duiVuelto || (cli ? cli.duiVuelto : ''),
        nombreEmpleado: p.nombreEmpleado || employeeMap.get(String(p.idEmpleado)) || 'Empleado'
      };
    })
    .sort((a, b) => {
      const idDiff = (Number(b.idCompra) || 0) - (Number(a.idCompra) || 0);
      if (idDiff !== 0) return idDiff;
      const dateA = a.fechaCompra ? new Date(a.fechaCompra.replace(' ', 'T')).getTime() : 0;
      const dateB = b.fechaCompra ? new Date(b.fechaCompra.replace(' ', 'T')).getTime() : 0;
      return dateB - dateA;
    });
}

export const purchaseService = {
  getAll: async () => {
    const purchases = await purchaseApi.getAll();
    return enrichPurchases(purchases);
  },

  getById: async (idCompra) => {
    return await purchaseApi.getById(idCompra);
  },

  create: async (purchaseData) => {
    if (purchaseData instanceof FormData) {
      if (!purchaseData.get('fechaCompra')) {
        const now = new Date();
        const formattedNow = now.toISOString().slice(0, 10) + ' ' + now.toTimeString().slice(0, 8);
        purchaseData.append('fechaCompra', formattedNow);
      }
      return await purchaseApi.create(purchaseData);
    }
    const now = new Date();
    const formattedNow = now.toISOString().slice(0, 10) + ' ' + now.toTimeString().slice(0, 8);
    const payload = {
      ...purchaseData,
      fechaCompra: purchaseData.fechaCompra || formattedNow,
      activo: true,
      estado: 'Activo'
    };
    return await purchaseApi.create(payload);
  },

  update: async (idCompra, updatedFields) => {
    return await purchaseApi.update(idCompra, updatedFields);
  },

  delete: async (idCompra) => {
    return await purchaseApi.delete(idCompra);
  },

  reactivate: async (idCompra) => {
    return await purchaseApi.reactivate(idCompra);
  }
};
