const UNIDADES = [
  '', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete',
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

function integerToLetras(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'cero';

  let result = '';

  if (n >= 1000000) {
    const m = Math.floor(n / 1000000);
    result += (m === 1 ? 'un millón' : integerToLetras(m) + ' millones') + ' ';
    n %= 1000000;
  }

  if (n >= 1000) {
    const miles = Math.floor(n / 1000);
    result += (miles === 1 ? 'mil' : integerToLetras(miles) + ' mil') + ' ';
    n %= 1000;
  }

  if (n >= 100) {
    if (n === 100) { result += 'cien '; n = 0; }
    else { result += CENTENAS[Math.floor(n / 100)] + ' '; n %= 100; }
  }

  if (n >= 20) {
    const dec = Math.floor(n / 10);
    const uni = n % 10;
    if (dec === 2 && uni > 0) {
      result += 'veinti' + UNIDADES[uni] + ' ';
    } else {
      result += DECENAS[dec] + (uni ? ' y ' + UNIDADES[uni] : '') + ' ';
    }
  } else if (n > 0) {
    result += UNIDADES[n] + ' ';
  }

  return result.trim();
}

export function numberToLetters(amount) {
  const n = parseFloat(amount) || 0;
  const entero = Math.floor(n);
  const cents = Math.round((n - entero) * 100);
  const textoEntero = integerToLetras(entero);
  const cap = textoEntero.charAt(0).toUpperCase() + textoEntero.slice(1);
  return `${cap} con ${String(cents).padStart(2, '0')}/100 dólares`;
}

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

export function formatLongDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T'));
  if (isNaN(d.getTime())) return dateStr;
  const dia = d.getDate();
  const mes = MESES[d.getMonth()] || '';
  const anio = d.getFullYear();
  return `${dia} de ${mes.charAt(0).toUpperCase() + mes.slice(1)} de ${anio}`;
}
