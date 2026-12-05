/**
 * Converts a date string (YYYY-MM-DD or ISO 8601) to DD/MM/YYYY display format.
 * Returns '—' if the value is null/undefined/empty.
 *
 * @param {string|null|undefined} dateStr
 * @returns {string}
 */
export function formatDate(dateStr) {
  if (!dateStr || String(dateStr).startsWith('0000-00-00')) return '—';
  // Take only the date part (before any space or 'T')
  const datePart = String(dateStr).split(/[ T]/)[0];
  const parts = datePart.split('-');
  if (parts.length !== 3) return datePart;
  const [yyyy, mm, dd] = parts;
  return `${dd}/${mm}/${yyyy}`;
}
