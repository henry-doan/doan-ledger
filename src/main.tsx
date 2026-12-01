import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { load } from './lib/store'
import './styles.css'

void load()

const container = document.getElementById('root')
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
