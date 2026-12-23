// The page's side of the 3D world. The world itself (src/stage) is a separate download; this file
// is small, knows no three.js, and is safe to import anywhere.

import { useCallback, useSyncExternalStore } from 'react'
import { onFrame } from './loop'
import { isReducedMotion, onMotion } from './motion'
import { isOpen } from './open'
import { getTheme, onTheme } from './theme'

const root = document.documentElement
const places = new Map() // act name → element on the page
const told = new Map() // 'act/type' → last thing said, repeated to a world that starts later
const ears = new Map() // 'act/type' → Set of callbacks
const listeners = new Set()

let state = 'wait' // 'wait' | 'on' | 'off'
let world = null
let settle
/** Resolves once: true when the 3D world has drawn its first frame, false when there is none. */
export const stageReady = new Promise((r) => (settle = r))

const setState = (next) => {
  state = next
  root.dataset.stage = next
  listeners.forEach((l) => l())
}
const subscribe = (cb) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
export const stageOn = () => state === 'on'
/** 'wait' | 'on' | 'off', as React state. Sections show plain pictures when it is 'off'. */
export const useStage = () => useSyncExternalStore(subscribe, () => state)

/** The running world, for the opening only (src/lib/intro.js). */
export const getWorld = () => world

/** `<section ref={useAct('work')}>`: this element is where the act called "work" happens. */
export const useAct = (name) =>
  useCallback(
    (el) => {
      if (el) {
        places.set(name, el)
        world?.places(places)
      } else {
        places.delete(name)
        world?.places(places)
      }
    },
    [name]
  )

/** Tell an act something ("work", "step", 3). The latest of each kind is kept for a late start. */
export function tell(act, type, data) {
  told.delete(`${act}/${type}`) // the newest goes last, so they are repeated in the right order
  told.set(`${act}/${type}`, data)
  world?.tell(act, type, data)
}

/** Hear something from an act. Returns a stop function. */
export function hear(act, type, cb) {
  const key = `${act}/${type}`
  if (!ears.has(key)) ears.set(key, new Set())
  ears.get(key).add(cb)
  return () => ears.get(key)?.delete(cb)
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const inView = () => document.hidden && new Promise((r) => document.addEventListener('visibilitychange', r, { once: true }))

let started = false
const TRIES = 4 // in a row, before the plain pictures stay
const STEADY = 60000 // a world that lived this long was fine: the next loss starts counting afresh
/**
 * `load` imports the engine: () => import('../stage/index.js'). Runs once per page load.
 * The graphics chip can disappear at any time (a laptop that slept, another program): then a new
 * world is built in place, and the page falls back to plain pictures only if that keeps failing.
 */
export async function startStage(holder, load) {
  if (started) return
  started = true
  setState('wait')
  let busy = true // somebody is building a world: only ever one at a time
  let listening = false
  let losses = 0
  let born = 0

  const build = async () => {
    const { createWorld, acts, takeEarly } = await load()
    const early = takeEarly()
    const canvas = early?.canvas ?? document.createElement('canvas')
    holder.replaceChildren(canvas)
    const made = await createWorld({
      canvas,
      early,
      acts,
      night: getTheme() === 'night',
      calm: isReducedMotion(),
      emit: (act, type, data) => ears.get(`${act}/${type}`)?.forEach((cb) => cb(data)),
      onLost: again,
      film: !isOpen() && !isReducedMotion() && !!document.getElementById('boot'),
    })
    if (!made) return false
    made.places(places)
    made.theme(getTheme() === 'night') // it may have changed while this was being built
    made.calm(isReducedMotion())
    told.forEach((data, key) => {
      const [act, type] = key.split('/')
      made.tell(act, type, data)
    })
    world = made
    if (import.meta.env.DEV) window.__world = world
    delete holder.dataset.lost
    if (isOpen()) world.page() // too late for the opening's film
    setState('on')
    return true
  }
  const attempt = async () => {
    const ok = await build().catch((e) => {
      if (import.meta.env.DEV) console.error(e)
      return false
    })
    if (!ok) return false
    born = performance.now()
    if (!listening) {
      listening = true
      onTheme((t) => world?.theme(t === 'night'))
      onMotion(() => world?.calm(isReducedMotion()))
      onFrame((time, dt) => world?.frame(time / 1000, dt), 20)
    }
    return true
  }
  const off = () => {
    world = null
    setState('off')
  }

  async function again() {
    holder.dataset.lost = ''
    if (busy) return // whoever is building notices by itself
    busy = true
    const old = world
    if (performance.now() - born > STEADY) losses = 0
    if (!isOpen()) off() // the opening goes on without 3D
    while (!isOpen()) await wait(300)
    world = null
    old?.stop()
    ears.get('hero/lens')?.forEach((cb) => cb(false)) // the old world cannot say so any more
    let ok = false
    while (!ok && losses < TRIES) {
      losses++
      await inView()
      await wait(400 * losses)
      ok = await attempt()
    }
    if (!ok) off()
    busy = false
  }

  let ok = await attempt()
  if (!ok && 'lost' in holder.dataset) {
    await inView()
    await wait(300)
    ok = await attempt()
  }
  if (!ok) off()
  settle(ok)
  // the graphics program of the browser may only be restarting: look again, but never under the
  // feet of somebody who is already reading further down
  for (let i = 0; !ok && i < 3; i++) {
    while (!isOpen()) await wait(300)
    await wait(1500 * (i + 1))
    await inView()
    if (holder.querySelector('[data-software]') || window.scrollY > window.innerHeight * 0.5) break
    ok = await attempt()
    if (!ok) off()
  }
  busy = false
}
