import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  UnderlineType,
  convertInchesToTwip,
  HeadingLevel,
  BorderStyle
} from 'docx';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function createReciboApartadoTemplateDocx(outputPath, isPlaceholder = true) {
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(1),
              right: convertInchesToTwip(1.2),
              bottom: convertInchesToTwip(1),
              left: convertInchesToTwip(1.2),
            },
          },
        },
        children: [
          // 1. POR $ [monto] (Aligned to the right/center)
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 200, after: 360 },
            children: [
              new TextRun({
                text: isPlaceholder ? 'POR   $ ${abono}' : 'POR   $ 25.00',
                bold: true,
                size: 26, // 13pt
                font: 'Arial',
              }),
            ],
          }),

          // 2. Recibí de ...
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { line: 360, after: 300 }, // 1.5 line spacing
            children: [
              new TextRun({
                text: isPlaceholder
                  ? 'Recibí de ${nombreCliente}, la cantidad de ${abonoLetras} dólares, en concepto anticipo por la venta de ${descripcionProducto}'
                  : 'Recibí de la Sra. Danys Yamileth Lemus, la cantidad de Veinticinco 00/100 dólares, en concepto anticipo por la venta de 1 Torre de Sonido marca LG',
                size: 22, // 11pt
                font: 'Arial',
              }),
            ],
          }),

          // 3. Resumen financiero
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: 'Precio de venta  $ ',
                bold: true,
                size: 22,
                font: 'Arial',
              }),
              new TextRun({
                text: isPlaceholder ? '${precioVenta}' : '150.00',
                size: 22,
                font: 'Arial',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: 'Abono                    $ ',
                bold: true,
                size: 22,
                font: 'Arial',
              }),
              new TextRun({
                text: isPlaceholder ? '${abono} ${fechaApartado}' : '25.00 02/08/2026',
                size: 22,
                font: 'Arial',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 300 },
            children: [
              new TextRun({
                text: 'Saldo                     $ ',
                bold: true,
                size: 22,
                font: 'Arial',
              }),
              new TextRun({
                text: isPlaceholder ? '${saldoActual}' : '125.00',
                size: 22,
                font: 'Arial',
              }),
            ],
          }),

          // 4. Fecha de vencimiento de la reserva
          new Paragraph({
            spacing: { after: 260 },
            children: [
              new TextRun({
                text: 'Fecha de vencimiento de la reserva: ',
                bold: true,
                size: 22,
                font: 'Arial',
              }),
              new TextRun({
                text: isPlaceholder ? '${fechaVencimientoReserva}' : '02/09/2026',
                size: 22,
                font: 'Arial',
              }),
            ],
          }),

          // 5. Cobro por desistir
          new Paragraph({
            spacing: { after: 260 },
            children: [
              new TextRun({
                text: 'Si desiste de la compra se le descontará $ ',
                size: 22,
                font: 'Arial',
              }),
              new TextRun({
                text: isPlaceholder ? '${cobroPorDesistir}' : '5.00',
                bold: true,
                size: 22,
                font: 'Arial',
              }),
              new TextRun({
                text: ' del anticipo',
                size: 22,
                font: 'Arial',
              }),
            ],
          }),

          // 6. Fecha y lugar
          new Paragraph({
            spacing: { after: 700 },
            children: [
              new TextRun({
                text: isPlaceholder
                  ? 'San Salvador, ${fechaLarga}'
                  : 'San Salvador, 2 de Agosto de 2026',
                size: 22,
                font: 'Arial',
              }),
            ],
          }),

          // 7. Línea de firma
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: '________________________________________',
                bold: true,
                size: 22,
                font: 'Arial',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: isPlaceholder ? '${nombreEmpleado}' : 'ERNESTO SIXCO',
                bold: true,
                size: 22,
                font: 'Arial',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, buffer);
  console.log(`Documento creado exitosamente en: ${outputPath}`);
}

// If executed directly
const plantillasDir = path.resolve(__dirname, '../../../plantillas');

await createReciboApartadoTemplateDocx(path.join(plantillasDir, 'recibo_apartado.docx'), true);
// Also create a sample filled one matching the picture exactly
await createReciboApartadoTemplateDocx(path.join(plantillasDir, 'recibo_apartado_ejemplo.docx'), false);
