import { getDuiUrl } from './duiUrl';

/**
 * Prints ONLY the DUI images (Frente and Reverso) of the client.
 * Clean layout: ONLY the images at compact size, no text or headers.
 */
export const printDuiImages = (client) => {
  if (!client) return;

  const frente = getDuiUrl(client.duiFrente);
  const vuelto = getDuiUrl(client.duiVuelto);

  if (!frente && !vuelto) return;

  const printWindow = window.open('', '_blank', 'width=700,height=800');

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8" />
      <title>DUI - ${client.nombreCliente || 'Cliente'}</title>
      <style>
        @page {
          size: letter portrait;
          margin: 0;
        }
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }
        html, body {
          width: 100%;
          height: 100%;
          margin: 0;
          padding: 0;
          background: #ffffff;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .dui-page-wrapper {
          box-sizing: border-box;
          width: 100%;
          padding-top: 0.75in;
          padding-left: 15mm;
          padding-right: 15mm;
          display: flex;
          flex-direction: column;
          align-items: center;
        }
        .dui-container {
          display: flex;
          flex-direction: row;
          align-items: flex-start;
          justify-content: center;
          gap: 5mm;
          width: 100%;
          page-break-inside: avoid;
          break-inside: avoid;
        }
        .dui-photo {
          width: 85.6mm;
          height: 53.98mm;
          max-width: 85.6mm;
          max-height: 53.98mm;
          object-fit: cover;
          border: 1px solid #cbd5e1;
          border-radius: 4px;
          display: block;
          page-break-inside: avoid;
          break-inside: avoid;
        }
        @media print {
          @page {
            size: letter portrait;
            margin: 0;
          }
          html, body {
            width: 100% !important;
            height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          .dui-page-wrapper {
            box-sizing: border-box !important;
            width: 100% !important;
            padding-top: 0.75in !important;
            padding-left: 15mm !important;
            padding-right: 15mm !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
          }
          .dui-container {
            display: flex !important;
            flex-direction: row !important;
            align-items: flex-start !important;
            justify-content: center !important;
            gap: 5mm !important;
            width: 100% !important;
          }
          .dui-photo {
            width: 85.6mm !important;
            height: 53.98mm !important;
            max-width: 85.6mm !important;
            max-height: 53.98mm !important;
            object-fit: cover !important;
            border: 1px solid #cbd5e1 !important;
            border-radius: 4px !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
      </style>
    </head>
    <body>
      <div class="dui-page-wrapper">
        <div class="dui-container">
          ${frente ? `<img class="dui-photo" src="${frente}" alt="DUI Frente" />` : ''}
          ${vuelto ? `<img class="dui-photo" src="${vuelto}" alt="DUI Reverso" />` : ''}
        </div>
      </div>
      <script>
        window.addEventListener('load', function() {
          const imgs = Array.from(document.querySelectorAll('img'));
          if (imgs.length === 0) {
            window.print();
            return;
          }
          let loaded = 0;
          function checkDone() {
            loaded++;
            if (loaded >= imgs.length) {
              setTimeout(function() {
                window.print();
              }, 250);
            }
          }
          imgs.forEach(function(img) {
            if (img.complete) {
              checkDone();
            } else {
              img.addEventListener('load', checkDone);
              img.addEventListener('error', checkDone);
            }
          });
        });
      <\/script>
    </body>
    </html>
  `;

  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    return;
  }

  // Fallback if popup blocker prevented window.open
  let iframe = document.getElementById('dui-print-frame');
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.id = 'dui-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
  }
  const frameDoc = iframe.contentWindow.document;
  frameDoc.open();
  frameDoc.write(htmlContent);
  frameDoc.close();
};
