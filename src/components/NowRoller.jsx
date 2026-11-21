import { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { useReducedMotion } from '../lib/motion'
import { revealDelay, whenRevealsAllowed } from '../lib/intro'

/** "Plain *highlighted* text" → text with the starred part in white. */
const Rich = ({ text }) =>
  text.split('*').map((part, i) =>
    i % 2 ? (
      <span key={i} className="text-white">
        {part}
      </span>
    ) : (
      part
    )
  )

/**
 * NowRoller — a one-line vertical roller that cycles through short facts. All facts share one
 * grid cell, so the line is as wide/tall as the longest one and nothing around it shifts.
 * Starts after the intro, pauses while off screen. Calm mode shows `staticText` instead.
 * Screen readers always get `staticText` (the roller itself is aria-hidden).
 */
const NowRoller = ({ items, staticText, interval = 3.2 }) => {
  const ref = useRef(null)
  const reduced = useReducedMotion()

  useGSAP(
    (_, contextSafe) => {
      const els = gsap.utils.toArray('[data-roll]', ref.current)
      if (reduced || els.length < 2) return
      gsap.set(els.slice(1), { yPercent: 110, autoAlpha: 0 })

      let index = 0
      let call = null
      let tl = null
      let onScreen = true
      const next = () => {
        const cur = els[index]
        index = (index + 1) % els.length
        tl = gsap.timeline({ defaults: { duration: 0.75, ease: 'expo.inOut' } })
        tl.to(cur, { yPercent: -110, autoAlpha: 0 }, 0).fromTo(els[index], { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1 }, 0)
        call = gsap.delayedCall(interval, next)
        if (!onScreen) call.pause()
      }

      // contextSafe: the queue may be released from inside the preloader's own GSAP context,
      // which must not adopt (and later revert) our roller
      const cancel = whenRevealsAllowed(
        contextSafe(() => {
          call = gsap.delayedCall(revealDelay() + interval + 0.8, next)
          if (!onScreen) call.pause()
        })
      )

      const io = new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting
        if (call) onScreen ? call.resume() : call.pause()
      })
      io.observe(ref.current)

      return () => {
        cancel()
        io.disconnect()
        call?.kill()
        tl?.kill()
      }
    },
    { scope: ref, dependencies: [reduced, interval], revertOnUpdate: true }
  )

  return (
    <span ref={ref} className="relative inline-grid min-w-0">
      <span className="sr-only">{staticText.replaceAll('*', '')}</span>
      {reduced ? (
        <span aria-hidden="true">
          <Rich text={staticText} />
        </span>
      ) : (
        <span aria-hidden="true" className="grid overflow-hidden">
          {items.map((text) => (
            <span key={text} data-roll className="col-start-1 row-start-1 block">
              <Rich text={text} />
            </span>
          ))}
        </span>
      )}
    </span>
  )
}

export default NowRoller
