import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Printer, Download, X, FileText } from 'lucide-react';
import { numberToLetters, formatLongDate } from '../../utils/numberToLetters';
import { formatDecimal } from '../../utils/formatCurrency';
import { apartadoService } from '../../services/apartadoService';
import { AlertModal } from '../ui/AlertModal';

export const ReciboApartadoModal = ({ isOpen, onClose, apartado, allApartados = [] }) => {
  const [downloading, setDownloading] = useState(false);
  const [alertModal, setAlertModal] = useState({ isOpen: false, title: '', message: '', variant: 'danger' });
  const receiptRef = useRef(null);

  if (!isOpen || !apartado) return null;

  const abono = Number(apartado.abono || 0);
  const precioVenta = Number(apartado.precioVenta || 0);
  const saldoActual = Number(
    apartado.saldoActual !== undefined
      ? apartado.saldoActual
      : Math.max(0, precioVenta - abono)
  );
  const cobroPorDesistir = Number(apartado.cobroPorDesistir || 5);
  const fechaApartado = apartado.fechaApartado || new Date().toISOString().slice(0, 10);
  const fechaLarga = formatLongDate(fechaApartado);
  const abonoEnLetras = numberToLetters(abono);
  const abonoLetrasClean = abonoEnLetras.replace(/\s*dólares\s*$/i, '');

  const marca = (apartado.marca || '').trim();
  const descripcion = (apartado.descripcionProducto || apartado.descripcion || apartado.prenda || '').trim();
  const descripcionCompleta = marca && !descripcion.toLowerCase().includes(marca.toLowerCase())
    ? `${descripcion} marca ${marca}`
    : descripcion;

  // Format date as DD/MM/YYYY
  const formatShortDate = (dStr) => {
    if (!dStr) return '';
    const parts = dStr.split(/[-/]/);
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      return dStr;
    }
    return dStr;
  };

  const fechaAbonoShort = formatShortDate(fechaApartado);
  const fechaVencimientoShort = formatShortDate(apartado.fechaVencimientoReserva);

  // Build chronological list of all abonos linked to this reservation up to the current receipt
  const rootId = Number(apartado.idOriginal || apartado.idApartado);
  const currentId = Number(apartado.idApartado);
  const linkedAbonos = Array.isArray(allApartados)
    ? allApartados
        .filter((a) => {
          if (!a || a.activo === false || a.estado === 'Cancelado') return false;
          const aRoot = Number(a.idOriginal || a.idApartado);
          const aId = Number(a.idApartado);
          return aRoot === rootId && aId <= currentId && Number(a.abono || 0) > 0;
        })
        .sort((a, b) => (Number(a.idApartado) || 0) - (Number(b.idApartado) || 0))
    : [];

  const abonoRows = linkedAbonos.length > 0
    ? linkedAbonos.map((a) => ({
        id: a.idApartado,
        monto: Number(a.abono || 0),
        fecha: formatShortDate(a.fechaApartado || fechaApartado)
      }))
    : [{ id: apartado.idApartado, monto: abono, fecha: fechaAbonoShort }];

  const abonoRowsHtml = abonoRows
    .map(
      (row) => `
              <tr>
                <td class="fin-label">Abono</td>
                <td class="fin-sym">$</td>
                <td class="fin-val">${formatDecimal(row.monto)} ${row.fecha}</td>
              </tr>`
    )
    .join('');

  const handlePrint = () => {
    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Recibo de Reserva - ${apartado.numeroRecibo || apartado.idApartado || ''}</title>
          <style>
            @page {
              size: letter portrait;
              margin-top: 20mm;
              margin-left: 15mm;
              margin-right: 107.5mm;
              margin-bottom: 25mm;
            }
            * {
              box-sizing: border-box;
            }
            html, body {
              font-family: Arial, Helvetica, sans-serif;
              font-size: 8pt;
              line-height: 1.25;
              color: #000;
              margin: 0;
              padding: 0;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .recibo-container {
              width: 93mm;
              max-width: 93mm;
              margin: 0;
              padding: 0;
            }
            .p-amount {
              text-align: center;
              font-weight: bold;
              font-size: 8pt;
              margin-top: 3.5mm;
              margin-bottom: 6.35mm;
            }
            .p-body {
              font-size: 8pt;
              line-height: 1.5;
              margin-bottom: 5.3mm;
              text-align: left;
            }
            .financial-table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 5.3mm;
              font-family: Arial, Helvetica, sans-serif;
              font-size: 8pt;
            }
            .financial-table td {
              padding: 0.7mm 0;
              vertical-align: baseline;
            }
            .fin-label {
              font-weight: bold;
              width: 28mm;
              white-space: nowrap;
            }
            .fin-sym {
              font-weight: bold;
              width: 4mm;
              text-align: left;
            }
            .fin-val {
              font-weight: normal;
              text-align: left;
            }
            .fin-last td {
              padding-bottom: 3.5mm;
            }
            .p-notice {
              font-size: 8pt;
              margin-bottom: 4.6mm;
              line-height: 1.25;
            }
            .p-date {
              font-size: 8pt;
              margin-top: 4.6mm;
              margin-bottom: 12.3mm;
            }
            .signature-block {
              text-align: center;
              width: 75mm;
              margin: 0 auto;
            }
            .sig-line {
              font-size: 8pt;
              font-weight: bold;
              margin-bottom: 1.4mm;
            }
            .sig-name {
              font-size: 8pt;
              font-weight: bold;
              text-transform: uppercase;
            }
            .bold {
              font-weight: bold;
            }
          </style>
        </head>
        <body>
          <div class="recibo-container">
            <div class="p-amount">
              POR   $ ${formatDecimal(abono)}
            </div>

            <div class="p-body">
              Recibí de ${apartado.nombreCliente || 'Cliente'}, la cantidad de ${abonoLetrasClean} dólares, en concepto anticipo por la venta de ${descripcionCompleta}
            </div>

            <table class="financial-table">
              <tr>
                <td class="fin-label">Precio de venta</td>
                <td class="fin-sym">$</td>
                <td class="fin-val">${formatDecimal(precioVenta)}</td>
              </tr>${abonoRowsHtml}
              <tr class="fin-last">
                <td class="fin-label">Saldo</td>
                <td class="fin-sym">$</td>
                <td class="fin-val">${formatDecimal(saldoActual)}</td>
              </tr>
            </table>

            <div class="p-notice">
              <span class="bold">Fecha de vencimiento de la reserva: </span>${fechaVencimientoShort || 'A convenir'}
            </div>

            <div class="p-notice">
              Si desiste de la compra se le descontará $ <span class="bold">${formatDecimal(cobroPorDesistir)}</span> del anticipo
            </div>

            <div class="p-date">
              San Salvador, ${fechaLarga}
            </div>

            <div class="signature-block">
              <div class="sig-line">________________________________________</div>
              <div class="sig-name">${apartado.nombreEmpleado || 'ERNESTO SIXCO'}</div>
            </div>
          </div>
        </body>
      </html>
    `;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(printContent);
    doc.close();

    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1000);
    }, 500);
  };

  const handleDownloadWord = async () => {
    try {
      setDownloading(true);
      await apartadoService.downloadWord(apartado);
    } catch (err) {
      setAlertModal({
        isOpen: true,
        title: 'Error al descargar documento',
        message: 'Error al descargar documento: ' + err.message,
        variant: 'danger'
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <AnimatePresence>
        <div key="recibo-apartado-backdrop" className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh]"
        >
          {/* Header */}
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-[#ecfdf5] text-[#059669] rounded-xl border border-[#a7f3d0]">
                <FileText size={18} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#0f172a]">
                  Recibo de Reserva {apartado.numeroRecibo || apartado.idApartado}
                </h3>
                <p className="text-xs text-[#64748b]">
                  Formato idéntico al documento de Word (.docx)
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
            >
              <X size={18} />
            </button>
          </div>

          {/* Receipt Preview Area (matching the user's Word format exactly) */}
          <div className="p-6 sm:p-8 overflow-y-auto flex-1 bg-slate-100/70 flex justify-center">
            <div
              ref={receiptRef}
              className="bg-white text-black shadow-md border border-slate-300 p-8 w-full max-w-[110mm]"
              style={{
                fontFamily: 'Arial, Helvetica, sans-serif',
                fontSize: '8pt',
                lineHeight: 1.25,
              }}
            >
              {/* Top Amount */}
              <div className="text-center font-bold mb-5 tracking-wide" style={{ fontSize: '8pt' }}>
                POR &nbsp; $ {formatDecimal(abono)}
              </div>

              {/* Body Text */}
              <div className="mb-4 text-left" style={{ lineHeight: 1.5 }}>
                Recibí de {apartado.nombreCliente || 'Cliente'}, la cantidad de {abonoLetrasClean} dólares, en concepto anticipo por la venta de {descripcionCompleta}
              </div>

              {/* Financial Rows (Aligned exactly like Word) */}
              <table className="w-full border-collapse mb-4" style={{ fontSize: '8pt' }}>
                <tbody>
                  <tr>
                    <td className="font-bold py-0.5 whitespace-nowrap" style={{ width: '28mm' }}>Precio de venta</td>
                    <td className="font-bold py-0.5" style={{ width: '4mm' }}>$</td>
                    <td className="py-0.5">{formatDecimal(precioVenta)}</td>
                  </tr>
                  {abonoRows.map((row) => (
                    <tr key={row.id}>
                      <td className="font-bold py-0.5 whitespace-nowrap">Abono</td>
                      <td className="font-bold py-0.5">$</td>
                      <td className="py-0.5">{formatDecimal(row.monto)} {row.fecha}</td>
                    </tr>
                  ))}
                  <tr>
                    <td className="font-bold py-0.5 pb-3 whitespace-nowrap">Saldo</td>
                    <td className="font-bold py-0.5 pb-3">$</td>
                    <td className="py-0.5 pb-3">{formatDecimal(saldoActual)}</td>
                  </tr>
                </tbody>
              </table>

              {/* Expiration date */}
              <div className="mb-3" style={{ lineHeight: 1.25 }}>
                <span className="font-bold">Fecha de vencimiento de la reserva: </span>
                <span>{fechaVencimientoShort || 'A convenir'}</span>
              </div>

              {/* Cancellation fee */}
              <div className="mb-3" style={{ lineHeight: 1.25 }}>
                Si desiste de la compra se le descontará $ <span className="font-bold">{formatDecimal(cobroPorDesistir)}</span> del anticipo
              </div>

              {/* Date line */}
              <div className="mb-8">
                San Salvador, {fechaLarga}
              </div>

              {/* Signature line */}
              <div className="text-center mx-auto" style={{ width: '75mm' }}>
                <div className="font-bold mb-1">________________________________________</div>
                <div className="font-bold uppercase" style={{ fontSize: '8pt' }}>
                  {apartado.nombreEmpleado || 'ERNESTO SIXCO'}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Controls */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs text-[#64748b]">
              Impresión configurada con el formato y medidas exactas de Word
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadWord}
                disabled={downloading}
                className="px-5 py-2 text-xs font-semibold rounded-full border border-slate-300 text-slate-700 hover:bg-slate-100 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download size={14} className="text-[#059669]" />
                {downloading ? 'Descargando...' : 'Descargar Word (.docx)'}
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-6 py-2 text-xs font-bold rounded-full bg-(--accent) text-white shadow-md hover:bg-(--accent-hover) transition-all cursor-pointer"
              >
                <Printer size={14} />
                Imprimir Recibo
              </button>
            </div>
          </div>
        </motion.div>
        </div>
      </AnimatePresence>
      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
        message={alertModal.message}
        variant={alertModal.variant}
      />
    </>
  );
};
