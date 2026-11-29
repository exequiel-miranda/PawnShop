import { apartadoApi, clientApi, employeeApi, documentApi } from './apiClient';

async function enrichApartados(apartados) {
  const [clients, employees] = await Promise.all([
    clientApi.getAll().catch(() => []),
    employeeApi.getAll().catch(() => []),
  ]);
  const clientMap = new Map((clients || []).map((c) => [c.idCliente, c]));
  const employeeMap = new Map((employees || []).map((e) => [String(e.idEmpleado), e.nombreEmpleado]));
  (employees || []).forEach(e => {
    if (e.alias) employeeMap.set(e.alias, e.nombreEmpleado);
  });

  const todayStr = new Date().toISOString().slice(0, 10);

  return (apartados || [])
    .map((item) => {
      const cli = item.idCliente ? clientMap.get(item.idCliente) : null;
      let estado = item.estado || 'Activo';

      // Auto check expiration if active
      if (estado === 'Activo' && item.fechaVencimientoReserva && item.fechaVencimientoReserva < todayStr) {
        estado = 'Vencido';
      }

      const saldoAnterior = item.saldoAnterior !== undefined ? Number(item.saldoAnterior) : Number(item.precioVenta || 0);
      const abono = Number(item.abono || 0);
      const saldoActual = item.saldoActual !== undefined ? Number(item.saldoActual) : Math.max(0, saldoAnterior - abono);

      return {
        ...item,
        saldoAnterior,
        abono,
        saldoActual,
        nombreCliente: item.nombreCliente || (cli ? cli.nombreCliente : 'Cliente Desconocido'),
        telefonoCliente: item.telefonoCliente || (cli ? cli.telefonoCliente || cli.telefono || '' : ''),
        nombreEmpleado: item.nombreEmpleado || employeeMap.get(String(item.idEmpleado)) || 'Administrador',
        estado,
      };
    })
    .sort((a, b) => (Number(b.idApartado) || 0) - (Number(a.idApartado) || 0));
}

export const apartadoService = {
  getAll: async () => {
    const list = await apartadoApi.getAll();
    return enrichApartados(list);
  },

  getById: async (id) => {
    return await apartadoApi.getById(id);
  },

  create: async (data) => {
    return await apartadoApi.create(data);
  },

  update: async (id, data) => {
    return await apartadoApi.update(id, data);
  },

  addAbono: async (id, payload) => {
    return await apartadoApi.addAbono(id, payload);
  },

  delete: async (id) => {
    return await apartadoApi.delete(id);
  },

  downloadWord: async (apartado) => {
    const res = await documentApi.generate({
      docType: 'apartado',
      apartado: {
        idApartado: apartado.idApartado,
        numeroRecibo: apartado.numeroRecibo,
        nombreCliente: apartado.nombreCliente,
        telefonoCliente: apartado.telefonoCliente,
        descripcionProducto: apartado.descripcionProducto,
        precioVenta: apartado.precioVenta,
        saldoAnterior: apartado.saldoAnterior,
        abono: apartado.abono,
        saldoActual: apartado.saldoActual,
        cobroPorDesistir: apartado.cobroPorDesistir,
        fechaApartado: apartado.fechaApartado,
        fechaVencimientoReserva: apartado.fechaVencimientoReserva,
        nombreEmpleado: apartado.nombreEmpleado,
      }
    });

    if (!res.ok) {
      throw new Error('Error al generar el documento de Word');
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Recibo_Apartado_${apartado.numeroRecibo || apartado.idApartado}.docx`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
};
