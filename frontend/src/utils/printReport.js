import { formatDate } from './formatDate';
import { formatCurrency } from './formatCurrency';

/**
 * Report configurations and column definitions for letter size printing.
 */
export const REPORT_CONFIGS = {
  contratos: {
    id: 'contratos',
    title: 'REPORTE GENERAL DE CONTRATOS',
    category: 'empenos',
    colsLandscape: [
      { key: 'id', label: '#ID', width: '5%', align: 'center', bold: true },
      { key: 'fecha', label: 'Expedición', width: '9%', align: 'center', date: true },
      { key: 'vencimiento', label: 'Vencimiento', width: '9%', align: 'center', date: true },
      { key: 'cliente', label: 'Cliente', width: '18%' },
      { key: 'empleado', label: 'Empleado', width: '12%' },
      { key: 'prenda', label: 'Prenda / Descripción', width: '20%' },
      { key: 'prestado', label: 'Prestado', width: '9%', align: 'right', currency: true, color: '#047857' },
      { key: 'pagar', label: 'A Pagar', width: '9%', align: 'right', currency: true, color: '#1d4ed8' },
      { key: 'estado', label: 'Estado', width: '9%', align: 'center', badge: true },
    ],
    colsPortrait: [
      { key: 'id', label: '#ID', width: '7%', align: 'center', bold: true },
      { key: 'fecha', label: 'Expedición', width: '11%', align: 'center', date: true },
      { key: 'vencimiento', label: 'Vence', width: '11%', align: 'center', date: true },
      { key: 'cliente', label: 'Cliente', width: '22%' },
      { key: 'prenda', label: 'Prenda / Bien', width: '25%' },
      { key: 'prestado', label: 'Prestado', width: '12%', align: 'right', currency: true, color: '#047857' },
      { key: 'pagar', label: 'A Pagar', width: '12%', align: 'right', currency: true, color: '#1d4ed8' },
    ]
  },
  mora: {
    id: 'mora',
    title: 'REPORTE DE CARTERA EN MORA Y RIESGO',
    category: 'empenos',
    colsLandscape: [
      { key: 'id', label: '#ID', width: '5%', align: 'center', bold: true },
      { key: 'cliente', label: 'Cliente Moroso', width: '18%' },
      { key: 'telefono', label: 'Teléfono', width: '11%', align: 'center' },
      { key: 'prenda', label: 'Prenda en Garantía', width: '21%' },
      { key: 'vencimiento', label: 'Vencimiento', width: '10%', align: 'center', date: true },
      { key: 'diasRetraso', label: 'Días Mora', width: '8%', align: 'center', bold: true, color: '#dc2626' },
      { key: 'prestado', label: 'Prestado', width: '9%', align: 'right', currency: true },
      { key: 'pagar', label: 'Deuda Total', width: '10%', align: 'right', currency: true, color: '#dc2626' },
      { key: 'estado', label: 'Estado', width: '8%', align: 'center', badge: true },
    ],
    colsPortrait: [
      { key: 'id', label: '#ID', width: '7%', align: 'center', bold: true },
      { key: 'cliente', label: 'Cliente', width: '22%' },
      { key: 'telefono', label: 'Teléfono', width: '14%', align: 'center' },
      { key: 'prenda', label: 'Prenda', width: '23%' },
      { key: 'diasRetraso', label: 'Días', width: '8%', align: 'center', color: '#dc2626' },
      { key: 'pagar', label: 'Deuda Total', width: '14%', align: 'right', currency: true, color: '#dc2626' },
      { key: 'estado', label: 'Estado', width: '12%', align: 'center', badge: true },
    ]
  },
  vencimientos: {
    id: 'vencimientos',
    title: 'REPORTE DE PRÓXIMOS VENCIMIENTOS Y COBROS',
    category: 'empenos',
    colsLandscape: [
      { key: 'id', label: '#ID', width: '6%', align: 'center', bold: true },
      { key: 'cliente', label: 'Cliente', width: '20%' },
      { key: 'telefono', label: 'Teléfono Contacto', width: '12%', align: 'center' },
      { key: 'prenda', label: 'Prenda / Artículo', width: '22%' },
      { key: 'fecha', label: 'Expedición', width: '10%', align: 'center', date: true },
      { key: 'vencimiento', label: 'Fecha Vence', width: '10%', align: 'center', date: true, bold: true },
      { key: 'diasRestantes', label: 'Días Rest.', width: '9%', align: 'center', color: '#d97706', bold: true },
      { key: 'pagar', label: 'Monto a Cobrar', width: '11%', align: 'right', currency: true, color: '#1d4ed8' },
    ],
    colsPortrait: [
      { key: 'id', label: '#ID', width: '8%', align: 'center', bold: true },
      { key: 'cliente', label: 'Cliente', width: '24%' },
      { key: 'telefono', label: 'Teléfono', width: '15%', align: 'center' },
      { key: 'prenda', label: 'Prenda', width: '23%' },
      { key: 'vencimiento', label: 'Vence', width: '14%', align: 'center', date: true },
      { key: 'pagar', label: 'A Cobrar', width: '16%', align: 'right', currency: true, color: '#1d4ed8' },
    ]
  },
  compras: {
    id: 'compras',
    title: 'REPORTE GENERAL DE COMPRAS',
    category: 'compras',
    colsLandscape: [
      { key: 'id', label: '#ID', width: '7%', align: 'center', bold: true },
      { key: 'fecha', label: 'Fecha Compra', width: '12%', align: 'center', date: true },
      { key: 'cliente', label: 'Cliente Vendedor', width: '24%' },
      { key: 'empleado', label: 'Empleado Receptor', width: '18%' },
      { key: 'prenda', label: 'Prenda / Artículo Adquirido', width: '25%' },
      { key: 'precio', label: 'Precio Compra', width: '14%', align: 'right', currency: true, color: '#4338ca' },
    ],
    colsPortrait: [
      { key: 'id', label: '#ID', width: '8%', align: 'center', bold: true },
      { key: 'fecha', label: 'Fecha Compra', width: '14%', align: 'center', date: true },
      { key: 'cliente', label: 'Cliente', width: '26%' },
      { key: 'prenda', label: 'Prenda / Artículo', width: '34%' },
      { key: 'precio', label: 'Precio', width: '18%', align: 'right', currency: true, color: '#4338ca' },
    ]
  },
  prendas: {
    id: 'prendas',
    title: 'INVENTARIO DE PRENDAS EN CUSTODIA',
    category: 'compras',
    colsLandscape: [
      { key: 'ref', label: '#Ref', width: '7%', align: 'center', bold: true },
      { key: 'tipo', label: 'Tipo', width: '10%', align: 'center', badge: true },
      { key: 'prenda', label: 'Descripción de la Prenda', width: '28%' },
      { key: 'cliente', label: 'Cliente Titular', width: '21%' },
      { key: 'fecha', label: 'Fecha Ingreso', width: '11%', align: 'center', date: true },
      { key: 'valor', label: 'Valor Garantía', width: '12%', align: 'right', currency: true, color: '#047857' },
      { key: 'estado', label: 'Estado', width: '11%', align: 'center', badge: true },
    ],
    colsPortrait: [
      { key: 'ref', label: '#Ref', width: '9%', align: 'center', bold: true },
      { key: 'tipo', label: 'Tipo', width: '12%', align: 'center', badge: true },
      { key: 'prenda', label: 'Prenda / Artículo', width: '32%' },
      { key: 'cliente', label: 'Cliente', width: '25%' },
      { key: 'valor', label: 'Valor', width: '12%', align: 'right', currency: true, color: '#047857' },
      { key: 'estado', label: 'Estado', width: '10%', align: 'center', badge: true },
    ]
  },
  clientes_vip: {
    id: 'clientes_vip',
    title: 'RANKING DE CLIENTES VIP - PROGRAMA DE FIDELIZACIÓN Y REGALOS',
    category: 'clientes',
    colsLandscape: [
      { key: 'ranking', label: 'Rank', width: '7%', align: 'center', bold: true },
      { key: 'nombre', label: 'Nombre del Cliente', width: '22%', bold: true },
      { key: 'telefono', label: 'Teléfono', width: '11%', align: 'center' },
      { key: 'dui', label: 'DUI', width: '11%', align: 'center' },
      { key: 'totalContratos', label: 'Contratos', width: '8%', align: 'center', bold: true },
      { key: 'interesGenerado', label: 'Ganancia Negocio', width: '12%', align: 'right', currency: true, color: '#047857', bold: true },
      { key: 'totalPrestado', label: 'Capital Prestado', width: '11%', align: 'right', currency: true },
      { key: 'direccion', label: 'Dirección / Entrega', width: '18%' },
    ],
    colsPortrait: [
      { key: 'ranking', label: 'Rank', width: '8%', align: 'center', bold: true },
      { key: 'nombre', label: 'Cliente', width: '28%', bold: true },
      { key: 'telefono', label: 'Teléfono', width: '15%', align: 'center' },
      { key: 'totalContratos', label: 'Contratos', width: '11%', align: 'center', bold: true },
      { key: 'interesGenerado', label: 'Ganancia', width: '16%', align: 'right', currency: true, color: '#047857', bold: true },
      { key: 'totalPrestado', label: 'Prestado', width: '15%', align: 'right', currency: true },
      { key: 'premioSugerido', label: 'Regalo Sugerido', width: '17%', align: 'center', badge: true },
    ]
  },
  clientes: {
    id: 'clientes',
    title: 'REPORTE DE CLIENTES CON DESGLOSE DE CONTRATOS',
    category: 'clientes',
    colsLandscape: [
      { key: 'id', label: '#ID', width: '5%', align: 'center', bold: true },
      { key: 'nombre', label: 'Nombre del Cliente', width: '22%', bold: true },
      { key: 'dui', label: 'DUI', width: '11%', align: 'center' },
      { key: 'telefono', label: 'Teléfono', width: '11%', align: 'center' },
      { key: 'totalContratos', label: 'Contratos', width: '8%', align: 'center', bold: true },
      { key: 'totalPrestado', label: 'Capital Prestado', width: '11%', align: 'right', currency: true, color: '#047857', bold: true },
      { key: 'totalPagar', label: 'Total a Cobrar', width: '11%', align: 'right', currency: true, color: '#1d4ed8' },
      { key: 'interesGenerado', label: 'Ganancia Negocio', width: '11%', align: 'right', currency: true, color: '#047857' },
      { key: 'estado', label: 'Estado', width: '10%', align: 'center', badge: true },
    ],
    colsPortrait: [
      { key: 'id', label: '#ID', width: '6%', align: 'center', bold: true },
      { key: 'nombre', label: 'Cliente', width: '25%', bold: true },
      { key: 'dui', label: 'DUI', width: '13%', align: 'center' },
      { key: 'telefono', label: 'Teléfono', width: '13%', align: 'center' },
      { key: 'totalContratos', label: 'Contratos', width: '9%', align: 'center', bold: true },
      { key: 'totalPrestado', label: 'Prestado', width: '14%', align: 'right', currency: true, color: '#047857' },
      { key: 'totalPagar', label: 'A Cobrar', width: '14%', align: 'right', currency: true, color: '#1d4ed8' },
      { key: 'estado', label: 'Estado', width: '10%', align: 'center', badge: true },
    ]
  },
  empleados: {
    id: 'empleados',
    title: 'RENDIMIENTO Y OPERACIONES POR EMPLEADO',
    category: 'clientes',
    colsLandscape: [
      { key: 'id', label: '#ID', width: '6%', align: 'center', bold: true },
      { key: 'nombre', label: 'Nombre del Empleado', width: '22%' },
      { key: 'rol', label: 'Rol / Cargo', width: '12%', align: 'center' },
      { key: 'contratosHechos', label: 'Contratos Tramitados', width: '11%', align: 'center', bold: true },
      { key: 'totalPrestado', label: 'Monto Prestado', width: '13%', align: 'right', currency: true, color: '#047857' },
      { key: 'comprasHechas', label: 'Compras Hechas', width: '11%', align: 'center', bold: true },
      { key: 'totalCompras', label: 'Monto Compras', width: '12%', align: 'right', currency: true, color: '#4338ca' },
      { key: 'totalOperado', label: 'Total Gestionado', width: '13%', align: 'right', currency: true, bold: true, color: '#1e293b' },
    ],
    colsPortrait: [
      { key: 'id', label: '#ID', width: '8%', align: 'center', bold: true },
      { key: 'nombre', label: 'Empleado', width: '26%' },
      { key: 'rol', label: 'Rol', width: '14%', align: 'center' },
      { key: 'contratosHechos', label: 'Contratos', width: '12%', align: 'center', bold: true },
      { key: 'totalPrestado', label: 'Prestado', width: '18%', align: 'right', currency: true, color: '#047857' },
      { key: 'totalOperado', label: 'Total Operado', width: '22%', align: 'right', currency: true, bold: true },
    ]
  },
  estadisticas: {
    id: 'estadisticas',
    title: 'DATOS ESTADÍSTICOS Y RENDIMIENTO FINANCIERO',
    category: 'finanzas',
    colsLandscape: [
      { key: 'categoria', label: 'Área / Métrica', width: '22%', bold: true },
      { key: 'detalle', label: 'Detalle / Concepto', width: '26%' },
      { key: 'cantidad', label: 'Operaciones', width: '10%', align: 'center', bold: true },
      { key: 'montoPrincipal', label: 'Monto Principal', width: '14%', align: 'right', currency: true },
      { key: 'interesCobrado', label: 'Interés / Ganancia', width: '15%', align: 'right', currency: true, color: '#047857', bold: true },
      { key: 'porcentaje', label: '% / Tasa', width: '13%', align: 'center', bold: true, color: '#1d4ed8' },
    ],
    colsPortrait: [
      { key: 'categoria', label: 'Área', width: '20%', bold: true },
      { key: 'detalle', label: 'Concepto', width: '28%' },
      { key: 'cantidad', label: 'Cant.', width: '10%', align: 'center' },
      { key: 'montoPrincipal', label: 'Principal', width: '14%', align: 'right', currency: true },
      { key: 'interesCobrado', label: 'Interés / Ganancia', width: '15%', align: 'right', currency: true, color: '#047857', bold: true },
      { key: 'porcentaje', label: '%', width: '13%', align: 'center', bold: true },
    ]
  }
};

/**
 * Generates clean HTML for letter size printing with top/bottom/side margins and centered content.
 */
export function generateReportHtml({
  activeTab = 'contratos',
  startDate,
  endDate,
  rows = [],
  stats = {},
  orientation = 'landscape',
  fontSize = 'normal'
}) {
  const cfg = REPORT_CONFIGS[activeTab] || REPORT_CONFIGS.contratos;
  const isLandscape = orientation === 'landscape';
  const columns = isLandscape ? (cfg.colsLandscape || cfg.colsPortrait) : (cfg.colsPortrait || cfg.colsLandscape);

  const currentDateStr = new Date().toLocaleString('es-SV', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });

  const fontBase = fontSize === 'compact' ? '7.5pt' : (isLandscape ? '8.5pt' : '8pt');
  const fontHeader = fontSize === 'compact' ? '7.5pt' : (isLandscape ? '8pt' : '7.5pt');

  const statusStyles = {
    'Activo': 'background:#ecfdf5; color:#065f46; border:1px solid #6ee7b7;',
    'Activo con Retraso': 'background:#fffbeb; color:#92400e; border:1px solid #fcd34d;',
    'Mora': 'background:#fff7ed; color:#9a3412; border:1px solid #fdba74;',
    'Cancelado': 'background:#fff1f2; color:#9f1239; border:1px solid #fda4af;',
    'Renovado': 'background:#eff6ff; color:#1e40af; border:1px solid #93c5fd;',
    'Vendido': 'background:#faf5ff; color:#6b21a8; border:1px solid #d8b4fe;',
    'Vencido': 'background:#f8fafc; color:#475569; border:1px solid #cbd5e1;',
    'Empeño': 'background:#ecfdf5; color:#065f46; border:1px solid #a7f3d0;',
    'Compra': 'background:#eff6ff; color:#1e40af; border:1px solid #bfdbfe;',
    'Regalo Especial (Top 1)': 'background:#fef3c7; color:#78350f; border:1px solid #fde68a; font-weight:700;',
    'Regalo Especial (Top 2)': 'background:#fef9c3; color:#713f12; border:1px solid #fef08a; font-weight:700;',
    'Regalo Especial (Top 3)': 'background:#ffedd5; color:#7c2d12; border:1px solid #fed7aa; font-weight:700;',
    'Regalo Premium (Top 10)': 'background:#f3e8ff; color:#6b21a8; border:1px solid #e9d5ff; font-weight:700;',
    'Detalle VIP (Top 20)':    'background:#dbeafe; color:#1e40af; border:1px solid #bfdbfe; font-weight:600;',
    'Cliente Frecuente': 'background:#ecfdf5; color:#065f46; border:1px solid #a7f3d0;',
    'Cliente Estándar': 'background:#f1f5f9; color:#475569; border:1px solid #cbd5e1;',
  };

  // Generate dynamic summary bar items
  let summaryItemsHtml = '';
  if (stats) {
    const items = [];
    items.push(`<div><strong>Registros:</strong> ${rows.length}</div>`);
    if (stats.sumPrestado != null) {
      items.push(`<div><strong>Total Prestado:</strong> <span style="color:#047857; font-weight:700;">${formatCurrency(stats.sumPrestado)}</span></div>`);
    }
    if (stats.sumPagar != null) {
      items.push(`<div><strong>Total a Cobrar:</strong> <span style="color:#1d4ed8; font-weight:700;">${formatCurrency(stats.sumPagar)}</span></div>`);
    }
    if (stats.sumPrecio != null) {
      items.push(`<div><strong>Total Desembolsado:</strong> <span style="color:#4338ca; font-weight:700;">${formatCurrency(stats.sumPrecio)}</span></div>`);
    }
    if (stats.activos != null) {
      items.push(`<div><strong>Activos / Retraso:</strong> <strong>${stats.activos}</strong></div>`);
    }
    if (stats.totalMora != null) {
      items.push(`<div><strong>En Mora:</strong> <span style="color:#dc2626; font-weight:700;">${stats.totalMora}</span></div>`);
    }
    if (stats.sumMora != null) {
      items.push(`<div><strong>Capital en Riesgo:</strong> <span style="color:#dc2626; font-weight:700;">${formatCurrency(stats.sumMora)}</span></div>`);
    }
    if (stats.totalClientes != null) {
      items.push(`<div><strong>Total Clientes:</strong> <strong>${stats.totalClientes}</strong></div>`);
    }
    if (stats.totalPrendas != null) {
      items.push(`<div><strong>Prendas Custodiadas:</strong> <strong>${stats.totalPrendas}</strong></div>`);
    }
    if (stats.sumValor != null) {
      items.push(`<div><strong>Valor Total Garantías:</strong> <span style="color:#047857; font-weight:700;">${formatCurrency(stats.sumValor)}</span></div>`);
    }
    if (stats.totalOperado != null) {
      items.push(`<div><strong>Total Operado Personal:</strong> <span style="color:#0f172a; font-weight:700;">${formatCurrency(stats.totalOperado)}</span></div>`);
    }
    if (stats.sumIntereses != null) {
      items.push(`<div><strong>Ganancia Intereses:</strong> <span style="color:#047857; font-weight:700;">${formatCurrency(stats.sumIntereses)}</span></div>`);
    }
    if (stats.topClienteNombre != null) {
      items.push(`<div><strong>#1 en Ganancias:</strong> <span style="color:#047857; font-weight:700;">${stats.topClienteNombre} (${formatCurrency(stats.topClienteGanancia)})</span></div>`);
    }
    if (stats.topClienteContratosNombre != null) {
      items.push(`<div><strong>#1 en Contratos:</strong> <span style="color:#1d4ed8; font-weight:700;">${stats.topClienteContratosNombre} (${stats.topClienteContratosNum} contratos)</span></div>`);
    }
    if (stats.vipCalificados != null) {
      items.push(`<div><strong>Candidatos para Regalo:</strong> <span style="color:#b45309; font-weight:700;">${stats.vipCalificados} clientes</span></div>`);
    }
    summaryItemsHtml = items.map(it => `<div class="summary-item">${it}</div>`).join('');
  }

  // Generate table colgroup
  const colgroupHtml = `
    <colgroup>
      ${columns.map(c => `<col style="width: ${c.width};">`).join('')}
    </colgroup>
  `;

  // Generate table headers
  const theadHtml = `
    <thead>
      <tr>
        ${columns.map(c => `<th style="${c.align ? `text-align: ${c.align};` : ''}">${c.label}</th>`).join('')}
      </tr>
    </thead>
  `;

  // Generate table rows
  const tbodyHtml = `
    <tbody>
      ${rows.map((r, i) => `
        <tr class="${i % 2 === 1 ? 'row-alt' : ''}">
          ${columns.map(col => {
            const val = r[col.key];
            let cellContent = val != null ? val : '-';

            if (col.date) {
              cellContent = formatDate(val);
            } else if (col.currency) {
              cellContent = formatCurrency(val);
            } else if (col.badge) {
              const bStyle = statusStyles[val] || 'background:#f8fafc; color:#334155; border:1px solid #cbd5e1;';
              cellContent = `<span class="badge" style="${bStyle}">${escapeHtml(val)}</span>`;
            } else {
              cellContent = escapeHtml(cellContent);
            }

            const styles = [
              col.align ? `text-align: ${col.align};` : '',
              col.bold ? 'font-weight: 600;' : '',
              col.color ? `color: ${col.color};` : '',
            ].filter(Boolean).join(' ');

            return `<td class="truncate" style="${styles}" title="${typeof val === 'string' ? escapeHtml(val) : ''}">${cellContent}</td>`;
          }).join('')}
        </tr>
      `).join('')}
    </tbody>
  `;

  // Dynamic totals footer
  let tfootHtml = '';
  if (rows.length > 0) {
    tfootHtml = `
      <tfoot>
        <tr>
          <td colspan="${columns.length}" style="text-align: right; font-weight: bold; padding-right: 12px; font-size: 8.5pt;">
            TOTAL REGISTROS REPORTADOS: <strong>${rows.length}</strong>
            ${stats.sumPrestado != null ? `&nbsp;|&nbsp; Prestado: <span style="color:#047857;">${formatCurrency(stats.sumPrestado)}</span>` : ''}
            ${stats.sumPagar != null ? `&nbsp;|&nbsp; A Cobrar: <span style="color:#1d4ed8;">${formatCurrency(stats.sumPagar)}</span>` : ''}
            ${stats.sumPrecio != null ? `&nbsp;|&nbsp; Compras: <span style="color:#4338ca;">${formatCurrency(stats.sumPrecio)}</span>` : ''}
            ${stats.sumMora != null ? `&nbsp;|&nbsp; Riesgo: <span style="color:#dc2626;">${formatCurrency(stats.sumMora)}</span>` : ''}
            ${stats.sumValor != null ? `&nbsp;|&nbsp; Garantías: <span style="color:#047857;">${formatCurrency(stats.sumValor)}</span>` : ''}
          </td>
        </tr>
      </tfoot>
    `;
  }

  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>${cfg.title}</title>
      <style>
        @page {
          size: letter ${orientation};
          margin: 14mm 16mm 14mm 16mm;
        }

        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }

        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
          color: #0f172a;
          background: #ffffff;
          font-size: ${fontBase};
          line-height: 1.35;
          width: 100%;
          margin: 0;
          padding: 0;
        }

        .report-container {
          width: 100%;
          max-width: 96%;
          margin: 0 auto;
          box-sizing: border-box;
        }

        @media screen {
          body {
            padding: 14mm 16mm;
            background: #ffffff;
          }
          .report-container {
            max-width: 100%;
          }
        }

        .report-header {
          border-bottom: 2px solid #0f172a;
          padding-bottom: 6px;
          margin-bottom: 10px;
        }

        .header-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 3px;
        }

        .company-name {
          font-size: 13pt;
          font-weight: 800;
          letter-spacing: -0.01em;
          color: #0f172a;
        }

        .report-title {
          font-size: 11pt;
          font-weight: 700;
          color: #059669;
          text-transform: uppercase;
          margin-top: 1px;
        }

        .header-meta {
          text-align: right;
          font-size: 8pt;
          color: #475569;
          line-height: 1.35;
        }

        .header-meta strong {
          color: #0f172a;
        }

        .summary-bar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 6px 14px;
          background-color: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          padding: 5px 12px;
          margin-bottom: 10px;
          font-size: 8.5pt;
        }

        .summary-item {
          color: #334155;
        }

        .data-table {
          width: 100%;
          table-layout: fixed;
          border-collapse: collapse;
          font-size: ${fontBase};
          margin-bottom: 10px;
          page-break-inside: auto;
        }

        .data-table thead {
          display: table-header-group;
        }

        .data-table tr {
          page-break-inside: avoid;
          page-break-after: auto;
        }

        .data-table th {
          background-color: #f1f5f9;
          color: #0f172a;
          font-size: ${fontHeader};
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.02em;
          padding: 4px 6px;
          border: 1px solid #94a3b8;
          border-bottom: 2px solid #0f172a;
          text-align: left;
        }

        .data-table td {
          padding: 3.5px 6px;
          border: 1px solid #cbd5e1;
          color: #0f172a;
          vertical-align: middle;
        }

        .row-alt {
          background-color: #fbfcfd;
        }

        .truncate {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .data-table tfoot td {
          background-color: #f8fafc;
          font-size: 8.5pt;
          border-top: 2px solid #0f172a;
          border-bottom: 3px double #0f172a;
          padding: 5px 6px;
        }

        .badge {
          display: inline-block;
          padding: 1px 5px;
          border-radius: 3px;
          font-size: 7pt;
          font-weight: 700;
          white-space: nowrap;
          text-align: center;
        }

        .client-block {
          margin-bottom: 9px;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          overflow: hidden;
          page-break-inside: avoid;
        }

        .client-block-header {
          background: #f1f5f9;
          padding: 5px 8px;
          border-bottom: 1px solid #cbd5e1;
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 8pt;
        }

        .client-subtable {
          width: 100%;
          table-layout: fixed;
          border-collapse: collapse;
          font-size: 7.5pt;
          background: #ffffff;
        }

        .client-subtable th {
          background: #f8fafc;
          border-bottom: 1px solid #cbd5e1;
          padding: 3px 6px;
          color: #475569;
          font-weight: 700;
          text-align: left;
        }

        .client-subtable td {
          padding: 3px 6px;
          border-bottom: 1px solid #f1f5f9;
        }

        .report-footer {
          margin-top: 8px;
          border-top: 1px solid #e2e8f0;
          padding-top: 4px;
          display: flex;
          justify-content: space-between;
          font-size: 7.5pt;
          color: #64748b;
        }
      </style>
    </head>
    <body>
      <div class="report-container">
        <div class="report-header">
          <div class="header-top">
            <div>
              <div class="company-name">MONEY PAWNSHOP EL SALVADOR</div>
              <div class="report-title">${cfg.title}</div>
            </div>
            <div class="header-meta">
              ${startDate && endDate ? `<div>Período: <strong>${formatDate(startDate)}</strong> al <strong>${formatDate(endDate)}</strong></div>` : ''}
              <div>Fecha de Emisión: <strong>${currentDateStr}</strong></div>
              <div>Total Registros: <strong>${rows.length}</strong></div>
            </div>
          </div>
        </div>

        ${summaryItemsHtml ? `<div class="summary-bar">${summaryItemsHtml}</div>` : ''}

        ${activeTab === 'clientes' ? `
          <div class="clientes-breakdown">
            ${rows.map(cli => `
              <div class="client-block">
                <div class="client-block-header">
                  <div>
                    <strong style="font-size: 8.5pt; color: #0f172a;">${escapeHtml(cli.nombre)}</strong>
                    <span style="color: #64748b; margin-left: 8px;">DUI: <strong>${escapeHtml(cli.dui)}</strong></span>
                    <span style="color: #64748b; margin-left: 8px;">Tel: <strong>${escapeHtml(cli.telefono)}</strong></span>
                    ${cli.direccion && cli.direccion !== '-' ? `<span style="color: #64748b; margin-left: 8px;">Dir: ${escapeHtml(cli.direccion)}</span>` : ''}
                  </div>
                  <div style="text-align: right; font-size: 7.5pt;">
                    <span class="badge" style="${statusStyles[cli.estado] || 'background:#e2e8f0; color:#334155;'}">${escapeHtml(cli.estado)}</span>
                    <span style="margin-left: 6px; font-weight: 700; color: #0f172a;">${cli.totalContratos} contrato${cli.totalContratos === 1 ? '' : 's'}</span>
                    <span style="margin-left: 8px; color: #047857; font-weight: 700;">Prestado: ${formatCurrency(cli.totalPrestado)}</span>
                    <span style="margin-left: 8px; color: #1d4ed8; font-weight: 700;">A Cobrar: ${formatCurrency(cli.totalPagar)}</span>
                  </div>
                </div>
                ${(!cli.contratos || cli.contratos.length === 0) ? `
                  <div style="padding: 6px 10px; font-style: italic; color: #64748b; font-size: 7.5pt; background: #ffffff;">
                    Sin contratos registrados para este cliente.
                  </div>
                ` : `
                  <table class="client-subtable">
                    <thead>
                      <tr>
                        <th style="width: 8%; text-align: center;"># Contrato</th>
                        <th style="width: 10%; text-align: center;">Expedición</th>
                        <th style="width: 10%; text-align: center;">Vencimiento</th>
                        <th style="width: 32%;">Prenda / Garantía</th>
                        <th style="width: 11%; text-align: right;">Prestado</th>
                        <th style="width: 11%; text-align: right;">A Cobrar</th>
                        <th style="width: 8%; text-align: right;">Interés</th>
                        <th style="width: 10%; text-align: center;">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${cli.contratos.map((c, ci) => `
                        <tr style="${ci % 2 === 1 ? 'background: #fbfcfe;' : ''}">
                          <td style="text-align: center; font-weight: 700;">#${c.idContrato}</td>
                          <td style="text-align: center;">${formatDate(c.fechaExpedicion)}</td>
                          <td style="text-align: center;">${formatDate(c.fechaVencimiento)}</td>
                          <td class="truncate">${escapeHtml(c.descripcionPrenda)}</td>
                          <td style="text-align: right; color: #047857; font-weight: 600;">${formatCurrency(c.cantidadPrestada)}</td>
                          <td style="text-align: right; color: #1d4ed8; font-weight: 600;">${formatCurrency(c.cantidadPagar)}</td>
                          <td style="text-align: right; color: #475569;">+${formatCurrency(c.interes)}</td>
                          <td style="text-align: center;">
                            <span class="badge" style="${statusStyles[c.estado] || 'background:#f1f5f9; color:#475569;'}">${escapeHtml(c.estado)}</span>
                          </td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                `}
              </div>
            `).join('')}
          </div>
        ` : `
          <table class="data-table">
            ${colgroupHtml}
            ${theadHtml}
            ${tbodyHtml}
            ${tfootHtml}
          </table>
        `}

        <div class="report-footer">
          <span>Sistema de Gestión de Empeños &mdash; Documento de Control Administrativo</span>
          <span>Página 1</span>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Triggers browser print using an isolated iframe.
 */
export function printReportDocument(options) {
  if (!options.rows || options.rows.length === 0) return;

  const html = generateReportHtml(options);

  let iframe = document.getElementById('report-print-iframe');
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.id = 'report-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
  }

  const iframeDoc = iframe.contentWindow || iframe.contentDocument.document || iframe.contentDocument;
  iframeDoc.document.open();
  iframeDoc.document.write(html);
  iframeDoc.document.close();

  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (e) {
      console.error('Error al imprimir iframe:', e);
      const win = window.open('', '_blank');
      if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        win.focus();
        win.print();
      }
    }
  }, 250);
}

function escapeHtml(text) {
  if (text == null) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
