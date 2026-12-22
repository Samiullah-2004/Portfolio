import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { dismissMotionOffer, setReducedMotion, shouldOfferReducedMotion, useReducedMotion } from '../lib/motion'
import { useOpen } from '../lib/intro'

/**
 * Shown once, only to visitors whose device asks for reduced motion: the site animates by
 * default, so they get a one-tap way to calm it down.
 */
export const MotionHint = () => {
  const [state, setState] = useState('idle') // idle → shown → hidden
  const reduced = useReducedMotion()
  const open = useOpen()

  useEffect(() => {
    if (!open || !shouldOfferReducedMotion()) return
    const timer = window.setTimeout(() => {
      // the visitor may have switched animations off (or chosen) in the meantime
      if (!shouldOfferReducedMotion()) return
      dismissMotionOffer() // offered once; never nag
      setState('shown')
    }, 3400)
    return () => window.clearTimeout(timer)
  }, [open])

  // On its own, so changing page while it is up doesn't stop it from leaving
  useEffect(() => {
    if (state !== 'shown') return
    const timer = window.setTimeout(() => setState('hidden'), 14000)
    return () => window.clearTimeout(timer)
  }, [state])

  if (state === 'idle') return null
  // switched off from the menu/footer while the offer is up: it no longer applies
  const visible = state === 'shown' && !reduced

  return (
    <div
      role="status"
      aria-hidden={!visible}
      inert={!visible}
      className={`cut fixed bottom-4 left-4 z-[80] flex w-max max-w-[calc(100vw-7rem)] items-center gap-2 border border-line bg-sheet py-2 pl-4 pr-2 text-[15px] text-soft shadow-[0_14px_40px_rgb(15_26_79/0.18)] transition-all duration-500 ease-tile ${
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
      }`}
    >
      <span className="hidden sm:inline">Animations are on.</span>
      <button
        type="button"
        onClick={() => {
          setReducedMotion(true)
          setState('hidden')
        }}
        className="cut min-h-10 bg-[#0f42cf] px-3.5 font-semibold text-white transition-colors hover:bg-saffron hover:text-[#0f1a4f]"
      >
        Reduce motion
      </button>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => setState('hidden')}
        className="grid h-10 w-10 place-items-center transition-colors hover:text-ink"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
