/**
 * Utility functions for formatting currency and numbers consistently
 * across the application.
 */

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats a numeric value or numeric string to standard currency with
 * comma thousand separators and 2 decimals:
 * Example: 11921.6 -> "$11,921.60", 450 -> "$450.00", null -> "$0.00"
 *
 * @param {number|string|null|undefined} amount
 * @param {boolean} includeSymbol - whether to prepend '$' (default true)
 * @returns {string}
 */
export function formatCurrency(amount, includeSymbol = true) {
  if (amount == null || amount === '') {
    return includeSymbol ? '$0.00' : '0.00';
  }
  const num = typeof amount === 'number' ? amount : parseFloat(String(amount).replace(/[^0-9.-]+/g, ''));
  if (isNaN(num)) {
    return includeSymbol ? '$0.00' : '0.00';
  }
  const formatted = CURRENCY_FORMATTER.format(Math.abs(num));
  const sign = num < 0 ? '-' : '';
  return includeSymbol ? `${sign}$${formatted}` : `${sign}${formatted}`;
}

/**
 * Returns a number formatted to 2 decimals as a string.
 * Example: 450 -> "450.00"
 */
export function formatDecimal(amount) {
  return formatCurrency(amount, false);
}
