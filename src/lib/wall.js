// Connects the page to the 3D tile wall (src/three/engine.js).
//
// Sections register "slots": an element plus the shape the tiles should take there. Every frame
// the slot the visitor is looking at wins, and the tiles fly to it. three.js is loaded on demand;
// if it can't run, `html[data-wall="off"]` shows each slot's plain image instead.

import { onFrame } from './loop'
import { isReducedMotion, onMotion } from './motion'
import { getTheme, onTheme } from './theme'

const root = document.documentElement
const no3d = new URLSearchParams(location.search).has('no3d') // read now: a redirect drops it from the address
const slots = new Set()
let engine = null
let pitch = () => 0
let active = null
let held = true // covering the page (intro or page change): ignore slots
let stop = null
let running = false // built, warmed up and drawing
let lost = false // the browser took the graphics away for now
let orphaned = false // the slot the tiles were in has left the page

let settle
/** Resolves with true when the 3D wall is running, false when this device can't show it. */
export const wallReady = new Promise((resolve) => (settle = resolve))
export const wallOn = () => running && !off

let settleLoaded
/** Resolves once three.js is here, with the width of a tile when the wall covers the window; 0 if there is no 3D. */
export const wallLoaded = new Promise((resolve) => (settleLoaded = resolve))

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const frames = (n) => new Promise((r) => (function next() { n-- > 0 ? requestAnimationFrame(next) : r() })())
const COVER = { mode: 'cover', opts: {} }

// Does the page need to show plain images right now? (No 3D here, not ready yet, or the graphics
// card gave up.)
let off = false
const offListeners = new Set()
export const isWallOff = () => off
export const onWallOff = (cb) => {
  offListeners.add(cb)
  return () => offListeners.delete(cb)
}
const setOff = (next) => {
  off = next
  root.dataset.wall = next ? 'off' : 'on'
  offListeners.forEach((l) => l())
}

const fail = () => {
  engine = null
  running = false
  stop?.()
  stop = null
  delete root.dataset.wallFront
  setOff(true)
  settleLoaded(0)
  settle(false)
}

const setLost = (next) => {
  lost = next
  if (running) setOff(next)
}

const setFront = (front) => {
  if (front) root.dataset.wallFront = front
  else delete root.dataset.wallFront
}

// ── Which slot is being looked at? ─────────────────────────────────────────
const score = (slot, vh) => {
  const b = slot.el.getBoundingClientRect()
  if (!b.width || !b.height) return -1
  const seen = Math.min(b.bottom, vh) - Math.max(b.top, 0)
  if (seen <= 0) return -1
  const share = seen / Math.min(b.height, vh)
  const off = Math.abs(b.top + b.height / 2 - vh / 2) / vh
  return share - off * 0.35
}

const pick = (force) => {
  const vh = window.innerHeight
  let best = null
  let bestScore = 0.12
  for (const slot of slots) {
    let s = score(slot, vh)
    if (slot === active) s += 0.12 // don't flicker between two equally visible slots
    if (s > bestScore) {
      bestScore = s
      best = slot
    }
  }
  if (!best && force) {
    let near = Infinity
    for (const slot of slots) {
      const b = slot.el.getBoundingClientRect()
      const d = Math.abs(b.top + b.height / 2 - vh / 2)
      if (b.width && d < near) {
        near = d
        best = slot
      }
    }
  }
  return best
}

const moveTo = (slot, move) => {
  active = slot
  orphaned = false
  engine.goTo(slot, move)
  if (!held) setFront(slot.opts.front ? 'slot' : null)
}

const step = (_, dt) => {
  if (!engine) return
  if (!held) {
    const next = pick(false)
    if (next && next !== active) moveTo(next)
    // Back or Forward to a part of a page without tiles: take them along to the nearest slot, off
    // screen, instead of leaving them hanging over the text
    else if (!next && orphaned) {
      const near = pick(true)
      if (near) moveTo(near, { instant: true })
    }
  }
  engine.frame(dt)
}

// ── Slots ──────────────────────────────────────────────────────────────────
export function addSlot(slot) {
  slots.add(slot)
  if (slot.opts.image) engine?.preload(slot.opts.image)
  return () => {
    slots.delete(slot)
    if (active === slot) {
      active = null
      orphaned = true
    }
  }
}

export function updateSlot(slot, mode, opts) {
  slot.mode = mode
  slot.opts = opts
  if (slot === active) engine?.refresh()
}

export const preloadImage = (src) => src && engine?.preload(src)
export const spinGlobe = (px) => engine?.spinBy(px)

// ── The opening ────────────────────────────────────────────────────────────

/** Width of one tile when the wall covers the window, in pixels. */
export const tilePitch = () => pitch()

/** Clay tiles rise into the drawn pattern from the middle outwards, and take their glaze once they lie flat. */
export async function buildWall({ duration, spread }) {
  if (!running) return
  engine.goTo({ mode: 'loose', opts: {} }, { instant: true })
  await frames(3) // drawn once, so nothing of the finished wall shows
  if (!running) return
  setFront('boot')
  engine.goTo({ ...COVER }, { duration, spread, from: 'centre' })
}

// ── Covering the page ──────────────────────────────────────────────────────

/** Fill the window with tiles, in front of everything. */
export async function coverPage({ instant = false } = {}) {
  if (!running) return
  held = true
  active = null
  setFront('all')
  engine.goTo({ ...COVER }, { instant, duration: 0.62, spread: 0.32, from: 'edge' })
  if (!instant) await wait(960)
}

let frontTimer = 0
/** Let the tiles fly off to whichever slot is on screen. */
export function uncoverPage({ duration = 1.25, spread = 0.65 } = {}) {
  held = false
  if (!running) {
    setOff(true) // plain images until the tiles are ready, if they ever are
    return
  }
  const slot = pick(true)
  if (slot) {
    moveTo(slot, { duration, spread, from: 'centre' })
    setFront('all')
    clearTimeout(frontTimer)
    frontTimer = setTimeout(() => !held && setFront(active?.opts.front ? 'slot' : null), (duration * 0.62 + spread * 0.5) * 1000)
  } else setFront(null)
}

// ── Start ──────────────────────────────────────────────────────────────────
let started = false
export async function startWall(canvas) {
  if (started) return
  started = true
  try {
    if (no3d) throw new Error('3D switched off in the address')
    const { createEngine, coverPitch, gridFor } = await import('../three/engine')
    const small = Math.min(window.innerWidth, window.innerHeight) < 600
    pitch = () => coverPitch(gridFor(small), canvas.clientWidth, canvas.clientHeight)
    settleLoaded(pitch())
    await wait(0) // tell the drawing before the browser is busy building the tiles
    engine = createEngine(canvas, { small, theme: getTheme(), calm: isReducedMotion(), onFail: fail, onLost: () => setLost(true), onRestored: () => setLost(false) })
  } catch (err) {
    if (import.meta.env.DEV) console.info('3D wall unavailable:', err)
    fail()
    return
  }
  await Promise.race([engine?.warm().catch(() => {}), wait(3000)])
  if (!engine) return // the shaders would not build
  running = true
  setOff(lost)
  if (import.meta.env.DEV || location.search.includes('debug')) window.__wall = engine
  if (held) engine.goTo({ ...COVER }, { instant: true })
  else {
    // The opening gave up waiting and the visitor is already reading: slip in without a show
    const slot = pick(true)
    if (slot) moveTo(slot, { instant: true })
  }
  onTheme((t) => engine?.setTheme(t))
  onMotion(() => engine?.setCalm(isReducedMotion()))

  const mouse = window.matchMedia('(hover: hover) and (pointer: fine)')
  window.addEventListener('pointermove', (e) => mouse.matches && e.pointerType !== 'touch' && engine?.setPointer(e.clientX, e.clientY, true), { passive: true })
  root.addEventListener('pointerleave', () => engine?.setPointer(0, 0, false))
  window.addEventListener('blur', () => engine?.setPointer(0, 0, false))
  window.addEventListener('click', (e) => {
    if (held || !engine) return
    if (e.target.closest?.('a, button, input, textarea, select, label, [role="dialog"], [data-no-tap]')) return
    engine.tap(e.clientX, e.clientY)
  })
  document.addEventListener('visibilitychange', () => engine?.wake())
  window.addEventListener('resize', () => engine?.wake())

  stop = onFrame(step, 20)
  settle(!lost)
}
