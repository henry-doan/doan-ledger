import { describe, expect, it } from 'vitest'
import { addDays, daysOverdue, displayStatus, formatInvoiceNumber, lineAmount, totals } from './invoice'
import { formatMoney, parseMoney, toMinor } from './money'
import type { LineItem } from './types'

const line = (quantity: number, unitPrice: number, taxRate = 0): LineItem => ({ id: String(Math.random()), description: '', quantity, unitPrice, taxRate })

describe('line amounts', () => {
  it('multiplies and rounds to the cent', () => {
    expect(lineAmount(line(3, 333))).toBe(999)
    expect(lineAmount(line(1.5, 1999))).toBe(2999) // 2998.5 rounds up
    expect(lineAmount(line(0.333, 100))).toBe(33)
  })
})

describe('totals', () => {
  it('adds lines with no tax or discount', () => {
    expect(totals({ lines: [line(2, 1000), line(1, 550)], discount: { kind: 'none' } })).toMatchObject({ subtotal: 2550, discount: 0, tax: 0, total: 2550 })
  })

  it('charges tax per rate', () => {
    const result = totals({ lines: [line(1, 10000, 8.25), line(1, 5000, 0), line(2, 2500, 8.25)], discount: { kind: 'none' } })
    expect(result.taxes).toEqual([{ rate: 8.25, base: 15000, tax: 1238 }])
    expect(result.total).toBe(20000 + 1238)
  })

  it('takes a percentage discount before tax', () => {
    const result = totals({ lines: [line(1, 10000, 10)], discount: { kind: 'percent', value: 15 } })
    expect(result).toMatchObject({ subtotal: 10000, discount: 1500, tax: 850, total: 9350 })
  })

  it('shares a fixed discount across lines with different tax rates', () => {
    const result = totals({ lines: [line(1, 7500, 20), line(1, 2500, 0)], discount: { kind: 'amount', value: 1000 } })
    // 750 of the discount comes off the taxed line, 250 off the untaxed one.
    expect(result.taxes).toEqual([{ rate: 20, base: 6750, tax: 1350 }])
    expect(result.total).toBe(10000 - 1000 + 1350)
  })

  it('never discounts below zero', () => {
    expect(totals({ lines: [line(1, 500)], discount: { kind: 'amount', value: 9999 } }).total).toBe(0)
    expect(totals({ lines: [line(1, 500)], discount: { kind: 'percent', value: 150 } }).total).toBe(0)
  })

  it('keeps the discount exact when shares round', () => {
    const result = totals({ lines: [line(1, 100, 10), line(1, 100, 10), line(1, 100, 10)], discount: { kind: 'amount', value: 100 } })
    expect(result.discount).toBe(100)
    expect(result.taxes[0]?.base).toBe(200)
  })

  it('handles an empty invoice', () => {
    expect(totals({ lines: [], discount: { kind: 'percent', value: 10 } })).toMatchObject({ subtotal: 0, discount: 0, tax: 0, total: 0 })
  })
})

describe('dates and status', () => {
  it('adds days across months, years and leap days', () => {
    expect(addDays('2026-01-31', 30)).toBe('2026-03-02')
    expect(addDays('2026-12-15', 30)).toBe('2027-01-14')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })

  it('marks sent invoices past due as overdue', () => {
    expect(displayStatus({ status: 'sent', dueDate: '2026-11-01' }, '2026-11-19')).toBe('overdue')
    expect(displayStatus({ status: 'sent', dueDate: '2026-11-19' }, '2026-11-19')).toBe('sent')
    expect(displayStatus({ status: 'paid', dueDate: '2026-01-01' }, '2026-11-19')).toBe('paid')
    expect(daysOverdue({ dueDate: '2026-11-01' }, '2026-11-19')).toBe(18)
  })

  it('formats invoice numbers', () => {
    expect(formatInvoiceNumber({ invoicePrefix: 'INV-', nextInvoiceNumber: 42 })).toBe('INV-0042')
    expect(formatInvoiceNumber({ invoicePrefix: '', nextInvoiceNumber: 12345 })).toBe('12345')
  })
})

describe('money', () => {
  it('converts by each currency’s decimal places', () => {
    expect(toMinor(12.5, 'USD')).toBe(1250)
    expect(toMinor(1250, 'JPY')).toBe(1250)
    expect(toMinor(1.2345, 'KWD')).toBe(1235)
  })

  it('reads typed amounts in common formats', () => {
    expect(parseMoney('$1,234.56', 'USD')).toBe(123456)
    expect(parseMoney('1.234,56', 'EUR')).toBe(123456)
    expect(parseMoney('12,5', 'EUR')).toBe(1250)
    expect(parseMoney('1,000', 'USD')).toBe(100000)
    expect(parseMoney('0.1', 'USD')).toBe(10)
    expect(parseMoney('abc', 'USD')).toBeNull()
    expect(parseMoney('-5', 'USD')).toBe(-500)
  })

  it('formats for the locale', () => {
    expect(formatMoney(123456, 'USD', 'en-US')).toBe('$1,234.56')
    expect(formatMoney(123456, 'EUR', 'de-DE')).toBe('1.234,56\u00a0€')
  })
})
