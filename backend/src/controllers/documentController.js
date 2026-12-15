import PizZip from 'pizzip';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { downloadRawFile } from '../config/cloudinary.js';
import { Employee } from '../models/Employee.js';
import { PlantillaTemplate } from '../models/PlantillaTemplate.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const plantillasDir = resolve(__dirname, '../../../plantillas');
const templateUrlsPath = resolve(__dirname, '../config/templateUrls.json');

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatMoney = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

const UNIDADES = [
  '', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete',
  'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce',
  'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve'
];

const DECENAS = [
  '', '', 'veinte', 'treinta', 'cuarenta', 'cincuenta',
  'sesenta', 'setenta', 'ochenta', 'noventa'
];

const CENTENAS = [
  '', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos',
  'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'
];

function _integerToLetras(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'cero';

  let result = '';

  if (n >= 1000000) {
    const m = Math.floor(n / 1000000);
    result += (m === 1 ? 'un millón' : _integerToLetras(m) + ' millones') + ' ';
    n %= 1000000;
  }

  if (n >= 1000) {
    const miles = Math.floor(n / 1000);
    result += (miles === 1 ? 'mil' : _integerToLetras(miles) + ' mil') + ' ';
    n %= 1000;
  }

  if (n >= 100) {
    if (n === 100) { result += 'cien '; n = 0; }
    else { result += CENTENAS[Math.floor(n / 100)] + ' '; n %= 100; }
  }

  if (n >= 20) {
    const dec = Math.floor(n / 10);
    const uni = n % 10;
    result += DECENAS[dec] + (uni ? ' y ' + UNIDADES[uni] : '') + ' ';
  } else if (n > 0) {
    result += UNIDADES[n] + ' ';
  }

  return result.trim();
}

function numberToLetras(amount) {
  const n = parseFloat(amount) || 0;
  const entero = Math.floor(n);
  const cents = Math.round((n - entero) * 100);
  const texto = _integerToLetras(entero);
  const cap = texto.charAt(0).toUpperCase() + texto.slice(1);
  return `${cap} con ${String(cents).padStart(2, '0')}/100 dólares`;
}

const DIGITOS_LETRAS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];

function duiToLetras(dui) {
  if (!dui) return '';
  const digits = dui.replace(/[^0-9]/g, '');
  return digits.split('').map(d => DIGITOS_LETRAS[parseInt(d)] ?? d).join(' ').trim();
}

function intToLetras(n) {
  return _integerToLetras(parseInt(n) || 0);
}

function parseDate(dateStr) {
  if (!dateStr) return new Date();
  if (dateStr instanceof Date) {
    return isNaN(dateStr.getTime()) ? new Date() : dateStr;
  }
  const s = String(dateStr).trim();
  // Match YYYY-MM-DD (optionally with time) explicitly to avoid UTC timezone shift (+1 / -1 day)
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const [, y, mo, d, hh = '12', mm = '00', ss = '00'] = m;
    return new Date(Number(y), Number(mo) - 1, Number(d), Number(hh), Number(mm), Number(ss));
  }
  const parsed = new Date(s.replace(' ', 'T'));
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

function calculateAge(birthDateStr) {
  if (!birthDateStr) return null;
  const birth = new Date(birthDateStr.toString().replace(' ', 'T'));
  if (isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age > 0 ? age : null;
}

// ─── XML replacement helper ───────────────────────────────────────────────────

/**
 * Replaces ${variable} placeholders inside a Word document XML.
 * 
 * Word often splits a placeholder like "${nombreCliente}" across multiple
 * XML <w:r> (run) elements. This function:
 *   1. Strips all XML tags to get plain text per paragraph
 *   2. Merges runs within each paragraph to a single <w:r> run with all styles
 *      preserved from the first run
 *   3. Replaces ${...} placeholders
 * 
 * A simpler but effective approach: do replacement on the raw XML after
 * removing all XML tags within ${...} spans.
 */
function replaceInXml(xmlContent, variables) {
  let xml = xmlContent;
  // Step 1: Remove XML tags that may be INSIDE a ${...} placeholder.
  // Word often splits $ and { as well as the variable name across multiple <w:r> runs.
  xml = xml.replace(/\$(?:<[^>]+>)*\{([^}]*)\}/g, (match) => {
    // Strip all XML tags inside the match to get the clean variable name
    const inner = match.replace(/<[^>]+>/g, '').replace(/[${\s}]/g, '').trim();
    return '${' + inner + '}';
  });

  // Step 2: Now do simple string replacement for each variable
  for (const [key, value] of Object.entries(variables)) {
    const placeholder = '${' + key + '}';
    // Escape the value for XML (basic escaping)
    const safeValue = String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    // Replace all occurrences
    while (xml.includes(placeholder)) {
      xml = xml.replace(placeholder, safeValue);
    }
  }

  return xml;
}

// ─── Template file resolution ─────────────────────────────────────────────────

function getTemplateKey(docType) {
  const map = {
    declaracion: 'declaracion_jurada_base',
    mutuo:       'mutuo_base',
    dacion:      'dacion_base',
    ticket:      'ticket_base',
    apartado:       'recibo_apartado',
    recibo_apartado: 'recibo_apartado',
    recibo_compra:     'recibo_compra',
    conoce_tu_cliente:  'conoce_tu_cliente',
    autorizacion_datos: 'autorizacion_datos'
  };
  return map[docType] || null;
}

async function getTemplateBuffer(key) {
  // 1. Try MongoDB PlantillaTemplate
  try {
    const tpl = await PlantillaTemplate.findOne({ clave: key, activa: true }).lean();
    if (tpl && tpl.cloudinaryUrl) {
      console.log(`Descargando plantilla "${tpl.nombre}" desde Cloudinary: ${tpl.cloudinaryUrl}`);
      return await downloadRawFile(tpl.cloudinaryUrl);
    }
  } catch (err) {
    console.warn('No se pudo consultar plantilla en MongoDB:', err.message);
  }

  // 2. Try Cloudinary URLs file
  if (existsSync(templateUrlsPath)) {
    try {
      const urls = JSON.parse(readFileSync(templateUrlsPath, 'utf-8'));
      const url = urls[key];
      if (url) {
        console.log(`Descargando plantilla desde Cloudinary (config json): ${url}`);
        return await downloadRawFile(url);
      }
    } catch (err) {
      console.warn('No se pudo descargar desde Cloudinary, usando archivo local:', err.message);
    }
  }

  // 3. Fallback: local file (development only)
  const localPath = resolve(plantillasDir, `${key}.docx`);
  if (existsSync(localPath)) {
    console.log(`Usando plantilla local: ${localPath}`);
    return readFileSync(localPath);
  }

  throw new Error(`Plantilla no encontrada para la clave: "${key}". Verifique la configuración en el apartado de Gestión de Plantillas de Word.`);
}

// ─── Variable builders ────────────────────────────────────────────────────────

function buildVariables(docType, contrato, cliente, empleado) {
  const c   = contrato || {};
  const cl  = cliente  || {};
  const emp = empleado || {};

  const fechaExp  = parseDate(c.fechaExpedicion);
  const fechaVenc = parseDate(c.fechaVencimiento);

  const cantidadPrestada = parseFloat(c.cantidadPrestada ?? c.acuerdo ?? 0) || 0;
  const tasaInteres      = parseFloat(c.interes ?? c.porcentajeInteres ?? 9.4) || 9.4;
  const isClosed = ['Renovado', 'Cancelado', 'Liquidado', 'Vendido', 'Anulado'].includes(String(c.estado || '').trim());

  let cantidadRenovar = 0;
  let cantidadCancelar = cantidadPrestada;
  if (isClosed) {
    cantidadRenovar  = parseFloat(c.aPagarRenovar ?? c.suma ?? c.cantidadRenovar ?? (parseFloat(c.cantidadPagar || 0) - cantidadPrestada)) || 0;
    cantidadCancelar = parseFloat(c.cantidadPagar ?? (cantidadPrestada + cantidadRenovar)) || (cantidadPrestada + cantidadRenovar);
  } else if (cantidadPrestada > 0 && tasaInteres > 0) {
    const startParsed = parseDate(c.fechaExpedicion || c.createdAt);
    const startMid = new Date(startParsed.getFullYear(), startParsed.getMonth(), startParsed.getDate());
    const now = new Date();
    const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const daysPassed = Math.max(0, Math.round((todayMid - startMid) / 86400000));
    const y = now.getFullYear();
    const daysInYear = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365;
    const baseSuma = (cantidadPrestada * tasaInteres) / 100;
    const renuevo = baseSuma * 12 * (daysPassed / daysInYear);
    const ivaCalc = renuevo * 0.13;
    cantidadRenovar = Number((renuevo + ivaCalc).toFixed(2));
    cantidadCancelar = Number((cantidadPrestada + cantidadRenovar).toFixed(2));
  }
  const interes          = parseFloat(c.interes          || c.porcentajeInteres || 0);
  const plazo            = parseInt(c.plazo              || 30);

  return {
    // Contrato
    idContrato:                       String(c.idContrato || ''),
    idContratoLetras:                 intToLetras(c.idContrato),
    cantidadPrestada:                 formatMoney(cantidadPrestada),
    cantidadRenovar:                  formatMoney(cantidadRenovar),
    cantidadRenovarLetras:            numberToLetras(cantidadRenovar),
    cantidadCancelar:                 formatMoney(cantidadCancelar),
    cantidadPrestadaLetras:           numberToLetras(cantidadPrestada),
    cantidadPrestadaMasInteresLetras: numberToLetras(cantidadCancelar),
    prenda:                           c.prenda        || '',
    motivoPrestamo:                   c.motivo        || '',
    interes:                          `${interes}%`,
    interesLetras:                    intToLetras(interes),
    plazo:                            String(plazo),
    plazoLetras:                      intToLetras(plazo),
    cantidadHojas:                    'dos (2)',

    // Fechas expedición
    fechaContratacion: fechaExp.toLocaleDateString('es-SV'),
    fechaExpedicion:   fechaExp.toLocaleDateString('es-SV'),
    diaExpedicion:     String(fechaExp.getDate()).padStart(2, '0'),
    mesExpedicion:     MESES[fechaExp.getMonth()],
    yearExpedicion:    String(fechaExp.getFullYear()),
    horasExpedicion:   fechaExp.toTimeString().slice(0, 5),

    // Fechas vencimiento
    fechaVencimiento:  fechaVenc.toLocaleDateString('es-SV'),
    diaVencimiento:    String(fechaVenc.getDate()).padStart(2, '0'),
    mesVencimiento:    MESES[fechaVenc.getMonth()],
    yearVencimiento:   String(fechaVenc.getFullYear()),

    // Cliente
    nombreCliente:             cl.nombreCliente || c.nombreCliente || 'Cliente',
    edadClienteLetras:         intToLetras(cl.edadCliente || calculateAge(cl.fechaNacimientoCliente) || 30),
    oficioCliente:             cl.oficioCliente             || 'comerciante',
    domicilioCliente:          cl.domicilioCliente          || cl.departamentoCliente || 'San Salvador',
    direccionCliente:          cl.direccionCliente          || cl.domicilioCliente || 'San Salvador',
    tipoDocumentoNombre:       ({ '1': 'DUI', '2': 'Pasaporte', '3': 'Carnet de Residencia' })[String(cl.tipoDocumento ?? '').trim()] || cl.tipoDocumento || 'DUI',
    duiCliente:                cl.duiCliente                || '',
    duiClienteLetras:          duiToLetras(cl.duiCliente),
    fechaExpedicionDocCliente: cl.fechaExpedicionDocCliente || '',
    emailCliente:              cl.emailCliente              || '',
    ciudadaniaCliente:         cl.ciudadaniaCliente         || '',
    ocupacionActualCliente:    cl.ocupacionActualCliente    || cl.oficioCliente || '',
    origenIngresosCliente:     cl.origenIngresosCliente     || '',

    // Empleado
    nombreEmpleado:      emp.nombreEmpleado || c.nombreEmpleado || 'Administrador',
    edadEmpleadoLetras:  intToLetras(emp.edadEmpleado || calculateAge(emp.fechaNacimientoEmpleado) || 35),
    oficioEmpleado:      emp.oficioEmpleado || 'empleado',
    duiEmpleado:         emp.duiEmpleado    || '',
    duiEmpleadoLetras:   duiToLetras(emp.duiEmpleado),
    nitEmpleado:         emp.nitEmpleado    || ''
  };
}

function formatShortDate(dStr) {
  if (!dStr) return '';
  const parts = String(dStr).split(/[-/]/);
  if (parts.length === 3) {
    if (parts[0].length === 4) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return dStr;
  }
  return dStr;
}

function buildApartadoVariables(apartado) {
  const apt = apartado || {};
  const abono = parseFloat(apt.abono || 0);
  const precioVenta = parseFloat(apt.precioVenta || 0);
  const saldoActual = parseFloat(apt.saldoActual !== undefined ? apt.saldoActual : (precioVenta - abono));
  const cobroPorDesistir = parseFloat(apt.cobroPorDesistir || 0);

  const fechaExp = parseDate(apt.fechaApartado);
  const dia = fechaExp.getDate();
  const mes = MESES[fechaExp.getMonth()] || 'agosto';
  const anio = fechaExp.getFullYear();
  const fechaLarga = `${dia} de ${mes.charAt(0).toUpperCase() + mes.slice(1)} de ${anio}`;

  // Descripción con marca limpia si no viene ya incluida
  const descripcion = (apt.descripcionProducto || '').trim();
  const marca = (apt.marca || '').trim();
  const descripcionCompleta = marca && !descripcion.toLowerCase().includes(marca.toLowerCase())
    ? `${descripcion} marca ${marca}`
    : descripcion;

  // Monto en letras sin sufijo 'dólares' repetido
  const abonoLetras = numberToLetras(abono).replace(/\s*dólares\s*$/i, '');

  return {
    abono: formatMoney(abono),
    abonoLetras: abonoLetras,
    nombreCliente: apt.nombreCliente || 'Cliente',
    telefonoCliente: apt.telefonoCliente || '',
    descripcionProducto: descripcionCompleta,
    precioVenta: formatMoney(precioVenta),
    fechaApartado: formatShortDate(apt.fechaApartado),
    saldoActual: formatMoney(saldoActual),
    saldoAnterior: formatMoney(parseFloat(apt.saldoAnterior || precioVenta)),
    fechaVencimientoReserva: formatShortDate(apt.fechaVencimientoReserva) || 'A convenir',
    cobroPorDesistir: formatMoney(cobroPorDesistir),
    fechaLarga: fechaLarga,
    nombreEmpleado: apt.nombreEmpleado || 'Administrador',
    numeroRecibo: apt.numeroRecibo || `APT-${String(apt.idApartado || 1).padStart(4, '0')}`,
  };
}

function buildPurchaseVariables(compra) {
  const p = compra || {};
  const precioCompra = parseFloat(p.precioCompra || p.precio || 0);

  // Parse the purchase date
  const fechaRaw = p.fechaCompra || new Date().toISOString();
  const fechaObj = new Date(fechaRaw.toString().replace(' ', 'T'));
  const dia   = String(fechaObj.getDate()).padStart(2, '0');
  const mes   = MESES[fechaObj.getMonth()] || 'enero';
  const anio  = String(fechaObj.getFullYear());
  const fechaLarga = `${Number(dia)} de ${mes.charAt(0).toUpperCase() + mes.slice(1)} de ${anio}`;

  return {
    NumeroRecibo:              p.numeroRecibo || `REC-${String(p.idCompra || 1).padStart(5, '0')}`,
    fecha:                     fechaLarga,
    precioCompra:              formatMoney(precioCompra),
    precioLetras:              numberToLetras(precioCompra),
    descripcionProducto:       p.descripcion   || p.prenda || '',
    nombreCliente:             p.nombreCliente || 'Cliente',
    DUICliente:                p.duiCliente    || '',
    fechaExpedicionDUICliente: p.fechaExpedicionDocCliente || '',
    NITCliente:                p.nitCliente    || '',
    telefonoCliente:           p.telefonoCliente  || '',
    direccionCliente:          p.direccionCliente || '',
    nombreEmpleado:            p.nombreEmpleado   || 'Administrador',
  };
}

function buildKycVariables(cliente, empleado) {
  const cl = cliente || {};
  const emp = empleado || {};
  const now = new Date();
  const dia = String(now.getDate()).padStart(2, '0');
  const mes = MESES[now.getMonth()] || 'enero';
  const anio = String(now.getFullYear());
  const fechaLarga = `${Number(dia)} de ${mes.charAt(0).toUpperCase() + mes.slice(1)} de ${anio}`;

  const tipoDocMap = {
    '1': 'DUI',
    '2': 'Pasaporte',
    '3': 'Carnet de Residencia'
  };
  const tipoDocRaw = String(cl.tipoDocumento || '1');
  const tipoDocumento = tipoDocMap[tipoDocRaw] || tipoDocRaw;

  const computedAge = cl.edadCliente ? Number(cl.edadCliente) : calculateAge(cl.fechaNacimientoCliente);
  const edadStr = computedAge && computedAge > 0 ? `${computedAge} años` : 'N/A';

  let fechaNacStr = 'N/A';
  if (cl.fechaNacimientoCliente) {
    const d = parseDate(String(cl.fechaNacimientoCliente));
    fechaNacStr = isNaN(d.getTime()) ? String(cl.fechaNacimientoCliente) : d.toLocaleDateString('es-SV');
  }

  const generoStr = cl.generoCliente === false || cl.generoCliente === 'false' || cl.generoCliente === 'Femenino'
    ? 'Femenino'
    : (cl.generoCliente === true || cl.generoCliente === 'true' || cl.generoCliente === 'Masculino' ? 'Masculino' : 'N/A');

  return {
    fecha:                  fechaLarga,
    nombreCliente:          cl.nombreCliente || 'N/A',
    tipoDocumento,
    duiCliente:             cl.duiCliente || 'N/A',
    nitCliente:             cl.nitCliente || 'N/A',
    telefonoCliente:        cl.telefonoCliente || 'N/A',
    emailCliente:           cl.emailCliente || 'N/A',
    fechaNacimientoCliente: fechaNacStr,
    edadCliente:            edadStr,
    generoCliente:          generoStr,
    ciudadaniaCliente:      cl.ciudadaniaCliente || 'N/A',
    domicilioCliente:       cl.domicilioCliente || 'N/A',
    direccionCliente:       cl.direccionCliente || 'N/A',
    oficioCliente:          cl.oficioCliente || 'N/A',
    ocupacionActualCliente: cl.ocupacionActualCliente || 'N/A',
    origenIngresosCliente:  cl.origenIngresosCliente || 'N/A',
    lugarTrabajo:           cl.lugarTrabajo || 'N/A',
    fechaEsperadaPago: (() => {
      if (!cl.fechaEsperadaPago) return 'N/A';
      const raw = String(cl.fechaEsperadaPago).trim();
      const d = parseDate(raw);
      return isNaN(d.getTime()) ? raw : d.toLocaleDateString('es-SV');
    })(),
    frecuenciaPago:         cl.frecuenciaPago || 'N/A',
    nombreEmpleado:         emp.nombreEmpleado || cl.nombreEmpleado || 'Administrador'
  };
}

// ─── Main controller ──────────────────────────────────────────────────────────

export const generateDocument = async (req, res) => {
  try {
    const { docType, contrato, cliente, empleado, apartado } = req.body;

    const isApartado    = docType === 'apartado' || docType === 'recibo_apartado';
    const isReciboCompra = docType === 'recibo_compra';
    const isKyc          = docType === 'conoce_tu_cliente';
    const isAuthDatos    = docType === 'autorizacion_datos';

    if (!docType || (!contrato && !isApartado && !apartado && !isReciboCompra && !isKyc && !isAuthDatos)) {
      return res.status(400).json({ message: 'Se requieren docType y datos válidos.' });
    }

    const key = getTemplateKey(docType);
    if (!key) {
      return res.status(400).json({ message: `Tipo de documento no válido: ${docType}` });
    }

    if (isKyc || isAuthDatos) {
      const templateBuffer = await getTemplateBuffer(key);
      const zip = new PizZip(templateBuffer);
      const variables = buildKycVariables(cliente || {}, empleado || {});

      const docXmlFile = zip.files['word/document.xml'];
      if (!docXmlFile) {
        throw new Error('Archivo word/document.xml no encontrado en la plantilla.');
      }

      let docXml = docXmlFile.asText();
      docXml = replaceInXml(docXml, variables);
      zip.file('word/document.xml', docXml);

      for (const filename of Object.keys(zip.files)) {
        if ((filename.startsWith('word/header') || filename.startsWith('word/footer')) && filename.endsWith('.xml')) {
          let fc = zip.files[filename].asText();
          fc = replaceInXml(fc, variables);
          zip.file(filename, fc);
        }
      }

      const outBuffer = zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
      const safeName = String(cliente?.nombreCliente || 'cliente').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
      const prefix = isAuthDatos ? 'autorizacion_datos' : 'conoce_tu_cliente';
      const fileName = `${prefix}_${safeName}.docx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Length', outBuffer.length);
      return res.send(outBuffer);
    }

    if (isReciboCompra) {
      const compraData = req.body.compra || contrato || {};
      const templateBuffer = await getTemplateBuffer(key);
      const zip = new PizZip(templateBuffer);
      const variables = buildPurchaseVariables(compraData);

      const docXmlFile = zip.files['word/document.xml'];
      if (!docXmlFile) {
        throw new Error('Archivo word/document.xml no encontrado en la plantilla.');
      }

      let docXml = docXmlFile.asText();
      docXml = replaceInXml(docXml, variables);
      zip.file('word/document.xml', docXml);

      for (const filename of Object.keys(zip.files)) {
        if ((filename.startsWith('word/header') || filename.startsWith('word/footer')) && filename.endsWith('.xml')) {
          let fc = zip.files[filename].asText();
          fc = replaceInXml(fc, variables);
          zip.file(filename, fc);
        }
      }

      const outBuffer = zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
      const fileName = `recibo_compra_${compraData.idCompra || compraData.numeroRecibo || 'nuevo'}.docx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Length', outBuffer.length);
      return res.send(outBuffer);
    }

    if (isApartado) {
      const aptData = apartado || contrato || {};
      const templateBuffer = await getTemplateBuffer(key);
      const zip = new PizZip(templateBuffer);
      const variables = buildApartadoVariables(aptData);

      const docXmlFile = zip.files['word/document.xml'];
      if (!docXmlFile) {
        throw new Error('Archivo word/document.xml no encontrado en la plantilla.');
      }

      let docXml = docXmlFile.asText();
      docXml = replaceInXml(docXml, variables);
      zip.file('word/document.xml', docXml);

      for (const filename of Object.keys(zip.files)) {
        if ((filename.startsWith('word/header') || filename.startsWith('word/footer')) && filename.endsWith('.xml')) {
          let content = zip.files[filename].asText();
          content = replaceInXml(content, variables);
          zip.file(filename, content);
        }
      }

      const outBuffer = zip.generate({
        type: 'nodebuffer',
        compression: 'DEFLATE',
      });

      const fileName = `recibo_apartado_${aptData.idApartado || 'nuevo'}.docx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Length', outBuffer.length);
      return res.send(outBuffer);
    }

    // Auto-enrich employee data from database if missing birthdate, DUI or oficio
    let emp = empleado || {};
    const empIdentifier = emp.idEmpleado || contrato.idEmpleado || contrato.nombreEmpleado;
    if ((!emp.fechaNacimientoEmpleado || !emp.duiEmpleado) && empIdentifier) {
      try {
        const found = await Employee.findOne({
          $or: [
            { idEmpleado: Number(empIdentifier) || 0 },
            { alias: String(empIdentifier) },
            { nombreEmpleado: String(empIdentifier) }
          ]
        }).lean();
        if (found) {
          emp = { ...found, ...emp };
        }
      } catch (err) {
        console.warn('No se pudo consultar empleado de MongoDB:', err.message);
      }
    }

    // 1. Load template buffer
    const templateBuffer = await getTemplateBuffer(key);

    // 2. Open the zip (docx is a zip)
    const zip = new PizZip(templateBuffer);

    // 3. Build variable map
    const variables = buildVariables(docType, contrato, cliente || {}, emp);

    // 4. Replace in the main document XML
    const docXmlFile = zip.files['word/document.xml'];
    if (!docXmlFile) {
      throw new Error('Archivo word/document.xml no encontrado en la plantilla.');
    }

    let docXml = docXmlFile.asText();
    docXml = replaceInXml(docXml, variables);
    zip.file('word/document.xml', docXml);

    // 5. Also replace in headers/footers if they exist
    for (const filename of Object.keys(zip.files)) {
      if ((filename.startsWith('word/header') || filename.startsWith('word/footer')) && filename.endsWith('.xml')) {
        let content = zip.files[filename].asText();
        content = replaceInXml(content, variables);
        zip.file(filename, content);
      }
    }

    // 6. Generate output buffer
    const outBuffer = zip.generate({
      type: 'nodebuffer',
      compression: 'DEFLATE'
    });

    // 7. Send as downloadable .docx
    const fileName = `${key}_${contrato.idContrato || 'sin_numero'}.docx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', outBuffer.length);
    return res.send(outBuffer);

  } catch (error) {
    console.error('Error al generar documento:', error);
    return res.status(500).json({ message: friendlyError(error) });
  }
};

import { friendlyError } from '../utils/errorHandler.js';
