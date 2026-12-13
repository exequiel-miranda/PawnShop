import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  ShadingType,
  convertInchesToTwip
} from 'docx';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BORDER_COLOR = 'CBD5E1';
const HEADER_BG = '065F46';
const SECTION_BG = 'ECFDF5';
const LABEL_COLOR = '475569';
const TEXT_COLOR = '0F172A';

const cellBorders = {
  top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR }
};

function makeFieldCell(label, placeholder, columnSpan = 1, widthPct = 50) {
  return new TableCell({
    columnSpan,
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    borders: cellBorders,
    margins: {
      top: convertInchesToTwip(0.022),
      bottom: convertInchesToTwip(0.022),
      left: convertInchesToTwip(0.07),
      right: convertInchesToTwip(0.07)
    },
    children: [
      new Paragraph({
        spacing: { before: 0, after: 4 },
        children: [
          new TextRun({
            text: label,
            bold: true,
            size: 13,
            color: LABEL_COLOR,
            font: 'Arial'
          })
        ]
      }),
      new Paragraph({
        spacing: { before: 0, after: 0 },
        children: [
          new TextRun({
            text: placeholder,
            size: 16,
            color: TEXT_COLOR,
            font: 'Arial'
          })
        ]
      })
    ]
  });
}

function makeSectionHeader(title) {
  return new Paragraph({
    spacing: { before: 65, after: 25 },
    shading: { type: ShadingType.CLEAR, fill: SECTION_BG },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: HEADER_BG, space: 2 }
    },
    children: [
      new TextRun({
        text: `  ${title}`,
        bold: true,
        size: 15,
        color: HEADER_BG,
        font: 'Arial'
      })
    ]
  });
}

export async function createKycTemplateDocx(outputPath) {
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertInchesToTwip(8.5),
              height: convertInchesToTwip(11)
            },
            margin: {
              top: convertInchesToTwip(0.32),
              right: convertInchesToTwip(0.5),
              bottom: convertInchesToTwip(0.3),
              left: convertInchesToTwip(0.5)
            }
          }
        },
        children: [
          // Encabezado principal
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 15 },
            children: [
              new TextRun({
                text: 'FORMULARIO DE CONOCE A TU CLIENTE',
                bold: true,
                size: 22,
                color: HEADER_BG,
                font: 'Arial'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 35 },
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 8, color: HEADER_BG, space: 3 }
            },
            children: [
              new TextRun({
                text: 'Perfil General y Declaración de Información del Cliente',
                size: 15,
                color: LABEL_COLOR,
                font: 'Arial'
              })
            ]
          }),

          // Fecha
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 10, after: 25 },
            children: [
              new TextRun({ text: 'Fecha: ', bold: true, size: 15, color: LABEL_COLOR, font: 'Arial' }),
              new TextRun({ text: '${fecha}', size: 15, color: TEXT_COLOR, font: 'Arial' })
            ]
          }),

          // 1. Datos Generales del Cliente
          makeSectionHeader('1. DATOS GENERALES DEL CLIENTE'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  makeFieldCell('NOMBRE COMPLETO', '${nombreCliente}', 2, 100)
                ]
              }),
              new TableRow({
                children: [
                  makeFieldCell('TIPO DE DOCUMENTO', '${tipoDocumento}', 1, 50),
                  makeFieldCell('NÚMERO DE DOCUMENTO (DUI / PASAPORTE)', '${duiCliente}', 1, 50)
                ]
              }),
              new TableRow({
                children: [
                  makeFieldCell('NIT', '${nitCliente}', 1, 50),
                  makeFieldCell('TELÉFONO', '${telefonoCliente}', 1, 50)
                ]
              }),
              new TableRow({
                children: [
                  makeFieldCell('CORREO ELECTRÓNICO', '${emailCliente}', 1, 50),
                  makeFieldCell('GÉNERO', '${generoCliente}', 1, 50)
                ]
              }),
              new TableRow({
                children: [
                  makeFieldCell('FECHA DE NACIMIENTO', '${fechaNacimientoCliente}', 1, 50),
                  makeFieldCell('EDAD', '${edadCliente}', 1, 50)
                ]
              }),
              new TableRow({
                children: [
                  makeFieldCell('NACIONALIDAD / CIUDADANÍA', '${ciudadaniaCliente}', 1, 50),
                  makeFieldCell('MUNICIPIO / DOMICILIO', '${domicilioCliente}', 1, 50)
                ]
              }),
              new TableRow({
                children: [
                  makeFieldCell('DIRECCIÓN COMPLETA', '${direccionCliente}', 2, 100)
                ]
              })
            ]
          }),

          // 2. Perfil Laboral y Financiero
          makeSectionHeader('2. PERFIL LABORAL Y FINANCIERO'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  makeFieldCell('OFICIO / PROFESIÓN', '${oficioCliente}', 1, 50),
                  makeFieldCell('OCUPACIÓN DEL CLIENTE', '${ocupacionActualCliente}', 1, 50)
                ]
              }),
              new TableRow({
                children: [
                  makeFieldCell('PROCEDENCIA DE SUS INGRESOS', '${origenIngresosCliente}', 1, 50),
                  makeFieldCell('LUGAR DE TRABAJO', '${lugarTrabajo}', 1, 50)
                ]
              })
            ]
          }),

          // 3. Fecha esperada y Frecuencia de Pago
          makeSectionHeader('3. INFORMACIÓN DE OPERACIÓN ESPERADA'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  makeFieldCell('FRECUENCIA CON LA QUE ESPERA PAGAR', '${frecuenciaPago}', 1, 50),
                  makeFieldCell('¿CUÁNDO ESPERA PAGAR EL MONTO?', '${fechaEsperadaPago}', 1, 50)
                ]
              })
            ]
          }),

          // Declaración
          makeSectionHeader('4. DECLARACIÓN'),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 25, after: 40, line: 200 },
            children: [
              new TextRun({
                text: 'Por medio de la presente declaro bajo juramento que toda la información proporcionada en este formulario es verdadera, completa y actualizada, y que los fondos y bienes objeto de mis operaciones provienen de actividades lícitas. Autorizo a la empresa a verificar los datos aquí consignados conforme a sus políticas internas y a la normativa vigente.',
                size: 14,
                color: TEXT_COLOR,
                font: 'Arial'
              })
            ]
          }),

          // Firmas
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: {
                      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
                    },
                    margins: { top: convertInchesToTwip(0.22), right: convertInchesToTwip(0.3) },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        border: { top: { style: BorderStyle.SINGLE, size: 6, color: TEXT_COLOR, space: 3 } },
                        spacing: { after: 20 },
                        children: [
                          new TextRun({ text: 'Firma del Cliente', bold: true, size: 16, font: 'Arial', color: TEXT_COLOR })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 10 },
                        children: [
                          new TextRun({ text: '${nombreCliente}', size: 15, font: 'Arial', color: LABEL_COLOR })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({ text: 'Doc.: ${duiCliente}', size: 14, font: 'Arial', color: LABEL_COLOR })
                        ]
                      })
                    ]
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: {
                      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
                    },
                    margins: { top: convertInchesToTwip(0.22), left: convertInchesToTwip(0.3) },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        border: { top: { style: BorderStyle.SINGLE, size: 6, color: TEXT_COLOR, space: 3 } },
                        spacing: { after: 20 },
                        children: [
                          new TextRun({ text: 'Atendido por', bold: true, size: 16, font: 'Arial', color: TEXT_COLOR })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({ text: '${nombreEmpleado}', size: 15, font: 'Arial', color: LABEL_COLOR })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, buffer);
  console.log(`Plantilla KYC generada en: ${outputPath} (${buffer.length} bytes)`);
}

const plantillasDir = path.resolve(__dirname, '../../../plantillas');
const output = path.join(plantillasDir, 'conoce_tu_cliente.docx');
createKycTemplateDocx(output).catch((err) => {
  console.error('Error al generar plantilla KYC:', err);
  process.exit(1);
});
