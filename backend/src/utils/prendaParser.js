/**
 * Smart legacy `prenda` description analyzer.
 * Distinguishes clear multi-item lists from single-item descriptions with modifiers
 * (e.g. "Anillo de oro, 14k y estuche" vs "Televisor, teléfono y teclado").
 */

const MODIFIER_PREFIXES = [
  'color ', 'talla ', 'peso ', 'modelo ', 'serie ', 'marca ', 'estado ',
  'con ', 'sin ', 'en ', 'de ', 'para ', 'aprox', 'kilates', 'k ', 'gb',
  'tb', 'pulgadas', 'gramos', 'gr', 'onza', 'nuevo', 'usado', 'usada',
  'original', 'generico', 'genérico', 'buen estado', 'regular', 'dañado'
];

function looksLikeModifier(segment) {
  const s = segment.trim().toLowerCase();
  if (!s) return true;
  if (s.length <= 2) return true;
  if (/^\d+([.,]\d+)?\s*(k|kt|g|gr|mg|kg|oz|gb|tb|mb|ml|cm|mm|")?$/i.test(s)) return true;
  return MODIFIER_PREFIXES.some((prefix) => s.startsWith(prefix));
}

export function analyzeLegacyPrendaText(rawText) {
  const original = String(rawText || '').trim();
  if (!original) {
    return {
      original: '',
      status: 'single',
      reason: 'Descripción vacía.',
      proposals: []
    };
  }

  // 1. High-certainty explicit separators: newlines, semicolons, or numbered bullets
  if (/[\r\n;]+/.test(original) || /(?:^|\s)\d+[.)]\s+/.test(original)) {
    const parts = original
      .split(/[\r\n;]+|(?=\b\d+[.)]\s+)/)
      .map((p) => p.replace(/^\s*\d+[.)]\s*/, '').trim())
      .filter(Boolean);

    if (parts.length > 1) {
      return {
        original,
        status: 'confident',
        reason: 'Separación detectada por saltos de línea, punto y coma o numeración.',
        proposals: parts
      };
    }
  }

  // 2. Commas and/or " y " / " e " conjunctions
  const hasComma = original.includes(',');
  const hasConj = /\s+(?:y|e)\s+/i.test(original);

  if (!hasComma && !hasConj) {
    return {
      original,
      status: 'single',
      reason: 'No se detectaron separadores de múltiples prendas.',
      proposals: [original]
    };
  }

  // Split by commas first, then split final segment on " y " / " e "
  const commaParts = original
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const candidates = [];
  for (let i = 0; i < commaParts.length; i++) {
    const part = commaParts[i];
    if (/\s+(?:y|e)\s+/i.test(part)) {
      const subParts = part.split(/\s+(?:y|e)\s+/i).map((x) => x.trim()).filter(Boolean);
      candidates.push(...subParts);
    } else {
      candidates.push(part);
    }
  }

  if (candidates.length <= 1) {
    return {
      original,
      status: 'single',
      reason: 'Una sola prenda detectada.',
      proposals: [original]
    };
  }

  const anyModifier = candidates.some(looksLikeModifier);
  return {
    original,
    status: anyModifier ? 'ambiguous' : 'confident',
    reason: anyModifier
      ? 'Contiene comas o conjunciones que podrían describir características de una misma prenda. Revise y confirme la separación.'
      : 'Se detectaron múltiples prendas separadas por comas o conjunción.',
    proposals: candidates
  };
}

/**
 * Converts index (0 -> A, 1 -> B, ..., 25 -> Z, 26 -> AA) for correlative item codes.
 */
export function indexToAlphaSuffix(index) {
  let n = Math.max(0, Number(index) || 0);
  let suffix = '';
  do {
    suffix = String.fromCharCode(65 + (n % 26)) + suffix;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return suffix;
}

/**
 * Formats base contract correlative without leading zeros (e.g. 883 -> "883").
 */
export function formatContractCorrelative(idOrOriginal) {
  const raw = String(idOrOriginal ?? '').trim();
  if (!raw) return '0';
  return raw.replace(/^0+(?=\d)/, '');
}

/**
 * Normalizes a structured `prendas` array from request payload.
 */
export function normalizePrendasPayload(prendasInput, fallbackPrendaText = '') {
  if (Array.isArray(prendasInput) && prendasInput.length > 0) {
    const cleaned = prendasInput
      .map((item, idx) => {
        const desc = typeof item === 'string' ? item.trim() : String(item?.descripcion || '').trim();
        if (!desc) return null;
        return {
          idPrenda: (typeof item === 'object' && item?.idPrenda) ? String(item.idPrenda) : `P${idx + 1}`,
          descripcion: desc,
          orden: idx + 1,
          trasladadaAInventario: Boolean(item?.trasladadaAInventario),
          idInventario: item?.idInventario ?? null,
          codigoArticulo: item?.codigoArticulo || '',
          fechaTraslado: item?.fechaTraslado || null
        };
      })
      .filter(Boolean);

    if (cleaned.length > 0) {
      return {
        prendas: cleaned,
        prendaText: cleaned.map((p) => p.descripcion).join(', ')
      };
    }
  }

  const single = String(fallbackPrendaText || '').trim();
  if (!single) return { prendas: [], prendaText: '' };
  return {
    prendas: [
      {
        idPrenda: 'P1',
        descripcion: single,
        orden: 1,
        trasladadaAInventario: false,
        idInventario: null,
        codigoArticulo: '',
        fechaTraslado: null
      }
    ],
    prendaText: single
  };
}
