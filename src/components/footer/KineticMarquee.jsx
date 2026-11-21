import { useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '../../lib/motion'
import { Spinner } from '../SectionHeading'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const OUTLINE =
  'text-transparent [-webkit-text-stroke:1px_rgba(237,237,237,0.6)] md:[-webkit-text-stroke:1.5px_rgba(237,237,237,0.6)]'

const Phrase = () => (
  <span className="flex shrink-0 items-center gap-[0.22em] pr-[0.22em]">
    <span className={OUTLINE}>Let's</span>
    <span className={OUTLINE}>build</span>
    <span className={OUTLINE}>something</span>
    <span className="text-neon">great</span>
    <Spinner className="mx-[0.08em] h-[0.42em] w-[0.42em]" duration="8s" />
  </span>
)

/** One run of the phrase, long enough to cover the widest screen. Two runs make a seamless loop. */
const Run = ({ runRef }) => (
  <span ref={runRef} className="flex shrink-0 items-center">
    <Phrase />
    <Phrase />
  </span>
)

/**
 * Giant edge-to-edge wordmark: drifts on its own, then races, flips direction and leans
 * with the scroll velocity. The loop only runs while the footer is on screen.
 * With animations off it becomes a calm, static two-line heading.
 */
const KineticMarquee = () => {
  const reduced = useReducedMotion()
  const clipRef = useRef(null)
  const trackRef = useRef(null)
  const runRef = useRef(null)

  useGSAP(
    () => {
      if (reduced) return
      const track = trackRef.current
      const run = runRef.current
      if (!track || !run) return

      let runW = run.offsetWidth
      const ro = new ResizeObserver(() => (runW = run.offsetWidth))
      ro.observe(run)

      const setX = gsap.quickSetter(track, 'x', 'px')
      const setSkew = gsap.quickSetter(track, 'skewX', 'deg')
      let x = 0
      let dir = -1 // -1 → drifts left (scrolling down), 1 → right (scrolling up)
      let target = 0 // latest scroll velocity (px/s), decays when scrolling stops
      let vel = 0 // smoothed
      let skew = 0
      let running = false

      const tick = (_time, deltaMs) => {
        const dt = Math.min(deltaMs, 50) / 1000
        target *= Math.pow(0.04, dt) // fade out quickly once the wheel stops
        vel += (target - vel) * Math.min(1, dt * 8)
        const mag = Math.min(Math.abs(vel) / 380, 9)
        const base = Math.max(40, window.innerWidth * 0.035) // px/s
        x += dir * base * (1 + mag) * dt
        if (runW > 0) x = gsap.utils.wrap(-runW, 0, x)
        skew += (gsap.utils.clamp(-12, 12, -dir * mag * 2) - skew) * Math.min(1, dt * 7)
        setX(x)
        setSkew(skew)
      }

      const start = () => {
        if (running) return
        running = true
        gsap.ticker.add(tick)
      }
      const stop = () => {
        running = false
        gsap.ticker.remove(tick)
      }

      const st = ScrollTrigger.create({
        trigger: clipRef.current,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => (self.isActive ? start() : stop()),
        onUpdate: (self) => {
          const v = self.getVelocity()
          target = v
          if (Math.abs(v) > 60) dir = v > 0 ? -1 : 1
        },
      })
      if (st.isActive) start()

      return () => {
        stop()
        ro.disconnect()
      }
    },
    { dependencies: [reduced], revertOnUpdate: true }
  )

  if (reduced) {
    return (
      <div className="container-page">
        <p data-reveal="fade" aria-hidden="true" className="font-anton text-[clamp(3rem,11vw,8.5rem)] uppercase leading-[0.95] tracking-tight">
          <span className={`block ${OUTLINE}`}>Let's build</span>
          <span className="block">
            <span className={OUTLINE}>Something</span> <span className="text-neon">great</span>
          </span>
        </p>
      </div>
    )
  }

  return (
    <div
      ref={clipRef}
      data-marquee
      aria-hidden="true"
      className="relative overflow-hidden border-y border-white/10 py-[clamp(0.75rem,2vw,1.75rem)] [mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)]"
    >
      <div data-reveal>
        <div
          ref={trackRef}
          className="flex w-max select-none font-anton text-[clamp(4.5rem,19vw,16.5rem)] uppercase leading-[1.05] tracking-tight will-change-transform md:text-[clamp(6rem,15vw,16.5rem)]"
        >
          <Run runRef={runRef} />
          <Run />
        </div>
      </div>
    </div>
  )
}

export default KineticMarquee
