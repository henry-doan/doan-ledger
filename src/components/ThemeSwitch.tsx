import { setTheme, useTheme, type Theme } from '../lib/theme'

const OPTIONS: [Theme, string, string][] = [
  ['light', 'Light', 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  ['system', 'System', 'M3 5h18v11H3zM8 20h8M12 16v4'],
  ['dark', 'Dark', 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z'],
]

/** Light / System / Dark, as three small buttons. */
const ThemeSwitch = ({ showLabels = false }: { showLabels?: boolean }) => {
  const theme = useTheme()
  return (
    <div className={`theme-switch ${showLabels ? 'has-labels' : ''}`} role="radiogroup" aria-label="Theme">
      {OPTIONS.map(([value, label, path]) => (
        <button key={value} type="button" role="radio" aria-checked={theme === value} title={label} aria-label={showLabels ? undefined : label} onClick={() => setTheme(value)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={path} />
          </svg>
          {showLabels && label}
        </button>
      ))}
    </div>
  )
}

export default ThemeSwitch
