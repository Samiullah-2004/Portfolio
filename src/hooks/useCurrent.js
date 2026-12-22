import { useEffect, useState } from 'react'

/**
 * Which child (marked `data-step`) of `ref` is crossing a horizontal line in the window?
 * `line` is the height of that line as a percentage, [side by side, stacked].
 */
export function useCurrent(ref, [wide, narrow] = [50, 68]) {
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px), ((max-height: 500px) and (orientation: landscape))')
    let io
    const start = () => {
      io?.disconnect()
      const at = mq.matches ? wide : narrow
      io = new IntersectionObserver(
        (entries) => entries.forEach((e) => e.isIntersecting && setCurrent(Number(e.target.dataset.step))),
        { rootMargin: `-${at}% 0px -${100 - at}% 0px` }
      )
      ref.current?.querySelectorAll('[data-step]').forEach((el) => io.observe(el))
    }
    start()
    mq.addEventListener('change', start)
    return () => {
      io.disconnect()
      mq.removeEventListener('change', start)
    }
  }, [ref, wide, narrow])
  return current
}
