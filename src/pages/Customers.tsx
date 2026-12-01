import { useState } from 'react'
import { EmptyState, Field, Money, navigate } from '../components/ui'
import { displayStatus, totals } from '../lib/invoice'
import { blankCustomer, createInvoice, deleteCustomer, saveCustomer, useStore } from '../lib/store'
import type { Customer } from '../lib/types'

/** Customers, with what each one owes, and a form to add or edit them. */
const Customers = () => {
  const { customers, invoices, profile } = useStore()
  const [editing, setEditing] = useState<Customer | null>(null)
  const [query, setQuery] = useState('')

  const owed = (customerId: string) =>
    invoices.filter((invoice) => invoice.customerId === customerId && ['sent', 'overdue'].includes(displayStatus(invoice))).reduce((sum, invoice) => sum + totals(invoice).total, 0)
  const count = (customerId: string) => invoices.filter((invoice) => invoice.customerId === customerId).length
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = customers.filter((customer) => words.every((word) => `${customer.name} ${customer.contact} ${customer.email}`.toLowerCase().includes(word)))

  const save = () => {
    if (!editing) return
    saveCustomer({ ...editing, name: editing.name.trim() || 'Unnamed customer' })
    setEditing(null)
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Customers</h1>
        <button type="button" className="primary" onClick={() => setEditing(blankCustomer())}>
          New customer
        </button>
      </header>

      {editing && (
        <section className="card form-card" aria-label={editing.name ? `Edit ${editing.name}` : 'New customer'}>
          <h2>{customers.some((item) => item.id === editing.id) ? 'Edit customer' : 'New customer'}</h2>
          <div className="grid-2">
            <Field label="Name">{(id) => <input id={id} autoFocus value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />}</Field>
            <Field label="Contact person">{(id) => <input id={id} value={editing.contact} onChange={(event) => setEditing({ ...editing, contact: event.target.value })} />}</Field>
            <Field label="Email">{(id) => <input id={id} type="email" value={editing.email} onChange={(event) => setEditing({ ...editing, email: event.target.value })} />}</Field>
            <Field label="Phone">{(id) => <input id={id} type="tel" value={editing.phone} onChange={(event) => setEditing({ ...editing, phone: event.target.value })} />}</Field>
            <Field label="Address">{(id) => <textarea id={id} rows={3} value={editing.address} onChange={(event) => setEditing({ ...editing, address: event.target.value })} />}</Field>
            <Field label="Private notes" hint="Only you see these.">
              {(id) => <textarea id={id} rows={3} value={editing.notes} onChange={(event) => setEditing({ ...editing, notes: event.target.value })} />}
            </Field>
          </div>
          <div className="row">
            <button type="button" className="primary" onClick={save}>
              Save
            </button>
            <button type="button" onClick={() => setEditing(null)}>
              Cancel
            </button>
            {customers.some((item) => item.id === editing.id) && (
              <button
                type="button"
                className="danger push-right"
                onClick={() => {
                  if (!window.confirm(`Delete ${editing.name}? Their invoices are kept.`)) return
                  deleteCustomer(editing.id)
                  setEditing(null)
                }}
              >
                Delete
              </button>
            )}
          </div>
        </section>
      )}

      {customers.length === 0 && !editing ? (
        <EmptyState title="No customers yet">
          <p>Add customers here, or save them straight from an invoice.</p>
        </EmptyState>
      ) : (
        <>
          {customers.length > 6 && (
            <div className="toolbar">
              <input type="search" placeholder="Search customers" aria-label="Search customers" value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
          )}
          <div className="table-wrap">
            <table className="list">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th className="number">Invoices</th>
                  <th className="number">Owed</th>
                  <th>
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((customer) => (
                  <tr key={customer.id} onClick={() => setEditing(customer)}>
                    <td>
                      <strong>{customer.name}</strong>
                      {customer.contact && <span className="muted"> · {customer.contact}</span>}
                    </td>
                    <td>{customer.email}</td>
                    <td className="number">{count(customer.id)}</td>
                    <td className="number">
                      <Money cents={owed(customer.id)} currency={profile.currency} locale={profile.locale} />
                    </td>
                    <td className="number">
                      <button
                        type="button"
                        className="small"
                        onClick={(event) => {
                          event.stopPropagation()
                          navigate(`/invoices/${createInvoice(customer.id).id}`)
                        }}
                      >
                        New invoice
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

export default Customers
