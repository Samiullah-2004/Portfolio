import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { navLinks } from '../data/site'
import { globalLenis, scrollToTarget } from '../hooks/useLenis.jsx'
import { onFrame } from '../lib/loop'
import { isReducedMotion } from '../lib/motion'
import { useMouse } from '../lib/mouse'
import { isOpen } from '../lib/open'
import { onTheme } from '../lib/theme'

/**
 * The scrollbar, as a machined scale: the marks passed are lit, they swell round the shield that
 * shows where you are, and the shield can be dragged. Under the mouse it opens and names the
 * sections. The keyboard and the wheel scroll the page as always, so this is hidden from screen
 * readers: the menu offers them the same places.
 */
const PLACES = [{ label: 'Home', id: 'home' }, ...navLinks]
const W = 96 // the canvas; most of it only holds the glow
const EDGE = 13 // from the window's edge to the marks
const PITCH = 7
const LEAST = 24 // a page that scrolls less than this needs no scale
const END = 18 // room for the shield at both ends
const APART = 32 // the least distance between two names

const SHIELD = [[8.6, 2.5], [23.4, 2.5], [30, 11.2], [23, 29.5], [9, 29.5], [2, 11.2]].map(([x, y]) => [(x - 16) / 14, (y - 16) / 14])
const LIGHT = [[-0.5, -0.42], [0.5, -0.42], [0, 0.5]]

const Rail = () => {
  const root = useRef(null)
  const { pathname } = useLocation()
  const [places, setPlaces] = useState([]) // { label, id, at 0..1, y: where its name sits }
  const marks = useRef([])
  const again = useRef(() => {})

  useEffect(() => {
    const el = root.current
    const canvas = el.querySelector('canvas')
    const name = el.querySelector('[data-now]')
    const g = canvas.getContext('2d')
    let H = 0
    let max = 0
    let dpr = 1
    let tone = {}
    let dirty = true
    let hover = false
    let my = 0 // the mouse, on the rail
    let drag = null // { grip } while the shield is held
    let goal = 0
    let open = 0
    let swell = 0
    let speed = 0
    let before = window.scrollY
    let told = ''
    let shown = null
    let calmAt = 0

    const colours = () => {
      const s = getComputedStyle(document.documentElement)
      const v = (k) => s.getPropertyValue(k).trim()
      tone = { ink: v('--ink'), soft: v('--soft'), glow: v('--glow'), ground: v('--ground'), night: document.documentElement.dataset.theme === 'night' }
      dirty = true
    }
    const measure = () => {
      H = el.clientHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = W * dpr
      canvas.height = H * dpr
      max = document.documentElement.scrollHeight - window.innerHeight
      const found = max < LEAST ? [] : PLACES.flatMap(({ label, id }) => {
        const node = document.getElementById(id)
        if (!node) return []
        const top = node.getBoundingClientRect().top + window.scrollY - (id === 'home' ? 0 : 76)
        return [{ label, id, at: Math.min(1, Math.max(0, top / max)) }]
      })
      // short sections are close together on the scale: their names are moved apart, inside its ends
      found.forEach((m, i) => (m.y = Math.max(END + m.at * run(), i ? found[i - 1].y + APART : 0)))
      for (let i = found.length - 1, low = H - END; i >= 0; i--, low -= APART) found[i].y = Math.min(found[i].y, low)
      const key = (l) => l.map((p) => p.id + p.at.toFixed(3) + p.y.toFixed(0)).join()
      if (key(found) !== key(marks.current)) {
        marks.current = found
        setPlaces(found.length > 1 && (found.length - 1) * APART <= run() ? found : []) // no room: no names
      }
      before = window.scrollY
      dirty = true
    }
    again.current = measure

    const run = () => H - END * 2
    const shape = (points, x, y, r) => {
      g.beginPath()
      points.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * r, y + b * r))
      g.closePath()
    }
    const draw = (p) => {
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)
      const y = END + p * run()
      const right = W - EDGE
      const n = Math.floor(run() / PITCH)
      const bump = (d, wide) => Math.exp(-((d / wide) ** 2))
      g.lineCap = 'butt'
      for (let i = 0; i <= n; i++) {
        const ty = END + (i / n) * run()
        const d = ty - y
        if (Math.abs(d) < 15 + open * 3) continue
        const main = marks.current.some((m) => Math.abs(END + m.at * run() - ty) <= run() / n / 2)
        const long = (main ? 11 : i % 5 ? 4 : 6.5) + bump(d, 38) * (7 + swell * 15) + (hover && !drag ? bump(ty - my, 22) * 12 * open : 0)
        const lit = d < 0
        g.globalAlpha = lit ? 0.55 + 0.45 * bump(d, 90) : (main ? 0.75 : 0.34) + 0.3 * open
        g.fillStyle = lit ? tone.glow : tone.soft
        g.fillRect(right - long, Math.round(ty * dpr) / dpr - 0.75, long, main ? 2 : 1.5)
      }
      g.globalAlpha = 1
      // the shield, drawn out a little by speed
      const r = 11 + open * 2.5
      const x = right - r + 3
      const pull = Math.min(0.35, Math.abs(speed) / 9000)
      g.save()
      g.translate(x, y)
      g.scale(1 - pull * 0.35, 1 + pull)
      const metal = g.createLinearGradient(-r, -r, r, r)
      if (tone.night) [[0, '#f4f7f9'], [0.46, '#a9b3bb'], [0.54, '#6d7882'], [1, '#c9d1d7']].forEach((s) => metal.addColorStop(...s))
      else [[0, '#59646e'], [0.46, '#2b343c'], [0.54, '#12181e'], [1, '#3d4852']].forEach((s) => metal.addColorStop(...s))
      g.shadowColor = tone.glow
      g.shadowBlur = (6 + 12 * Math.max(open, swell)) * dpr
      shape(SHIELD, 0, 0, r)
      g.fillStyle = metal
      g.fill()
      g.shadowBlur = 0
      shape(SHIELD, 0, 0, r * 0.74)
      g.fillStyle = '#07141a'
      g.fill()
      g.shadowColor = '#8fe6ff'
      g.shadowBlur = 7 * dpr
      shape(LIGHT, 0, 0, r * 0.94)
      g.fillStyle = '#d5f6ff'
      g.fill()
      g.restore()
    }

    const at = (e) => e.clientY - el.getBoundingClientRect().top
    const enter = () => { hover = true; dirty = true }
    const leave = () => { hover = false; dirty = true }
    const move = (e) => {
      my = at(e)
      dirty = true
      if (drag) goal = Math.min(1, Math.max(0, (my - drag.grip - END) / run())) * max
    }
    const down = (e) => {
      if (e.button || e.target.closest('button')) return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      my = at(e)
      const y = END + (window.scrollY / max) * run()
      // on the shield: hold it where it was taken. Anywhere else: it comes to the hand
      drag = { grip: Math.abs(my - y) < 20 ? my - y : 0 }
      goal = Math.min(1, Math.max(0, (my - drag.grip - END) / run())) * max
      document.documentElement.dataset.grip = ''
    }
    const drop = (e) => {
      if (!drag) return // letting go is told twice: the button, then the capture
      // a quick press lets go long before the page has arrived: it goes the rest of the way
      if (e?.type === 'pointerup' && Math.abs(goal - window.scrollY) > 2) scrollToTarget(goal, { duration: 0.9 })
      drag = null
      delete document.documentElement.dataset.grip
      dirty = true
    }

    const frame = (time, dt) => {
      const free = isOpen() && max >= LEAST && document.documentElement.style.overflow !== 'hidden'
      if (free !== shown) {
        shown = free
        el.toggleAttribute('data-shown', free)
        if (!free && drag) drop()
      }
      if (!free) return
      const calm = isReducedMotion()
      if (drag) {
        const y = window.scrollY
        const next = calm || Math.abs(goal - y) < 1 ? goal : y + (goal - y) * (1 - Math.exp(-dt * 16))
        if (globalLenis) globalLenis.scrollTo(next, { immediate: true, force: true })
        else window.scrollTo(0, next)
      }
      const y = window.scrollY
      const now = (y - before) / Math.max(dt, 0.004)
      if (y !== before) calmAt = time + 900
      before = y
      const ease = (k) => (calm ? 1 : 1 - Math.exp(-dt * k))
      speed += ((calm ? 0 : now) - speed) * ease(10)
      const wantOpen = hover || drag ? 1 : 0
      const wantSwell = drag ? 1 : Math.min(1, Math.abs(speed) / 2200)
      const busy = Math.abs(wantOpen - open) > 0.004 || Math.abs(wantSwell - swell) > 0.004 || Math.abs(speed) > 2
      if (!busy && !dirty && now === 0 && !(told && time > calmAt && !wantOpen)) return
      open += (wantOpen - open) * ease(13)
      swell += (wantSwell - swell) * ease(9)
      dirty = false
      const p = Math.min(1, Math.max(0, y / max))
      draw(p)

      // the name of the section being read, beside the shield while the page moves
      const here = marks.current.findLast((m) => m.at * max <= y + window.innerHeight * 0.4)
      const say = here && marks.current.length > 1 && (drag || (time < calmAt && !hover)) ? here.label : ''
      if (say !== told) {
        told = say
        if (say) name.textContent = say
        name.toggleAttribute('data-on', !!say)
      }
      name.style.transform = `translateY(${(END + p * run()).toFixed(1)}px) translateY(-50%)`
      el.toggleAttribute('data-open', hover && !drag)
      if (hover) el.querySelectorAll('[data-to]').forEach((b) => b.toggleAttribute('data-here', b.dataset.to === here?.id))
    }

    colours()
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    ro.observe(el)
    const stops = [onFrame(frame, 30), onTheme(() => requestAnimationFrame(colours))]
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointerup', drop)
    el.addEventListener('pointercancel', drop)
    el.addEventListener('lostpointercapture', drop)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      stops.forEach((f) => f())
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointerleave', leave)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointerup', drop)
      el.removeEventListener('pointercancel', drop)
      el.removeEventListener('lostpointercapture', drop)
      window.removeEventListener('resize', measure)
      delete document.documentElement.dataset.grip
    }
  }, [])

  // another page has other sections
  useEffect(() => {
    const raf = requestAnimationFrame(() => again.current())
    return () => cancelAnimationFrame(raf)
  }, [pathname])

  return (
    <div ref={root} className="rail" data-grip aria-hidden="true">
      <canvas />
      <span data-now className="cut" />
      <div data-names>
        {places.map((p, i) => (
          <button key={p.id} type="button" className="cut" data-to={p.id} tabIndex={-1} style={{ top: p.y, '--i': i }} onClick={() => scrollToTarget(p.id === 'home' ? 0 : p.id)}>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  )
}

const ScrollRail = () => (useMouse() ? <Rail /> : null)

export default ScrollRail
