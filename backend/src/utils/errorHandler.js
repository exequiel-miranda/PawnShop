/**
 * errorHandler.js
 * Translates technical MongoDB/Mongoose/Node errors into user-friendly Spanish messages.
 * Never exposes DB connection strings, passwords, internal file paths, or full stack traces.
 */

/**
 * @param {Error} error - The caught error object
 * @returns {string} - A human-readable Spanish error message safe to show to the user
 */
export function friendlyError(error) {
  const raw = error?.message || '';
  const code = error?.code;
  const name = error?.name || 'Unknown';

  // Safe console log — no passwords, no DB URLs, no full stack
  console.error(`[PawnShop Error] type=${name} | code=${code ?? 'N/A'} | msg=${raw.slice(0, 250)}`);

  // ── Duplicate key (E11000) ──────────────────────────────────────────────────
  if (code === 11000 || raw.includes('E11000') || raw.includes('duplicate key')) {
    if (raw.includes('idContrato')) {
      return 'Ya existe un contrato con ese número. Por favor intente de nuevo.';
    }
    if (raw.includes('_id')) {
      return 'Error al crear el registro porque ya existe uno con el mismo identificador. Por favor intente de nuevo.';
    }
    return 'Ya existe un registro con esa información. Verifique los datos e intente de nuevo.';
  }

  // ── Mongoose ValidationError ────────────────────────────────────────────────
  if (name === 'ValidationError') {
    const fields = Object.keys(error.errors || {}).join(', ');
    return fields
      ? `Faltan campos obligatorios o tienen formato incorrecto: ${fields}.`
      : 'Hay campos obligatorios sin completar o con formato incorrecto.';
  }

  // ── Mongoose CastError (bad ObjectId / number) ──────────────────────────────
  if (name === 'CastError') {
    return 'El identificador del registro no es válido.';
  }

  // ── MongoDB not-found ───────────────────────────────────────────────────────
  if (raw.includes('not found') || raw.includes('no encontrado')) {
    return 'El registro solicitado no fue encontrado.';
  }

  // ── Network / connection ────────────────────────────────────────────────────
  if (raw.includes('ECONNREFUSED') || raw.includes('ENOTFOUND') || raw.includes('ETIMEDOUT')) {
    return 'No se pudo conectar con la base de datos. Verifique la conexión e intente de nuevo.';
  }

  // ── Timeout ─────────────────────────────────────────────────────────────────
  if (raw.includes('timeout') || raw.includes('timed out')) {
    return 'La operación tardó demasiado tiempo. Por favor intente de nuevo.';
  }

  // ── Plantilla / Word document not found ─────────────────────────────────────
  if (raw.includes('Plantilla no encontrada') || raw.includes('Verifique la configuración')) {
    return raw; // This message is already in plain Spanish from documentController
  }

  // ── Generic fallback ────────────────────────────────────────────────────────
  return 'Ocurrió un error inesperado. Por favor intente de nuevo o contacte al administrador.';
}
