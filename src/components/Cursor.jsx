import { useEffect, useRef } from 'react'
import { onFrame } from '../lib/loop'
import { useReducedMotion } from '../lib/motion'
import { useMouse } from '../lib/mouse'
import { isOpen } from '../lib/open'
import { hear } from '../lib/stage'

/**
 * The cursor. The arrowhead itself is a real browser cursor (pointer.css), so it can never lag
 * behind the hand, however busy the 3D is. What follows it here is four armour brackets: they float
 * round the arrow, fly out and lock on to the corners of anything that can be pressed, clamp down
 * while it is pressed, and open into a ring round the lens over the portrait.
 */
const PICK = 'a, button, summary, [role="option"]'
const TYPING = 'input, textarea, select, [contenteditable="true"]'
const TURN = Math.PI / 2
const SIDE = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
const STEP = 1 / 120

const Brackets = () => {
  const root = useRef(null)

  useEffect(() => {
    const el = root.current
    const parts = [...el.querySelectorAll('[data-bracket]')]
    const tail = el.querySelector('[data-tail]')
    const layer = el.parentElement
    const wave = layer.querySelector('[data-wave]')
    // a dialog lies above every z-index, in the browser's top layer: so does this, and it goes back
    // on top each time one has opened
    let dialog = null
    const rise = () => {
      if (!layer.showPopover) return
      if (layer.matches(':popover-open')) layer.hidePopover()
      layer.showPopover()
    }
    rise()
    const at = { x: 0, y: 0, here: false, moved: 0, speed: 0, way: 0, lx: 0, ly: 0 }
    const spring = SIDE.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }))
    let turn = TURN / 2 // how far the frame has turned
    let hold = null // the element the brackets are locked on to
    let quarter = 0 // which bracket went to which corner
    let typing = false
    let grip = false // the scroll rail has the pointer
    let pressed = false
    let lens = false
    let size = 0.7
    let shown = 0
    let asleep = true

    const wake = () => (asleep = false)
    const take = (node) => {
      const over = node instanceof Element ? node : null
      typing = !!over?.closest(TYPING)
      grip = !!over?.closest('[data-grip]')
      const next = typing || grip ? null : (over?.closest(PICK) ?? null)
      if (next === hold) return
      hold = next
      if (hold) quarter = Math.round(turn / TURN)
    }
    const move = (e) => {
      if (e.pointerType === 'touch') return
      if (!at.here) {
        // coming into the window: start from where the hand is, not from where it left
        spring.forEach((s) => Object.assign(s, { x: e.clientX, y: e.clientY, vx: 0, vy: 0 }))
        at.lx = e.clientX
        at.ly = e.clientY
      }
      at.x = e.clientX
      at.y = e.clientY
      at.here = true
      at.moved = performance.now()
      wake()
    }
    const over = (e) => {
      if (e.pointerType === 'touch') return
      take(e.target)
      wake()
    }
    const out = () => {
      at.here = false
      hold = null
    }
    const down = (e) => {
      if (e.pointerType === 'touch' || e.button) return
      pressed = true
      wake()
      if (typing || grip || !isOpen()) return
      wave.animate(
        [{ transform: `translate(${e.clientX}px, ${e.clientY}px) scale(0.15)`, opacity: 0.9 }, { transform: `translate(${e.clientX}px, ${e.clientY}px) scale(1)`, opacity: 0 }],
        { duration: 520, easing: 'cubic-bezier(0.1, 0.7, 0.2, 1)' }
      )
    }
    const up = () => (pressed = false)

    /** The box the brackets close on, or null when it is too big to be framed. */
    const box = () => {
      if (!hold?.isConnected) return (hold = null)
      let r = hold.getBoundingClientRect()
      if (!r.width || (r.width > window.innerWidth * 0.8 && r.height > window.innerHeight * 0.6)) return null
      if (r.height > 36 && getComputedStyle(hold).display === 'inline') {
        // a link that runs over two lines: only the line under the pointer
        r = [...hold.getClientRects()].find((l) => at.y >= l.top - 2 && at.y <= l.bottom + 2 && at.x >= l.left - 2 && at.x <= l.right + 2) ?? r
      }
      return r
    }

    const frame = (now, dt) => {
      if (asleep) return
      const modal = document.querySelector('dialog[open]')
      if (modal !== dialog) {
        dialog = modal
        if (modal) rise()
      }
      const quiet = now - at.moved > 2600
      const seen = at.here && isOpen() && !typing && !grip
      const r = seen ? box() : null
      const ring = seen && !r && lens

      // the arrow's speed, for the light it leaves
      const dx = at.x - at.lx
      const dy = at.y - at.ly
      at.lx = at.x
      at.ly = at.y
      const fast = Math.hypot(dx, dy) / Math.max(dt, 0.004)
      at.speed += (fast - at.speed) * (1 - Math.exp(-dt * (fast > at.speed ? 26 : 11)))
      if (fast > 60) at.way = Math.atan2(dy, dx)
      const long = r || !seen ? 0 : Math.min(1, Math.max(0, at.speed - 500) / 2600)
      tail.style.opacity = long
      if (long > 0) tail.style.transform = `translate(${at.x}px, ${at.y}px) rotate(${at.way}rad) scaleX(${long})`

      // turning: slowly by itself, faster with the hand; square again once locked
      if (r) turn += (quarter * TURN - turn) * (1 - Math.exp(-dt * 15))
      else turn += dt * (ring ? 0.55 : 0.35 + Math.min(5, at.speed / 420))

      const c = Math.cos(turn)
      const s = Math.sin(turn)
      const far = ring ? Math.min(105, window.innerHeight * 0.12) * 0.78 : pressed ? 10 : 15 + Math.min(7, at.speed / 300)
      const cx = at.x + (ring ? 0 : 7)
      const cy = at.y + (ring ? 0 : 9)
      const gap = pressed ? 1 : 6
      size += ((r ? 1 : ring ? 1.4 : 0.62) - size) * (1 - Math.exp(-dt * 14))
      spring.forEach((p, i) => {
        let gx, gy
        if (r) {
          const [sx, sy] = SIDE[(((i + quarter) % 4) + 4) % 4]
          const lean = (v, half) => Math.max(-5, Math.min(5, (v / Math.max(half, 1)) * 5))
          gx = (sx < 0 ? r.left - gap : r.right + gap) + lean(at.x - (r.left + r.right) / 2, r.width / 2)
          gy = (sy < 0 ? r.top - gap : r.bottom + gap) + lean(at.y - (r.top + r.bottom) / 2, r.height / 2)
        } else {
          const [sx, sy] = SIDE[i]
          gx = cx + (sx * c - sy * s) * far
          gy = cy + (sx * s + sy * c) * far
        }
        // four springs, none quite alike, so they arrive one after another like machined parts
        const k = r ? 420 + i * 90 : 620
        const d = 2 * Math.sqrt(k) * (r ? 0.66 : 0.86)
        for (let left = Math.min(dt, 0.1); left > 0; left -= STEP) {
          const h = Math.min(STEP, left)
          p.vx += ((gx - p.x) * k - p.vx * d) * h
          p.vy += ((gy - p.y) * k - p.vy * d) * h
          p.x += p.vx * h
          p.y += p.vy * h
        }
        parts[i].style.transform = `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) rotate(${(turn + i * TURN).toFixed(4)}rad) scale(${size.toFixed(3)})`
      })
      const want = !seen ? 0 : r || ring ? 1 : quiet ? 0 : 0.8
      shown += (want - shown) * (1 - Math.exp(-dt * (want ? 12 : 7)))
      el.style.opacity = shown < 0.01 ? 0 : shown.toFixed(3)
      el.toggleAttribute('data-lock', !!r)
      el.toggleAttribute('data-ring', ring)
      if (shown < 0.01 && want === 0 && at.speed < 5) asleep = true
    }

    const stops = [onFrame(frame, 40), hear('hero', 'lens', (on) => { lens = on; wake() })]
    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerover', over, { passive: true })
    window.addEventListener('pointerdown', down, { passive: true })
    window.addEventListener('pointerup', up, { passive: true })
    window.addEventListener('pointercancel', up, { passive: true })
    window.addEventListener('blur', up)
    document.documentElement.addEventListener('pointerleave', out)
    return () => {
      stops.forEach((f) => f())
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerover', over)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', up)
      document.documentElement.removeEventListener('pointerleave', out)
    }
  }, [])

  return (
    <div className="pointer-ui" popover="manual" aria-hidden="true">
      <i data-wave />
      <div ref={root} className="pointer-frame" style={{ opacity: 0 }}>
        <i data-tail />
        {SIDE.map((_, i) => (
          <svg key={i} data-bracket viewBox="0 0 18 18">
            <path d="M1.5 17V8.2L8.2 1.5H17" />
            <path d="M5.4 12.6V9.9L9.9 5.4H12.6" />
          </svg>
        ))}
      </div>
    </div>
  )
}

const Cursor = () => {
  const mouse = useMouse()
  const calm = useReducedMotion()
  return mouse && !calm ? <Brackets /> : null
}

export default Cursor
