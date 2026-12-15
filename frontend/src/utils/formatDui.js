/**
 * Applies Salvadoran DUI mask (00000000-0):
 * - Allows only digits (ignores manually typed hyphens or other symbols).
 * - Automatically inserts a hyphen after the 8th digit when the 9th digit is entered.
 * - Limits length to 9 digits (10 characters including hyphen).
 */
export function formatDui(value) {
  const raw = String(value ?? '');
  const digits = raw.replace(/\D/g, '').slice(0, 9);
  if (digits.length <= 8) {
    if (digits.length === 8 && raw.endsWith('-')) {
      return `${digits}-`;
    }
    return digits;
  }
  return `${digits.slice(0, 8)}-${digits.slice(8, 9)}`;
}
