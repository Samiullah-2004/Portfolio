/**
 * useHeroTitle — the interactive life of the hero's two display lines.
 *
 * The letters themselves are created by useReveal's SplitText (data-split="chars"), which owns
 * their `yPercent` for the intro. This hook only ever writes the *other* transform components
 * (x, y, rotation, scale) plus opacity, so the two never fight, and it waits until every letter
 * has landed before touching anything.
 *
 *   • Magnetic lean  — letters near the cursor lean toward it and stretch upward like a weight
 *                      axis (fine pointers only, one rAF loop that sleeps when everything settles).
 *   • Scramble       — entering the letters once scrambles them and resolves left → right.
 *   • Depth exit     — as the hero scrolls away the letters separate and drift at different
 *                      depths (scrubbed to scroll, every device).
 *
 * With animations switched off (lib/motion) none of this runs and the title is static.
 */

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '../lib/motion'
import { revealDelay, whenRevealsAllowed } from '../lib/intro'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const FINE_POINTER = '(hover: hover) and (pointer: fine) and (min-width: 768px)'
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+/=<>?'

// Stable pseudo-random numbers per letter, so the exit "constellation" is the same every visit
const seeded = (i, salt) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

/** Position of an element on the page, ignoring transforms (so our own motion never feeds back). */
const pagePosition = (el) => {
  let x = 0
  let y = 0
  let node = el
  while (node) {
    x += node.offsetLeft
    y += node.offsetTop
    node = node.offsetParent
  }
  return { x, y }
}

export function useHeroTitle(sectionRef, titleRef) {
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      const section = sectionRef.current
      const title = titleRef.current
      if (reduced || !section || !title) return

      const lines = [...title.querySelectorAll('[data-split]')]
      let letters = [] // { el, set, orig, cx, cy, w, depth, r1, r2, line, lx, ly, lr, ls }
      let dirty = true
      let fontSize = 100
      let titleCx = 0
      let titleW = 1
      let revealed = false
      let progress = 0
      let alive = true
      let raf = 0
      let scrambleRaf = 0
      let scrambling = false
      let hovered = false
      let checkTimer = 0
      const pointer = { x: -1e5, y: -1e5, on: false }

      // ── Measure the letters (only when SplitText re-splits, on resize/refresh) ──
      const collect = () => {
        dirty = false
        letters = []
        let index = 0
        lines.forEach((line, lineIndex) => {
          line.querySelectorAll('div').forEach((el) => {
            if (el.firstElementChild || el.classList.contains('split-line') || el.classList.contains('split-line-mask')) return
            if (!el.dataset.ch) el.dataset.ch = el.textContent
            const { x, y } = pagePosition(el)
            const w = el.offsetWidth
            const i = index++
            letters.push({
              el,
              set: gsap.quickSetter(el, 'css'),
              orig: el.dataset.ch,
              cx: x + w / 2,
              cy: y + el.offsetHeight * 0.55,
              w,
              depth: 0.25 + 0.75 * seeded(i, 1),
              r1: seeded(i, 2),
              r2: seeded(i, 3),
              line: lineIndex,
              lx: 0,
              ly: 0,
              lr: 0,
              ls: 0,
            })
          })
        })
        if (letters.length) {
          fontSize = parseFloat(getComputedStyle(lines[0]).fontSize) || 100
          const min = Math.min(...letters.map((l) => l.cx - l.w / 2))
          const max = Math.max(...letters.map((l) => l.cx + l.w / 2))
          titleCx = (min + max) / 2
          titleW = Math.max(1, max - min)
        }
      }

      const request = () => {
        if (!raf && alive) raf = requestAnimationFrame(render)
      }

      // ── One frame: lean (eased toward its target) + scroll drift, combined ──
      const render = () => {
        raf = 0
        if (dirty) collect()
        if (!revealed || !letters.length) return

        const e = Math.pow(progress, 1.2)
        const leanGain = clamp(1 - progress * 12, 0, 1) // lean fades out as soon as the hero scrolls
        const R = fontSize * 1.25
        const sx = window.scrollX
        const sy = window.scrollY
        let moving = false

        for (const l of letters) {
          let tx = 0
          let ty = 0
          let tr = 0
          let ts = 0
          if (pointer.on && leanGain > 0) {
            const dx = pointer.x - (l.cx - sx)
            const dy = pointer.y - (l.cy - sy)
            const d = Math.hypot(dx, dy)
            if (d < R) {
              const f = 1 - d / R
              const s = f * f * (3 - 2 * f) * leanGain
              tx = clamp(dx * 0.16, -fontSize * 0.09, fontSize * 0.09) * s
              ty = (-fontSize * 0.025 + clamp(dy * 0.04, -fontSize * 0.03, fontSize * 0.03)) * s
              tr = clamp(dx / R, -1, 1) * 8 * s
              ts = s
            }
          }
          l.lx += (tx - l.lx) * 0.2
          l.ly += (ty - l.ly) * 0.2
          l.lr += (tr - l.lr) * 0.2
          l.ls += (ts - l.ls) * 0.2
          if (Math.abs(tx - l.lx) > 0.05 || Math.abs(tr - l.lr) > 0.02 || Math.abs(ts - l.ls) > 0.002) moving = true

          // Depth drift: near letters (high depth) rise faster, grow and fade first
          const rel = (l.cx - titleCx) / titleW // −0.5 … 0.5
          const side = l.line === 0 ? 1 : -1
          const driftX = rel * e * fontSize * 1.8 * l.depth + (l.r1 - 0.5) * e * fontSize * 0.7 * side
          const driftY = -e * fontSize * (0.4 + 2.4 * l.depth)
          const rot = (l.r2 - 0.5) * 2 * 24 * e
          const scale = 1 + (l.depth - 0.4) * 0.75 * e
          const opacity = clamp(1 - e * (0.55 + 1.15 * l.depth), 0, 1)

          const x = l.lx + driftX
          const y = l.ly + driftY
          const rotation = l.lr + rot
          const scaleX = scale * (1 - l.ls * 0.05)
          const scaleY = scale * (1 + l.ls * 0.14)
          // Skip the style write when nothing visibly changed (pointer far away, page still)
          const p = l.prev
          if (
            p &&
            Math.abs(p[0] - x) < 0.05 &&
            Math.abs(p[1] - y) < 0.05 &&
            Math.abs(p[2] - rotation) < 0.01 &&
            Math.abs(p[3] - scaleY) < 0.0005 &&
            Math.abs(p[4] - opacity) < 0.002
          )
            continue
          l.prev = [x, y, rotation, scaleY, opacity]
          l.set({ x, y, rotation, scaleX, scaleY, opacity })
        }
        if (moving) request()
      }

      // ── Wait for the intro: every letter must have landed (yPercent back to 0) ──
      const cancelWait = whenRevealsAllowed(() => {
        const check = () => {
          if (!alive) return
          if (dirty) collect()
          const landed = letters.length > 0 && letters.every((l) => Math.abs(gsap.getProperty(l.el, 'yPercent')) < 0.5)
          if (landed) {
            revealed = true
            title.dataset.live = ''
            request()
          } else {
            checkTimer = setTimeout(check, 250)
          }
        }
        checkTimer = setTimeout(check, revealDelay() * 1000 + 900)
      })

      // SplitText replaces the letters on resize / font load → measure again
      const observer = new MutationObserver(() => {
        dirty = true
        request()
      })
      lines.forEach((line) => observer.observe(line, { childList: true }))

      const trigger = ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: 'bottom top',
        onUpdate: (self) => {
          progress = self.progress
          request()
        },
        onRefresh: (self) => {
          progress = self.progress
          dirty = true
          request()
        },
      })

      // ── Scramble: once per hover, never before the letters have landed ──
      const restoreLetters = () => {
        letters.forEach((l) => {
          if (l.el.textContent !== l.orig) l.el.textContent = l.orig
          l.el.style.width = ''
          l.el.classList.remove('is-scrambling')
        })
      }

      const scramble = () => {
        if (scrambling || !revealed) return
        if (dirty) collect()
        const list = letters.filter((l) => l.orig.trim())
        if (!list.length) return
        scrambling = true
        list.forEach((l) => (l.el.style.width = `${l.w}px`)) // lock widths: no reflow while glyphs change
        const t0 = performance.now()
        let lastSwap = -1e3
        const step = (now) => {
          if (!alive) return
          const t = now - t0
          const swap = t - lastSwap > 48
          if (swap) lastSwap = t
          let done = true
          list.forEach((l, k) => {
            if (t >= 140 + k * 34) {
              if (l.el.textContent !== l.orig) {
                l.el.textContent = l.orig
                l.el.classList.remove('is-scrambling')
              }
            } else {
              done = false
              if (swap) {
                l.el.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
                l.el.classList.add('is-scrambling')
              }
            }
          })
          if (done) {
            restoreLetters()
            scrambling = false
            scrambleRaf = 0
          } else {
            scrambleRaf = requestAnimationFrame(step)
          }
        }
        scrambleRaf = requestAnimationFrame(step)
      }

      // Pointer effects only exist for a real mouse/trackpad on wide screens
      const mm = gsap.matchMedia()
      mm.add(FINE_POINTER, () => {
        const onMove = (ev) => {
          if (progress >= 1) return // hero is off screen: stay asleep
          pointer.x = ev.clientX
          pointer.y = ev.clientY
          pointer.on = true
          request()
        }
        const onLeaveWindow = () => {
          pointer.on = false
          request()
        }
        const onOver = (ev) => {
          if (hovered) return
          const el = ev.target
          if (el instanceof HTMLElement && el.dataset.ch !== undefined) {
            hovered = true
            scramble()
          }
        }
        const onLeaveTitle = () => (hovered = false)

        window.addEventListener('pointermove', onMove, { passive: true })
        document.documentElement.addEventListener('pointerleave', onLeaveWindow)
        title.addEventListener('pointerover', onOver)
        title.addEventListener('pointerleave', onLeaveTitle)
        return () => {
          window.removeEventListener('pointermove', onMove)
          document.documentElement.removeEventListener('pointerleave', onLeaveWindow)
          title.removeEventListener('pointerover', onOver)
          title.removeEventListener('pointerleave', onLeaveTitle)
          pointer.on = false
          request()
        }
      })

      return () => {
        alive = false
        cancelWait()
        clearTimeout(checkTimer)
        cancelAnimationFrame(raf)
        cancelAnimationFrame(scrambleRaf)
        observer.disconnect()
        trigger.kill()
        mm.revert()
        restoreLetters()
        // Hand the letters back exactly as the reveal left them
        if (revealed) letters.forEach((l) => gsap.set(l.el, { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1 }))
        delete title.dataset.live
      }
    },
    { dependencies: [reduced], revertOnUpdate: true }
  )
}
