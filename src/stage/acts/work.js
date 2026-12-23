// Work: a theatre of light. The reactor lies under a floating screen and throws a fan of light up
// to it. A new project breaks the picture into tiles that rise off the screen, turn through the
// beam and settle as the next picture. After the last project the screen folds into a small wall
// with one thumbnail for every other project.
//
// hears: near (start loading pictures), step (index into workSteps, WALL = the small wall),
//        point (thumbnail index or -1), hover (true while the mouse is on the screen), ask (say rects again)
// says:  rects { screen, wall: [...] } in window pixels, for the page's clickable areas

import * as THREE from 'three'
import { createFloor, createPane } from '../workExtras.js'
import { fit } from '../workFit.js'
import { ATLAS_COLS, ATLAS_ROWS, createScreen, SPREAD } from '../workScreen.js'
import { rest, steps, WALL } from '../workSteps.js'

const W = 6.4
const H = 3.6
const LENS = new THREE.Vector3(0, -2.42, 0.5)
const THUMB = new THREE.Vector2(2.04, 1.1475)
const GAP = 0.15
const ALL_TILES_TURNED = (0.5 + SPREAD) / (1 + SPREAD) + 0.01

const ease = (now, to, k) => now + (to - now) * k
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Centres of the thumbnails: rows of 2, 3, 2 like bricks */
const slots = (() => {
  const rows = rest.length === 7 ? [2, 3, 2] : Array.from({ length: Math.ceil(rest.length / 3) }, (_, i) => Math.min(3, rest.length - i * 3))
  const out = []
  rows.forEach((n, r) => {
    const y = ((rows.length - 1) / 2 - r) * (THUMB.y + GAP)
    for (let i = 0; i < n; i++) out.push(new THREE.Vector2((i - (n - 1) / 2) * (THUMB.x + GAP), y))
  })
  return out.slice(0, 8)
})()
const wallHalf = new THREE.Vector2((THUMB.x * 3 + GAP * 2) / 2, (THUMB.y * 3 + GAP * 2) / 2)

// where the small panes float: [x, y, z, width, turn] beside the words / above the words
const PANES = {
  wide: [
    [2.3, -2.55, 0.95, 1.72, -0.2],
    [-2.42, -2.62, 0.2, 1.4, 0.24],
    [2.05, 2.24, -1.7, 1.75, -0.1],
  ],
  compact: [
    [2.28, -2.52, 0.5, 1.72, -0.16],
    [-2.28, -2.52, 0.5, 1.72, 0.16],
    [0, 0, -9, 0.01, 0],
  ],
}

export default function work({ holo, picture, quality, size, emit, renderer }) {
  const group = new THREE.Group()
  const rig = new THREE.Group()
  group.add(rig)
  const set = holo.set()
  const screen = createScreen({ holo, set, lens: LENS, slots, thumb: THUMB })
  const { u } = screen
  const floor = createFloor({ holo, set, count: steps.length + 1 })
  floor.mesh.position.set(0, LENS.y - 0.42, LENS.z)
  const panes = [0, 1, 2].map(() => createPane({ holo, set, none: screen.none }))
  const lamp = set.glow({ size: 2.3, opacity: 0.55, day: 0.12 })
  lamp.position.copy(LENS)
  rig.add(screen.group, floor.mesh, lamp, ...panes.map((p) => p.mesh))

  // ── pictures ───────────────────────────────────────────────────────────
  // just enough pixels for this window, rounded so a small change of size keeps the same files
  const pixels = () => Math.min(quality === 'low' ? 1200 : 1600, Math.max(800, Math.ceil((W * shot.ppu * size.dpr * 1.25) / 200) * 200))
  // the graphics card has the picture now: let the copy in memory go
  const slim = (t) => {
    if (t.userData.aspect) return t
    t.userData.aspect = t.image.width / t.image.height
    if (t.image.close) t.image.close()
    else t.image.width = t.image.height = 1
    return t
  }
  const ready = new Map() // step → { map, half, wall }
  const asked = new Set()
  const small = new Map() // address → texture of a pane
  const load = (i) => {
    if (i < 0 || i > WALL || asked.has(i)) return
    asked.add(i)
    const job = i === WALL ? loadWall() : picture(steps[i].image, { width: pixels() }).then((map) => {
      const a = slim(map).userData.aspect
      ready.set(i, { map, half: new THREE.Vector2(Math.min(W, H * a) / 2, Math.min(H, W / a) / 2), wall: 0 })
    })
    job.catch(() => asked.delete(i)) // offline for a moment: asked again with the next step
    steps[i]?.beside.forEach((src) => {
      if (small.has(src)) return
      small.set(src, null)
      picture(src, { width: 480 }).then((t) => small.set(src, slim(t)), () => small.delete(src))
    })
  }
  /** All thumbnails in one texture, so the whole wall is one draw call */
  const loadWall = async () => {
    const cw = 512
    const ch = 288
    const c = document.createElement('canvas')
    c.width = cw * ATLAS_COLS
    c.height = ch * ATLAS_ROWS
    const g = c.getContext('2d')
    g.imageSmoothingQuality = 'high'
    // one a frame, so scrolling stays smooth meanwhile
    for (const [i, p] of rest.slice(0, slots.length).entries()) {
      const img = new Image()
      img.src = p.images[0]
      await img.decode()
      await new Promise(requestAnimationFrame)
      const k = Math.max(cw / img.naturalWidth, ch / img.naturalHeight)
      const sw = cw / k
      const sh = ch / k
      g.drawImage(img, (img.naturalWidth - sw) / 2, 0, sw, sh, (i % ATLAS_COLS) * cw, Math.floor(i / ATLAS_COLS) * ch, cw, ch)
    }
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    renderer.initTexture(map)
    c.width = c.height = 1
    ready.set(WALL, { map, half: wallHalf, wall: 1 })
  }

  // ── what is shown ──────────────────────────────────────────────────────
  let want = 0
  let shown = -1
  let next = -1
  let hover = false
  let point = -1
  let begun = false
  let first = 0 // the first picture grows out of the beam once it is there
  let busy = 0
  let kick = 0
  let sweep = 1
  let stepNow = 0
  let shot = fit(size, { wide: W + 0.5, top: 2, bottom: -3 })
  let compact = size.compact
  let rects = null

  const wear = (side, i) => {
    const r = ready.get(i)
    u[`uMap${side}`].value = r.map
    u[`uHalf${side}`].value.copy(r.half)
    u[`uWall${side}`].value = r.wall
  }
  const settle = (i) => {
    shown = i
    next = -1
    u.uU.value = 0
    u.uFlip.value = 0
    wear('A', i)
  }
  const near = () => {
    if (!begun) return
    ;[want, want + 1, want + 2, want - 1].forEach(load)
  }

  const begin = () => {
    begun = true
    near()
  }

  const change = (dt, calm) => {
    if (shown < 0) {
      if (!ready.has(want)) return
      settle(want)
      u.uHalf.value.copy(u.uHalfA.value)
      return
    }
    if (calm) {
      if (want !== shown || next >= 0) if (ready.has(want)) settle(want)
      return
    }
    if (next < 0) {
      if (want === shown || !ready.has(want)) return
      next = want
      wear('B', next)
    }
    let rate = 1 / 1.75
    if (want === shown) rate *= -1.3
    else if (want !== next) {
      rate *= 1.7
      // every tile already carries the new picture: go straight on to the one after it
      if (u.uU.value > ALL_TILES_TURNED && ready.has(want)) {
        wear('A', next)
        shown = next
        next = want
        wear('B', next)
        u.uU.value = 1 - u.uU.value
        u.uFlip.value = 1 - u.uFlip.value
      }
    }
    u.uU.value += rate * dt
    if (u.uU.value >= 1) {
      settle(next)
      sweep = 0
    } else if (u.uU.value <= 0) settle(shown)
  }

  return {
    group,
    layout(s) {
      compact = s.compact
      shot = compact ? fit(s, { wide: W + 0.32, top: 1.95, bottom: -3.05 }) : fit(s, { wide: W + 0.55, top: s.sideways ? 1.95 : 2.35, bottom: -3.3 })
      const spots = compact ? PANES.compact : PANES.wide
      panes.forEach((p, i) => {
        const [at, y, z, w, turn] = spots[i]
        let x = at
        if (!compact && i === 0) {
          // keep clear of the WhatsApp button in the corner
          const over = shot.left((x + w / 2) * 1.1) - (s.w - 112)
          if (over > 0) x -= over / shot.ppu
        }
        p.spot = [x, y, z, w, turn]
        p.mesh.position.set(x, y, z)
        p.mesh.rotation.y = turn
        p.width = w
      })
      const rect = (x, y, w, h) => ({ left: shot.left(x - w / 2), top: shot.down(y + h / 2), width: w * shot.ppu, height: h * shot.ppu })
      rects = { screen: rect(0, 0, W, H), wall: slots.map((c) => rect(c.x, c.y, THUMB.x, THUMB.y)) }
      emit('rects', rects)
    },
    camera(p, out) {
      const wide = compact ? 0 : 1
      // a slow walk past the screen, a step back while the picture changes
      out.look.set(0, shot.y, 0)
      out.pos.set((-0.95 + p * 1.7) * wide, shot.y + (compact ? 0.9 : 1.35), shot.distance + kick * 0.55)
      out.shift.set(shot.shiftX, shot.shiftY)
      out.sway = compact ? 0 : 0.34
    },
    reactor(p, out, f) {
      out.pos.set(LENS.x, LENS.y - 0.12, LENS.z)
      out.rot.set(-1.02 - kick * 0.1, 0, f.calm ? 0 : Math.sin(f.t * 0.5) * 0.03)
      out.scale = 0.76
      out.power = 1 + busy * 0.9
    },
    update(f) {
      const { dt, calm } = f
      if (!begun) begin()
      const k = calm ? 1 : 1 - Math.exp(-dt * 5)
      // the flight onwards leads through the screen: it has gone back into the beam before the camera is there
      const leaving = !calm && !f.inside && f.p === 1 ? f.travel : 0
      set.fade(Math.min(f.vis, 1 - smooth(0.16, 0.42, leaving)))
      change(dt, calm)

      first = calm ? (shown >= 0 ? 1 : 0) : Math.min(1, first + (shown >= 0 ? dt / 1.9 : 0))
      u.uBuild.value = Math.min(first, calm ? 1 : Math.min(smooth(0.42, 1, f.vis), 1 - smooth(0, 0.24, leaving)))
      const still = next < 0 && u.uBuild.value > 0.9995
      busy = ease(busy, still ? 0 : 1, k)
      kick = ease(kick, next >= 0 ? 1 : 0, calm ? 1 : 1 - Math.exp(-dt * 3))
      u.uOpen.value = ease(u.uOpen.value, still ? (hover ? -0.35 : 0) : 1, k)
      u.uPower.value = 1 + busy * 0.5
      const flat = still && !u.uWallA.value
      screen.face.visible = flat
      screen.tiles.visible = !flat
      sweep = calm ? 1 : Math.min(1, sweep + dt / 1.1)
      u.uSweep.value = sweep
      u.uHalf.value.lerp(next >= 0 && u.uU.value > 0.45 ? u.uHalfB.value : u.uHalfA.value, k)

      // thumbnails
      const hot = u.uHot.value
      let any = 0
      const wall = shown === WALL
      for (let i = 0; i < hot.length; i++) {
        hot[i] = ease(hot[i], wall && i === point ? 1 : 0, calm ? 1 : 1 - Math.exp(-dt * 9))
        any = Math.max(any, hot[i])
      }
      u.uAnyHot.value = any

      // panes: the other screenshots of what is on the screen
      const of = steps[next >= 0 ? next : shown]
      panes.forEach((p, i) => {
        const src = shown >= 0 && first > 0.7 && f.vis > 0.75 ? of?.beside[i] : null
        p.show((src && small.get(src)) || null)
        p.update(dt, calm, p.width)
        const [x, y, z] = p.spot
        const depth = 0.16 + z * 0.1
        p.mesh.position.x = x + f.pointer.x * depth
        p.mesh.position.y = y + f.pointer.y * depth * 0.7 + (calm ? 0 : Math.sin(f.t * 0.55 + i * 2.1) * 0.035)
        p.u.uDim.value = i === 2 ? 0.34 : 0.12
      })
      rig.rotation.y = f.pointer.x * 0.035
      rig.rotation.x = -f.pointer.y * 0.02

      stepNow = ease(stepNow, want, calm ? 1 : 1 - Math.exp(-dt * 6))
      floor.uniforms.uStep.value = stepNow
      set.level_(lamp.material, 1 + busy * 0.6)
    },
    message(type, data) {
      if (type === 'step') {
        want = data
        near()
      } else if (type === 'point') point = data
      else if (type === 'hover') hover = data
      else if (type === 'near' && !begun) begin()
      else if (type === 'ask' && rects) emit('rects', rects)
    },
  }
}
