import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Printer, Download, X, FileText } from 'lucide-react';
import { numberToLetters, formatLongDate } from '../../utils/numberToLetters';
import { formatCurrency } from '../../utils/formatCurrency';
import { documentApi } from '../../services/apiClient';
import { AlertModal } from '../ui/AlertModal';

export const ReciboCompraModal = ({ isOpen, onClose, purchase }) => {
  const [downloading, setDownloading] = useState(false);
  const [alertModal, setAlertModal] = useState({ isOpen: false, title: '', message: '', variant: 'danger' });
  const receiptRef = useRef(null);

  if (!isOpen || !purchase) return null;

  const precioNum = parseFloat(
    purchase.precioCompra !== undefined && purchase.precioCompra !== null
      ? purchase.precioCompra
      : (purchase.precio || 0)
  ) || 0;

  const precioFormatted = formatCurrency(precioNum);
  const precioEnLetras = numberToLetters(precioNum);
  const fechaCompra = purchase.fechaCompra || new Date().toISOString().slice(0, 10);
  const fechaLarga = formatLongDate(fechaCompra);
  const numeroRecibo = purchase.numeroRecibo || (purchase.idCompra ? `REC-${String(purchase.idCompra).padStart(5, '0')}` : 'REC-00001');
  const descripcion = purchase.descripcion || purchase.prenda || 'Sin descripción';
  const nombreCliente = purchase.nombreCliente || 'Cliente';
  const duiCliente = purchase.duiCliente || '';
  const fechaExpDui = purchase.fechaExpedicionDocCliente || '';
  const nitCliente = purchase.nitCliente || '';
  const telCliente = purchase.telefonoCliente || '';

  const handlePrint = () => {
    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Recibo de Venta - ${numeroRecibo}</title>
          <style>
            @page {
              size: letter portrait;
              margin: 16.51mm 65.88mm 16.51mm 16.51mm;
            }
            * {
              box-sizing: border-box;
            }
            html, body {
              margin: 0;
              padding: 0;
              background: #fff;
              color: #000;
              font-family: Calibri, 'Segoe UI', Arial, sans-serif;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .recibo-wrapper {
              width: 133.5mm;
              max-width: 133.5mm;
              margin: 0;
              padding: 0;
              font-family: Calibri, 'Segoe UI', Arial, sans-serif;
              color: #000;
            }
            .header-line {
              position: relative;
              text-align: center;
              font-size: 9pt;
              line-height: 1.2;
              margin-bottom: 8pt;
              font-weight: bold;
            }
            .header-line .title {
              font-size: 9pt;
              letter-spacing: 0.5px;
            }
            .header-line .recibo-num {
              position: absolute;
              right: 0;
              top: 0;
              font-size: 9pt;
            }
            .header-line .recibo-num strong {
              font-weight: bold;
            }
            .date-line {
              font-size: 8pt;
              text-align: left;
              line-height: 1.2;
              margin-bottom: 7pt;
            }
            .body-text {
              font-size: 8pt;
              text-align: justify;
              line-height: 1.25;
              margin-bottom: 6pt;
            }
            .concept-text {
              font-size: 8pt;
              text-align: left;
              line-height: 1.25;
              margin-bottom: 4pt;
            }
            table.items-table {
              width: 100%;
              border-collapse: collapse;
              border: none;
              font-size: 8pt;
              margin-bottom: 4pt;
              table-layout: fixed;
            }
            table.items-table th, table.items-table td {
              border: none;
              padding: 1.5pt 0;
              vertical-align: middle;
            }
            table.items-table th {
              font-weight: bold;
              font-size: 8pt;
            }
            table.items-table .col-desc {
              width: 79.1%;
              text-align: left;
            }
            table.items-table .col-price {
              width: 20.9%;
              text-align: right;
            }
            .total-line {
              font-size: 8pt;
              text-align: right;
              line-height: 1.2;
              margin-top: 8pt;
              margin-bottom: 8pt;
            }
            .total-line strong {
              font-weight: bold;
            }
            .legal-text {
              font-size: 8pt;
              text-align: justify;
              line-height: 1.25;
              margin-bottom: 8pt;
            }
            .client-info {
              font-size: 9pt;
              line-height: 1.35;
              margin-bottom: 22pt;
            }
            .client-row {
              display: flex;
              align-items: baseline;
              margin-bottom: 1.5pt;
            }
            .client-label {
              width: 46.2mm;
              flex-shrink: 0;
            }
            .client-value {
              flex: 1;
              min-width: 0;
            }
            .client-ext-subrow {
              display: flex;
              align-items: baseline;
              width: 100%;
            }
            .client-ext-subrow .el-label {
              margin-right: 4mm;
            }
            .signature-area {
              text-align: center;
              font-size: 8pt;
              margin-top: 22pt;
              line-height: 1.25;
            }
          </style>
        </head>
        <body>
          <div class="recibo-wrapper">
            <div class="header-line">
              <span class="title">RECIBO DE VENTA</span>
              <span class="recibo-num">No. &nbsp;&nbsp;&nbsp; <strong>${numeroRecibo}</strong></span>
            </div>

            <div class="date-line">Fecha: &nbsp;&nbsp;&nbsp;&nbsp; ${fechaLarga}</div>

            <div class="body-text">
              Recibí del Señor Wilfredo Ernesto Sixco Martínez, con oficina principal ubicada en Centro Comercial Autopista Sur, Local 33, San Salvador, con NIT 0614-171071-122-9 y NRC 239946-5 la suma de ${precioEnLetras} 00/100 CENTAVOS
            </div>

            <div class="concept-text">
              En concepto de venta que efectuó en esta fecha de el (los) siguiente (s) bien (es) usado (s):
            </div>

            <table class="items-table">
              <thead>
                <tr>
                  <th class="col-desc">DESCRIPCIÓN</th>
                  <th class="col-price">PRECIO</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="col-desc">${descripcion}</td>
                  <td class="col-price">${precioFormatted}</td>
                </tr>
              </tbody>
            </table>

            <div class="total-line">
              <strong>TOTAL:</strong> ${precioFormatted}
            </div>

            <div class="legal-text">
              Declaro bajo juramento no solamente ser el (la) legítimo (a) propietario (a) de el (los) bienes descritos, y que no son de ilícita procedencia ni producto de lavado de dinero, haciéndome por consiguiente responsable de toda acción civil o penal, mercantil, administrativa, incluso frente a terceros y las autoridades competentes por la falsedad de esta declaración, liberando de toda responsabilidad al Señor Wilfredo Ernesto Sixco Martínez, en caso de acción judicial, señalo como domicilio el de San Salvador, a cuyos tribunales me someto expresamente. Además declaro bajo juramento estar excluido de la calidad de contribuyente debido a que en los últimos doce meses no he efectuado transferencias gravadas y exentas superiores a Cincuenta mil colones y que mi activo es menor a veinte mil colones, según lo establece el art. 28 y art. 22 inciso 2º, de la ley del Impuesto a la Transferencia de Bienes Muebles y Prestación de Servicios.
            </div>

            <div class="client-info">
              <div class="client-row">
                <span class="client-label">Nombre del cliente:</span>
                <span class="client-value">${nombreCliente}</span>
              </div>
              <div class="client-row">
                <span class="client-label">DUI:</span>
                <span class="client-value">${duiCliente}</span>
              </div>
              <div class="client-row">
                <span class="client-label">Ext. En San Salvador</span>
                <span class="client-value client-ext-subrow">
                  <span class="el-label">El</span>
                  <span>${fechaExpDui}</span>
                </span>
              </div>
              <div class="client-row">
                <span class="client-label">No. de NIT</span>
                <span class="client-value">${nitCliente}</span>
              </div>
              <div class="client-row">
                <span class="client-label">Tel:</span>
                <span class="client-value">${telCliente}</span>
              </div>
            </div>

            <div class="signature-area">
              <div>________________________________________</div>
              <div style="margin-top: 3pt;">Firma del vendedor</div>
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
      await documentApi.downloadReciboCompra(purchase);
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
    <AnimatePresence>
      <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-[fadeIn_0.15s_ease]">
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
              <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200">
                <FileText size={18} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#0f172a]">
                  Recibo de Compra {numeroRecibo}
                </h3>
                <p className="text-xs text-[#64748b]">
                  Formato idéntico a la plantilla oficial de Word
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* Receipt Preview Area - Formato idéntico al documento Word */}
          <div className="p-6 sm:p-8 overflow-y-auto flex-1 bg-slate-100/70 flex justify-center">
            <div
              ref={receiptRef}
              className="bg-white text-black shadow-md border border-slate-300 p-8 w-full max-w-[133.5mm]"
              style={{
                fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif",
                color: '#000000',
                lineHeight: 1.25,
                fontSize: '8pt',
                minHeight: '170mm'
              }}
            >
              {/* P1: RECIBO DE VENTA No. ${NumeroRecibo} */}
              <div className="relative text-center mb-2.5 font-bold" style={{ fontSize: '9pt' }}>
                <span className="tracking-wide">RECIBO DE VENTA</span>
                <span className="absolute right-0 top-0 font-normal" style={{ fontSize: '9pt' }}>
                  No. &nbsp;&nbsp;&nbsp; <strong className="font-bold">{numeroRecibo}</strong>
                </span>
              </div>

              {/* P3: Fecha */}
              <div className="text-left mb-2" style={{ fontSize: '8pt' }}>
                Fecha: &nbsp;&nbsp;&nbsp;&nbsp; {fechaLarga}
              </div>

              {/* P4: Recibí del Señor... */}
              <div className="text-justify mb-2" style={{ fontSize: '8pt', lineHeight: 1.25 }}>
                Recibí del Señor Wilfredo Ernesto Sixco Martínez, con oficina principal ubicada en Centro Comercial Autopista Sur, Local 33, San Salvador, con NIT 0614-171071-122-9 y NRC 239946-5 la suma de {precioEnLetras} 00/100 CENTAVOS
              </div>

              {/* P5: En concepto de venta... */}
              <div className="text-left mb-1.5" style={{ fontSize: '8pt' }}>
                En concepto de venta que efectuó en esta fecha de el (los) siguiente (s) bien (es) usado (s):
              </div>

              {/* TBL7: Tabla idéntica a la plantilla Word */}
              <table className="w-full border-collapse mb-1" style={{ border: 'none', fontSize: '8pt', tableLayout: 'fixed' }}>
                <thead>
                  <tr>
                    <th className="font-bold text-left p-0.5" style={{ width: '79.1%', border: 'none' }}>DESCRIPCIÓN</th>
                    <th className="font-bold text-right p-0.5" style={{ width: '20.9%', border: 'none' }}>PRECIO</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="text-left p-0.5" style={{ width: '79.1%', border: 'none' }}>{descripcion}</td>
                    <td className="text-right p-0.5" style={{ width: '20.9%', border: 'none' }}>{precioFormatted}</td>
                  </tr>
                </tbody>
              </table>

              {/* P10: TOTAL */}
              <div className="text-right my-2" style={{ fontSize: '8pt' }}>
                <strong className="font-bold">TOTAL:</strong> {precioFormatted}
              </div>

              {/* P11: Declaración bajo juramento */}
              <div className="text-justify mb-2.5" style={{ fontSize: '8pt', lineHeight: 1.25 }}>
                Declaro bajo juramento no solamente ser el (la) legítimo (a) propietario (a) de el (los) bienes descritos, y que no son de ilícita procedencia ni producto de lavado de dinero, haciéndome por consiguiente responsable de toda acción civil o penal, mercantil, administrativa, incluso frente a terceros y las autoridades competentes por la falsedad de esta declaración, liberando de toda responsabilidad al Señor Wilfredo Ernesto Sixco Martínez, en caso de acción judicial, señalo como domicilio el de San Salvador, a cuyos tribunales me someto expresamente. Además declaro bajo juramento estar excluido de la calidad de contribuyente debido a que en los últimos doce meses no he efectuado transferencias gravadas y exentas superiores a Cincuenta mil colones y que mi activo es menor a veinte mil colones, según lo establece el art. 28 y art. 22 inciso 2º, de la ley del Impuesto a la Transferencia de Bienes Muebles y Prestación de Servicios.
              </div>

              {/* P12-P16: Datos del cliente con tabulaciones exactas de Word */}
              <div className="text-left mb-6 space-y-0.5" style={{ fontSize: '9pt', lineHeight: 1.35 }}>
                <div className="flex items-baseline">
                  <span className="w-[46.2mm] shrink-0">Nombre del cliente:</span>
                  <span className="flex-1 min-w-0">{nombreCliente}</span>
                </div>
                <div className="flex items-baseline">
                  <span className="w-[46.2mm] shrink-0">DUI:</span>
                  <span className="flex-1 min-w-0">{duiCliente}</span>
                </div>
                <div className="flex items-baseline">
                  <span className="w-[46.2mm] shrink-0">Ext. En San Salvador</span>
                  <span className="flex-1 min-w-0 flex items-baseline">
                    <span className="mr-3">El</span>
                    <span>{fechaExpDui}</span>
                  </span>
                </div>
                <div className="flex items-baseline">
                  <span className="w-[46.2mm] shrink-0">No. de NIT</span>
                  <span className="flex-1 min-w-0">{nitCliente}</span>
                </div>
                <div className="flex items-baseline">
                  <span className="w-[46.2mm] shrink-0">Tel:</span>
                  <span className="flex-1 min-w-0">{telCliente}</span>
                </div>
              </div>

              {/* P18-P19: Firma del vendedor */}
              <div className="text-center mt-6" style={{ fontSize: '8pt' }}>
                <div>________________________________________</div>
                <div className="mt-1">Firma del vendedor</div>
              </div>
            </div>
          </div>

          {/* Footer Controls */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-200/70 border border-slate-300 transition cursor-pointer"
            >
              Cerrar
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadWord}
                disabled={downloading}
                className="px-5 py-2 text-xs font-semibold rounded-full border border-slate-300 text-slate-700 hover:bg-slate-100 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download size={14} className="text-emerald-700" />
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
      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
        message={alertModal.message}
        variant={alertModal.variant}
      />
    </AnimatePresence>
  );
};
