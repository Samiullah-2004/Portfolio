// The last scene. Particles stream out of the reactor and write the visitor's word in the air;
// every key press sends them to new places, and the pointer pushes them aside. At the very end
// they go back to the reactor and circle it, while it turns to face the visitor.

import * as THREE from 'three'
import { placeRings, placeWord } from '../contactWord.js'

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t
const HALF = Math.tan((20 * Math.PI) / 180)

export default function contact(core) {
  const { holo, camera } = core
  const group = new THREE.Group()
  const set = holo.set()

  const N = 11000
  const P = new Float32Array(N * 4) // where each one is, and how much it glows
  const V = new Float32Array(N * 3)
  const T = new Float32Array(N * 3) // its place in the word
  const O = new Float32Array(N * 3) // its place in the rings: radius, angle, height
  const D = new Float32Array(N) // its own dice throw
  const out = new Uint8Array(N) // has it left the reactor?
  for (let i = 0; i < N; i++) D[i] = Math.random()
  placeRings(N, O)

  const geo = new THREE.BufferGeometry()
  const buffer = new THREE.BufferAttribute(P, 4).setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', buffer) // three.js counts the points by this one
  geo.setAttribute('aP', buffer)
  geo.setAttribute('aDice', new THREE.BufferAttribute(D, 1))
  geo.setDrawRange(0, N)
  const mat = set.add(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: holo.u.uTime, uNight: holo.u.uNight, uGlow: holo.u.uGlow, uInk: holo.u.uInk, uLevel: set.uLevel,
        uPx: { value: 1 }, uEnd: { value: 0 }, uCalm: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aP; attribute float aDice; uniform float uTime, uPx, uNight, uEnd, uCalm; uniform vec3 uGlow, uInk; varying vec4 vC;
        void main() {
          vec3 p = aP.xyz;
          float hot = clamp(aP.w, 0., 1.);                       // 1 while it is flying
          // the word hangs in the air like cloth in a slow draught
          float still = (1. - uEnd) * (1. - uCalm);
          p.z += sin(p.x * 1.15 - uTime * .9) * .085 * still;
          p.y += sin(p.x * .9 + uTime * .7) * .028 * still;
          vec4 c = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * c;
          float front = smoothstep(-.12, .12, aP.z);
          float twinkle = .82 + .18 * sin(uTime * (1. + aDice * 2.) + aDice * 40.);
          float s = mix(.024, .036, aDice) * mix(1., .8, hot) * mix(1.3, 1., uNight);
          gl_PointSize = max(1.35, s * uPx / -c.z);
          vec3 night = mix(mix(uGlow, vec3(.9, .98, 1.), .12 + .6 * front), uGlow, max(hot, uEnd * .92));
          vec3 day = mix(uInk, uGlow, max(max(hot, uEnd * .7), aDice * aDice * .45));
          vC.rgb = mix(day, night, uNight);
          vC.a = mix(mix(mix(.75, .42, uNight), 1., front), mix(1., .8, uNight), max(hot, uEnd)) * mix(1., twinkle, uNight) * step(-.5, aP.w);
          vC.a *= mix(1., mix(mix(.6, .35, uNight), 1., smoothstep(-3., 2.4, aP.z)), uEnd);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uLevel; varying vec4 vC;
        void main() {
          float r = length(gl_PointCoord - .5) * 2.;
          gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1., .45, r) * uLevel);
          #include <colorspace_fragment>
        }`,
    })
  )
  const cloud = new THREE.Points(geo, mat)
  cloud.frustumCulled = false
  cloud.renderOrder = 6
  group.add(cloud)

  // a soft light behind the word and behind the reactor at the end
  const aura = set.glow({ size: 1, opacity: 0.13, day: 1.4, shine: true })
  aura.renderOrder = -1
  group.add(aura)

  // ── size ───────────────────────────────────────────────────────────────
  const L = { w: 5.3, h: 2, far: 9, farEnd: 8.4, sx: 0.42, sy: 0, lamp: 1.95, lampSize: 0.46, endSize: 1.12, ring: 1, endY: 0.16 }
  let word = 'Hello'
  let empty = false
  let used = ''
  const write = () => {
    const key = `${word}|${L.w}|${L.h}`
    if (key === used) return
    used = key
    const ok = placeWord(word, N, L.w, L.h, T)
    empty = !ok
  }
  const layout = (s) => {
    if (s.compact) {
      L.w = 4.4
      L.h = 1.7
      L.far = Math.max(4.9 / (2 * HALF * s.aspect), 4 / (2 * HALF * 0.42))
      L.sx = 0
      L.sy = 0.5
      L.lamp = Math.min(2.2, 1.55 + (s.aspect > 0.6 ? 0.1 : 0.15))
      L.lampSize = 0.42
      L.ring = 0.86
      L.endSize = 1.1
      L.farEnd = Math.max(5 / (2 * HALF * s.aspect), 9.5)
      L.endY = 0.12
    } else {
      const wide = 2 * HALF * s.aspect
      L.w = s.sideways ? 4.6 : 5.2
      L.h = 2
      L.far = Math.max(8.6, (L.w + 0.7) / (wide * 0.56))
      L.sx = 0.42
      L.sy = 0.1
      L.lamp = 1.85
      L.lampSize = 0.44
      L.ring = 1
      L.endSize = 1.12
      L.farEnd = Math.max(8.2, 6 / wide)
      L.endY = 0.16
    }
    mat.uniforms.uPx.value = (s.h * s.dpr) / (2 * HALF)
    if (ready) write()
  }

  // ── where on the page ──────────────────────────────────────────────────
  let marks = null // [top of the section, top of the closing scene, window height]
  let y = 0
  const read = (p) => {
    const at = api.place
    if (at) y = at.start + (at.end - at.start) * p
  }
  /** 0 while another part of the page is being read over this set (pages with no other set), 1 here. */
  const here = () => (marks ? smooth(marks[0] - marks[2] * 0.7, marks[0] - marks[2] * 0.15, y) : 1)
  const ending = () => (marks ? smooth(marks[1] - marks[2] * (L.sx ? 0.82 : 0.55), marks[1] + marks[2] * (L.sx ? 0.02 : 0.12), y) : 0)

  let ready = false
  let clock = 0 // seconds since the stream began
  let flowing = false
  let lastWord = 0
  const lamp = new THREE.Vector3(0, 1.95, 0)
  const hit = new THREE.Vector3()
  const ray = new THREE.Vector3()

  const leave = (i, force) => {
    // out of the light, in a loose fan
    const a = D[i] * Math.PI * 2 + clock * 0.7
    const r = 0.16 * L.lampSize
    P[i * 4] = lamp.x + Math.cos(a) * r
    P[i * 4 + 1] = lamp.y - 0.1 + Math.sin(a) * r * 0.6
    P[i * 4 + 2] = lamp.z + 0.1
    P[i * 4 + 3] = 1
    V[i * 3] = Math.cos(a) * force * (0.4 + D[i])
    V[i * 3 + 1] = -0.4 * force + Math.sin(a) * force * 0.45
    V[i * 3 + 2] = (0.5 + 0.8 * D[i]) * force
    out[i] = 1
  }
  const reset = () => {
    clock = 0
    flowing = false
    out.fill(0)
    for (let i = 0; i < N; i++) P[i * 4 + 3] = -1
  }
  reset()

  const TILT = 0.36
  const st = Math.sin(TILT)
  const ct = Math.cos(TILT)
  const ROLL = -0.2
  const sr = Math.sin(ROLL)
  const cr = Math.cos(ROLL)
  const goal = [0, 0, 0]
  const ringPlace = (i, t) => {
    const r = O[i * 3] * L.ring
    const a = O[i * 3 + 1] + t * (0.42 / Math.sqrt(O[i * 3]))
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    const q = -z * st + O[i * 3 + 2]
    goal[0] = x * cr - q * sr
    goal[1] = x * sr + q * cr
    goal[2] = z * ct
  }

  const api = {
    group,
    layout,
    init: async () => {
      try {
        await document.fonts.load('italic 700 100px Playfair', 'Hello')
      } catch {
        /* the fallback serif is fine */
      }
      ready = true
      write()
    },
    message(type, data) {
      if (type === 'marks') marks = data
      if (type === 'word') {
        word = String(data ?? '')
        if (ready) write()
        lastWord = 1
      }
    },
    camera(p, o) {
      read(p)
      const e = ending()
      o.pos.set(mix(-0.9, 0, e), mix(0.25, 0.05, e), mix(L.far, L.farEnd, e))
      o.look.set(0, mix(0.35, 0, e), 0)
      // beside the words the picture rises with the page, so the field never runs across it, and
      // turns into the closing scene before it is out of the window
      const up = L.sx && marks ? Math.min(0.85, Math.max(0, ((y - marks[0]) / marks[2]) * 2)) : 0
      o.shift.set(mix(L.sx, 0, e), mix(L.sy + up, L.endY, e))
      o.sway = mix(0.5, 0.3, e)
    },
    reactor(p, o, f) {
      read(p)
      const e = ending()
      const bob = f.calm ? 0 : Math.sin(f.t * 0.8)
      o.pos.set(0, mix(L.lamp + bob * 0.03, bob * 0.02, e), mix(-0.15, 0, e) + Math.sin(e * Math.PI) * 0.8)
      o.rot.set(mix(0.5, 0, e), f.calm ? 0 : Math.sin(f.t * 0.5) * mix(0.1, 0.05, e) + f.pointer.x * 0.18 * e, 0)
      if (e > 0) o.rot.x -= f.pointer.y * 0.12 * e
      o.scale = mix(L.lampSize, L.endSize, e)
      o.power = mix(1.05, 1.3, e) + lastWord * 0.35
      o.show = here()
    },
    update(f) {
      read(f.p)
      const on = f.vis * here()
      set.fade(on)
      cloud.visible = aura.visible = on > 0.01
      const e = ending()
      const dt = Math.min(f.dt, 0.033)
      if (on < 0.02) {
        if (flowing) reset()
        return
      }
      if (!ready) return
      if (on > 0.4) flowing = true
      lamp.set(0, mix(L.lamp, 0, e), mix(0, 0.15, e))
      mat.uniforms.uEnd.value = smooth(0.3, 0.9, e)
      mat.uniforms.uCalm.value = f.calm ? 1 : 0
      aura.position.set(0, 0, -1.2)
      aura.scale.set(mix(8.4, 7, e), mix(4.6, 7, e), 1)
      if (flowing) clock += f.dt
      lastWord *= Math.exp(-f.dt * 3)

      if (f.calm) {
        for (let i = 0; i < N; i++) {
          if (e > 0.5) ringPlace(i, 0)
          const a = i * 4
          const b = i * 3
          P[a] = e > 0.5 ? goal[0] : T[b]
          P[a + 1] = e > 0.5 ? goal[1] : T[b + 1]
          P[a + 2] = e > 0.5 ? goal[2] : T[b + 2]
          P[a + 3] = empty && e <= 0.5 ? -1 : 0
          V[b] = V[b + 1] = V[b + 2] = 0
          out[i] = 1
        }
        buffer.needsUpdate = true
        return
      }

      // the pointer, on the plane the word hangs in
      let px = 99
      let py = 99
      if (f.pointer.active) {
        ray.set(f.pointer.tx, f.pointer.ty, 0.5).unproject(camera).sub(camera.position)
        hit.copy(camera.position).sub(group.position)
        const k = -hit.z / ray.z
        if (k > 0) {
          px = hit.x + ray.x * k
          py = hit.y + ray.y * k
        }
      }
      const reach = mix(0.62, 0.9, e)
      const reach2 = reach * reach

      // a steady trickle keeps leaving the reactor, so the word is always being written
      if (flowing && !empty && e < 0.2 && clock > 2.6) {
        let n = Math.floor(f.dt * N * 0.02 + Math.random())
        while (n--) leave(Math.floor(Math.random() * N), 1.5)
      }

      const K = 30
      const damp = Math.exp(-dt * 8.6)
      const cool = Math.exp(-dt * 2.6)
      for (let i = 0; i < N; i++) {
        const a = i * 4
        const b = i * 3
        if (!out[i]) {
          if (!flowing || clock < (i / N) * 1.5 + D[i] * 0.5) continue
          leave(i, 2.6)
        }
        let gx, gy, gz
        if (e > 0.12 + D[i] * 0.6) {
          ringPlace(i, f.t)
          gx = goal[0]
          gy = goal[1]
          gz = goal[2]
        } else if (empty) {
          // nothing written: a loose cloud under the lamp, waiting
          const w = D[i] * 6.283 * 7 + f.t * (0.25 + D[i] * 0.3)
          gx = Math.cos(w) * (0.5 + 1.6 * D[i])
          gy = Math.sin(w * 1.3 + i) * 0.55
          gz = Math.sin(w) * 0.8
        } else {
          gx = T[b]
          gy = T[b + 1]
          gz = T[b + 2]
        }
        const k = K * (0.62 + D[i] * 0.76) * dt
        let vx = V[b] + (gx - P[a]) * k
        let vy = V[b + 1] + (gy - P[a + 1]) * k
        let vz = V[b + 2] + (gz - P[a + 2]) * k
        const dx = P[a] - px
        const dy = P[a + 1] - py
        const d2 = dx * dx + dy * dy
        if (d2 < reach2) {
          const d = Math.sqrt(d2) + 0.001
          const push = (1 - d / reach) * 46 * dt
          vx += (dx / d) * push - (dy / d) * push * 0.35
          vy += (dy / d) * push + (dx / d) * push * 0.35
          vz += (D[i] - 0.3) * push * 1.3
        }
        vx *= damp
        vy *= damp
        vz *= damp
        V[b] = vx
        V[b + 1] = vy
        V[b + 2] = vz
        P[a] += vx * dt
        P[a + 1] += vy * dt
        P[a + 2] += vz * dt
        const speed = Math.min(1, (vx * vx + vy * vy + vz * vz) * 0.5)
        const w = P[a + 3] * cool
        P[a + 3] = w > speed ? w : speed
      }
      buffer.needsUpdate = true
    },
  }
  layout(core.size)
  return api
}
