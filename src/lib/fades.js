// Words appear as they reach the reading area and dissolve as they leave it, tied to scrolling.
// Beside the 3D picture (wide screens) that is a soft fade near the window's edges. Under it
// (phones) the words are cut off softly along the lower edge of the picture, so they never run
// across it.

import { onFrame } from './loop'
import { isReducedMotion } from './motion'
import { stageOn } from './stage'

const items = new Set()
let stop = null
let dirty = true
let watcher = null
let byKey = false // the last thing the visitor used was the keyboard
/** On phones the 3D picture fills this share of the window, measured from the top. */
export const PICTURE = 0.47

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const measure = () => {
  dirty = false
  const y = window.scrollY
  items.forEach((i) => {
    const r = i.el.getBoundingClientRect()
    i.top = r.top + y - (i.dy ?? 0)
    i.h = r.height
  })
}

const run = () => {
  if (dirty) measure()
  const H = window.innerHeight
  const W = window.innerWidth
  const y = window.scrollY
  const sideways = W < 1024 && H <= 500 && W > H
  const under = W < 1024 && !sideways && stageOn()
  const calm = isReducedMotion()
  items.forEach((i) => {
    const top = i.top - y
    const bottom = top + i.h
    let o
    let cut = null
    if (bottom < -200 || top > H + 200) o = 0
    else {
      const enter = smooth(H * 1.0, H * (under ? 0.9 : 0.82), top)
      if (under && i.picture !== false) {
        const line = H * PICTURE
        o = bottom < line + 4 ? 0 : enter
        if (o > 0 && top < line + 34) cut = Math.round(line - top)
      } else {
        const edge = sideways ? 50 : 76
        o = enter * smooth(edge - 20, edge + Math.min(110, H * 0.12), bottom)
      }
      if (calm) o = o > 0.02 ? 1 : 0
    }
    if (o !== i.o) {
      i.o = o
      i.el.style.opacity = o === 1 ? '' : o.toFixed(3)
      i.el.toggleAttribute('data-gone', o < 0.05) // what cannot be seen takes no taps
      const dy = calm ? 0 : Math.round((1 - o) * (top > H / 2 ? 28 : 0))
      if (dy !== (i.dy ?? 0)) {
        i.dy = dy
        i.el.style.transform = dy ? `translate3d(0,${dy}px,0)` : ''
      }
    }
    if (cut !== i.cut) {
      i.cut = cut
      const m = cut === null ? '' : `linear-gradient(to bottom, transparent ${cut}px, #000 ${cut + 34}px)`
      i.el.style.maskImage = m
      i.el.style.webkitMaskImage = m
      // a mask only hides; clipping also stops taps on what is hidden
      i.el.style.clipPath = cut === null ? '' : `inset(${Math.max(0, cut)}px -60px -60px -60px)`
    }
  })
}

/** Start fading `el` with the scroll. Returns a stop function. `picture: false` = nothing 3D above it on phones. */
export function fade(el, { picture = true } = {}) {
  const item = { el, picture, o: -1, cut: null }
  el.dataset.fade = '' // shown in full on paper (index.css)
  items.add(item)
  dirty = true
  if (!stop) {
    stop = onFrame(run, 5)
    watcher = new ResizeObserver(() => (dirty = true))
    watcher.observe(document.body)
    window.addEventListener('resize', () => (dirty = true))
    window.addEventListener('keydown', () => (byKey = true), true)
    window.addEventListener('pointerdown', () => (byKey = false), true)
  }
  // reached with the keyboard while dissolved: bring it into the reading area. Never for a press:
  // moving the page between press and release would lose the click
  const focus = () => {
    if (byKey && (item.o < 0.9 || item.cut !== null)) el.scrollIntoView({ block: 'center' })
  }
  el.addEventListener('focusin', focus)
  return () => {
    items.delete(item)
    el.removeAttribute('data-gone')
    el.removeAttribute('data-fade')
    el.removeEventListener('focusin', focus)
    el.style.opacity = el.style.transform = el.style.maskImage = el.style.webkitMaskImage = el.style.clipPath = ''
  }
}
