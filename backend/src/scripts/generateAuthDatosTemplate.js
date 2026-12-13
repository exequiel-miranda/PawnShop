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
      top: convertInchesToTwip(0.045),
      bottom: convertInchesToTwip(0.045),
      left: convertInchesToTwip(0.09),
      right: convertInchesToTwip(0.09)
    },
    children: [
      new Paragraph({
        spacing: { before: 0, after: 12 },
        children: [
          new TextRun({
            text: label,
            bold: true,
            size: 14,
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
            size: 18,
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
    spacing: { before: 140, after: 60 },
    shading: { type: ShadingType.CLEAR, fill: SECTION_BG },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: HEADER_BG, space: 2 }
    },
    children: [
      new TextRun({
        text: `  ${title}`,
        bold: true,
        size: 18,
        color: HEADER_BG,
        font: 'Arial'
      })
    ]
  });
}

export async function createAuthDatosTemplateDocx(outputPath) {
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
              top: convertInchesToTwip(0.55),
              right: convertInchesToTwip(0.65),
              bottom: convertInchesToTwip(0.55),
              left: convertInchesToTwip(0.65)
            }
          }
        },
        children: [
          // Encabezado principal
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 30 },
            children: [
              new TextRun({
                text: 'AUTORIZACIÓN PARA EL MANEJO DE DATOS PERSONALES',
                bold: true,
                size: 26,
                color: HEADER_BG,
                font: 'Arial'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 100 },
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 10, color: HEADER_BG, space: 4 }
            },
            children: [
              new TextRun({
                text: 'Consentimiento Informado para el Tratamiento de Información Personal',
                size: 18,
                color: LABEL_COLOR,
                font: 'Arial'
              })
            ]
          }),

          // Fecha
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 40, after: 80 },
            children: [
              new TextRun({ text: 'Fecha de emisión: ', bold: true, size: 17, color: LABEL_COLOR, font: 'Arial' }),
              new TextRun({ text: '${fecha}', size: 17, color: TEXT_COLOR, font: 'Arial' })
            ]
          }),

          // 1. Datos del Titular
          makeSectionHeader('1. DATOS DEL TITULAR DE LA INFORMACIÓN'),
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
                  makeFieldCell('NÚMERO DE DOCUMENTO', '${duiCliente}', 1, 50)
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

          // 2. Autorización y Alcance
          makeSectionHeader('2. DECLARACIÓN DE CONSENTIMIENTO Y AUTORIZACIÓN'),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 60, after: 100, line: 270 },
            children: [
              new TextRun({
                text: 'Yo, ${nombreCliente}, mayor de edad, identificado(a) con ${tipoDocumento} número ${duiCliente}, por medio del presente documento autorizo de manera libre, previa, expresa, voluntaria e informada a la empresa para recolectar, almacenar, consultar, verificar, actualizar y tratar mis datos personales, incluyendo copias de mis documentos de identidad y datos de contacto, proporcionados con ocasión de las operaciones y servicios solicitados.',
                size: 19,
                color: TEXT_COLOR,
                font: 'Arial'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 0, after: 100, line: 270 },
            children: [
              new TextRun({
                text: 'Los datos personales serán utilizados exclusivamente para: (a) la identificación y verificación de identidad del cliente; (b) la formalización, administración, seguimiento y cobro de contratos de préstamo, compras o apartados; (c) el envío de notificaciones o recordatorios relacionados con mis operaciones vigentes; y (d) el cumplimiento de obligaciones legales y regulatorias aplicables.',
                size: 19,
                color: TEXT_COLOR,
                font: 'Arial'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 0, after: 120, line: 270 },
            children: [
              new TextRun({
                text: 'Declaro conocer que la información suministrada es veraz y que podré solicitar la actualización o rectificación de mis datos personales cuando corresponda. En señal de conformidad y aceptación, firmo el presente documento.',
                size: 19,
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
                    margins: { top: convertInchesToTwip(0.55), right: convertInchesToTwip(0.35) },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        border: { top: { style: BorderStyle.SINGLE, size: 6, color: TEXT_COLOR, space: 4 } },
                        spacing: { after: 25 },
                        children: [
                          new TextRun({ text: 'Firma del Titular / Cliente', bold: true, size: 18, font: 'Arial', color: TEXT_COLOR })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 15 },
                        children: [
                          new TextRun({ text: '${nombreCliente}', size: 17, font: 'Arial', color: LABEL_COLOR })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({ text: '${tipoDocumento}: ${duiCliente}', size: 16, font: 'Arial', color: LABEL_COLOR })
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
                    margins: { top: convertInchesToTwip(0.55), left: convertInchesToTwip(0.35) },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        border: { top: { style: BorderStyle.SINGLE, size: 6, color: TEXT_COLOR, space: 4 } },
                        spacing: { after: 25 },
                        children: [
                          new TextRun({ text: 'Recibido / Atendido por', bold: true, size: 18, font: 'Arial', color: TEXT_COLOR })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({ text: '${nombreEmpleado}', size: 17, font: 'Arial', color: LABEL_COLOR })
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
  console.log(`Plantilla Autorización de Datos generada en: ${outputPath} (${buffer.length} bytes)`);
}

const plantillasDir = path.resolve(__dirname, '../../../plantillas');
const output = path.join(plantillasDir, 'autorizacion_datos.docx');
createAuthDatosTemplateDocx(output).catch((err) => {
  console.error('Error al generar plantilla Autorización de Datos:', err);
  process.exit(1);
});
