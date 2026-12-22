// The opening, played on every visit and every refresh:
//   1. src/boot/drawing.js, written into index.html, draws a star with compass and ruler, pours it
//      full of gold and pulls back until it is one star in a drawn pattern the size of the window.
//   2. The 3D tiles rise into that drawing, clay first, then glazed.
//   3. They fly off into the page, and the gold star flies to the menu bar, where it is the logo.
// Without 3D the drawing glazes itself and a star-shaped door opens onto the page.
// It runs once per page load, outside React, so Strict Mode's double mounting can't disturb it.

import { useSyncExternalStore } from 'react'
import { lockScroll } from '../hooks/useLenis.jsx'
import { isReducedMotion } from './motion'
import { buildWall, tilePitch, uncoverPage, wallLoaded, wallOn, wallReady } from './wall'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const frames = (n) => new Promise((r) => (function next() { n-- > 0 ? requestAnimationFrame(next) : r() })())
/** Opened in a background tab: wait until somebody is looking. */
const seen = () => document.hidden && new Promise((r) => document.addEventListener('visibilitychange', r, { once: true }))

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

/** Puts a copy of the logo exactly over the drawn gold star. Returns the flight that takes it home. */
const liftStar = (size) => {
  const logo = document.querySelector('header [data-mark]')
  if (!logo || !size) return null
  const star = logo.cloneNode(true)
  star.removeAttribute('data-mark')
  star.setAttribute('class', 'boot-star')
  star.setAttribute('width', size)
  star.setAttribute('height', size)
  const wall = document.getElementById('wall')
  const x = wall.clientWidth / 2 - size
  const y = wall.clientHeight / 2 - size
  const at = (dx, dy, scale, turn) => `translate(${dx}px, ${dy}px) translate(${size / 2}px, ${size / 2}px) rotate(${turn}deg) scale(${scale}) translate(${-size / 2}px, ${-size / 2}px)`
  star.style.transform = at(x, y, 1, 0)
  document.body.append(star)
  const root = document.documentElement
  root.dataset.star = 'away'
  return {
    async home(duration = 950) {
      const to = logo.getBoundingClientRect()
      const scale = to.width / size
      const end = at(to.left + (to.width - size) / 2, to.top + (to.height - size) / 2, scale, 360)
      const lift = at(x, y, 1.5, 40)
      await star.animate([{ transform: at(x, y, 1, 0), easing: 'ease-out' }, { transform: lift, offset: 0.22, easing: 'cubic-bezier(0.6, 0, 0.15, 1)' }, { transform: end }], { duration, fill: 'forwards' }).finished
    },
    drop() {
      star.remove()
      delete root.dataset.star
    },
  }
}

let started = false
export async function playIntro() {
  if (started) return
  started = true
  const boot = document.getElementById('boot')
  const drawing = window.__boot
  const say = (m) => drawing?.say(m)
  const heard = (name, ms) => drawing?.when(name, ms)
  const calm = isReducedMotion()
  if (boot) boot.style.animation = 'none' // from here on this file decides when it lifts
  setOpen(false)
  lockScroll(true)

  // a click, a key or a scroll: everything still to come runs faster
  let hurried = false
  let skip
  const skipped = new Promise((r) => (skip = r))
  const hurry = () => {
    hurried = true
    say({ hurry: true })
    skip()
  }
  const events = ['pointerdown', 'keydown', 'wheel']
  events.forEach((e) => window.addEventListener(e, hurry, { once: true, passive: true }))
  const pause = (ms) => (hurried ? wait(ms * 0.35) : Promise.race([wait(ms), skipped]))

  let star = null
  try {
    say({ load: 0.55 })
    // the drawing can go on as soon as the size of a tile is known; the 3D scene is built meanwhile
    wallLoaded.then((pitch) => pitch && say({ load: 1, pitch }))
    await seen()
    const fonts = Promise.race([document.fonts?.ready, wait(1500)])
    let [has3d] = await Promise.all([Promise.race([wallReady, wait(6000).then(() => false)]), fonts])

    if (calm) {
      uncoverPage({ duration: 0.01, spread: 0 })
      boot?.classList.add('boot-fade')
      setOpen(true)
      lockScroll(false)
      await wait(350)
      return
    }

    if (has3d) {
      await frames(3) // the first draw finishes the shaders; let that happen behind the drawing
      has3d = wallOn() // some graphics cards only give up now
    }
    if (!has3d) {
      say({ load: 1, paint: true })
      await heard('painted', 6000)
      boot?.classList.add('boot-bare')
      uncoverPage({ duration: 0.01, spread: 0 })
      say({ leave: true })
      await wait(180)
      setOpen(true)
      lockScroll(false)
      await heard('gone', 1600)
      return
    }

    await heard('laid', 4000)
    const pace = hurried ? 0.5 : 1
    const build = { duration: 0.66 * pace, spread: 0.52 * pace }
    const landed = buildWall(build).then(() => pause((build.duration + build.spread) * 1000 + 60))
    await heard('set', 800)
    say({ rest: true })
    star = liftStar(tilePitch())
    await landed
    drawing?.end()
    uncoverPage()
    await wait(260)
    setOpen(true)
    lockScroll(false)
    await star?.home()
  } finally {
    events.forEach((e) => window.removeEventListener(e, hurry))
    star?.drop()
    if (drawing) drawing.end()
    else boot?.remove()
    if (!open) setOpen(true)
    lockScroll(false)
  }
}

export { setOpen }
