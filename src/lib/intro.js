// The opening, played on every visit and every refresh:
//   1. index.html paints a lapis screen with a turning star (#boot) before any JavaScript runs.
//   2. Behind it the tile wall loads and fills the window, exactly the same blue.
//   3. The star opens, and the tiles peel away into the page.
// It runs once per page load, outside React, so Strict Mode's double mounting can't disturb it.

import { useSyncExternalStore } from 'react'
import { lockScroll } from '../hooks/useLenis.jsx'
import { isReducedMotion } from './motion'
import { coverPage, uncoverPage, wallReady } from './wall'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const frames = (n) => new Promise((r) => (function next() { n-- > 0 ? requestAnimationFrame(next) : r() })())

const listeners = new Set()
let open = false

/** True once content may show itself (the screen in front of it is lifting). */
export const isOpen = () => open
const setOpen = (next) => {
  open = next
  document.documentElement.dataset.open = String(next)
  listeners.forEach((l) => l())
}
const subscribe = (cb) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
export const useOpen = () => useSyncExternalStore(subscribe, isOpen)

let started = false
export async function playIntro() {
  if (started) return
  started = true
  const boot = document.getElementById('boot')
  const calm = isReducedMotion()
  setOpen(false)
  lockScroll(true)

  let skip
  const skipped = new Promise((r) => (skip = r))
  const events = ['pointerdown', 'keydown', 'wheel']
  events.forEach((e) => window.addEventListener(e, skip, { once: true, passive: true }))

  try {
    const fonts = Promise.race([document.fonts?.ready, wait(1500)])
    const ready = Promise.race([wallReady, wait(7000).then(() => false)])
    const [has3d] = await Promise.all([ready, fonts, Promise.race([wait(calm ? 200 : 1150), skipped])])
    boot?.style.setProperty('--loaded', '1')

    if (calm || !has3d) {
      uncoverPage({ duration: 0.01, spread: 0 })
      boot?.classList.add(calm ? 'boot-fade' : 'boot-wipe')
      setOpen(true)
      lockScroll(false)
      await wait(calm ? 350 : 900)
      return
    }

    await coverPage({ instant: true })
    await frames(3) // the first draw compiles shaders; let that happen behind the star
    boot?.classList.add('boot-out')
    await Promise.race([wait(620), skipped])
    uncoverPage()
    await wait(330)
    setOpen(true)
    lockScroll(false)
    await wait(700)
  } finally {
    events.forEach((e) => window.removeEventListener(e, skip))
    boot?.remove()
    if (!open) setOpen(true)
    lockScroll(false)
  }
}

export { setOpen }
