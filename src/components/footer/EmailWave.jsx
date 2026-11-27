import { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { Check, Copy } from 'lucide-react'
import { useReducedMotion } from '../../lib/motion'
import { useCopyEmail } from '../../hooks/useCopyEmail'
import { site } from '../../data/site'

gsap.registerPlugin(useGSAP)

const chars = [...site.email]

/** One layer of the address: each letter has an outer span (click wave) and an inner span (hover lift). */
const Letters = ({ layer }) =>
  chars.map((c, i) => (
    <span key={i} data-wave={layer} className="inline-block">
      <span data-lift={layer} className="inline-block">
        {c}
      </span>
    </span>
  ))

/**
 * The e-mail address as one huge line. Letters near the pointer lift like a wave (mouse only);
 * clicking or tapping copies it: a neon sweep runs across the letters and a confirmation pops up.
 */
const EmailWave = () => {
  const reduced = useReducedMotion()
  const { copied, copy } = useCopyEmail()
  const rootRef = useRef(null)
  const neonRef = useRef(null)
  const api = useRef({ celebrate: () => {} })

  useGSAP(
    (context, contextSafe) => {
      const root = rootRef.current
      const neon = neonRef.current

      if (reduced) {
        // Calm: a short fade of the neon layer, no movement
        api.current.celebrate = contextSafe(() => {
          gsap
            .timeline()
            .set(neon, { clipPath: 'inset(-60% 0% -60% 0%)', autoAlpha: 0 })
            .to(neon, { autoAlpha: 1, duration: 0.2 })
            .to(neon, { autoAlpha: 0, duration: 0.4 }, '+=1.3')
            .set(neon, { clipPath: 'inset(-60% 100% -60% 0%)', autoAlpha: 1 })
        })
        return
      }

      const lifts = [0, 1].map((l) => gsap.utils.toArray(`[data-lift="${l}"]`, root))
      const waves = [0, 1].map((l) => gsap.utils.toArray(`[data-wave="${l}"]`, root))
      // one quickTo per letter drives both layers so they never drift apart
      const liftTo = lifts[0].map((el, i) => gsap.quickTo([el, lifts[1][i]], 'yPercent', { duration: 0.5, ease: 'power3.out' }))
      let centers = []
      let sigma = 30

      const measure = () => {
        sigma = (parseFloat(getComputedStyle(root).fontSize) || 40) * 0.75
        centers = lifts[0].map((el) => {
          const r = el.getBoundingClientRect()
          return r.left + r.width / 2
        })
      }

      const onEnter = (e) => {
        if (e.pointerType !== 'mouse') return
        measure()
      }
      const onMove = (e) => {
        if (e.pointerType !== 'mouse' || !centers.length) return
        centers.forEach((cx, i) => {
          const d = e.clientX - cx
          liftTo[i](-26 * Math.exp(-(d * d) / (2 * sigma * sigma)))
        })
      }
      const onLeave = () => {
        centers = []
        liftTo.forEach((fn) => fn(0))
      }

      root.addEventListener('pointerenter', onEnter)
      root.addEventListener('pointermove', onMove, { passive: true })
      root.addEventListener('pointerleave', onLeave)

      api.current.celebrate = contextSafe(() => {
        const all = [...waves[0], ...waves[1]]
        const n = chars.length
        gsap
          .timeline()
          .to(all, {
            keyframes: { yPercent: [0, -34, 6, 0], ease: 'none' },
            duration: 0.75,
            ease: 'power2.out',
            stagger: (i) => (i % n) * 0.022,
            overwrite: true,
          }, 0)
          .fromTo(neon, { clipPath: 'inset(-60% 100% -60% 0%)' }, { clipPath: 'inset(-60% 0% -60% 0%)', duration: 0.8, ease: 'expo.out' }, 0)
          .to(neon, { clipPath: 'inset(-60% 0% -60% 100%)', duration: 0.9, ease: 'expo.inOut' }, 1.6)
          .set(neon, { clipPath: 'inset(-60% 100% -60% 0%)' })
      })

      return () => {
        root.removeEventListener('pointerenter', onEnter)
        root.removeEventListener('pointermove', onMove)
        root.removeEventListener('pointerleave', onLeave)
        api.current.celebrate = () => {}
      }
    },
    { scope: rootRef, dependencies: [reduced], revertOnUpdate: true }
  )

  const onClick = () => {
    copy()
    api.current.celebrate()
  }

  return (
    <div className="relative">
      <button
        ref={rootRef}
        type="button"
        onClick={onClick}
        data-cursor="view"
        data-cursor-label="Copy"
        aria-label={`Copy e-mail address ${site.email}`}
        className="group relative block max-w-full whitespace-nowrap py-[0.12em] text-left font-anton text-[clamp(1.15rem,5.75vw,6rem)] leading-none tracking-tight text-[#cfcfcf] transition-colors duration-500 hover:text-white focus-visible:text-white"
      >
        <span aria-hidden="true" className="relative block">
          <Letters layer={0} />
          <span
            ref={neonRef}
            className="pointer-events-none absolute inset-0 block text-neon"
            style={{ clipPath: 'inset(-60% 100% -60% 0%)' }}
          >
            <Letters layer={1} />
          </span>
        </span>
        {/* underline that draws in on hover */}
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-px w-full origin-left scale-x-0 bg-neon/70 transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-x-100 group-focus-visible:scale-x-100"
        />
      </button>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 text-[13px] text-muted">
        <span className="relative inline-flex h-9 items-center gap-2.5 overflow-hidden rounded-full border border-white/10 bg-white/[0.03] pl-1.5 pr-4">
          <span
            className={`grid h-6 w-6 place-items-center rounded-full transition-colors duration-300 ${
              copied ? 'bg-neon text-ink' : 'bg-white/10 text-soft'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <Copy className="h-3 w-3" />}
          </span>
          <span aria-live="polite" className={copied ? 'text-white' : ''}>
            {copied ? 'Copied to clipboard' : (
              <>
                <span className="pointer-coarse:hidden">Click</span>
                <span className="hidden pointer-coarse:inline">Tap</span> the address to copy it
              </>
            )}
          </span>
        </span>
      </div>
    </div>
  )
}

export default EmailWave
