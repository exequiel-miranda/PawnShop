/** Redondeo monetario a 2 decimales (half-up). */
export function roundMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Interés del contrato a partir del capital y la tasa.
 *   aPagarRenovar = capital × (tasa / 100)     interés total, IVA incluido
 *   iva           = aPagarRenovar × (13 / 113)
 *   renovar       = aPagarRenovar − iva        interés sin IVA
 *   cantidadPagar = capital + aPagarRenovar
 */
export function computeContractFinancials(cantidadPrestada, interesRate) {
  const capital = roundMoney(cantidadPrestada);
  const tasa = Number(interesRate) || 0;
  const aPagarRenovar = roundMoney((capital * tasa) / 100);
  const iva = roundMoney(aPagarRenovar * (13 / 113));
  const renovar = roundMoney(aPagarRenovar - iva);
  const cantidadPagar = roundMoney(capital + aPagarRenovar);
  return {
    aPagarRenovar,
    iva,
    renovar: renovar.toFixed(2),
    cantidadPagar
  };
}

export function isBlankFinancial(value) {
  return value === undefined || value === null || value === '' || (typeof value === 'number' && Number.isNaN(value));
}

const CLOSED_STATES = new Set(['Renovado', 'Cancelado', 'Liquidado', 'Vendido', 'Anulado']);

function missingOrZero(value) {
  if (isBlankFinancial(value)) return true;
  const n = Number(value);
  return !Number.isFinite(n) || n === 0;
}

/**
 * Completa los campos calculados antes de crear o actualizar.
 * No pisa un desglose ya enviado si coincide con la fórmula.
 * En contratos cerrados solo normaliza lo que venga explícito, para no
 * borrar el interés histórico con cadenas vacías.
 */
export function applyContractFinancials(data) {
  if (!data || typeof data !== 'object') return data;

  if (CLOSED_STATES.has(data.estado)) {
    if (!isBlankFinancial(data.aPagarRenovar)) data.aPagarRenovar = roundMoney(data.aPagarRenovar);
    if (!isBlankFinancial(data.iva)) data.iva = roundMoney(data.iva);
    if (!isBlankFinancial(data.cantidadPagar)) data.cantidadPagar = roundMoney(data.cantidadPagar);
    if (!isBlankFinancial(data.renovar)) data.renovar = roundMoney(data.renovar).toFixed(2);
    return data;
  }

  const capital = Number(data.cantidadPrestada);
  const tasa = Number(data.interes);
  if (!Number.isFinite(capital) || !Number.isFinite(tasa)) return data;

  const fin = computeContractFinancials(capital, tasa);
  const storedSuma = isBlankFinancial(data.aPagarRenovar) ? null : roundMoney(data.aPagarRenovar);
  const sumaMatches = storedSuma != null && storedSuma === fin.aPagarRenovar;

  if (!sumaMatches || missingOrZero(data.aPagarRenovar)) {
    data.aPagarRenovar = fin.aPagarRenovar;
  } else {
    data.aPagarRenovar = storedSuma;
  }

  if (!sumaMatches || missingOrZero(data.iva)) {
    data.iva = fin.iva;
  } else {
    data.iva = roundMoney(data.iva);
  }

  const renovarNum = Number(data.renovar);
  const renovarCopiedFromSuma = Number.isFinite(renovarNum) && renovarNum === Number(data.aPagarRenovar) && fin.aPagarRenovar !== Number(fin.renovar);
  if (!sumaMatches || missingOrZero(data.renovar) || renovarCopiedFromSuma) {
    data.renovar = fin.renovar;
  } else {
    data.renovar = roundMoney(data.renovar).toFixed(2);
  }

  if (!sumaMatches || missingOrZero(data.cantidadPagar)) {
    data.cantidadPagar = fin.cantidadPagar;
  } else {
    data.cantidadPagar = roundMoney(data.cantidadPagar);
  }

  return data;
}

/**
 * Quita campos financieros vacíos para que un update parcial
 * no reemplace lo guardado por "" o null.
 */
export function omitBlankFinancials(data) {
  if (!data || typeof data !== 'object') return data;
  for (const key of ['aPagarRenovar', 'iva', 'renovar', 'cantidadPagar']) {
    if (isBlankFinancial(data[key])) delete data[key];
  }
  return data;
}

/**
 * Garantiza que la respuesta incluya el desglose.
 * Conserva importes ya almacenados (incluido un interés distinto de la fórmula).
 * Solo rellena huecos o ceros cuando hay capital y tasa.
 * No escribe en la base de datos.
 */
export function presentContractFinancials(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const out = { ...doc };
  const capital = Number(out.cantidadPrestada);
  const tasa = Number(out.interes);
  if (!Number.isFinite(capital) || !Number.isFinite(tasa) || capital === 0 || tasa === 0) {
    return out;
  }

  const fin = computeContractFinancials(capital, tasa);
  const storedSuma = missingOrZero(out.aPagarRenovar) ? null : roundMoney(out.aPagarRenovar);
  const suma = storedSuma != null ? storedSuma : fin.aPagarRenovar;

  if (storedSuma == null) out.aPagarRenovar = fin.aPagarRenovar;

  if (missingOrZero(out.iva)) {
    out.iva = storedSuma != null ? roundMoney(storedSuma * (13 / 113)) : fin.iva;
  }

  const renovarNum = Number(out.renovar);
  const renovarIsGross = Number.isFinite(renovarNum) && storedSuma != null && renovarNum === storedSuma && storedSuma !== Number(fin.renovar);
  if (missingOrZero(out.renovar) || renovarIsGross) {
    out.renovar = roundMoney(suma - roundMoney(out.iva)).toFixed(2);
  }

  if (missingOrZero(out.cantidadPagar)) {
    out.cantidadPagar = roundMoney(capital + suma);
  }

  return out;
}
