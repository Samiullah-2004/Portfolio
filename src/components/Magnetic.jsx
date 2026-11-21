import { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '../lib/motion'

const FINE_POINTER = '(hover: hover) and (pointer: fine)'

/**
 * Magnetic — wraps a button so it is pulled toward the cursor and springs back when the
 * cursor leaves. The child marked `data-magnet-inner` (the label) travels a little further,
 * which gives the pull a sense of depth.
 *
 * The wrapper moves, not the button, so the button keeps its own CSS hover/press transitions.
 * Mouse/trackpad only; touch and calm mode get a plain, static button.
 */
const Magnetic = ({ children, strength = 0.32, className = '' }) => {
  const ref = useRef(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      const el = ref.current
      if (reduced || !el) return
      const inner = el.querySelector('[data-magnet-inner]')
      const mm = gsap.matchMedia()

      mm.add(FINE_POINTER, () => {
        const targets = [el, inner].filter(Boolean)
        let to = null // quickTo setters, created fresh on every enter (the spring-back kills the old ones)
        let rest = null // the wrapper's untransformed centre, measured on enter

        const onEnter = () => {
          gsap.killTweensOf(targets)
          const make = (t, p) => gsap.quickTo(t, p, { duration: 0.5, ease: 'power3.out' })
          to = { x: make(el, 'x'), y: make(el, 'y'), ix: inner && make(inner, 'x'), iy: inner && make(inner, 'y') }
          const r = el.getBoundingClientRect()
          rest = {
            x: r.left + r.width / 2 - gsap.getProperty(el, 'x'),
            y: r.top + r.height / 2 - gsap.getProperty(el, 'y'),
          }
        }
        const onMove = (e) => {
          if (!rest) onEnter()
          const dx = e.clientX - rest.x
          const dy = e.clientY - rest.y
          to.x(dx * strength)
          to.y(dy * strength)
          to.ix?.(dx * strength * 0.45)
          to.iy?.(dy * strength * 0.45)
        }
        const onLeave = () => {
          rest = null
          gsap.to(targets, { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1, 0.32)', overwrite: true })
        }

        el.addEventListener('pointerenter', onEnter)
        el.addEventListener('pointermove', onMove)
        el.addEventListener('pointerleave', onLeave)
        return () => {
          el.removeEventListener('pointerenter', onEnter)
          el.removeEventListener('pointermove', onMove)
          el.removeEventListener('pointerleave', onLeave)
          gsap.killTweensOf(targets)
          gsap.set(targets, { x: 0, y: 0 })
        }
      })
      return () => mm.revert()
    },
    { scope: ref, dependencies: [reduced, strength], revertOnUpdate: true }
  )

  return (
    <span ref={ref} className={`inline-block ${className}`}>
      {children}
    </span>
  )
}

export default Magnetic
