import { useState } from 'react'
import { EmptyState, Money, StatusBadge, navigate } from '../components/ui'
import { formatDate } from '../lib/format'
import { daysOverdue, displayStatus, today, totals } from '../lib/invoice'
import { createInvoice, useStore } from '../lib/store'
import type { DisplayStatus } from '../lib/types'

const FILTERS: ['all' | DisplayStatus, string][] = [
  ['all', 'All'],
  ['draft', 'Drafts'],
  ['sent', 'Sent'],
  ['overdue', 'Overdue'],
  ['paid', 'Paid'],
  ['void', 'Void'],
]

/** Every invoice, with money owed and paid at a glance. */
const InvoiceList = () => {
  const { invoices, profile } = useStore()
  const [filter, setFilter] = useState<'all' | DisplayStatus>('all')
  const [query, setQuery] = useState('')
  const now = today()
  const month = now.slice(0, 7)

  const rows = invoices.map((invoice) => ({ invoice, status: displayStatus(invoice, now), total: totals(invoice).total }))
  const outstanding = rows.filter((row) => row.status === 'sent' || row.status === 'overdue')
  const overdue = rows.filter((row) => row.status === 'overdue')
  const paidThisMonth = rows.filter((row) => row.status === 'paid' && row.invoice.paidAt?.startsWith(month))
  const sum = (items: typeof rows) => items.reduce((total, row) => total + row.total, 0)
  const money = (cents: number) => <Money cents={cents} currency={profile.currency} locale={profile.locale} />

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = rows.filter((row) => (filter === 'all' || row.status === filter) && words.every((word) => `${row.invoice.number} ${row.invoice.billTo.name} ${row.invoice.billTo.email}`.toLowerCase().includes(word)))

  const startNew = () => navigate(`/invoices/${createInvoice().id}`)

  return (
    <div className="page">
      <header className="page-header">
        <h1>Invoices</h1>
        <button type="button" className="primary" onClick={startNew}>
          New invoice
        </button>
      </header>

      {!profile.name && (
        <aside className="callout">
          <strong>Welcome!</strong> Add your business name, logo and payment details in <a href="#/settings">Settings</a> so they appear on your invoices.
        </aside>
      )}

      <section className="summary" aria-label="Summary">
        <div>
          <p>Outstanding</p>
          <strong>{money(sum(outstanding))}</strong>
          <span>
            {outstanding.length} invoice{outstanding.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className={overdue.length ? 'is-alert' : ''}>
          <p>Overdue</p>
          <strong>{money(sum(overdue))}</strong>
          <span>
            {overdue.length} invoice{overdue.length === 1 ? '' : 's'}
          </span>
        </div>
        <div>
          <p>Paid this month</p>
          <strong>{money(sum(paidThisMonth))}</strong>
          <span>
            {paidThisMonth.length} invoice{paidThisMonth.length === 1 ? '' : 's'}
          </span>
        </div>
      </section>

      {invoices.length === 0 ? (
        <EmptyState title="No invoices yet">
          <p>Create your first invoice; it saves as you type.</p>
          <button type="button" className="primary" onClick={startNew}>
            New invoice
          </button>
        </EmptyState>
      ) : (
        <>
          <div className="toolbar">
            <div className="chips" role="group" aria-label="Filter by status">
              {FILTERS.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
                  {label}
                </button>
              ))}
            </div>
            <input type="search" placeholder="Search number or customer" aria-label="Search invoices" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <div className="table-wrap">
            <table className="list">
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Customer</th>
                  <th>Issued</th>
                  <th>Due</th>
                  <th className="number">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(({ invoice, status, total }) => (
                  <tr key={invoice.id} onClick={() => navigate(`/invoices/${invoice.id}`)}>
                    <td>
                      <a href={`#/invoices/${invoice.id}`} onClick={(event) => event.stopPropagation()}>
                        {invoice.number}
                      </a>
                    </td>
                    <td>{invoice.billTo.name || <span className="muted">No customer</span>}</td>
                    <td>{formatDate(invoice.issueDate, profile.locale)}</td>
                    <td>
                      {formatDate(invoice.dueDate, profile.locale)}
                      {status === 'overdue' && <span className="overdue-days"> · {daysOverdue(invoice, now)} days late</span>}
                    </td>
                    <td className="number">{money(total)}</td>
                    <td>
                      <StatusBadge status={status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length === 0 && <p className="muted no-results">No invoices match.</p>}
          </div>
        </>
      )}
    </div>
  )
}

export default InvoiceList
