import { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '../../lib/motion'

gsap.registerPlugin(useGSAP)

const FINE = '(hover: hover) and (pointer: fine)'

/**
 * A link whose pill is pulled toward the mouse (the hit area stays put, so it never jitters)
 * and springs back on leave. Touch screens and calm mode get a normal link.
 */
const MagneticLink = ({ children, className = '', pillClassName = '', strength = 0.4, ...rest }) => {
  const ref = useRef(null)
  const reduced = useReducedMotion()

  useGSAP(
    () => {
      if (reduced) return
      const mm = gsap.matchMedia()
      mm.add(FINE, () => {
        const el = ref.current
        const pill = el.querySelector('[data-mag-pill]')
        const inner = el.querySelector('[data-mag-inner]')
        const px = gsap.quickTo(pill, 'x', { duration: 0.6, ease: 'power3.out' })
        const py = gsap.quickTo(pill, 'y', { duration: 0.6, ease: 'power3.out' })
        const ix = gsap.quickTo(inner, 'x', { duration: 0.6, ease: 'power3.out' })
        const iy = gsap.quickTo(inner, 'y', { duration: 0.6, ease: 'power3.out' })
        let rect = null

        const onEnter = () => (rect = el.getBoundingClientRect())
        const onMove = (e) => {
          if (!rect) rect = el.getBoundingClientRect()
          const dx = e.clientX - (rect.left + rect.width / 2)
          const dy = e.clientY - (rect.top + rect.height / 2)
          px(dx * strength)
          py(dy * strength)
          ix(dx * strength * 0.35)
          iy(dy * strength * 0.35)
        }
        const onLeave = () => {
          rect = null
          ;[pill, inner].forEach((t) => gsap.to(t, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)', overwrite: true }))
        }
        el.addEventListener('pointerenter', onEnter)
        el.addEventListener('pointermove', onMove, { passive: true })
        el.addEventListener('pointerleave', onLeave)
        return () => {
          el.removeEventListener('pointerenter', onEnter)
          el.removeEventListener('pointermove', onMove)
          el.removeEventListener('pointerleave', onLeave)
        }
      })
      return () => mm.revert()
    },
    { dependencies: [reduced], revertOnUpdate: true }
  )

  return (
    <a ref={ref} className={`group inline-block p-2 -m-2 ${className}`} {...rest}>
      <span data-mag-pill className={`flex items-center will-change-transform ${pillClassName}`}>
        <span data-mag-inner className="flex items-center gap-2.5">
          {children}
        </span>
      </span>
    </a>
  )
}

export default MagneticLink
