import type { Cents } from './types'

/**
 * Money helpers. Amounts are integers in minor units; rounding is
 * half away from zero, the usual commercial convention.
 */

/** Minor-unit digits for a currency (2 for USD, 0 for JPY, 3 for KWD). */
export const currencyDigits = (currency: string) => {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    return 2
  }
}

export const roundHalfAway = (value: number) => Math.sign(value) * Math.round(Math.abs(value) + Number.EPSILON * Math.abs(value))

/** Major units (e.g. 12.5 dollars) to minor units (1250 cents). */
export const toMinor = (major: number, currency: string): Cents => roundHalfAway(major * 10 ** currencyDigits(currency))

/** Minor units to major units, for editing. */
export const toMajor = (minor: Cents, currency: string) => minor / 10 ** currencyDigits(currency)

export const formatMoney = (minor: Cents, currency: string, locale: string) => {
  try {
    return new Intl.NumberFormat(locale || undefined, { style: 'currency', currency }).format(toMajor(minor, currency))
  } catch {
    return `${currency} ${toMajor(minor, currency).toFixed(currencyDigits(currency))}`
  }
}

/**
 * Read what someone typed into a money field: allows thousands separators,
 * a currency symbol and either "." or "," as the decimal point. Returns
 * null for anything that isn't a number.
 */
export const parseMoney = (text: string, currency: string): Cents | null => {
  let cleaned = text.trim().replace(/[^\d.,-]/g, '')
  if (!cleaned || cleaned === '-') return null
  const lastDot = cleaned.lastIndexOf('.')
  const lastComma = cleaned.lastIndexOf(',')
  const decimal = lastDot > lastComma ? '.' : ','
  const other = decimal === '.' ? ',' : '.'
  // A lone comma followed by exactly three digits is a thousands separator ("1,000"), not a decimal.
  if (decimal === ',' && lastDot < 0 && /,\d{3}$/.test(cleaned) && cleaned.indexOf(',') === lastComma && cleaned.replace('-', '').indexOf(',') > 0 && cleaned.split(',')[0]!.replace('-', '').length <= 3) {
    cleaned = cleaned.replace(',', '')
  } else {
    cleaned = cleaned.split(other).join('').replace(decimal, '.')
  }
  const value = Number(cleaned)
  return Number.isFinite(value) ? toMinor(value, currency) : null
}
