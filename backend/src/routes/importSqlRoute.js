import { Router } from 'express';
import { Client } from '../models/Client.js';
import { Contract } from '../models/Contract.js';
import { Employee } from '../models/Employee.js';
import { Purchase } from '../models/Purchase.js';
import { getIsMongoConnected } from '../config/db.js';
import { fallbackStore } from '../services/fallbackStore.js';
import { roundMoney } from '../utils/contractFinancials.js';

const router = Router();

/* ─────────────────────────────────────────────────────────────
   UTILITIES
───────────────────────────────────────────────────────────── */

/** Convert SQL date string to ISO YYYY-MM-DD if possible */
function normalizeDate(val) {
  if (!val || val === 'NULL' || val === 'null' || /^0000-00-00/.test(String(val).trim())) return '';
  // Already ISO
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(val);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/.exec(val);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return val;
}

/** Strip surrounding quotes and unescape MySQL escape sequences */
function unquote(val) {
  if (val === undefined || val === null) return '';
  const s = String(val).trim();
  if (s.toUpperCase() === 'NULL') return null;
  // Remove surrounding single or double quotes
  if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) {
    return s.slice(1, -1)
      .replace(/\\'/g, "'")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\')
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '')
      .replace(/\\t/g, '\t');
  }
  return s;
}

/** Parse the VALUES list of an INSERT INTO statement into rows of raw string tokens */
function parseInsertValues(sql) {
  // Extract everything after VALUES
  const valIdx = sql.search(/\bVALUES\b/i);
  if (valIdx === -1) return [];

  const valuesPart = sql.slice(valIdx + 6).trim();
  const rows = [];
  let i = 0;

  while (i < valuesPart.length) {
    // Skip whitespace and commas between rows
    while (i < valuesPart.length && (valuesPart[i] === ',' || valuesPart[i] === ' ' || valuesPart[i] === '\n' || valuesPart[i] === '\r' || valuesPart[i] === '\t')) i++;
    if (i >= valuesPart.length) break;

    if (valuesPart[i] !== '(') break;
    i++; // skip '('

    const cells = [];
    let cell = '';
    let inStr = false;
    let strChar = '';
    let escaped = false;

    while (i < valuesPart.length) {
      const ch = valuesPart[i];

      if (escaped) {
        cell += ch;
        escaped = false;
        i++;
        continue;
      }

      if (ch === '\\' && inStr) {
        cell += ch;
        escaped = true;
        i++;
        continue;
      }

      if (!inStr && (ch === "'" || ch === '"')) {
        inStr = true;
        strChar = ch;
        cell += ch;
        i++;
        continue;
      }

      if (inStr && ch === strChar) {
        // Check for doubled quote (MySQL escape)
        if (valuesPart[i + 1] === strChar) {
          cell += ch + ch;
          i += 2;
          continue;
        }
        inStr = false;
        cell += ch;
        i++;
        continue;
      }

      if (!inStr && ch === ',') {
        cells.push(cell.trim());
        cell = '';
        i++;
        continue;
      }

      if (!inStr && ch === ')') {
        cells.push(cell.trim());
        i++;
        break;
      }

      cell += ch;
      i++;
    }

    if (cells.length > 0) rows.push(cells);
  }

  return rows;
}

/**
 * Pre-parse all CREATE TABLE definitions from the full SQL text.
 * Returns a map: { tableName (lowercase) -> [col1, col2, ...] }
 */
function extractCreateTableColumns(sqlText) {
  const tableColumns = {};
  // Match CREATE TABLE `name` ( ... ) ENGINE  — handle multiline
  const createRegex = /CREATE\s+TABLE\s+`?(\w+)`?\s*\(([\s\S]*?)\)\s*ENGINE/gi;
  let match;
  while ((match = createRegex.exec(sqlText)) !== null) {
    const tableName = match[1].toLowerCase();
    const body = match[2];
    const cols = [];
    for (const line of body.split('\n')) {
      const trimmed = line.trim();
      // Skip KEY / PRIMARY KEY / CONSTRAINT / INDEX lines
      if (/^(PRIMARY|UNIQUE|KEY|INDEX|CONSTRAINT)\b/i.test(trimmed)) continue;
      // Column line starts with a backtick-quoted name
      const colMatch = trimmed.match(/^`(\w+)`/);
      if (colMatch) cols.push(colMatch[1].toLowerCase());
    }
    if (cols.length > 0) tableColumns[tableName] = cols;
  }
  return tableColumns;
}

/** Extract column names from INSERT INTO header; falls back to pre-extracted CREATE TABLE cols */
function parseColumns(sql, createTableCols) {
  // Try INSERT INTO tbl (col1, col2, ...) VALUES  — named columns format
  const insMatch = sql.match(/INSERT\s+INTO\s+`?\w+`?\s*\(([^)]+)\)\s*VALUES/i);
  if (insMatch) {
    return insMatch[1].split(',').map((c) => c.trim().replace(/`/g, '').toLowerCase());
  }
  // Positional INSERT INTO `tbl` VALUES — look up columns from CREATE TABLE
  if (createTableCols) {
    const tblMatch = sql.match(/INSERT\s+INTO\s+`?(\w+)`?/i);
    if (tblMatch) {
      const name = tblMatch[1].toLowerCase();
      if (createTableCols[name] && createTableCols[name].length > 0) {
        return createTableCols[name];
      }
    }
  }
  return [];
}

/** Extract table name from INSERT INTO */
function parseTableName(sql) {
  const m = sql.match(/INSERT\s+INTO\s+`?(\w+)`?/i);
  return m ? m[1].toLowerCase() : null;
}

/** Fuzzy match: does a column name hint at a given semantic field? */
function colMatch(col, ...hints) {
  const c = col.toLowerCase();
  return hints.some((h) => c.includes(h.toLowerCase()));
}

/** Pick the first column whose name matches any of the hints */
function pickCol(cols, ...hints) {
  const idx = cols.findIndex((c) => hints.some((h) => c.toLowerCase().includes(h.toLowerCase())));
  return idx === -1 ? null : idx;
}

/** Get cell value by column hint, unquoted */
function get(row, cols, ...hints) {
  const idx = pickCol(cols, ...hints);
  if (idx === null || idx >= row.length) return null;
  return unquote(row[idx]);
}

/** Get numeric value */
function getNum(row, cols, ...hints) {
  const v = get(row, cols, ...hints);
  if (v === null || v === '') return 0;
  const n = parseFloat(String(v).replace(/,/g, ''));
  return isNaN(n) ? 0 : n;
}

/** Auto-increment ID counter per collection type */
function makeIdGen(existingMax) {
  let counter = existingMax;
  return () => ++counter;
}

/* ─────────────────────────────────────────────────────────────
   MAPPING: SQL row → MongoDB document
───────────────────────────────────────────────────────────── */

function mapToClient(row, cols, nextId) {
  // Try to detect explicit id column
  let id = getNum(row, cols, 'idcliente', 'id_cliente', 'cliente_id', 'id');
  if (!id) id = nextId();

  const nombre = get(row, cols, 'nombrecliente', 'nombre_cliente', 'nombre', 'name') || 'Sin nombre';
  const dui = get(row, cols, 'duicliente', 'dui_cliente', 'dui', 'cedula', 'dni') || '';
  const nit = get(row, cols, 'nitcliente', 'nit_cliente', 'nit') || '';
  const telefono = get(row, cols, 'telefono', 'tel', 'phone', 'celular') || '';
  const generoRaw = get(row, cols, 'genero', 'sexo', 'gender') || 'M';
  const genero = /f|0|false|mujer|fem/i.test(String(generoRaw)) ? false : true;
  const fechaNac = normalizeDate(get(row, cols, 'nacimiento', 'fecha_nac', 'birthdate', 'cumple', 'birth') || '');
  const direccion = get(row, cols, 'direccion', 'address', 'domicilio', 'colonia') || '';
  const email = get(row, cols, 'email', 'correo', 'mail') || '';
  const ocupacion = get(row, cols, 'ocupacion', 'oficio', 'trabajo', 'profession') || '';
  const ciudadania = get(row, cols, 'ciudadania', 'nacionalidad', 'country') || '';
  const fechaExp = normalizeDate(get(row, cols, 'expedicion', 'exp_doc', 'fecha_doc') || '');
  const comentarios = get(row, cols, 'comentario', 'notes', 'observacion', 'nota') || '';

  const rawEstado = get(row, cols, 'estado', 'status', 'activo', 'active') || '';
  const activo = !/inactiv|0|false|eliminado/i.test(rawEstado);

  return {
    idCliente: Math.round(id),
    nombreCliente: nombre,
    tipoDocumento: get(row, cols, 'tipodocumento', 'tipo_documento', 'tipo') || '1',
    duiCliente: dui,
    nitCliente: nit,
    telefonoCliente: telefono,
    generoCliente: genero,
    fechaNacimientoCliente: fechaNac,
    edadCliente: 0,
    oficioCliente: get(row, cols, 'oficio', 'ocupacion', 'trabajo') || '',
    domicilioCliente: get(row, cols, 'domicilio') || '',
    direccionCliente: get(row, cols, 'direccion', 'address') || '',
    fechaExpedicionDocCliente: fechaExp,
    emailCliente: email,
    ciudadaniaCliente: ciudadania,
    ocupacionActualCliente: ocupacion,
    origenIngresosCliente: '',
    duiFrente: get(row, cols, 'duifrente', 'dui_frente', 'frente') || '',
    duiVuelto: get(row, cols, 'duivuelto', 'dui_vuelto', 'vuelto') || '',
    comentarios: comentarios,
    activo: activo,
    estado: activo ? 'Activo' : 'Inactivo'
  };
}

function mapToContract(row, cols, nextId, nextClientId) {
  let id = getNum(row, cols, 'idcontrato', 'id_contrato', 'contrato_id', 'id');
  if (!id) id = nextId();

  let clienteId = getNum(row, cols, 'idcliente', 'id_cliente', 'cliente_id');
  if (!clienteId) clienteId = nextClientId ? nextClientId() : 0;

  const nombreCliente = get(row, cols, 'nombre_cliente', 'nombrecliente', 'nombre', 'cliente') || '';
  const prenda = get(row, cols, 'prenda', 'articulo', 'objeto', 'bien', 'item', 'descripcion') || 'Sin descripción';
  const monto = getNum(row, cols, 'cantidadprestada', 'cantidad_prestada', 'prestamo', 'monto', 'capital', 'prestada', 'amount');
  const interes = getNum(row, cols, 'interes', 'tasa', 'rate', 'interest') || 10;
  const plazo = getNum(row, cols, 'plazo') || 30;

  const fechaExp = normalizeDate(get(row, cols, 'fechaexpedicion', 'fecha_exp', 'fechaexp', 'fecha_inicio', 'inicio', 'fecha', 'date', 'expedicion') || '');
  let fechaVenc = normalizeDate(get(row, cols, 'fechavencimiento', 'fecha_venc', 'fechavenc', 'vencimiento', 'vence', 'expira') || '');
  const fechaTramite = normalizeDate(get(row, cols, 'fechatramite', 'fecha_tramite', 'tramite', 'renovado', 'fecharenovado') || '');
  const fechaMora = normalizeDate(get(row, cols, 'fechamora', 'fecha_mora', 'mora') || '');
  const fechaVenta = normalizeDate(get(row, cols, 'fechaventa', 'fecha_venta', 'venta') || '');
  const factura = get(row, cols, 'factura') || '';
  const motivo = get(row, cols, 'motivo') || '';
  const notas = get(row, cols, 'notas') || '';

  // Si fechaVencimiento viene vacía, calcular automáticamente sumando días de plazo
  if (!fechaVenc && fechaExp) {
    try {
      const d = new Date(fechaExp.replace(' ', 'T'));
      if (!isNaN(d.getTime())) {
        d.setDate(d.getDate() + plazo);
        fechaVenc = d.toISOString().slice(0, 10);
      }
    } catch (_) {}
  }

  const rawEstado = get(row, cols, 'estado', 'status') || 'Activo';
  const estadoMap = {
    'activo con retraso': 'Activo con Retraso',
    retraso: 'Activo con Retraso',
    activo: 'Activo', activa: 'Activo',
    vencido: 'Mora', mora: 'Mora',
    liquidado: 'Liquidado', pagado: 'Liquidado',
    renovado: 'Renovado', cancelado: 'Cancelado',
    anulado: 'Anulado', inactivo: 'Inactivo',
    extraviado: 'Extraviado', almoneda: 'Almoneda',
    devolucion: 'Devolución',
    vendido: 'Vendido',
  };
  const estadoKey = rawEstado.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const estado = estadoMap[estadoKey]
    || Object.entries(estadoMap).find(([k]) => estadoKey.includes(k))?.[1]
    || rawEstado
    || 'Activo';

  // Manejo de valores financieros según el sistema anterior (MySQL):
  // En MySQL PawnShop, en contratos Renovados el campo cantidadPagar registraba el valor cobrado por renovar
  const rawCantidadPagar = getNum(row, cols, 'cantidadpagar', 'cantidad_pagar', 'total', 'pagar', 'a_pagar', 'deuda');
  const interesCalculado = Math.round((monto * interes / 100) * 100) / 100;
  
  let aPagarRenovar = 0;
  let cantPagar = 0;

  if (estado === 'Renovado') {
    if (rawCantidadPagar > 0 && rawCantidadPagar < monto) {
      // El valor en MySQL era el monto cobrado por renovar
      aPagarRenovar = rawCantidadPagar;
      cantPagar = Math.round((monto + rawCantidadPagar) * 100) / 100;
    } else {
      aPagarRenovar = interesCalculado;
      cantPagar = rawCantidadPagar || Math.round((monto + aPagarRenovar) * 100) / 100;
    }
  } else {
    aPagarRenovar = interesCalculado;
    cantPagar = rawCantidadPagar || Math.round((monto + aPagarRenovar) * 100) / 100;
  }

  const fechaRenovado = (estado === 'Renovado' && fechaTramite) ? fechaTramite : (estado === 'Renovado' ? fechaExp : null);
  const fechaLiquidacion = (estado === 'Cancelado' && fechaTramite) ? fechaTramite : null;

  const abonoVal = getNum(row, cols, 'abono');
  const sobreprestamoVal = getNum(row, cols, 'sobreprestamo');
  const comentarios = notas || motivo || get(row, cols, 'comentario', 'notes', 'observacion', 'nota', 'obs') || '';

  return {
    idContrato: Math.round(id),
    idCliente: Math.round(clienteId),
    nombreCliente: nombreCliente,
    idEmpleado: getNum(row, cols, 'idempleado', 'id_empleado') || 1,
    nombreEmpleado: 'Administrador',
    idOriginal: getNum(row, cols, 'idoriginal', 'id_original') || null,
    prenda: prenda,
    cantidadPrestada: monto,
    interes: interes,
    aPagarRenovar: aPagarRenovar,
    iva: roundMoney(aPagarRenovar * (13 / 113)),
    renovar: roundMoney(aPagarRenovar - roundMoney(aPagarRenovar * (13 / 113))).toFixed(2),
    cantidadPagar: cantPagar,
    plazo: plazo,
    fechaExpedicion: fechaExp || new Date().toISOString().slice(0, 10),
    fechaVencimiento: fechaVenc || '',
    fechaTramite: fechaTramite || null,
    fechaEstimada: fechaTramite || null,
    fechaRenovado: fechaRenovado,
    fechaLiquidacion: fechaLiquidacion,
    fechaMora: fechaMora || null,
    fechaVenta: fechaVenta || null,
    factura: factura,
    motivo: motivo,
    notas: notas,
    estado: estado,
    activo: estado !== 'Anulado' && estado !== 'Inactivo',
    abono: abonoVal,
    sobreprestamo: sobreprestamoVal,
    comentarios: comentarios,
    imagenes: []
  };
}

function mapToEmployee(row, cols, nextId) {
  let id = getNum(row, cols, 'idempleado', 'id_empleado', 'empleado_id', 'id');
  if (!id) id = nextId();

  const alias = get(row, cols, 'alias', 'usuario', 'user', 'login', 'username') || `EMP${id}`;
  const nombre = get(row, cols, 'nombre', 'name', 'empleado') || 'Empleado';
  const clave = get(row, cols, 'clave', 'password', 'pass', 'contrasena') || '$2b$10$wT8K8U1yZ1oG7VdE9pQzXe8g7h6j5k4l3m2n1o0p9q8r7s6t5u4v';
  const fechaNac = normalizeDate(get(row, cols, 'nacimiento', 'fecha_nac', 'birthdate') || '1990-01-01');
  const dui = get(row, cols, 'dui', 'documento', 'cedula') || '00000000-0';
  const nit = get(row, cols, 'nit') || '0000-000000-000-0';
  const oficio = get(row, cols, 'oficio', 'cargo', 'ocupacion', 'puesto') || 'Cajero';
  const generoRaw = get(row, cols, 'genero', 'sexo') || 'M';
  const genero = /f|0|false|mujer/i.test(String(generoRaw)) ? false : true;
  const rawEstado = get(row, cols, 'estado', 'activo', 'status') || '1';
  const activo = !/0|false|inactiv/i.test(String(rawEstado));

  return {
    idEmpleado: Math.round(id),
    alias: alias.toUpperCase(),
    clave: clave,
    nombreEmpleado: nombre,
    generoEmpleado: genero,
    fechaNacimientoEmpleado: fechaNac || '1990-01-01',
    duiEmpleado: dui,
    nitEmpleado: nit,
    oficioEmpleado: oficio,
    correoEmpleado: get(row, cols, 'correo', 'email') || '',
    telefonoEmpleado: get(row, cols, 'telefono', 'tel') || '',
    estado: activo
  };
}

function mapToPurchase(row, cols, nextId) {
  let id = getNum(row, cols, 'idcompra', 'id_compra', 'compra_id', 'id');
  if (!id) id = nextId();

  const nombre = get(row, cols, 'nombre_cliente', 'nombrecliente', 'nombre', 'cliente') || '';
  const dui = get(row, cols, 'dui', 'documento') || '';
  const prenda = get(row, cols, 'prenda', 'articulo', 'bien', 'item', 'objeto') || 'Sin descripción';
  const precio = getNum(row, cols, 'precio', 'price', 'monto', 'valor', 'compra_precio');
  const fechaCompra = normalizeDate(get(row, cols, 'fecha_compra', 'fechacompra', 'fecha', 'date') || '');
  const rawEstado = get(row, cols, 'estado', 'status') || 'Activo';
  const activo = !/inactiv|vendido|sold/i.test(rawEstado);

  return {
    idCompra: Math.round(id),
    numeroRecibo: get(row, cols, 'recibo', 'numero', 'receipt') || '',
    idEmpleado: 1,
    nombreEmpleado: 'Administrador',
    idCliente: null,
    nombreCliente: nombre,
    duiCliente: dui,
    fechaExpedicionDocCliente: '',
    nitCliente: '',
    direccionCliente: get(row, cols, 'direccion', 'address') || '',
    telefonoCliente: get(row, cols, 'telefono', 'tel') || '',
    fotoDocumento: '',
    prenda: prenda,
    descripcion: get(row, cols, 'descripcion', 'description', 'detalle') || '',
    precio: precio,
    precioCompra: precio,
    fechaCompra: fechaCompra,
    valorVenta: getNum(row, cols, 'valor_venta', 'precio_venta', 'venta') || null,
    fechaVenta: normalizeDate(get(row, cols, 'fecha_venta', 'fechaventa') || ''),
    activo: activo,
    estado: activo ? 'Activo' : 'Vendido'
  };
}

/* ─────────────────────────────────────────────────────────────
   DETECT TABLE TYPE from its name + column list
───────────────────────────────────────────────────────────── */
function detectTableType(tableName, cols) {
  const t = tableName.toLowerCase();
  const cJoined = cols.join(' ');

  if (/client|cliente|customer/.test(t)) return 'clientes';
  if (/contract|contrato|empe[nñ]o|prestamo/.test(t)) return 'contratos';
  if (/employe|empleado|usuario|user|staff/.test(t)) return 'empleados';
  if (/compra|purchase|buy|venta|sale/.test(t)) return 'compras';

  // Fallback: infer from columns
  const hasPrenda = /prenda|articulo|bien/.test(cJoined);
  const hasCliente = /cliente|customer|nombre/.test(cJoined);
  const hasContrato = /contrato|prestamo|monto|capital|vencimiento/.test(cJoined);
  const hasAlias = /alias|usuario|login/.test(cJoined);

  if (hasAlias && !hasPrenda) return 'empleados';
  if (hasContrato) return 'contratos';
  if (hasPrenda && !hasContrato) return 'compras';
  if (hasCliente) return 'clientes';

  return null; // unknown — skip
}

/* ─────────────────────────────────────────────────────────────
   MAIN SQL PARSER
───────────────────────────────────────────────────────────── */
function parseSQLScript(sqlText) {
  const result = {
    clientes: [],
    contratos: [],
    empleados: [],
    compras: [],
    skippedStatements: 0,
    detectedTables: []
  };

  // Step 1: Pre-extract column definitions from all CREATE TABLE blocks
  const createTableCols = extractCreateTableColumns(sqlText);

  // Split into individual statements by ';' but be careful of strings
  const statements = [];
  let current = '';
  let inStr = false;
  let strChar = '';
  let escaped = false;

  for (let i = 0; i < sqlText.length; i++) {
    const ch = sqlText[i];

    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }

    if (ch === '\\' && inStr) {
      current += ch;
      escaped = true;
      continue;
    }

    if (!inStr && (ch === "'" || ch === '"')) {
      inStr = true;
      strChar = ch;
      current += ch;
      continue;
    }

    if (inStr && ch === strChar) {
      if (sqlText[i + 1] === strChar) {
        current += ch + ch;
        i++;
        continue;
      }
      inStr = false;
      current += ch;
      continue;
    }

    if (!inStr && ch === '-' && sqlText[i + 1] === '-') {
      // Line comment: skip to end of line
      while (i < sqlText.length && sqlText[i] !== '\n') i++;
      continue;
    }

    if (!inStr && ch === '/' && sqlText[i + 1] === '*') {
      // Block comment
      i += 2;
      while (i < sqlText.length - 1 && !(sqlText[i] === '*' && sqlText[i + 1] === '/')) i++;
      i++;
      continue;
    }

    if (!inStr && ch === ';') {
      const trimmed = current.trim();
      if (trimmed.length > 0) statements.push(trimmed);
      current = '';
      continue;
    }

    current += ch;
  }

  if (current.trim().length > 0) statements.push(current.trim());

  // Process each INSERT statement
  for (const stmt of statements) {
    if (!/^\s*INSERT\s+INTO/i.test(stmt)) {
      result.skippedStatements++;
      continue;
    }

    const tableName = parseTableName(stmt);
    if (!tableName) {
      result.skippedStatements++;
      continue;
    }

    const cols = parseColumns(stmt, createTableCols);
    if (cols.length === 0) {
      result.skippedStatements++;
      continue;
    }

    const tableType = detectTableType(tableName, cols);
    if (!tableType) {
      result.skippedStatements++;
      continue;
    }

    if (!result.detectedTables.includes(tableName)) {
      result.detectedTables.push(tableName);
    }

    const rows = parseInsertValues(stmt);

    for (const row of rows) {
      if (tableType === 'clientes') {
        result.clientes.push(mapToClient(row, cols, () => result.clientes.length + 1));
      } else if (tableType === 'contratos') {
        result.contratos.push(mapToContract(row, cols, () => result.contratos.length + 1));
      } else if (tableType === 'empleados') {
        result.empleados.push(mapToEmployee(row, cols, () => result.empleados.length + 1));
      } else if (tableType === 'compras') {
        result.compras.push(mapToPurchase(row, cols, () => result.compras.length + 1));
      }
    }
  }

  return result;
}

/* ─────────────────────────────────────────────────────────────
   ROUTE: POST /api/backup/import-sql
   Body: { sql: "<raw SQL text>", mode: "merge" | "replace" }
   mode=merge  → inserts only records whose ID doesn't already exist
   mode=replace→ wipes and replaces entire collection (default: merge)
───────────────────────────────────────────────────────────── */
router.post('/import-sql', async (req, res) => {
  try {
    const { sql, mode = 'merge' } = req.body || {};

    if (!sql || typeof sql !== 'string' || sql.trim().length === 0) {
      return res.status(400).json({ message: 'El cuerpo de la solicitud debe contener el campo "sql" con el contenido del script.' });
    }

    const parsed = parseSQLScript(sql);

    if (
      parsed.clientes.length === 0 &&
      parsed.contratos.length === 0 &&
      parsed.empleados.length === 0 &&
      parsed.compras.length === 0
    ) {
      return res.status(400).json({
        message: 'No se encontraron registros reconocibles en el script SQL. Verifique que el archivo contenga sentencias INSERT INTO para tablas clientes, contratos, empleados o compras.',
        detectedTables: parsed.detectedTables,
        skippedStatements: parsed.skippedStatements
      });
    }

    // De-duplicate within parsed result by ID
    const dedup = (arr, idKey) => {
      const seen = new Set();
      return arr.filter(r => {
        if (seen.has(r[idKey])) return false;
        seen.add(r[idKey]);
        return true;
      });
    };

    const clientes = dedup(parsed.clientes, 'idCliente');
    const contratos = dedup(parsed.contratos, 'idContrato');
    const empleados = dedup(parsed.empleados, 'idEmpleado');
    const compras = dedup(parsed.compras, 'idCompra');

    let insertedClientes = 0, insertedContratos = 0, insertedEmpleados = 0, insertedCompras = 0;
    let skippedClientes = 0, skippedContratos = 0, skippedEmpleados = 0, skippedCompras = 0;

    if (getIsMongoConnected()) {
      if (mode === 'replace') {
        // Wipe and insert
        if (clientes.length > 0) {
          await Client.deleteMany({});
          await Client.insertMany(clientes, { ordered: false });
          insertedClientes = clientes.length;
        }
        if (contratos.length > 0) {
          await Contract.deleteMany({});
          await Contract.insertMany(contratos, { ordered: false });
          insertedContratos = contratos.length;
        }
        if (empleados.length > 0) {
          await Employee.deleteMany({});
          await Employee.insertMany(empleados, { ordered: false });
          insertedEmpleados = empleados.length;
        }
        if (compras.length > 0) {
          await Purchase.deleteMany({});
          await Purchase.insertMany(compras, { ordered: false });
          insertedCompras = compras.length;
        }
      } else {
        // Merge: upsert by unique ID
        for (const c of clientes) {
          const exists = await Client.exists({ idCliente: c.idCliente });
          if (exists) { skippedClientes++; continue; }
          await Client.create(c);
          insertedClientes++;
        }
        for (const c of contratos) {
          const exists = await Contract.exists({ idContrato: c.idContrato });
          if (exists) {
            await Contract.updateOne({ idContrato: c.idContrato }, { $set: c });
            skippedContratos++;
            continue;
          }
          await Contract.create(c);
          insertedContratos++;
        }
        for (const e of empleados) {
          const exists = await Employee.exists({ idEmpleado: e.idEmpleado });
          if (exists) { skippedEmpleados++; continue; }
          await Employee.create(e);
          insertedEmpleados++;
        }
        for (const p of compras) {
          const exists = await Purchase.exists({ idCompra: p.idCompra });
          if (exists) { skippedCompras++; continue; }
          await Purchase.create(p);
          insertedCompras++;
        }
      }
    } else {
      return res.status(503).json({ message: 'Base de datos MongoDB no disponible en este momento. Vuelva a intentarlo.' });
    }

    console.log(`[IMPORT-SQL] Importación completada: ${insertedClientes}C / ${insertedContratos}CT / ${insertedEmpleados}E / ${insertedCompras}CM insertados`);

    return res.json({
      success: true,
      mode,
      detectedTables: parsed.detectedTables,
      inserted: {
        clientes: insertedClientes,
        contratos: insertedContratos,
        empleados: insertedEmpleados,
        compras: insertedCompras
      },
      skipped: {
        clientes: skippedClientes,
        contratos: skippedContratos,
        empleados: skippedEmpleados,
        compras: skippedCompras
      },
      parsedTotal: {
        clientes: clientes.length,
        contratos: contratos.length,
        empleados: empleados.length,
        compras: compras.length
      }
    });
  } catch (err) {
    console.error('[IMPORT-SQL] Error:', err);
    return res.status(500).json({ message: 'Error interno al importar script SQL: ' + err.message });
  }
});

/**
 * POST /api/backup/sql-preview
 * Parse the SQL and return counts WITHOUT inserting anything.
 * Used by the frontend modal preview step.
 */
router.post('/sql-preview', async (req, res) => {
  try {
    const { sql } = req.body || {};
    if (!sql || typeof sql !== 'string' || sql.trim().length === 0) {
      return res.status(400).json({ message: 'Se requiere el campo "sql".' });
    }

    const parsed = parseSQLScript(sql);

    // De-duplicate within parsed result by ID
    const dedup = (arr, idKey) => {
      const seen = new Set();
      return arr.filter(r => {
        if (seen.has(r[idKey])) return false;
        seen.add(r[idKey]);
        return true;
      });
    };

    const clientesList = dedup(parsed.clientes, 'idCliente');
    const contratosList = dedup(parsed.contratos, 'idContrato');
    const empleadosList = dedup(parsed.empleados, 'idEmpleado');
    const comprasList = dedup(parsed.compras, 'idCompra');

    // Sample records (up to 3 per collection) for the frontend preview table
    const sample = {
      clientes: clientesList.slice(0, 3).map(r => ({
        id: r.idCliente, nombre: r.nombreCliente, dui: r.duiCliente,
        telefono: r.telefonoCliente, estado: r.estado
      })),
      contratos: contratosList.slice(0, 3).map(r => ({
        id: r.idContrato, cliente: r.nombreCliente, prenda: r.prenda,
        monto: r.cantidadPrestada, vencimiento: r.fechaVencimiento,
        renovado: r.fechaRenovado || r.fechaTramite || '—',
        aPagarRenovar: r.aPagarRenovar, estado: r.estado
      })),
      empleados: empleadosList.slice(0, 3).map(r => ({
        id: r.idEmpleado, alias: r.alias, nombre: r.nombreEmpleado,
        oficio: r.oficioEmpleado, activo: r.estado ? 'Sí' : 'No'
      })),
      compras: comprasList.slice(0, 3).map(r => ({
        id: r.idCompra, cliente: r.nombreCliente, prenda: r.prenda,
        precio: r.precioCompra, fecha: r.fechaCompra
      }))
    };

    return res.json({
      parsedTotal: {
        clientes: clientesList.length,
        contratos: contratosList.length,
        empleados: empleadosList.length,
        compras: comprasList.length
      },
      detectedTables: parsed.detectedTables,
      skippedStatements: parsed.skippedStatements,
      sample
    });
  } catch (err) {
    console.error('[SQL-PREVIEW] Error:', err);
    return res.status(500).json({ message: 'Error al analizar el script SQL: ' + err.message });
  }
});

export { parseSQLScript };
export default router;

