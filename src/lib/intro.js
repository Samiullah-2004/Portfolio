// The opening, played on every visit and every refresh:
//   1. src/boot/blueprint.js, written into index.html, draws the reactor as a blueprint while the
//      site loads.
//   2. src/stage/opening.js takes the same lines into 3D: the parts fly in, the machine powers up,
//      its triangle opens and the camera dives into the light.
//   3. At the height of the light the page takes over; the light falls away and the portrait's
//      particles stream out of it.
// Without 3D the drawing fills with metal and light and opens by itself. Whatever goes wrong, the
// page is free after twelve seconds at most (a few more if the site itself was slow to arrive). It runs once per page load, outside React, so Strict Mode's
// double mounting can't disturb it.

import { lockScroll } from '../hooks/useLenis.jsx'
import { isReducedMotion } from './motion'
import { isOpen, setOpen } from './open'
import { getWorld, stageOn, stageReady, tell } from './stage'

const LONGEST = 12000
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const frames = (n) => new Promise((r) => (function next() { n-- > 0 ? requestAnimationFrame(next) : r() })())
/** Opened in a background tab: wait until somebody is looking. */
const seen = () => document.hidden && new Promise((r) => document.addEventListener('visibilitychange', r, { once: true }))

let started = false
export async function playIntro() {
  if (started) return
  started = true
  const root = document.documentElement
  const boot = document.getElementById('boot')
  const drawing = window.__boot
  const say = (m) => drawing?.say(m)
  const heard = (name, ms) => drawing?.when(name, ms)
  const calm = isReducedMotion()
  // the site took so long to arrive that index.html has already lifted the screen: leave the reader alone
  const late = boot && getComputedStyle(boot).visibility === 'hidden'
  // a slow start is waiting too, so part of it counts towards the limit; enough is left for the film
  let used = document.hidden ? 0 : Math.min(4000, Math.max(0, performance.now() - 1500))
  const head = used
  if (boot) boot.style.animation = 'none' // from here on this file decides when it lifts
  if (late) {
    drawing?.end()
    boot.remove()
    setOpen(true)
    getWorld()?.page()
    return
  }
  setOpen(false, true)
  lockScroll(true)

  // a click, a key or a scroll: everything still to come runs faster
  let film = null
  let hurried = !!drawing?.hurried
  const hurry = () => {
    hurried = true
    say({ hurry: true })
    film?.hurry()
  }
  const events = ['pointerdown', 'keydown', 'wheel', 'touchmove']
  events.forEach((e) => window.addEventListener(e, hurry, { once: true, passive: true }))

  // the page behind the light
  let world = null
  let released = false
  let watch = 0
  let away = 0 // ms spent in another tab
  const release = () => {
    if (released) return
    released = true
    delete root.dataset.front // the canvas goes behind the page
    film = null
    setOpen(true) // first, so a world that is still being built knows it is too late for a film
    const newer = getWorld()
    world?.page()
    if (newer !== world) newer?.page()
    lockScroll(false)
  }

  const play = async () => {
    say({ load: 0.55 })
    await seen()
    const begun = performance.now()
    const fonts = Promise.race([document.fonts?.ready, wait(1500)]).then(() => say({ load: 0.7 }))
    const [has3d] = await Promise.all([Promise.race([stageReady, wait(8000 - head).then(() => false)]), fonts])
    world = has3d ? getWorld() : null

    say({ load: 0.95 })
    if (calm) {
      await wait(350)
      release()
      boot?.classList.add('boot-fade')
      await wait(380)
      return
    }

    if (world?.film) {
      try {
        film = world.film
        await film.ready()
        if (!stageOn()) film = null // some graphics cards only give up now
      } catch (e) {
        if (import.meta.env.DEV) console.error(e)
        film = null
        world.page()
      }
    }
    if (released) return
    say({ load: 1 })

    if (!film) {
      say({ paint: true })
      await heard('painted', 5000)
      boot?.classList.add('boot-bare', 'boot-quiet')
      say({ leave: true })
      await wait(hurried ? 60 : 200)
      release()
      await heard('gone', 1600)
      return
    }

    await heard('drawn', 3000)
    if (released) return
    if (hurried) film.hurry()
    world.override(film.frame)
    if (import.meta.env.DEV) window.__film = film
    await frames(2) // the canvas holds the same picture as the drawing before it comes to the front
    if (released) return // the visitor was in another tab, and the page has opened meanwhile
    root.dataset.front = 'boot'
    boot.classList.add('boot-3d')
    say({ stop: true })
    // whoever has already waited long sees the same film faster, and it always ends before the limit
    const waited = performance.now() - away
    const left = Math.max(1200, LONGEST - 1200 - head - (waited - begun))
    const { open, light, peak } = film.play(Math.max(waited > 6500 ? 1.5 : 1.2, (film.length * 1000) / left))
    const [wash, ball] = boot.querySelectorAll('i')
    // a graphics card that gives up in the middle: straight to the page
    const lost = new Promise((r) => {
      watch = setInterval(() => !stageOn() && r(true), 250)
    })
    await Promise.race([open, lost])
    boot.classList.add('boot-quiet')
    if (await Promise.race([light, lost])) return
    const up = { duration: hurried ? 70 : 200, fill: 'forwards', easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }
    const filled = wash.animate([{ opacity: 0 }, { opacity: 1 }], up)
    await Promise.race([Promise.all([peak, filled.finished]), lost])

    tell('hero', 'form', { from: 'burst' })
    release()
    ball.animate([{ opacity: 1 }], { duration: 0, fill: 'forwards' })
    await Promise.race([frames(2), wait(600)]) // the page and its set are drawn once behind the light
    const fall = hurried ? 380 : 760
    wash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fall * 0.55, fill: 'forwards', easing: 'ease-out' })
    const gone = ball.animate(
      [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0.85, transform: 'scale(0.34)', offset: 0.55 }, { opacity: 0, transform: 'scale(0.05)' }],
      { duration: fall, fill: 'forwards', easing: 'cubic-bezier(0.25, 0.6, 0.35, 1)' }
    ).finished
    await Promise.race([gone, wait(2500)]) // the page is open: nothing may keep the light in front of it
  }

  // the limit only counts while somebody is looking
  const limit = (async () => {
    let last = performance.now()
    while (used < LONGEST && !released) {
      await wait(200)
      const now = performance.now()
      if (document.hidden) away += now - last
      else used += now - last
      last = now
    }
    if (released) await new Promise(() => {}) // the opening ends by itself
  })()
  try {
    await Promise.race([play(), limit])
  } catch (e) {
    if (import.meta.env.DEV) console.error(e)
  } finally {
    clearInterval(watch)
    events.forEach((e) => window.removeEventListener(e, hurry))
    release()
    if (drawing) drawing.end()
    else boot?.remove()
    if (!isOpen()) setOpen(true)
    lockScroll(false)
  }
}
