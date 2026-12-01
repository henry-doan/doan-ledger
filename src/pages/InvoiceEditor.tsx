import { useState } from 'react'
import InvoiceDocument from '../components/InvoiceDocument'
import { EmptyState, Field, Money, MoneyInput, StatusBadge, navigate } from '../components/ui'
import { download } from '../lib/backup'
import { addDays, displayStatus, lineAmount, newId, today, totals } from '../lib/invoice'
import { buildInvoicePdf, pdfFileName } from '../lib/pdf'
import { deleteInvoice, duplicateInvoice, saveCustomer, blankCustomer, updateInvoice, useStore } from '../lib/store'
import type { Discount, Invoice, LineItem } from '../lib/types'

const TERMS: [string, number][] = [
  ['On receipt', 0],
  ['15 days', 15],
  ['30 days', 30],
  ['60 days', 60],
]

/** Edit an invoice on the left, see it exactly as it will print on the right. Changes save as you type. */
const InvoiceEditor = ({ id }: { id: string }) => {
  const { invoices, customers, items, profile } = useStore()
  const invoice = invoices.find((item) => item.id === id)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [view, setView] = useState<'edit' | 'preview'>('edit')

  if (!invoice) {
    return (
      <div className="page">
        <EmptyState title="Invoice not found">
          <a href="#/invoices">Back to invoices</a>
        </EmptyState>
      </div>
    )
  }

  const update = (change: Partial<Invoice>) => updateInvoice(invoice.id, change)
  const updateLine = (lineId: string, change: Partial<LineItem>) => update({ lines: invoice.lines.map((line) => (line.id === lineId ? { ...line, ...change } : line)) })
  const status = displayStatus(invoice)
  const sum = totals(invoice)
  const money = (cents: number) => <Money cents={cents} currency={profile.currency} locale={profile.locale} />
  const locked = invoice.status === 'paid' || invoice.status === 'void'

  const pickCustomer = (customerId: string) => {
    if (customerId === '__new') {
      update({ customerId: null, billTo: { name: '', contact: '', email: '', address: '' } })
      return
    }
    const customer = customers.find((item) => item.id === customerId)
    if (customer) update({ customerId: customer.id, billTo: { name: customer.name, contact: customer.contact, email: customer.email, address: customer.address } })
  }

  const saveAsCustomer = () => {
    const customer = { ...blankCustomer(), name: invoice.billTo.name, contact: invoice.billTo.contact, email: invoice.billTo.email, address: invoice.billTo.address }
    saveCustomer(customer)
    update({ customerId: customer.id })
    setMessage(`${customer.name} saved to customers.`)
  }

  const addLine = (from?: string) => {
    const item = items.find((entry) => entry.id === from)
    const line: LineItem = item
      ? { id: newId(), description: item.description ? `${item.name}\n${item.description}` : item.name, quantity: 1, unitPrice: item.unitPrice, taxRate: item.taxRate ?? profile.defaultTaxRate }
      : { id: newId(), description: '', quantity: 1, unitPrice: 0, taxRate: profile.defaultTaxRate }
    // Replace a single blank starter line rather than leaving it empty above.
    const blank = invoice.lines.length === 1 && !invoice.lines[0]?.description && !invoice.lines[0]?.unitPrice
    update({ lines: blank ? [line] : [...invoice.lines, line] })
  }

  const moveLine = (index: number, direction: -1 | 1) => {
    const lines = [...invoice.lines]
    const target = index + direction
    if (target < 0 || target >= lines.length) return
    ;[lines[index], lines[target]] = [lines[target] as LineItem, lines[index] as LineItem]
    update({ lines })
  }

  const downloadPdf = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const bytes = await buildInvoicePdf(invoice, profile)
      download(pdfFileName(invoice), new Uint8Array(bytes), 'application/pdf')
    } catch (error) {
      setMessage(`Couldn’t make the PDF: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setBusy(false)
    }
  }

  const markPaid = () => {
    const answer = window.prompt('Date paid (YYYY-MM-DD)', today())
    if (!answer) return
    if (!/^\d{4}-\d{2}-\d{2}$/.test(answer)) {
      setMessage('Please enter the date as YYYY-MM-DD, for example 2026-11-19.')
      return
    }
    update({ status: 'paid', paidAt: `${answer}T12:00:00.000Z`, sentAt: invoice.sentAt ?? new Date().toISOString() })
  }

  const discountKind = invoice.discount.kind
  const setDiscount = (discount: Discount) => update({ discount })

  return (
    <div className="page editor">
      <header className="page-header">
        <div>
          <a href="#/invoices" className="back">
            ← Invoices
          </a>
          <h1>
            {invoice.number} <StatusBadge status={status} />
          </h1>
        </div>
        <div className="actions">
          <button type="button" className="primary" onClick={() => void downloadPdf()} disabled={busy}>
            {busy ? 'Making PDF…' : 'Download PDF'}
          </button>
          <button type="button" onClick={() => window.print()}>
            Print
          </button>
          {invoice.status === 'draft' && (
            <button type="button" onClick={() => update({ status: 'sent', sentAt: new Date().toISOString() })}>
              Mark as sent
            </button>
          )}
          {invoice.status === 'sent' && (
            <button type="button" onClick={markPaid}>
              Mark as paid
            </button>
          )}
          {invoice.status === 'paid' && (
            <button type="button" onClick={() => update({ status: 'sent', paidAt: null })}>
              Mark as unpaid
            </button>
          )}
          <details className="more">
            <summary>More</summary>
            <div className="menu">
              <button type="button" onClick={() => navigate(`/invoices/${duplicateInvoice(invoice.id)?.id ?? ''}`)}>
                Duplicate
              </button>
              {invoice.status !== 'void' ? (
                <button type="button" onClick={() => window.confirm(`Void ${invoice.number}? It stays on record but no longer counts as owed.`) && update({ status: 'void' })}>
                  Void
                </button>
              ) : (
                <button type="button" onClick={() => update({ status: invoice.sentAt ? 'sent' : 'draft' })}>
                  Restore
                </button>
              )}
              <button
                type="button"
                className="danger"
                onClick={() => {
                  if (!window.confirm(`Delete ${invoice.number} permanently? Voiding keeps a record; deleting doesn’t.`)) return
                  deleteInvoice(invoice.id)
                  navigate('/invoices')
                }}
              >
                Delete
              </button>
            </div>
          </details>
        </div>
      </header>

      {message && (
        <p className="message" role="status">
          {message}
        </p>
      )}
      {locked && <p className="callout">This invoice is {invoice.status}. You can still edit it, but changes alter its record.</p>}

      <div className="view-toggle" role="tablist" aria-label="View">
        <button type="button" role="tab" aria-selected={view === 'edit'} onClick={() => setView('edit')}>
          Edit
        </button>
        <button type="button" role="tab" aria-selected={view === 'preview'} onClick={() => setView('preview')}>
          Preview
        </button>
      </div>

      <div className={`editor-grid shows-${view}`}>
        <form className="editor-form" onSubmit={(event) => event.preventDefault()}>
          <section className="card">
            <h2>Bill to</h2>
            <div className="grid-2">
              <Field label="Customer" wide>
                {(fieldId) => (
                  <select id={fieldId} value={invoice.customerId ?? '__new'} onChange={(event) => pickCustomer(event.target.value)}>
                    <option value="__new">Someone new (type below)</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name || 'Unnamed customer'}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Name">{(fieldId) => <input id={fieldId} value={invoice.billTo.name} onChange={(event) => update({ billTo: { ...invoice.billTo, name: event.target.value } })} />}</Field>
              <Field label="Contact person">{(fieldId) => <input id={fieldId} value={invoice.billTo.contact} onChange={(event) => update({ billTo: { ...invoice.billTo, contact: event.target.value } })} />}</Field>
              <Field label="Email">{(fieldId) => <input id={fieldId} type="email" value={invoice.billTo.email} onChange={(event) => update({ billTo: { ...invoice.billTo, email: event.target.value } })} />}</Field>
              <Field label="Address">{(fieldId) => <textarea id={fieldId} rows={3} value={invoice.billTo.address} onChange={(event) => update({ billTo: { ...invoice.billTo, address: event.target.value } })} />}</Field>
            </div>
            {!invoice.customerId && invoice.billTo.name.trim() && (
              <button type="button" className="link" onClick={saveAsCustomer}>
                Save {invoice.billTo.name} as a customer
              </button>
            )}
          </section>

          <section className="card">
            <h2>Dates</h2>
            <div className="grid-2">
              <Field label="Issue date">
                {(fieldId) => <input id={fieldId} type="date" value={invoice.issueDate} onChange={(event) => event.target.value && update({ issueDate: event.target.value })} />}
              </Field>
              <Field label="Due date">{(fieldId) => <input id={fieldId} type="date" value={invoice.dueDate} onChange={(event) => event.target.value && update({ dueDate: event.target.value })} />}</Field>
            </div>
            <div className="chips" role="group" aria-label="Payment terms">
              {TERMS.map(([label, days]) => (
                <button key={label} type="button" aria-pressed={invoice.dueDate === addDays(invoice.issueDate, days)} onClick={() => update({ dueDate: addDays(invoice.issueDate, days) })}>
                  {label}
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <h2>Items</h2>
            <div className="lines">
              {invoice.lines.map((line, index) => (
                <div key={line.id} className="line">
                  <Field label="Description" wide>
                    {(fieldId) => <textarea id={fieldId} rows={Math.min(5, Math.max(1, line.description.split('\n').length))} value={line.description} onChange={(event) => updateLine(line.id, { description: event.target.value })} />}
                  </Field>
                  <Field label="Qty">
                    {(fieldId) => (
                      <input
                        id={fieldId}
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        value={line.quantity}
                        onChange={(event) => updateLine(line.id, { quantity: Math.round(Number(event.target.value) * 1000) / 1000 || 0 })}
                      />
                    )}
                  </Field>
                  <Field label="Unit price">{(fieldId) => <MoneyInput id={fieldId} value={line.unitPrice} currency={profile.currency} locale={profile.locale} onChange={(unitPrice) => updateLine(line.id, { unitPrice })} />}</Field>
                  <Field label="Tax %">
                    {(fieldId) => <input id={fieldId} type="number" min="0" max="100" step="any" inputMode="decimal" value={line.taxRate} onChange={(event) => updateLine(line.id, { taxRate: Number(event.target.value) || 0 })} />}
                  </Field>
                  <div className="line-amount">
                    <span>Amount</span>
                    <strong>{money(lineAmount(line))}</strong>
                  </div>
                  <div className="line-tools">
                    <button type="button" className="icon" aria-label="Move up" onClick={() => moveLine(index, -1)} disabled={index === 0}>
                      ↑
                    </button>
                    <button type="button" className="icon" aria-label="Move down" onClick={() => moveLine(index, 1)} disabled={index === invoice.lines.length - 1}>
                      ↓
                    </button>
                    <button type="button" className="icon" aria-label="Remove line" onClick={() => update({ lines: invoice.lines.filter((item) => item.id !== line.id) })}>
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="row">
              <button type="button" onClick={() => addLine()}>
                Add line
              </button>
              {items.length > 0 && (
                <select aria-label="Add a saved item" value="" onChange={(event) => event.target.value && addLine(event.target.value)}>
                  <option value="">Add a saved item…</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </section>

          <section className="card">
            <h2>Discount and notes</h2>
            <div className="grid-2">
              <Field label="Discount">
                {(fieldId) => (
                  <select
                    id={fieldId}
                    value={discountKind}
                    onChange={(event) => {
                      const kind = event.target.value as Discount['kind']
                      setDiscount(kind === 'none' ? { kind } : { kind, value: 0 })
                    }}
                  >
                    <option value="none">None</option>
                    <option value="percent">Percentage</option>
                    <option value="amount">Fixed amount</option>
                  </select>
                )}
              </Field>
              {invoice.discount.kind === 'percent' && (
                <Field label="Percent off">
                  {(fieldId) => <input id={fieldId} type="number" min="0" max="100" step="any" value={invoice.discount.kind === 'percent' ? invoice.discount.value : 0} onChange={(event) => setDiscount({ kind: 'percent', value: Number(event.target.value) || 0 })} />}
                </Field>
              )}
              {invoice.discount.kind === 'amount' && (
                <Field label="Amount off">
                  {(fieldId) => <MoneyInput id={fieldId} value={invoice.discount.kind === 'amount' ? invoice.discount.value : 0} currency={profile.currency} locale={profile.locale} onChange={(value) => setDiscount({ kind: 'amount', value })} />}
                </Field>
              )}
              <Field label="Notes for the customer" wide hint="For example a project name, a thank-you, or a PO number.">
                {(fieldId) => <textarea id={fieldId} rows={3} value={invoice.notes} onChange={(event) => update({ notes: event.target.value })} />}
              </Field>
            </div>
          </section>

          <section className="card totals-card" aria-label="Totals">
            <dl>
              <div>
                <dt>Subtotal</dt>
                <dd>{money(sum.subtotal)}</dd>
              </div>
              {sum.discount > 0 && (
                <div>
                  <dt>Discount</dt>
                  <dd>−{money(sum.discount)}</dd>
                </div>
              )}
              <div>
                <dt>Tax</dt>
                <dd>{money(sum.tax)}</dd>
              </div>
              <div className="grand">
                <dt>Total</dt>
                <dd>{money(sum.total)}</dd>
              </div>
            </dl>
          </section>
        </form>

        <div className="preview">
          <InvoiceDocument invoice={invoice} profile={profile} />
        </div>
      </div>
    </div>
  )
}

export default InvoiceEditor
