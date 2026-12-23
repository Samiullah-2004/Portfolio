// Dark ("night") or light ("day"). Dark is the default; the visitor's choice is remembered. index.html applies the
// saved theme before the first paint, so there is never a flash of the wrong one.

import { useSyncExternalStore } from 'react'

const KEY = 'sa-theme'
const root = document.documentElement
const listeners = new Set()
const BAR = { day: '#e6e9ec', night: '#08090b' }

export const getTheme = () => (root.dataset.theme === 'day' ? 'day' : 'night')

export function onTheme(cb) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function setTheme(next) {
  if (next === getTheme()) return
  root.dataset.theme = next
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[next])
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
  listeners.forEach((l) => l(next))
}

export const useTheme = () => useSyncExternalStore(onTheme, getTheme)
