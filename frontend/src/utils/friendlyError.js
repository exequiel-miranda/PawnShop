/**
 * friendlyError.js
 * Maps technical API/network error messages to user-friendly Spanish strings.
 * Logs a safe version of the error to the console (no passwords, no DB URLs).
 *
 * @param {Error|string} err - The caught error
 * @param {string} [context] - Optional label for the console log (e.g. 'Finalizar Proceso')
 * @returns {string} - Human-readable Spanish message
 */
export function friendlyError(err, context = '') {
  const raw = err?.message || String(err) || '';
  const status = err?.status ?? err?.statusCode ?? null;

  // Safe console log — no passwords, no connection strings, no full stack traces
  console.error(`[PawnShop${context ? ' · ' + context : ''}]`, {
    type: err?.name || 'Error',
    status: status ?? 'N/A',
    message: raw.slice(0, 300),
  });

  // ── Duplicate key ──────────────────────────────────────────────────────────
  if (raw.includes('E11000') || raw.includes('duplicate key') || raw.includes('dup key')) {
    return 'Ya existe un registro con esa información. Por favor intente de nuevo.';
  }

  // ── Network / server unreachable ───────────────────────────────────────────
  if (
    raw.includes('Failed to fetch') ||
    raw.includes('NetworkError') ||
    raw.includes('ERR_NETWORK') ||
    raw.includes('ECONNREFUSED') ||
    raw.includes('net::ERR')
  ) {
    return 'No se puede conectar con el servidor. Verifique su conexión a internet e intente de nuevo.';
  }

  // ── Timeout ────────────────────────────────────────────────────────────────
  if (raw.includes('timeout') || raw.includes('timed out')) {
    return 'La operación tardó demasiado. Por favor intente de nuevo.';
  }

  // ── Authentication ─────────────────────────────────────────────────────────
  if (status === 401 || raw.includes('401') || raw.toLowerCase().includes('unauthorized') || raw.includes('no autorizado')) {
    if (context.toLowerCase().includes('login')) {
      return raw || 'Usuario o contraseña incorrectos.';
    }
    return 'Su sesión ha expirado. Por favor inicie sesión nuevamente.';
  }

  // ── Permissions ────────────────────────────────────────────────────────────
  if (status === 403 || raw.includes('403') || raw.toLowerCase().includes('forbidden')) {
    return 'No tiene permisos para realizar esta acción.';
  }

  // ── Not found ──────────────────────────────────────────────────────────────
  if (status === 404 || raw.includes('no encontrado') || raw.toLowerCase().includes('not found')) {
    return 'El registro solicitado no fue encontrado.';
  }

  // ── Validation ─────────────────────────────────────────────────────────────
  if (raw.includes('ValidationError') || raw.includes('obligatorio') || raw.includes('requerido')) {
    return 'Hay campos obligatorios sin completar o con formato incorrecto.';
  }

  // ── Internal server error ──────────────────────────────────────────────────
  if (status === 500 || raw.includes('500') || raw.toLowerCase().includes('internal server')) {
    return 'Error interno del servidor. Por favor intente de nuevo o contacte al administrador.';
  }

  // ── If the message is already plain Spanish (short, no technical codes), pass it through ──
  if (
    raw.length < 200 &&
    !raw.match(/E\d{4,}/) &&       // no MongoDB error codes
    !raw.includes('Exception') &&
    !raw.includes('Error:') &&
    !raw.includes('mongodb') &&
    !raw.includes('mongoose') &&
    !raw.includes('ObjectId') &&
    !raw.includes('index:')
  ) {
    return raw;
  }

  // ── Generic fallback ───────────────────────────────────────────────────────
  return 'Ocurrió un error inesperado. Por favor intente de nuevo o contacte al administrador.';
}
