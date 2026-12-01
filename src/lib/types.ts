/**
 * The invoice maker's data. Money is always stored as whole minor units
 * (cents for dollars, pence for pounds) so totals never drift by a penny.
 * Tax rates are percentages (e.g. 8.25 means 8.25%).
 */

export type Cents = number

export interface BusinessProfile {
  name: string
  /** A data URL, so the logo travels with backups and PDFs. */
  logo: string | null
  address: string
  email: string
  phone: string
  website: string
  /** VAT, GST, EIN or similar, shown on invoices if filled in. */
  taxId: string
  /** ISO 4217 code, e.g. USD, EUR, GBP. */
  currency: string
  /** BCP 47 locale for number and date formatting, e.g. en-US. */
  locale: string
  /** Default tax rate for new lines, in percent. */
  defaultTaxRate: number
  /** Days from issue to due date. */
  paymentTermsDays: number
  invoicePrefix: string
  nextInvoiceNumber: number
  /** How payment can be made: bank details, payment link, etc. */
  paymentInstructions: string
  /** Printed at the bottom of every invoice. */
  footer: string
  /** CSS colour for invoice headings and accents. */
  brandColor: string
}

export interface Customer {
  id: string
  name: string
  contact: string
  email: string
  phone: string
  address: string
  notes: string
  createdAt: string
}

export interface CatalogItem {
  id: string
  name: string
  description: string
  unitPrice: Cents
  /** Tax rate in percent; null means "use the business default". */
  taxRate: number | null
  unit: string
}

export interface LineItem {
  id: string
  description: string
  /** Up to three decimal places (e.g. 1.5 hours). */
  quantity: number
  unitPrice: Cents
  /** Percent. */
  taxRate: number
}

export type Discount = { kind: 'none' } | { kind: 'percent'; value: number } | { kind: 'amount'; value: Cents }

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'void'

export interface Invoice {
  id: string
  number: string
  customerId: string | null
  /** A copy of the customer's details at the time of invoicing, so later edits to the customer don't change old invoices. */
  billTo: { name: string; contact: string; email: string; address: string }
  issueDate: string
  dueDate: string
  lines: LineItem[]
  discount: Discount
  notes: string
  status: InvoiceStatus
  sentAt: string | null
  paidAt: string | null
  createdAt: string
  updatedAt: string
}

/** What a list or report shows: stored status plus "overdue", which is worked out from the due date. */
export type DisplayStatus = InvoiceStatus | 'overdue'
