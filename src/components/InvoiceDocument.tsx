import { formatDate, formatPercent, formatQuantity, paperFor } from '../lib/format'
import { lineAmount, totals } from '../lib/invoice'
import { formatMoney } from '../lib/money'
import type { BusinessProfile, Invoice } from '../lib/types'

/**
 * The invoice as it will look on paper: the same layout as the PDF, used
 * for the live preview and for printing.
 */
const InvoiceDocument = ({ invoice, profile }: { invoice: Invoice; profile: BusinessProfile }) => {
  const money = (cents: number) => formatMoney(cents, profile.currency, profile.locale)
  const date = (value: string) => formatDate(value, profile.locale)
  const sum = totals(invoice)
  const hasTax = invoice.lines.some((line) => line.taxRate > 0)
  const details = [...profile.address.split('\n'), profile.email, profile.phone, profile.website, profile.taxId && `Tax ID: ${profile.taxId}`].filter(Boolean)
  const billTo = [invoice.billTo.contact, ...invoice.billTo.address.split('\n'), invoice.billTo.email].filter(Boolean)
  const totalRows: [string, string][] = [
    ['Subtotal', money(sum.subtotal)],
    ...(sum.discount > 0 ? [[invoice.discount.kind === 'percent' ? `Discount (${formatPercent(invoice.discount.value, profile.locale)})` : 'Discount', `−${money(sum.discount)}`] as [string, string]] : []),
    ...sum.taxes.map((tax): [string, string] => [`Tax ${formatPercent(tax.rate, profile.locale)} on ${money(tax.base)}`, money(tax.tax)]),
  ]

  return (
    <article className={`paper is-${paperFor(profile.locale)}`} style={{ '--brand': profile.brandColor } as React.CSSProperties} aria-label={`Invoice ${invoice.number} preview`}>
      <header className="paper-header">
        <div>
          {profile.logo && <img className="paper-logo" src={profile.logo} alt="" />}
          {profile.name ? <p className="paper-business">{profile.name}</p> : <p className="paper-business is-placeholder">Your business name</p>}
          {details.map((line) => (
            <p key={line} className="paper-muted">
              {line}
            </p>
          ))}
        </div>
        <div className="paper-title">
          <h2>INVOICE</h2>
          <dl>
            <dt>Invoice number</dt>
            <dd>{invoice.number}</dd>
            <dt>Issue date</dt>
            <dd>{date(invoice.issueDate)}</dd>
            <dt>Due date</dt>
            <dd>{date(invoice.dueDate)}</dd>
          </dl>
          {invoice.status === 'paid' && (
            <p className="paper-stamp">
              PAID{invoice.paidAt && <small>on {date(invoice.paidAt.slice(0, 10))}</small>}
            </p>
          )}
          {invoice.status === 'void' && <p className="paper-stamp is-void">VOID</p>}
        </div>
      </header>

      <section className="paper-billto">
        <h3>Bill to</h3>
        {invoice.billTo.name ? <p className="paper-strong">{invoice.billTo.name}</p> : <p className="paper-strong is-placeholder">Customer name</p>}
        {billTo.map((line) => (
          <p key={line} className="paper-muted">
            {line}
          </p>
        ))}
      </section>

      <table className="paper-lines">
        <thead>
          <tr>
            <th>Description</th>
            <th>Qty</th>
            <th>Unit price</th>
            {hasTax && <th>Tax</th>}
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line) => (
            <tr key={line.id}>
              <td>{line.description || '—'}</td>
              <td>{formatQuantity(line.quantity, profile.locale)}</td>
              <td>{money(line.unitPrice)}</td>
              {hasTax && <td className="paper-muted">{line.taxRate ? formatPercent(line.taxRate, profile.locale) : '—'}</td>}
              <td className="paper-strong">{money(lineAmount(line))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="paper-totals">
        {totalRows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        <div className="paper-grand-total">
          <dt>{invoice.status === 'paid' ? 'Total paid' : 'Total due'}</dt>
          <dd>{money(sum.total)}</dd>
        </div>
      </dl>

      {invoice.notes.trim() && (
        <section className="paper-block">
          <h3>Notes</h3>
          <p>{invoice.notes}</p>
        </section>
      )}
      {invoice.status !== 'paid' && invoice.status !== 'void' && profile.paymentInstructions.trim() && (
        <section className="paper-block">
          <h3>How to pay</h3>
          <p>{profile.paymentInstructions}</p>
        </section>
      )}
      {profile.footer && <footer className="paper-footer">{profile.footer}</footer>}
    </article>
  )
}

export default InvoiceDocument
