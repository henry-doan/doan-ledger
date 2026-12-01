import { useSyncExternalStore } from 'react'

/**
 * Light, dark, or follow the computer's setting. The choice is remembered
 * on this computer. index.html applies it before the page draws, so
 * there's no flash of the wrong theme on load.
 */

export type Theme = 'system' | 'light' | 'dark'

const KEY = 'doan-ledger:theme'
const listeners = new Set<() => void>()

const read = (): Theme => {
  try {
    const stored = window.localStorage.getItem(KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    return 'system'
  }
}

let current = read()

export const setTheme = (theme: Theme) => {
  current = theme
  try {
    if (theme === 'system') window.localStorage.removeItem(KEY)
    else window.localStorage.setItem(KEY, theme)
  } catch {
    // Storage may be unavailable; the choice then lasts for this visit.
  }
  if (theme === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = theme
  listeners.forEach((listener) => listener())
}

export const useTheme = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => current,
  )
