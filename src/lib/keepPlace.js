// Turning a phone (or resizing a window) changes how tall every section is, which would leave the
// visitor somewhere else on the page. This remembers what they were reading and goes back to it.

import { useEffect } from 'react'
import { scrollToTarget } from '../hooks/useLenis.jsx'

const BLOCKS = '#main section, #contact'

/** Where words are read, as a share of the window: on phones and tablets they sit below the 3D picture. */
const readingLine = () => {
  const W = document.documentElement.clientWidth
  const H = window.innerHeight
  return W < 1024 && !(H <= 500 && W > H) ? 0.72 : 0.5
}
const holds = (y) => (el) => {
  const r = el.getBoundingClientRect()
  return r.top <= y && r.bottom > y
}

/** What is being read: the block on the reading line, the step or stop in it, and how far through we are. */
const look = () => {
  const line = window.innerHeight * readingLine()
  const block = [...document.querySelectorAll(BLOCKS)].find(holds(line))
  if (!block) {
    const run = document.documentElement.scrollHeight - window.innerHeight
    return { part: run > 0 ? window.scrollY / run : 0 }
  }
  const stops = [...block.querySelectorAll('[data-stop], [data-keep]')]
  let stop = stops.find(holds(line))
  if (!stop) {
    let best = window.innerHeight
    stops.forEach((s) => {
      const r = s.getBoundingClientRect()
      const away = Math.abs((r.top + r.bottom) / 2 - line)
      if (away < best) {
        best = away
        stop = s
      }
    })
  }
  const r = block.getBoundingClientRect()
  return { block, stop, part: (line - r.top) / r.height }
}

const goBack = ({ block, stop, part }) => {
  const H = window.innerHeight
  const at = readingLine()
  let y
  if (stop?.isConnected) {
    const r = stop.getBoundingClientRect()
    y = window.scrollY + r.top + Math.min(r.height / 2, H * (at > 0.5 ? 0.24 : 0.42)) - H * at
  } else if (block?.isConnected) {
    const r = block.getBoundingClientRect()
    y = window.scrollY + r.top + r.height * part - H * at
  } else y = (document.documentElement.scrollHeight - H) * part
  scrollToTarget(Math.max(0, Math.round(y)), { immediate: true })
}

export function useKeepPlace() {
  useEffect(() => {
    // The page's own width. On a computer that is the window's, or the scrollbar coming and going
    // would count as a new size; on a phone it is the document's, as zooming changes the window's.
    const wide = () => {
      const page = document.documentElement.clientWidth
      return window.innerWidth - page < 40 ? window.innerWidth : page
    }
    let width = wide()
    let place // undefined: nothing known yet, null: at the top
    let turning = false
    let raf = 0
    let timers = []
    const save = () => {
      raf = 0
      if (!turning) place = window.scrollY < window.innerHeight * 0.4 ? null : look()
    }
    const onScroll = () => {
      if (!turning && wide() === width) raf ||= requestAnimationFrame(save)
    }
    const onResize = () => {
      // height alone changes when a phone hides its address bar or opens the keyboard
      if (wide() === width) return
      width = wide()
      turning = true
      timers.forEach(clearTimeout)
      const back = () => {
        if (place) goBack(place)
        else if (place === null && window.scrollY > window.innerHeight * 0.4) scrollToTarget(0, { immediate: true })
      }
      timers = [0, 120, 400].map((ms) => setTimeout(back, ms)) // again once pictures and words have settled
      timers.push(setTimeout(() => (turning = false), 520))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      cancelAnimationFrame(raf)
      timers.forEach(clearTimeout)
    }
  }, [])
}
