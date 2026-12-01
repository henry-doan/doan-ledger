import { useState } from 'react'
import ThemeSwitch from '../components/ThemeSwitch'
import { Field } from '../components/ui'
import { exportBackup, exportInvoicesCsv, importBackup } from '../lib/backup'
import { formatInvoiceNumber } from '../lib/invoice'
import { formatMoney } from '../lib/money'
import { replaceEverything, saveProfile, useStore } from '../lib/store'

const COMMON_CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'MXN', 'JPY', 'CHF', 'SEK', 'NOK', 'DKK', 'INR', 'SGD', 'ZAR', 'BRL']
const LOCALES: [string, string][] = [
  ['en-US', 'English (US)'],
  ['en-CA', 'English (Canada)'],
  ['en-GB', 'English (UK)'],
  ['en-AU', 'English (Australia)'],
  ['en-NZ', 'English (New Zealand)'],
  ['en-IE', 'English (Ireland)'],
  ['es-MX', 'Español (México)'],
  ['es-ES', 'Español (España)'],
  ['fr-CA', 'Français (Canada)'],
  ['fr-FR', 'Français (France)'],
  ['de-DE', 'Deutsch'],
  ['it-IT', 'Italiano'],
  ['nl-NL', 'Nederlands'],
  ['pt-BR', 'Português (Brasil)'],
]

const allCurrencies = () => {
  try {
    return (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('currency') ?? COMMON_CURRENCIES
  } catch {
    return COMMON_CURRENCIES
  }
}

/** Shrink an uploaded logo to at most 600 px and keep it as a PNG data URL. */
const readLogo = async (file: File) => {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, 600 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.naturalWidth * scale), height: Math.round(image.naturalHeight * scale) })
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Business details, invoice defaults, and backing up your data. */
const Settings = () => {
  const { profile, invoices } = useStore()
  const [message, setMessage] = useState<string | null>(null)
  const set = saveProfile
  const currencies = allCurrencies()
  const localeKnown = LOCALES.some(([code]) => code === profile.locale)

  return (
    <div className="page settings">
      <header className="page-header">
        <h1>Settings</h1>
      </header>
      {message && (
        <p className="message" role="status">
          {message}
        </p>
      )}

      <section className="card">
        <h2>Your business</h2>
        <div className="logo-row">
          {profile.logo ? <img className="logo-preview" src={profile.logo} alt="Your logo" /> : <div className="logo-preview is-empty">No logo</div>}
          <div className="row">
            <label className="button">
              {profile.logo ? 'Change logo' : 'Add logo'}
              <input
                type="file"
                accept="image/*"
                className="visually-hidden"
                onChange={async (event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (!file) return
                  try {
                    set({ logo: await readLogo(file) })
                  } catch {
                    setMessage('That image couldn’t be read. Try a PNG or JPEG.')
                  }
                }}
              />
            </label>
            {profile.logo && (
              <button type="button" onClick={() => set({ logo: null })}>
                Remove
              </button>
            )}
          </div>
        </div>
        <div className="grid-2">
          <Field label="Business name">{(id) => <input id={id} value={profile.name} onChange={(event) => set({ name: event.target.value })} />}</Field>
          <Field label="Email">{(id) => <input id={id} type="email" value={profile.email} onChange={(event) => set({ email: event.target.value })} />}</Field>
          <Field label="Address">{(id) => <textarea id={id} rows={3} value={profile.address} onChange={(event) => set({ address: event.target.value })} />}</Field>
          <Field label="Phone">{(id) => <input id={id} type="tel" value={profile.phone} onChange={(event) => set({ phone: event.target.value })} />}</Field>
          <Field label="Website">{(id) => <input id={id} value={profile.website} onChange={(event) => set({ website: event.target.value })} />}</Field>
          <Field label="Tax ID" hint="VAT, GST, EIN or similar. Shown on invoices when filled in.">
            {(id) => <input id={id} value={profile.taxId} onChange={(event) => set({ taxId: event.target.value })} />}
          </Field>
        </div>
      </section>

      <section className="card">
        <h2>Invoices</h2>
        <div className="grid-2">
          <Field label="Currency">
            {(id) => (
              <select id={id} value={profile.currency} onChange={(event) => set({ currency: event.target.value })}>
                {currencies.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Number and date style" hint={`Example: ${formatMoney(123456, profile.currency, profile.locale)}`}>
            {(id) => (
              <select id={id} value={profile.locale} onChange={(event) => set({ locale: event.target.value })}>
                {!localeKnown && <option value={profile.locale}>{profile.locale} (this computer)</option>}
                {LOCALES.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Number prefix" hint={`Next invoice: ${formatInvoiceNumber(profile)}`}>
            {(id) => <input id={id} value={profile.invoicePrefix} onChange={(event) => set({ invoicePrefix: event.target.value })} />}
          </Field>
          <Field label="Next number">
            {(id) => <input id={id} type="number" min="1" step="1" value={profile.nextInvoiceNumber} onChange={(event) => set({ nextInvoiceNumber: Math.max(1, Math.floor(Number(event.target.value)) || 1) })} />}
          </Field>
          <Field label="Payment terms (days)">
            {(id) => <input id={id} type="number" min="0" step="1" value={profile.paymentTermsDays} onChange={(event) => set({ paymentTermsDays: Math.max(0, Math.floor(Number(event.target.value)) || 0) })} />}
          </Field>
          <Field label="Default tax %">
            {(id) => <input id={id} type="number" min="0" max="100" step="any" value={profile.defaultTaxRate} onChange={(event) => set({ defaultTaxRate: Number(event.target.value) || 0 })} />}
          </Field>
          <Field label="Accent colour">
            {(id) => <input id={id} type="color" value={profile.brandColor} onChange={(event) => set({ brandColor: event.target.value })} />}
          </Field>
          <Field label="Footer" hint="Printed at the bottom of every page.">
            {(id) => <input id={id} value={profile.footer} onChange={(event) => set({ footer: event.target.value })} />}
          </Field>
          <Field label="How to pay" wide hint="Bank details, a payment link, or other instructions. Shown on unpaid invoices.">
            {(id) => <textarea id={id} rows={3} value={profile.paymentInstructions} onChange={(event) => set({ paymentInstructions: event.target.value })} />}
          </Field>
        </div>
      </section>

      <section className="card">
        <h2>Appearance</h2>
        <p className="muted">How Doan Ledger looks on this computer. Invoices always print on white.</p>
        <ThemeSwitch showLabels />
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p className="muted">Everything is stored in this browser on this computer, and nothing is sent anywhere. Download a backup now and then, and before clearing browser data or switching computers.</p>
        <div className="row">
          <button type="button" className="primary" onClick={exportBackup}>
            Download backup
          </button>
          <label className="button">
            Restore from backup
            <input
              type="file"
              accept="application/json,.json"
              className="visually-hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (!file || !window.confirm('Restoring replaces everything here with the backup. Continue?')) return
                try {
                  await importBackup(file)
                  setMessage('Backup restored.')
                } catch (error) {
                  setMessage(error instanceof Error ? error.message : String(error))
                }
              }}
            />
          </label>
          <button type="button" onClick={exportInvoicesCsv} disabled={!invoices.length}>
            Export invoices (CSV)
          </button>
        </div>
        <details className="danger-zone">
          <summary>Erase everything</summary>
          <p className="muted">Deletes all invoices, customers, items and settings from this browser. Download a backup first.</p>
          <button
            type="button"
            className="danger"
            onClick={async () => {
              if (window.prompt('Type ERASE to delete everything.') !== 'ERASE') return
              const { profile: current } = { profile }
              await replaceEverything({ profile: { ...current, name: '', logo: null, address: '', email: '', phone: '', website: '', taxId: '', paymentInstructions: '', nextInvoiceNumber: 1 }, customers: [], items: [], invoices: [] })
              setMessage('Everything was erased.')
            }}
          >
            Erase everything
          </button>
        </details>
      </section>
    </div>
  )
}

export default Settings
