import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PDFDocument } from 'pdf-lib'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { buildInvoicePdf } from './pdf'
import type { BusinessProfile, Invoice } from './types'

const profile: BusinessProfile = {
  name: 'Northwind Studio',
  logo: null,
  address: '12 Harbour Street\nSalt Lake City, UT 84101',
  email: 'hello@northwind.example',
  phone: '(801) 555-0134',
  website: 'northwind.example',
  taxId: '87-1234567',
  currency: 'USD',
  locale: 'en-US',
  defaultTaxRate: 7.25,
  paymentTermsDays: 30,
  invoicePrefix: 'INV-',
  nextInvoiceNumber: 8,
  paymentInstructions: 'Bank transfer to Northwind Studio, account 1234 5678, routing 021000021.\nOr pay online at pay.northwind.example/INV-0007.',
  footer: 'Thank you for your business.',
  brandColor: '#2563eb',
}

const invoice = (lines: number): Invoice => ({
  id: 'test',
  number: 'INV-0007',
  customerId: null,
  billTo: { name: 'Café Ümlaut & Søn', contact: 'Zoë Martínez', email: 'accounts@cafe.example', address: '4 Market Square\nOgden, UT 84401' },
  issueDate: '2026-11-19',
  dueDate: '2026-12-19',
  lines: Array.from({ length: lines }, (_, index) => ({
    id: String(index),
    description: index === 1 ? 'Brand identity design: logo concepts, two rounds of revisions, final files in every format, and a one-page usage guide for staff' : `Item ${index + 1} – consulting hours`,
    quantity: index % 3 === 0 ? 1.5 : 2,
    unitPrice: 12500 + index * 100,
    taxRate: index % 2 ? 7.25 : 0,
  })),
  discount: { kind: 'percent', value: 10 },
  notes: 'Project: Spring menu launch. Please quote the invoice number with your payment.',
  status: 'sent',
  sentAt: null,
  paidAt: null,
  createdAt: '2026-11-19T00:00:00Z',
  updatedAt: '2026-11-19T00:00:00Z',
})

beforeAll(() => {
  // In tests, serve the font files from public/ instead of over the network.
  vi.stubGlobal('fetch', async (path: string) => {
    const bytes = readFileSync(join(process.cwd(), 'public', path.replace(/^\//, '')))
    return { arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) }
  })
})

describe('PDF', () => {
  it('builds a one-page invoice', async () => {
    const bytes = await buildInvoicePdf(invoice(4), profile)
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
    if (process.env.WRITE_PDF) writeFileSync('/tmp/invoice-short.pdf', bytes)
  })

  it('continues long invoices onto more pages', async () => {
    const bytes = await buildInvoicePdf(invoice(40), profile)
    const pages = (await PDFDocument.load(bytes)).getPageCount()
    expect(pages).toBeGreaterThan(1)
    if (process.env.WRITE_PDF) writeFileSync('/tmp/invoice-long.pdf', bytes)
  })
})
