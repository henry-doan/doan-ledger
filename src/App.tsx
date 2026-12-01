import { useSyncExternalStore } from 'react'
import ThemeSwitch from './components/ThemeSwitch'
import { clearError, useStore } from './lib/store'
import Customers from './pages/Customers'
import InvoiceEditor from './pages/InvoiceEditor'
import InvoiceList from './pages/InvoiceList'
import Items from './pages/Items'
import Settings from './pages/Settings'

/** The address after #, e.g. "/invoices/abc". Hash routing works from any folder or file with no server set-up. */
const useRoute = () =>
  useSyncExternalStore(
    (onChange) => {
      window.addEventListener('hashchange', onChange)
      return () => window.removeEventListener('hashchange', onChange)
    },
    () => window.location.hash.replace(/^#/, '') || '/invoices',
  )

const NAV: [string, string][] = [
  ['/invoices', 'Invoices'],
  ['/customers', 'Customers'],
  ['/items', 'Items'],
  ['/settings', 'Settings'],
]

const App = () => {
  const route = useRoute()
  const { ready, error, profile } = useStore()
  const [, section, id] = route.split('/')

  const page = () => {
    if (section === 'invoices' && id) return <InvoiceEditor key={id} id={id} />
    if (section === 'customers') return <Customers />
    if (section === 'items') return <Items />
    if (section === 'settings') return <Settings />
    return <InvoiceList />
  }

  return (
    <div className="app">
      <nav className="sidebar" aria-label="Main">
        <a href="#/invoices" className="brand">
          {profile.logo ? <img src={profile.logo} alt="" /> : <span className="brand-mark" aria-hidden="true" />}
          <span className="brand-text">
            {profile.name || 'Doan Ledger'}
            {profile.name && <small>Doan Ledger</small>}
          </span>
        </a>
        <ul>
          {NAV.map(([path, label]) => (
            <li key={path}>
              <a href={`#${path}`} aria-current={`/${section}` === path ? 'page' : undefined}>
                {label}
              </a>
            </li>
          ))}
        </ul>
        <div className="sidebar-bottom">
          <ThemeSwitch />
        </div>
      </nav>
      <main className="content">
        {error && (
          <div className="error-banner" role="alert">
            {error}
            <button type="button" onClick={clearError}>
              Dismiss
            </button>
          </div>
        )}
        {ready ? page() : <p className="loading">Loading…</p>}
      </main>
    </div>
  )
}

export default App
