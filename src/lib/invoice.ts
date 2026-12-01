import { roundHalfAway } from './money'
import type { BusinessProfile, Cents, DisplayStatus, Invoice, LineItem } from './types'

/**
 * Invoice arithmetic, kept in one place and covered by tests.
 *
 * - Each line's amount is quantity × unit price, rounded to the cent.
 * - A discount comes off the subtotal (a percentage, or a fixed amount
 *   capped at the subtotal).
 * - Tax is worked out per tax rate on the discounted amounts: the discount
 *   is shared across lines in proportion to their size, so tax is never
 *   charged on money that was discounted away.
 * - Tax is rounded once per rate, not per line, which avoids penny drift on
 *   invoices with many lines.
 */

export const lineAmount = (line: Pick<LineItem, 'quantity' | 'unitPrice'>): Cents => roundHalfAway(line.quantity * line.unitPrice)

export interface TaxBreakdown {
  rate: number
  /** The discounted amount this rate applies to. */
  base: Cents
  tax: Cents
}

export interface Totals {
  subtotal: Cents
  discount: Cents
  taxes: TaxBreakdown[]
  tax: Cents
  total: Cents
}

export const totals = (invoice: Pick<Invoice, 'lines' | 'discount'>): Totals => {
  const amounts = invoice.lines.map(lineAmount)
  const subtotal = amounts.reduce((sum, amount) => sum + amount, 0)

  let discount = 0
  if (invoice.discount.kind === 'percent') discount = roundHalfAway((subtotal * Math.min(100, Math.max(0, invoice.discount.value))) / 100)
  if (invoice.discount.kind === 'amount') discount = Math.min(Math.max(0, invoice.discount.value), Math.max(0, subtotal))

  // Share the discount across lines by size; give the rounding remainder to the largest line.
  const shares = amounts.map((amount) => (subtotal > 0 ? roundHalfAway((discount * amount) / subtotal) : 0))
  const remainder = discount - shares.reduce((sum, share) => sum + share, 0)
  if (remainder !== 0 && shares.length) {
    const largest = amounts.indexOf(Math.max(...amounts))
    shares[largest] = (shares[largest] ?? 0) + remainder
  }

  const byRate = new Map<number, Cents>()
  invoice.lines.forEach((line, index) => {
    const base = (amounts[index] ?? 0) - (shares[index] ?? 0)
    byRate.set(line.taxRate, (byRate.get(line.taxRate) ?? 0) + base)
  })
  const taxes = [...byRate.entries()]
    .filter(([rate]) => rate > 0)
    .sort(([a], [b]) => a - b)
    .map(([rate, base]) => ({ rate, base, tax: roundHalfAway((base * rate) / 100) }))
  const tax = taxes.reduce((sum, item) => sum + item.tax, 0)

  return { subtotal, discount, taxes, tax, total: subtotal - discount + tax }
}

/** Today in the computer's own time zone, as YYYY-MM-DD. */
export const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/** A YYYY-MM-DD date plus some days. Works in calendar days, so daylight saving can't shift it. */
export const addDays = (date: string, days: number) => {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  const result = new Date(Date.UTC(year, month - 1, day + days))
  return result.toISOString().slice(0, 10)
}

/** Paid and void stay as they are; anything sent and past its due date is overdue. */
export const displayStatus = (invoice: Pick<Invoice, 'status' | 'dueDate'>, on = today()): DisplayStatus => {
  if (invoice.status === 'sent' && invoice.dueDate < on) return 'overdue'
  return invoice.status
}

export const daysOverdue = (invoice: Pick<Invoice, 'dueDate'>, on = today()) => {
  const [a, b] = [invoice.dueDate, on].map((date) => {
    const [year, month, day] = date.split('-').map(Number) as [number, number, number]
    return Date.UTC(year, month - 1, day)
  })
  return Math.max(0, Math.round(((b as number) - (a as number)) / 86_400_000))
}

/** The next invoice number, e.g. INV-0042. */
export const formatInvoiceNumber = (profile: Pick<BusinessProfile, 'invoicePrefix' | 'nextInvoiceNumber'>) => `${profile.invoicePrefix}${String(profile.nextInvoiceNumber).padStart(4, '0')}`

export const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`)
