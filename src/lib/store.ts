import { useSyncExternalStore } from 'react'
import { getAll, moveDataFromOldName, put, remove, replaceAll } from './db'
import { addDays, formatInvoiceNumber, newId, today } from './invoice'
import type { BusinessProfile, CatalogItem, Customer, Invoice } from './types'

/**
 * The app's data, held in memory for instant updates and written through
 * to IndexedDB on every change. Components read it with `useStore`.
 */

export interface AppState {
  ready: boolean
  /** Set when something couldn't be saved. */
  error: string | null
  profile: BusinessProfile
  customers: Customer[]
  items: CatalogItem[]
  invoices: Invoice[]
}

const guessCurrency = (locale: string) => {
  const region = locale.split('-')[1]?.toUpperCase()
  const byRegion: Record<string, string> = { US: 'USD', CA: 'CAD', GB: 'GBP', AU: 'AUD', NZ: 'NZD', IE: 'EUR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', MX: 'MXN', IN: 'INR', JP: 'JPY', ZA: 'ZAR', SG: 'SGD', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', BR: 'BRL' }
  return (region && byRegion[region]) || 'USD'
}

const defaultProfile = (): BusinessProfile => {
  const locale = typeof navigator !== 'undefined' ? navigator.language : 'en-US'
  return {
    name: '',
    logo: null,
    address: '',
    email: '',
    phone: '',
    website: '',
    taxId: '',
    currency: guessCurrency(locale),
    locale,
    defaultTaxRate: 0,
    paymentTermsDays: 30,
    invoicePrefix: 'INV-',
    nextInvoiceNumber: 1,
    paymentInstructions: '',
    footer: 'Thank you for your business.',
    brandColor: '#2563eb',
  }
}

let state: AppState = { ready: false, error: null, profile: defaultProfile(), customers: [], items: [], invoices: [] }
const listeners = new Set<() => void>()

const set = (change: Partial<AppState>) => {
  state = { ...state, ...change }
  listeners.forEach((listener) => listener())
}

const save = (work: Promise<unknown>) => {
  work.catch((reason: unknown) => set({ error: `Couldn’t save: ${reason instanceof Error ? reason.message : String(reason)}` }))
}

const byNewest = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt)

const readAll = () =>
  Promise.all([getAll<BusinessProfile & { id: string }>('profile'), getAll<Customer>('customers'), getAll<CatalogItem>('items'), getAll<Invoice>('invoices')])

export const load = async () => {
  try {
    let [profiles, customers, items, invoices] = await readAll()
    // First run under the new name: bring over anything saved as "Invoice Maker".
    if (!profiles.length && !invoices.length && !customers.length && !items.length && (await moveDataFromOldName())) {
      ;[profiles, customers, items, invoices] = await readAll()
    }
    const stored = profiles[0]
    const profile = stored ? { ...defaultProfile(), ...stored } : defaultProfile()
    set({ ready: true, profile, customers: customers.sort((a, b) => a.name.localeCompare(b.name)), items: items.sort((a, b) => a.name.localeCompare(b.name)), invoices: invoices.sort(byNewest) })
  } catch (reason) {
    set({ ready: true, error: `Couldn’t open your saved data: ${reason instanceof Error ? reason.message : String(reason)}. Private browsing windows may block saving.` })
  }
}

export const useStore = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => state,
  )

export const getState = () => state

const now = () => new Date().toISOString()

// ---- Profile ---------------------------------------------------------------
export const saveProfile = (change: Partial<BusinessProfile>) => {
  const profile = { ...state.profile, ...change }
  set({ profile })
  save(put('profile', { ...profile, id: 'profile' }))
}

// ---- Customers -------------------------------------------------------------
export const blankCustomer = (): Customer => ({ id: newId(), name: '', contact: '', email: '', phone: '', address: '', notes: '', createdAt: now() })

export const saveCustomer = (customer: Customer) => {
  const others = state.customers.filter((item) => item.id !== customer.id)
  set({ customers: [...others, customer].sort((a, b) => a.name.localeCompare(b.name)) })
  save(put('customers', customer))
}

export const deleteCustomer = (id: string) => {
  set({ customers: state.customers.filter((item) => item.id !== id) })
  save(remove('customers', id))
}

// ---- Catalog items ---------------------------------------------------------
export const blankItem = (): CatalogItem => ({ id: newId(), name: '', description: '', unitPrice: 0, taxRate: null, unit: '' })

export const saveItem = (item: CatalogItem) => {
  const others = state.items.filter((existing) => existing.id !== item.id)
  set({ items: [...others, item].sort((a, b) => a.name.localeCompare(b.name)) })
  save(put('items', item))
}

export const deleteItem = (id: string) => {
  set({ items: state.items.filter((item) => item.id !== id) })
  save(remove('items', id))
}

// ---- Invoices --------------------------------------------------------------
const storeInvoice = (invoice: Invoice) => {
  const others = state.invoices.filter((item) => item.id !== invoice.id)
  set({ invoices: [invoice, ...others].sort(byNewest) })
  save(put('invoices', invoice))
}

/** A new draft with the next number, today's date and the usual payment terms. */
export const createInvoice = (customerId: string | null = null) => {
  const { profile } = state
  const issueDate = today()
  const customer = state.customers.find((item) => item.id === customerId)
  const invoice: Invoice = {
    id: newId(),
    number: formatInvoiceNumber(profile),
    customerId: customer?.id ?? null,
    billTo: { name: customer?.name ?? '', contact: customer?.contact ?? '', email: customer?.email ?? '', address: customer?.address ?? '' },
    issueDate,
    dueDate: addDays(issueDate, profile.paymentTermsDays),
    lines: [{ id: newId(), description: '', quantity: 1, unitPrice: 0, taxRate: profile.defaultTaxRate }],
    discount: { kind: 'none' },
    notes: '',
    status: 'draft',
    sentAt: null,
    paidAt: null,
    createdAt: now(),
    updatedAt: now(),
  }
  saveProfile({ nextInvoiceNumber: profile.nextInvoiceNumber + 1 })
  storeInvoice(invoice)
  return invoice
}

export const updateInvoice = (id: string, change: Partial<Invoice>) => {
  const invoice = state.invoices.find((item) => item.id === id)
  if (invoice) storeInvoice({ ...invoice, ...change, updatedAt: now() })
}

/** A fresh draft copying another invoice's customer and lines. */
export const duplicateInvoice = (id: string) => {
  const source = state.invoices.find((item) => item.id === id)
  if (!source) return null
  const copy = createInvoice(source.customerId)
  updateInvoice(copy.id, { billTo: { ...source.billTo }, lines: source.lines.map((line) => ({ ...line, id: newId() })), discount: source.discount, notes: source.notes })
  return copy
}

export const deleteInvoice = (id: string) => {
  set({ invoices: state.invoices.filter((item) => item.id !== id) })
  save(remove('invoices', id))
}

// ---- Backup ----------------------------------------------------------------
export const replaceEverything = async (data: Pick<AppState, 'profile' | 'customers' | 'items' | 'invoices'>) => {
  await Promise.all([
    replaceAll('profile', [{ ...data.profile, id: 'profile' }]),
    replaceAll('customers', data.customers),
    replaceAll('items', data.items),
    replaceAll('invoices', data.invoices),
  ])
  await load()
}

export const clearError = () => set({ error: null })
