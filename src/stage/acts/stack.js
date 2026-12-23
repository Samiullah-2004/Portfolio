// Stack: an atom of tools. The reactor is the nucleus, the five layers of a product are its five
// orbits, and every tool rides one as a small glass chip. The layer being read swells into a ring
// that faces the visitor while the others shrink into the core. A picked tool comes out beside the
// nucleus with threads of light to the tools it is most used with.
//
// hears: icons { name: svg }, layer (-1 = none), pick (name or null), hover (name or null),
//        tap { x, y } in window pixels
// says:  over { name, x, y, r } or null (the chip under the mouse), tap (name)

import * as THREE from 'three'
import { createAtlas } from '../stackAtlas.js'
import { createChips, createRings, createThreads } from '../stackParts.js'
import { indexOf, layerCount, pairsOf, tools } from '../stackTools.js'
import { fit } from '../workFit.js'

const TAU = Math.PI * 2
const N = tools.length
const MAX_PAIRS = 6
const FULL = 3 // radius of every orbit while no layer is chosen
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export default function stack({ holo, quality, size, emit, renderer, camera }) {
  const group = new THREE.Group()
  const set = holo.set()
  const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1)
  none.needsUpdate = true
  const chips = createChips({ holo, count: N, none })
  const rings = createRings({ holo, set, count: layerCount * 2 })
  const threads = createThreads({ holo, set, count: MAX_PAIRS })
  const heart = set.glow({ size: 4.4, opacity: 0.4, day: 0.12 })
  heart.position.z = -0.6
  group.add(chips.mesh, rings.mesh, threads.mesh, heart)

  // ── the orbits ─────────────────────────────────────────────────────────
  const orbits = Array.from({ length: layerCount }, (_, i) => {
    const members = tools.map((t, j) => (t.layer === i ? j : -1)).filter((j) => j >= 0)
    const n = members.length
    const two = n >= 15 // many tools ride in two lanes, so their chips can stay large
    return {
      members, n, two,
      chip: two ? Math.min(0.72, (TAU * 2.18 * 0.86) / Math.ceil(n / 2)) : Math.min(0.86, (TAU * 2.62 * 0.72) / n),
      idle: new THREE.Quaternion(),
      face: new THREE.Quaternion(),
      now: new THREE.Quaternion(),
      a: 0, // how far this layer has come forward
      turn: i * 0.7,
      inner: 1.08 + i * 0.12,
    }
  })

  // ── state of every chip ────────────────────────────────────────────────
  const orbitOf = new Uint8Array(N)
  const slotOf = new Uint8Array(N)
  orbits.forEach((o, i) => o.members.forEach((j, k) => {
    orbitOf[j] = i
    slotOf[j] = k
  }))
  const out = new Float32Array(N) // 0 on its orbit, 1 at its place beside the nucleus
  const goal = new Float32Array(N)
  const hot = new Float32Array(N)
  const spots = Array.from({ length: N }, () => new THREE.Vector4())
  const pairAt = new Int16Array(MAX_PAIRS).fill(-1)
  const drawn = new Float32Array(MAX_PAIRS)
  let layer = -1
  let any = 0 // 0 the whole atom, 1 one layer in front
  let picked = -1
  let last = -1 // the chip the threads belong to, while they fade
  let near = 0 // 0..1 a chip is out
  let hovered = -1
  let over = -1
  let said = false
  let ready = false
  let grow = 0
  let shot = fit(size, { wide: 6.9, top: 3.35, bottom: -3.35 })
  let compact = size.compact

  let building = false
  const build = async (icons) => {
    if (building) return // the logos never change; coming back to this page needs no new picture of them
    building = true
    const atlas = await createAtlas(tools, icons, { cell: quality === 'low' ? 112 : 144, renderer })
    chips.u.uMap.value = atlas.map
    chips.u.uGrid.value = atlas.grid
    chips.aCell.array.set(atlas.cells)
    chips.aCell.needsUpdate = true
    chips.aMono.array.set(atlas.mono)
    chips.aMono.needsUpdate = true
    ready = true
  }

  const choose = (name) => {
    const next = name ? indexOf.get(name) : -1
    if (next === picked) return
    picked = next
    goal.fill(0)
    drawn.fill(0)
    if (picked < 0) return
    last = picked
    pairAt.fill(-1)
    goal[picked] = 1
    spots[picked].set(0.86, -0.02, 1, 1.15)
    const mates = pairsOf(name)
    mates.forEach((m, i) => {
      const j = indexOf.get(m)
      pairAt[i] = j
      goal[j] = 1
      // round the pair of them, leaving the side free where the picked chip is
      const a = 0.74 + (mates.length > 1 ? i / (mates.length - 1) : 0.25) * (TAU - 1.48)
      spots[j].set(Math.cos(a) * 1.92, Math.sin(a) * 1.72, 0.5 + Math.sin(i * 2.4) * 0.15, 0.62)
    })
  }

  // ── which chip is at this point of the window? ─────────────────────────
  const v = new THREE.Vector3()
  const found = { x: 0, y: 0, r: 0 }
  const pos = chips.aPos.array
  const state = chips.aState.array
  const hit = (x, y, slack) => {
    let best = -1
    let depth = -1e9
    for (let j = 0; j < N; j++) {
      if (state[j * 2] < 0.55) continue
      const z = pos[j * 4 + 2]
      if (z < depth) continue
      v.set(pos[j * 4], pos[j * 4 + 1], z).add(group.position)
      const away = v.distanceTo(camera.position)
      v.project(camera)
      const px = (v.x * 0.5 + 0.5) * size.w
      const py = (0.5 - v.y * 0.5) * size.h
      const r = (pos[j * 4 + 3] * 0.5 * size.h) / (2 * Math.tan((camera.fov * Math.PI) / 360) * away)
      if (Math.abs(px - x) > r + slack || Math.abs(py - y) > r + slack) continue
      best = j
      depth = z
      found.x = px
      found.y = py
      found.r = r
    }
    return best
  }

  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const word = { name: '', x: 0, y: 0, r: 0 }

  return {
    group,
    layout(s) {
      compact = s.compact
      shot = fit(s, { wide: compact ? 6.9 : 7.5, top: 3.35, bottom: -3.35 })
    },
    camera(t, o) {
      o.look.set(0, 0, 0)
      o.pos.set(compact ? 0 : -0.7 + t * 1.4, compact ? 0.4 : 0.9 - t * 0.6, shot.distance)
      o.shift.set(shot.shiftX, shot.shiftY)
      o.sway = compact ? 0 : 0.5
    },
    reactor(t, o, f) {
      const k = smooth(0, 1, near)
      o.pos.set(-0.78 * k, 0.02, -0.1)
      o.rot.set(f.pointer.y * -0.18, f.pointer.x * 0.3 + k * 0.32, 0)
      o.scale = 0.86 - k * 0.14
      o.power = 1 + near * 0.35
    },
    update(f) {
      const { dt, calm } = f
      const ease = (r) => (calm ? 1 : 1 - Math.exp(-dt * r))
      const slow = ease(3.2)
      const quick = ease(6)
      // the flight onwards leads through the middle: the atom has folded up before the camera is there
      const leaving = !calm && !f.inside && f.p === 1 ? f.travel : 0
      set.fade(Math.min(f.vis, 1 - smooth(0.1, 0.36, leaving)))
      grow += ((ready ? 1 : 0) - grow) * ease(2.6)
      const born = Math.min(grow, calm ? 1 : Math.min(smooth(0.3, 1, f.vis), 1 - smooth(0, 0.34, leaving)))
      any += ((layer >= 0 ? 1 : 0) - any) * slow
      near += ((picked >= 0 ? 1 : 0) - near) * ease(4.5)

      // the mouse on a chip
      const free = f.inside && f.pointer.active && !compact
      over = free ? hit(f.pointer.px, f.pointer.py, 2) : -1
      if (over >= 0) {
        word.name = tools[over].name
        word.x = found.x
        word.y = found.y
        word.r = found.r
        emit('over', word)
        said = true
      } else if (said) {
        said = false
        emit('over', null)
      }

      let ringAt = 0
      for (let i = 0; i < layerCount; i++) {
        const o = orbits[i]
        o.a += ((i === layer ? 1 : 0) - o.a) * slow
        const a = o.a
        if (!calm) o.turn += dt * (0.13 * (1 - any) + 0.045 * a + 0.16 * (any - a * any)) * (over >= 0 && a > 0.5 ? 0.15 : 1) * (i % 2 ? -1 : 1)
        // tilted like the shells of an atom, or turned to face the visitor
        const drift = calm ? 0 : f.t * 0.05
        o.idle.setFromEuler(e.set(1.13 + Math.sin(drift + i) * 0.06, 0, 0))
        o.now.setFromAxisAngle(v.set(0, 0, 1), (i * Math.PI) / layerCount + 0.2 + drift * 0.3)
        o.idle.premultiply(o.now)
        o.face.setFromEuler(e.set(-0.3, 0.06, 0))
        o.now.copy(o.idle).slerp(o.face, smooth(0, 1, a))

        const small = o.inner + (FULL - o.inner) * (1 - any)
        // the ring steps back to make room for the picked tool and its companions
        const r1 = small + ((o.two ? 2.18 + near * 0.6 : 2.62 + near * 0.35) - small) * a
        const r2 = small + ((o.two ? 2.98 + near * 0.12 : 2.62 + near * 0.35) - small) * a
        const full = Math.max(a, 1 - any)
        const lit = Math.max(a * (1 - near * 0.5), (1 - any) * 0.95, 0.16 * (1 - near * 0.6))

        for (let k = 0; k < o.n; k++) {
          const j = o.members[k]
          // each lane is spaced evenly on its own, also when the number of tools is odd
          const lane = o.two ? (k >> 1) / (k % 2 ? o.n >> 1 : (o.n + 1) >> 1) + (k % 2) / o.n : k / o.n
          const t = (k / o.n + (lane - k / o.n) * a) * TAU + o.turn + (1 - born) * 2.4
          const r = (o.two && k % 2 ? r2 : r1) * (0.12 + 0.88 * born)
          p.set(Math.cos(t) * r, Math.sin(t) * r, 0).applyQuaternion(o.now)
          const back = smooth(-1, 0.7, p.z / Math.max(r, 0.01))
          let light = lit * (0.42 + 0.58 * back + a * 0.3)
          let s = 0.2 + (0.38 - 0.2) * (1 - any)
          s += (o.chip * (1 - near * 0.38) - s) * a
          s *= 0.8 + 0.2 * full
          // the small ones in the core never cross the reactor's light
          if (p.z > -0.3) s *= 1 - any * (1 - a) * (1 - smooth(0.66, 0.9, Math.hypot(p.x + 0.78 * near, p.y)))
          s *= 1 - near * (1 - a) * 0.45

          const g = goal[j]
          out[j] += (g - out[j]) * (g ? quick : ease(4))
          const u = smooth(0, 1, out[j])
          if (u > 0.0005) {
            const q = spots[j]
            p.x += (q.x - p.x) * u
            p.y += (q.y - p.y) * u + (calm ? 0 : Math.sin(f.t * 0.9 + j) * 0.03 * u)
            p.z += (q.z - p.z) * u + Math.sin(u * Math.PI) * 0.7
            s += (q.w - s) * u
            light += (1 - light) * u
          }
          const h = j === hovered || j === over || j === picked ? 1 : 0
          hot[j] += (h - hot[j]) * ease(10)
          const beat = hot[j] * (j === picked ? 0.04 : 0.2) * (calm ? 1 : 1 + Math.sin(f.t * 5) * 0.16)
          p.z += hot[j] * 0.25 * (1 - u)
          const at = j * 4
          pos[at] = p.x
          pos[at + 1] = p.y
          pos[at + 2] = p.z
          pos[at + 3] = s * (1 + beat) * born
          state[j * 2] = Math.min(1, Math.max(light, hot[j]))
          state[j * 2 + 1] = hot[j]
        }

        // its line, one for each lane
        for (let l = 0; l < 2; l++, ringAt++) {
          const q = rings.aTurn.array
          q[ringAt * 4] = o.now.x
          q[ringAt * 4 + 1] = o.now.y
          q[ringAt * 4 + 2] = o.now.z
          q[ringAt * 4 + 3] = o.now.w
          const w = rings.aRing.array
          w[ringAt * 4] = Math.max(0.01, (l ? r2 : r1) * (0.12 + 0.88 * born))
          w[ringAt * 4 + 1] = l && !o.two ? 0 : (l ? a : 1) * (0.2 + 0.8 * full) * (1 - near * 0.35)
          w[ringAt * 4 + 2] = (calm ? 0.2 : f.t * (i % 2 ? -0.06 : 0.06)) + i * 0.37 + l * 0.5
          w[ringAt * 4 + 3] = a > 0.5 ? 120 : 0
        }
      }
      chips.aPos.needsUpdate = true
      chips.aState.needsUpdate = true
      rings.aTurn.needsUpdate = true
      rings.aRing.needsUpdate = true

      // threads
      threads.mesh.visible = near > 0.02
      if (threads.mesh.visible && last >= 0) {
        const A = threads.aA.array, B = threads.aB.array, C = threads.aC.array, on = threads.aOn.array
        const s = last * 4
        for (let i = 0; i < MAX_PAIRS; i++) {
          const j = pairAt[i]
          const go = picked >= 0 && j >= 0 && out[picked] > 0.55 && out[j] > 0.4 ? 1 : 0
          drawn[i] = calm ? go : go ? Math.min(1, drawn[i] + dt * 2.2) : 0
          on[i * 2] = j < 0 ? 0 : drawn[i]
          on[i * 2 + 1] = i * 0.31
          if (j < 0) continue
          for (let k = 0; k < 3; k++) {
            A[i * 3 + k] = pos[s + k] - (k === 2 ? 0.05 : 0)
            B[i * 3 + k] = pos[j * 4 + k] - (k === 2 ? 0.05 : 0)
          }
          // bend outwards, round the nucleus
          C[i * 3] = (A[i * 3] + B[i * 3]) * 0.5 + (B[i * 3 + 1] - A[i * 3 + 1]) * 0.12
          C[i * 3 + 1] = (A[i * 3 + 1] + B[i * 3 + 1]) * 0.5 + (B[i * 3 + 1] >= 0 ? 0.42 : -0.42)
          C[i * 3 + 2] = Math.max(A[i * 3 + 2], B[i * 3 + 2])
        }
        threads.aA.needsUpdate = threads.aB.needsUpdate = threads.aC.needsUpdate = threads.aOn.needsUpdate = true
      }
      heart.position.x = -0.78 * near
      set.level_(heart.material, 0.75 + any * 0.25)
    },
    message(type, data) {
      if (type === 'icons') build(data).catch(() => (building = false))
      else if (type === 'layer') layer = data
      else if (type === 'pick') choose(data)
      else if (type === 'hover') hovered = data ? indexOf.get(data) : -1
      else if (type === 'tap') {
        const j = hit(data.x, data.y, 8)
        if (j >= 0) emit('tap', tools[j].name)
      }
    },
  }
}
