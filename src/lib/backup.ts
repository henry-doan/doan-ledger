import { totals } from './invoice'
import { currencyDigits, toMajor } from './money'
import { getState, replaceEverything } from './store'
import type { BusinessProfile, CatalogItem, Customer, Invoice } from './types'

/** Saving files, backups and spreadsheet exports. */

export const download = (filename: string, content: BlobPart, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

interface Backup {
  app: 'doan-ledger'
  version: 1
  exportedAt: string
  profile: BusinessProfile
  customers: Customer[]
  items: CatalogItem[]
  invoices: Invoice[]
}

export const exportBackup = () => {
  const { profile, customers, items, invoices } = getState()
  const backup: Backup = { app: 'doan-ledger', version: 1, exportedAt: new Date().toISOString(), profile, customers, items, invoices }
  download(`doan-ledger-backup-${backup.exportedAt.slice(0, 10)}.json`, JSON.stringify(backup, null, 2), 'application/json')
}

/** Restore from a backup file, replacing everything. Throws a readable error for files that aren't backups. */
export const importBackup = async (file: File) => {
  let data: Partial<Omit<Backup, 'app'>> & { app?: string }
  try {
    data = JSON.parse(await file.text()) as Partial<Omit<Backup, 'app'>> & { app?: string }
  } catch {
    throw new Error('That file isn’t a backup (it isn’t valid JSON).')
  }
  // Backups made before the app was renamed say "invoice-maker"; they restore the same way.
  if (!['doan-ledger', 'invoice-maker'].includes(data.app ?? '') || !data.profile || !Array.isArray(data.invoices) || !Array.isArray(data.customers) || !Array.isArray(data.items)) {
    throw new Error('That file isn’t a Doan Ledger backup.')
  }
  await replaceEverything({ profile: data.profile, customers: data.customers, items: data.items, invoices: data.invoices })
}

const csvCell = (value: string | number) => {
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Every invoice as a spreadsheet row, for accountants and tax time. */
export const exportInvoicesCsv = () => {
  const { invoices, profile } = getState()
  const header = ['Number', 'Customer', 'Issue date', 'Due date', 'Status', 'Paid date', 'Subtotal', 'Discount', 'Tax', 'Total', 'Currency']
  const rows = invoices.map((invoice) => {
    const sum = totals(invoice)
    const money = (cents: number) => toMajor(cents, profile.currency).toFixed(currencyDigits(profile.currency))
    return [invoice.number, invoice.billTo.name, invoice.issueDate, invoice.dueDate, invoice.status, invoice.paidAt?.slice(0, 10) ?? '', money(sum.subtotal), money(sum.discount), money(sum.tax), money(sum.total), profile.currency]
  })
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')
  download(`doan-ledger-invoices-${new Date().toISOString().slice(0, 10)}.csv`, `\ufeff${csv}`, 'text/csv')
}
