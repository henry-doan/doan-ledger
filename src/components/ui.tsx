import { useId, useState, type ReactNode } from 'react'
import { formatMoney, parseMoney, toMajor } from '../lib/money'
import type { DisplayStatus } from '../lib/types'

/** Small shared form and display pieces. */

export const Field = ({ label, hint, children, wide = false }: { label: string; hint?: string; children: (id: string) => ReactNode; wide?: boolean }) => {
  const id = useId()
  return (
    <div className={`field ${wide ? 'is-wide' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <p className="hint">{hint}</p>}
    </div>
  )
}

/**
 * A money input that accepts what people naturally type ("1,250", "$12.50",
 * "12,50") and shows the amount neatly formatted when you leave the field.
 */
export const MoneyInput = ({ id, value, currency, locale, onChange, label }: { id?: string; value: number; currency: string; locale: string; onChange: (cents: number) => void; label?: string }) => {
  const [text, setText] = useState<string | null>(null)
  const shown = text ?? new Intl.NumberFormat(locale || undefined, { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(toMajor(value, currency))
  const commit = () => {
    if (text === null) return
    const parsed = parseMoney(text, currency)
    if (parsed !== null) onChange(parsed)
    setText(null)
  }
  return (
    <input
      id={id}
      className="money"
      inputMode="decimal"
      aria-label={label}
      value={shown}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
    />
  )
}

const STATUS_LABELS: Record<DisplayStatus, string> = { draft: 'Draft', sent: 'Sent', overdue: 'Overdue', paid: 'Paid', void: 'Void' }

export const StatusBadge = ({ status }: { status: DisplayStatus }) => <span className={`badge is-${status}`}>{STATUS_LABELS[status]}</span>

export const Money = ({ cents, currency, locale }: { cents: number; currency: string; locale: string }) => <>{formatMoney(cents, currency, locale)}</>

export const EmptyState = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="empty">
    <h2>{title}</h2>
    {children}
  </div>
)

export const navigate = (path: string) => {
  window.location.hash = path
}
