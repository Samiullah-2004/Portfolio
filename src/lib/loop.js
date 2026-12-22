// One requestAnimationFrame loop for the whole site. Smooth scrolling runs first, so everything
// after it in the same frame (the 3D wall) already sees the new scroll position.

const steps = []
let last = 0
let raf = 0

const tick = (time) => {
  raf = requestAnimationFrame(tick)
  const dt = Math.min(0.25, (time - last) / 1000 || 0.016)
  last = time
  for (const step of steps) step.fn(time, dt)
}

/** Run `fn(timeMs, deltaSeconds)` every frame. Lower `order` runs earlier. Returns a stop function. */
export function onFrame(fn, order = 10) {
  const step = { fn, order }
  steps.push(step)
  steps.sort((a, b) => a.order - b.order)
  if (!raf) {
    last = performance.now()
    raf = requestAnimationFrame(tick)
  }
  return () => {
    const at = steps.indexOf(step)
    if (at < 0) return // already stopped
    steps.splice(at, 1)
    if (!steps.length) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }
}
