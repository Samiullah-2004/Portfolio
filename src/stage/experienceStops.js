import { useEffect } from 'react'
import { tell } from '../lib/stage'

/**
 * Tells an act where its beats are on the page. Every element marked `data-stop` inside `ref` is a
 * beat; the act hears "stops": the scroll positions (px) at which each one is comfortable to read.
 */
export function useStops(act, ref) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0
    const measure = () => {
      raf = 0
      const W = window.innerWidth
      const H = window.innerHeight
      const under = W < 1024 && !(H <= 500 && W > H) // words sit below the picture
      const line = H * (under ? 0.74 : 0.5)
      const y = window.scrollY
      const beats = [...el.querySelectorAll('[data-stop]')]
      if (!beats.length) return // the plain page has none
      const list = beats.map((s) => {
        const r = s.getBoundingClientRect()
        // a block taller than its reading area counts from its top
        const half = Math.min(r.height / 2, H * (under ? 0.24 : 0.42))
        return Math.round(r.top + y + half - line)
      })
      tell(act, 'stops', list)
    }
    const ask = () => (raf ||= requestAnimationFrame(measure))
    const ro = new ResizeObserver(ask)
    ro.observe(document.body)
    window.addEventListener('resize', ask)
    ask()
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', ask)
      cancelAnimationFrame(raf)
    }
  }, [act, ref])
}
