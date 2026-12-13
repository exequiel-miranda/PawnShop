import { renderAsync } from 'docx-preview';

/**
 * Renders a .docx Blob using docx-preview inside an isolated hidden iframe
 * and opens the browser print dialog so the printed output matches the Word file.
 */
export async function printDocxBlob(blob) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) throw new Error('No se pudo inicializar el entorno de impresión.');

    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: letter portrait; margin: 0; }
    html, body { margin: 0; padding: 0; background: #ffffff; }
    .docx-wrapper { background: #ffffff !important; padding: 0 !important; }
    .docx-wrapper > section.docx {
      box-shadow: none !important;
      margin: 0 auto !important;
      min-height: auto !important;
      height: auto !important;
      page-break-after: avoid !important;
      break-after: avoid !important;
    }
  </style>
</head>
<body>
  <div id="docx-print-root"></div>
</body>
</html>`);
    doc.close();

    const root = doc.getElementById('docx-print-root');
    await renderAsync(blob, root, doc.head, {
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: true,
      ignoreFonts: false,
      breakPages: false,
      useBase64URL: true
    });

    await new Promise((r) => setTimeout(r, 150));

    const win = iframe.contentWindow;
    if (!win) throw new Error('No se pudo acceder a la ventana de impresión.');

    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();

    // Fallback cleanup in case afterprint does not fire on some browsers
    setTimeout(cleanup, 60000);
  } catch (err) {
    cleanup();
    throw err;
  }
}
