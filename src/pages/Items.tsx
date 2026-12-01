import { useState } from 'react'
import { EmptyState, Field, Money, MoneyInput } from '../components/ui'
import { formatPercent } from '../lib/format'
import { blankItem, deleteItem, saveItem, useStore } from '../lib/store'
import type { CatalogItem } from '../lib/types'

/** Products and services you bill often, to add to invoices in one click. */
const Items = () => {
  const { items, profile } = useStore()
  const [editing, setEditing] = useState<CatalogItem | null>(null)

  const save = () => {
    if (!editing) return
    saveItem({ ...editing, name: editing.name.trim() || 'Unnamed item' })
    setEditing(null)
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Saved items</h1>
        <button type="button" className="primary" onClick={() => setEditing(blankItem())}>
          New item
        </button>
      </header>

      {editing && (
        <section className="card form-card" aria-label="Item">
          <h2>{items.some((item) => item.id === editing.id) ? 'Edit item' : 'New item'}</h2>
          <div className="grid-2">
            <Field label="Name">{(id) => <input id={id} autoFocus value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />}</Field>
            <Field label="Unit" hint="Optional, e.g. hour, day, each.">
              {(id) => <input id={id} value={editing.unit} onChange={(event) => setEditing({ ...editing, unit: event.target.value })} />}
            </Field>
            <Field label="Price">{(id) => <MoneyInput id={id} value={editing.unitPrice} currency={profile.currency} locale={profile.locale} onChange={(unitPrice) => setEditing({ ...editing, unitPrice })} />}</Field>
            <Field label="Tax %" hint={`Leave empty to use your default (${formatPercent(profile.defaultTaxRate, profile.locale)}).`}>
              {(id) => (
                <input
                  id={id}
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  value={editing.taxRate ?? ''}
                  onChange={(event) => setEditing({ ...editing, taxRate: event.target.value === '' ? null : Number(event.target.value) })}
                />
              )}
            </Field>
            <Field label="Description" wide hint="Added under the name on the invoice.">
              {(id) => <textarea id={id} rows={2} value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} />}
            </Field>
          </div>
          <div className="row">
            <button type="button" className="primary" onClick={save}>
              Save
            </button>
            <button type="button" onClick={() => setEditing(null)}>
              Cancel
            </button>
            {items.some((item) => item.id === editing.id) && (
              <button
                type="button"
                className="danger push-right"
                onClick={() => {
                  if (!window.confirm(`Delete ${editing.name}? Invoices that use it aren’t changed.`)) return
                  deleteItem(editing.id)
                  setEditing(null)
                }}
              >
                Delete
              </button>
            )}
          </div>
        </section>
      )}

      {items.length === 0 && !editing ? (
        <EmptyState title="No saved items yet">
          <p>Save the products and services you bill often, then add them to any invoice in one click.</p>
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="list">
            <thead>
              <tr>
                <th>Name</th>
                <th className="number">Price</th>
                <th className="number">Tax</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} onClick={() => setEditing(item)}>
                  <td>
                    <strong>{item.name}</strong>
                    {item.description && <span className="muted"> · {item.description}</span>}
                  </td>
                  <td className="number">
                    <Money cents={item.unitPrice} currency={profile.currency} locale={profile.locale} />
                    {item.unit && <span className="muted"> / {item.unit}</span>}
                  </td>
                  <td className="number">{item.taxRate === null ? <span className="muted">Default</span> : formatPercent(item.taxRate, profile.locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default Items
