// Behind the inner pages: the reactor hangs large and far off to the side, turning slowly.
// It never sits behind words: on pages for reading it fades out as the text comes up, and on phones,
// where there is no free side, only a page with nothing to read ('solo') shows it.
import * as THREE from 'three'

export default function backdrop({ size }) {
  const group = new THREE.Group()
  let solo = false
  // how much of the reactor is there: on pages for reading it goes as the words come up
  const there = (p) => {
    if (solo) return 1
    const down = act.place ? (p * (act.place.end - act.place.start)) / size.h : 0 // in windows
    return size.compact || size.sideways ? 0 : 1 - THREE.MathUtils.smoothstep(down, 0.12, 0.5)
  }
  const act = {
    group,
    quiet: true, // the flight away from here keeps clear of the page's last words
    message(type, data) {
      if (type === 'solo') solo = data
    },
    camera(p, out) {
      out.pos.set(0, 0.2 - p * 3.4, 9 - p * 1.2)
      out.look.set(0, -p * 3.4, 0)
      out.shift.set(size.compact ? 0.35 : 0.72, size.compact ? 0.62 : 0.1)
      out.sway = 0.5
      out.shade = there(p) * 0.8 // by day its shade goes with it, so the words stand on bright ground
    },
    reactor(p, out, f) {
      out.pos.set(0, -p * 2.2, -5.5)
      out.rot.set(0.16, -0.62 + Math.sin(f.t * 0.12) * 0.22, 0.08)
      out.scale = size.compact ? 1.5 : 2.7
      out.power = 0.4
      out.show = there(p)
    },
  }
  return act
}
