// The opening in 3D (src/lib/intro.js plays it): the drawing tips into space, some seventy machined
// parts fly in along their own dotted paths and snap home, fine particles weave the last gaps shut,
// the panes light from the outside in, one held breath of dark, then the full light. The triangle
// swings open and the camera dives through it.
//
// It has its own scene and lens and borrows the world's reactor. Time is real time, so a slow
// computer sees fewer pictures of the same film.

import * as THREE from 'three'
import { Forge } from './forge.js'
import { FLIGHT, LENS, TRI, lines, panes, placing } from './plan.js'

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const span = (a, b, x) => clamp01((x - a) / (b - a))

// seconds
const BUILD = [0.1, 2.3]
const WEAVE = [1.0, 2.35]
const WAKE = 2.22 // the first panes
const DARK = 2.62 // the held breath
const FULL = 2.78
const OPEN = [2.98, 3.5]
const DIVE = [2.98, 4.0]
const LIGHT = 3.8 // the page's own light starts to cover the window
const PEAK = 4.0
const DEEP = -10.4 // where the dive ends

export function createOpening(world) {
  const { core, reactor } = world
  const { renderer, holo, size } = core
  const night = holo.night
  const scene = new THREE.Scene()
  const ground = new THREE.Color().copy(holo.u.uGround.value)
  scene.background = ground
  scene.environment = core.env
  // by day the drawing stands on bright paper; as the metal comes, the shade grows behind it (holo.js)
  const pool = night ? null : new THREE.Mesh(holo.back.geometry, holo.back.material)
  if (pool) {
    pool.frustumCulled = false
    pool.renderOrder = -1000
    scene.add(pool)
  }
  const camera = new THREE.PerspectiveCamera(LENS, 1, 0.02, 80)
  const g = reactor.group
  g.position.set(0, 0, 0)
  g.quaternion.identity()
  g.scale.setScalar(1)
  g.visible = true
  scene.add(g)

  let D = 8 // distance at which the 3D is exactly as big as the drawing
  let drop = 0
  const fit = () => {
    const p = placing(size.w, size.h)
    D = size.h / 2 / p.s / Math.tan((LENS * Math.PI) / 360)
    drop = 1 - (2 * p.y) / size.h
    camera.aspect = size.w / size.h
  }
  fit()
  // parts that come from beside the viewer start beside this viewer
  reactor.parts.forEach((p) => {
    if (p.away.z > 5) p.away.z *= D / 8
    p.away.x *= Math.min(1.15, Math.max(0.55, size.aspect * 0.75))
  })

  const u = {
    uA: { value: 0 }, uT: { value: 0 }, uSplit: { value: 0 }, uWeave: { value: 0 }, uBlow: { value: 0 }, uAge: { value: BUILD[1] - BUILD[0] },
    uLine: { value: new THREE.Color(night ? '#bae8fa' : '#0a2638') }, uHead: { value: new THREE.Color(night ? '#eafaff' : '#005c80') }, uCool: { value: new THREE.Color(night ? '#6fd9ff' : '#005c80') },
    uPx: { value: 1 }, uShow: { value: 1 }, uPulse: { value: 0 }, uPower: { value: 0 },
  }
  const light = (o) => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: night ? THREE.AdditiveBlending : THREE.NormalBlending, ...o })
  const buffer = (attrs) => {
    const geo = new THREE.BufferGeometry()
    for (const [k, [data, n]] of Object.entries(attrs)) geo.setAttribute(k, new THREE.Float32BufferAttribute(data, n))
    return geo
  }
  const both = (l) => (l.m ? [l.p, l.p.map(([x, y]) => [-x, y])] : [l.p])
  const plan = lines()
  const bits = [] // everything of light, thrown away afterwards
  const addLight = (obj, order) => {
    obj.frustumCulled = false
    obj.renderOrder = order
    scene.add(obj)
    bits.push(obj)
    return obj
  }

  // ── the drawing, now in space ────────────────────────────────────────────
  // each line sits at the height of its part; while the view tips, the layers move apart
  const landOf = new Map() // when the metal of one stage arrives, on average
  reactor.parts.forEach((p) => landOf.set(p.stage, [...(landOf.get(p.stage) ?? []), p.land]))
  const landing = (k) => {
    const l = landOf.get(k === 7 ? 7 : k)
    return l ? l.reduce((a, b) => a + b, 0) / l.length : 0.8
  }
  {
    const pos = [], a = [], gone = [], layer = []
    const seg = (p, q, alpha, end, k) => {
      pos.push(...p, ...q)
      a.push(alpha, alpha)
      gone.push(end, end)
      layer.push(k, k)
    }
    plan.forEach((l) => {
      const end = landing(l.k)
      both(l).forEach((p) => p.forEach((q, i) => seg([...q, l.z], [...p[(i + 1) % p.length], l.z], (night ? [0.28, 0.46, 0.8] : [0.6, 0.85, 1])[l.w], end, l.k)))
    })
    for (let i = 0; i < 6; i++) {
      const w = (i * Math.PI) / 3 + Math.PI / 6
      seg([0, TRI.mid, 0], [Math.cos(w) * 1.22, TRI.mid + Math.sin(w) * 1.22, 0], 0.14, 0.95, 0)
    }
    ;[0.262, 0.525, 1.1].forEach((r) => {
      for (let i = 0; i < 72; i++) {
        const at = (k) => [Math.cos((k / 72) * Math.PI * 2) * r, TRI.mid + Math.sin((k / 72) * Math.PI * 2) * r, 0]
        seg(at(i), at(i + 1), 0.14, 0.95, 0)
      }
    })
    addLight(
      new THREE.LineSegments(
        buffer({ position: [pos, 3], aA: [a, 1], aEnd: [gone, 1], aLayer: [layer, 1] }),
        light({
          vertexShader: /* glsl */ `
            attribute float aA, aEnd, aLayer; uniform float uA, uSplit, uShow; varying float vA, vHot;
            void main() {
              float left = 1. - smoothstep(aEnd - .05, aEnd + .03, uA);
              vHot = smoothstep(aEnd - .14, aEnd, uA);
              vA = aA * left * uShow * (1. + vHot);
              vec3 p = position;
              p.z += (aLayer - 2.6) * uSplit * .13 * left;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
            }`,
          fragmentShader: `uniform vec3 uLine, uHead; varying float vA, vHot; void main() { gl_FragColor = vec4(mix(uLine, uHead, vHot), min(1., vA));
            #include <colorspace_fragment>
          }`,
        })
      ),
      2
    )
  }

  // ── each part's path, dotted, ahead of it ────────────────────────────────
  {
    const pos = [], e = [], start = []
    const n = 34
    const v = new THREE.Vector3(), h = new THREE.Vector3()
    const at = (p, k) => {
      h.set(p.home.x * 1.06, p.home.y * 1.06, p.home.z + p.lift)
      const m = 1 - k
      return v.copy(p.away).multiplyScalar(m * m).addScaledVector(p.via, 2 * m * k).addScaledVector(h, k * k).toArray()
    }
    reactor.parts.forEach((p) => {
      for (let i = 0; i < n; i++) {
        pos.push(...at(p, i / n), ...at(p, (i + 0.42) / n))
        e.push(i / n, (i + 0.42) / n)
        start.push(p.start, p.start)
      }
      h.set(p.home.x * 1.06, p.home.y * 1.06, p.home.z + p.lift)
      pos.push(h.x, h.y, h.z, p.home.x, p.home.y, p.home.z)
      e.push(1, 1.3)
      start.push(p.start, p.start)
    })
    addLight(
      new THREE.LineSegments(
        buffer({ position: [pos, 3], aE: [e, 1], aStart: [start, 1] }),
        light({
          vertexShader: /* glsl */ `
            attribute float aE, aStart; uniform float uA; varying float vA;
            void main() {
              float k = (uA - aStart) / ${FLIGHT.toFixed(3)};
              float f = clamp(k / .72, 0., 1.);
              float now = f * f * (3. - 2. * f) * .55 + (1. - pow(1. - f, 2.4)) * .45;
              float reach = now + smoothstep(-.12, .5, k) * 1.4;
              vA = step(now, aE) * smoothstep(reach, reach - .5, aE) * smoothstep(-.12, .05, k) * (1. - smoothstep(.74, .84, k)) * .5;
              vec4 mv = modelViewMatrix * vec4(position, 1.);
              vA *= smoothstep(.6, 3., -mv.z);
              gl_Position = projectionMatrix * mv;
            }`,
          fragmentShader: `uniform vec3 uCool; varying float vA; void main() { if (vA < .004) discard; gl_FragColor = vec4(uCool, vA);
            #include <colorspace_fragment>
          }`,
        })
      ),
      3
    )
  }

  // ── where a part hits home: sparks and a hairline ring ───────────────────
  {
    const pos = [], dir = [], born = [], kind = []
    const spark = 16
    reactor.parts.forEach((p) => {
      const b = p.geo.boundingBox
      const rx = (b.max.x - b.min.x) / 2, ry = (b.max.y - b.min.y) / 2
      const z = b.max.z
      for (let i = 0; i < spark; i++) {
        const a = Math.random() * Math.PI * 2
        const s = 0.35 + Math.random() ** 2 * 1.5
        const d = [Math.cos(a) * s, Math.sin(a) * s, 0.2 + Math.random() * 0.9]
        const x = p.home.x + Math.cos(a) * rx * 0.8, y = p.home.y + Math.sin(a) * ry * 0.8
        for (const k of [0, 1]) {
          pos.push(x, y, z)
          dir.push(...d)
          born.push(p.land)
          kind.push(k)
        }
      }
      const r = Math.min(0.34, Math.max(0.07, Math.hypot(rx, ry) * 0.7))
      for (let i = 0; i < 24; i++)
        for (const j of [i, i + 1]) {
          pos.push(p.home.x, p.home.y, z + 0.01)
          dir.push(Math.cos((j / 24) * Math.PI * 2) * r, Math.sin((j / 24) * Math.PI * 2) * r, 0)
          born.push(p.land)
          kind.push(2)
        }
    })
    addLight(
      new THREE.LineSegments(
        buffer({ position: [pos, 3], aDir: [dir, 3], aBorn: [born, 1], aKind: [kind, 1] }),
        light({
          vertexShader: /* glsl */ `
            attribute vec3 aDir; attribute float aBorn, aKind; uniform float uA, uAge; varying float vA, vWarm;
            void main() {
              float t = (uA - aBorn) * uAge;
              vec3 p = position;
              if (aKind > 1.5) {
                float k = clamp(t / .38, 0., 1.);
                p += aDir * (.35 + 1.5 * (1. - pow(1. - k, 3.)));
                vA = step(0., t) * pow(1. - k, 1.6) * .75; vWarm = 0.;
              } else {
                float life = .22 + fract(aDir.x * 91.7) * .3;
                float k = clamp((t - aKind * .028) / life, 0., 1.);
                p += aDir * (1. - pow(1. - k, 2.)) * .34;
                p.y -= k * k * .06;
                vA = step(0., t) * (1. - k) * (1. - aKind * .75); vWarm = 1.;
              }
              gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
              if (vA <= .003) gl_Position = vec4(2., 2., 2., 1.);
            }`,
          fragmentShader: `uniform vec3 uHead, uCool; varying float vA, vWarm; void main() { gl_FragColor = vec4(mix(uCool, uHead, vWarm), vA);
            #include <colorspace_fragment>
          }`,
        })
      ),
      6
    )
  }

  // ── nanoparticles: two streams wind in and weave along every seam ────────
  {
    const count = 9000
    const segs = []
    let total = 0
    plan.forEach((l) => {
      if (l.k < 3 || l.f === 4) return
      both(l).forEach((p) =>
        p.forEach((a, i) => {
          const b = p[(i + 1) % p.length]
          total += Math.hypot(b[0] - a[0], b[1] - a[1])
          segs.push([total, a, b, l.z])
        })
      )
    })
    const pos = [], seed = []
    for (let i = 0; i < count; i++) {
      const at = Math.random() * total
      let lo = 0, hi = segs.length - 1
      while (lo < hi) {
        const m = (lo + hi) >> 1
        if (segs[m][0] < at) lo = m + 1
        else hi = m
      }
      const [, a, b, z] = segs[lo]
      const k = Math.random()
      pos.push(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z + 0.004)
      seed.push(Math.random(), Math.random(), Math.random())
    }
    addLight(
      new THREE.Points(
        buffer({ position: [pos, 3], aSeed: [seed, 3] }),
        light({
          vertexShader: /* glsl */ `
            attribute vec3 aSeed; uniform float uWeave, uBlow, uPx, uT; varying float vA; varying float vHot;
            void main() {
              // which seam is woven when: around the machine, from the bottom up, both sides at once
              float turn = (position.y + 1.) * .5;
              float k = clamp((uWeave - turn * .42 - aSeed.x * .2) / .38, 0., 1.);
              float e = k * k * (3. - 2. * k);
              float side = aSeed.y < .5 ? -1. : 1.;
              float w = (1. - e);
              // the stream: a ribbon winding around the machine, tighter and tighter
              float a = side * (.5 + w * 6.4) + (aSeed.x - .5) * .25 + uT * .5;
              vec2 g = vec2(fract(aSeed.z * 17.), fract(aSeed.x * 29.)); // most of them close to the middle of the stream
              float ga = g.x * 6.283, gr = pow(g.y, 2.4) * (.07 + .34 * w);
              float r = 1.16 + w * 1.9 + cos(ga) * gr;
              vec3 far = vec3(sin(a) * r, -1.05 + e * .9 - w * .55 + side * sin(a * 1.5) * .3 * (1. - .4 * w) + sin(ga) * gr, cos(a) * r * .8 + .25);
              vec3 p = mix(far, position, smoothstep(.5, 1., k));
              p += sin(vec3(7., 9., 8.) * aSeed + uT * 3. + k * 6.) * .05 * w * smoothstep(0., .3, k);
              vHot = smoothstep(.6, .98, k);
              vA = smoothstep(0., .18, k) * mix(.5, 1., aSeed.z) * mix(1., .16 + .5 * step(.86, fract(aSeed.x * 31.)), smoothstep(.97, 1., k));
              if (uBlow > 0.) {
                // the light goes on: everything loose is blown away
                float b = 1. - pow(1. - clamp(uBlow, 0., 1.), 2.6);
                vec3 out3 = normalize(vec3(position.xy + (aSeed.xy - .5) * .3, .25 + aSeed.z * .9));
                p += out3 * b * (1.2 + aSeed.x * 5.5) + vec3(-out3.y, out3.x, 0.) * b * (aSeed.y - .5) * 1.5;
                vA = pow(1. - clamp(uBlow, 0., 1.), 1.5) * (.35 + aSeed.y * .65); vHot = 1.;
              }
              vec4 mv = modelViewMatrix * vec4(p, 1.);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = min(9., uPx * (.005 + pow(fract(aSeed.z * 53.), 3.) * .015) / -mv.z) + .6;
              if (vA < .004) gl_Position = vec4(2., 2., 2., 1.);
            }`,
          fragmentShader: `uniform vec3 uHead, uCool; varying float vA, vHot; void main() {
            float d = length(gl_PointCoord - .5);
            gl_FragColor = vec4(mix(uCool, uHead, vHot * .7), vA * smoothstep(.5, .18, d));
            #include <colorspace_fragment>
          }`,
        })
      ),
      5
    )
  }

  // ── the full light: rays and a shock ring ────────────────────────────────
  const burst = addLight(
    new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      light({
        depthTest: false,
        vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: /* glsl */ `
          uniform float uPulse, uPower; uniform vec3 uCool, uHead; varying vec2 vP;
          float h(float n) { return fract(sin(n) * 43758.5453); }
          float n1(float x) { float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f * f * (3. - 2. * f)); }
          void main() {
            float r = length(vP), a = atan(vP.y, vP.x);
            float ring = uPulse > 0. ? 1. - pow(1. - uPulse, 2.4) : 0.;
            float R = .85 + ring * 6.5;
            float line = exp(-pow((r - R) / (.012 + ring * .05), 2.)) + .3 * exp(-pow((r - R + .22 * ring) / (.05 + ring * .35), 2.));
            line *= pow(1. - uPulse, 1.7) * step(.001, uPulse);
            float ray = n1(a * 9. + 3.) * n1(a * 23. + 7.) + .5 * n1(a * 61.);
            ray = pow(ray, 2.2) * exp(-r * .72) * smoothstep(.55, 1.5, r) * uPower;
            float v = line * .8 + ray * .55;
            gl_FragColor = vec4(mix(uCool, uHead, line * .5), min(1., v));
            #include <colorspace_fragment>
          }`,
      })
    ),
    -40
  )

  // ── the way in: triangular frames, turning, down into the light ──────────
  const tunnel = new THREE.Group()
  let sun
  {
    const s = 0.97
    const tri = [[-TRI.half * s, TRI.top], [TRI.half * s, TRI.top], [0, TRI.tip]].map(([x, y]) => [x, y - TRI.mid])
    const hole = tri.map(([x, y]) => [x * 0.78, y * 0.78])
    const geo = new Forge().plate({ poly: tri, holes: [hole], z0: -0.05, z1: 0.05, bevel: 0.012, holeBevel: 0.024, tone: 'gun' }).build()
    const nor = geo.attributes.normal, p = geo.attributes.position
    // lit on its inner edges
    geo.setAttribute('aSpill', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => Math.max(0.04, -(nor.getX(i) * p.getX(i) + nor.getY(i) * p.getY(i)) * 3)), 1))
    const n = 25
    const frames = new THREE.InstancedMesh(geo, reactor.materials.many, n)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), at = new THREE.Vector3(), sc = new THREE.Vector3()
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1)
      frames.setMatrixAt(i, m.compose(at.set(0, TRI.mid, -0.2 - i * 0.24 - k * k * 4.6), q.setFromAxisAngle(z, i * 0.1), sc.setScalar(1 + k * 1.5)))
    }
    sun = new THREE.Mesh(new THREE.RingGeometry(0, 1, 48, 1), new THREE.ShaderMaterial({
      uniforms: { uFill: { value: 0 } },
      vertexShader: 'varying float vR; void main() { vR = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        uniform float uFill; varying float vR;
        void main() {
          float r = vR / (.55 + uFill * 2.2);
          vec3 c = mix(vec3(.95, 1., 1.), vec3(.2, .78, 1.), smoothstep(.08, .5, r));
          c = mix(c, vec3(.004, .16, .34), smoothstep(.35, 1.3, r));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }))
    sun.position.set(0, TRI.mid, -11.6)
    tunnel.add(frames, sun)
    scene.add(tunnel)
  }

  // ── the film ─────────────────────────────────────────────────────────────
  const levels = new Float32Array(15)
  const white = new THREE.Color('#f1fcff')
  const blue = new THREE.Color(night ? '#2f9fd0' : '#7fd0ee')
  const look = new THREE.Vector3()
  const state = { power: 0, assembly: 0, open: 0, panes: levels }
  let T = 0
  let rate = 1
  let playing = false
  let onOpen, onLight, onPeak
  const wake = panes.map((p) => WAKE + p.order * 0.075)

  let over = false // thrown away; whatever was still being prepared must not touch the machine again
  const draw = (f) => {
    if (over) return
    fit()
    if (playing) T += f.dt * rate
    const a = span(BUILD[0], BUILD[1], T)
    // power: panes catch one by one, faintly; dark; then all of it
    const full = T >= FULL ? 1 + 0.75 * Math.exp(-(T - FULL) * 6) + smooth(OPEN[0], DIVE[1], T) * 0.5 : 0
    for (let i = 0; i < 15; i++) {
      const t = T - wake[i]
      const early = t > 0 ? (0.42 + 0.5 * Math.exp(-t * 11)) * (1 - smooth(DARK, DARK + 0.07, T)) : 0
      levels[i] = T >= FULL ? 1 : early
    }
    state.power = T >= FULL ? full : 1
    state.assembly = T >= FULL ? 1 : Math.min(0.9999, a) // the joined machine takes over in the flash
    state.open = span(OPEN[0], OPEN[1], T)
    reactor.update(f, state)

    u.uA.value = (T - BUILD[0]) / (BUILD[1] - BUILD[0]) // runs on after the last landing, so its sparks can die
    u.uT.value = T
    u.uShow.value = 1 - smooth(WAKE, FULL, T)
    u.uSplit.value = smooth(0, 0.7, T) * (1 - smooth(1.4, 2.2, T))
    u.uWeave.value = span(WEAVE[0], WEAVE[1], T) * 1.05 + Math.max(0, T - WEAVE[1]) * 1.2
    u.uBlow.value = span(FULL, FULL + 1.1, T)
    u.uPulse.value = span(FULL, FULL + 0.85, T)
    u.uPower.value = T >= FULL ? Math.exp(-(T - FULL) * 2.2) * 0.9 + smooth(OPEN[0], DIVE[1], T) : 0
    u.uPx.value = (size.h * size.dpr) / 2 / Math.tan((LENS * Math.PI) / 360)
    burst.visible = T >= FULL
    tunnel.visible = state.open > 0

    // camera: straight on (as the drawing), around and below, straight on again, in
    const orbit = smooth(0.02, 0.95, T) * (1 - smooth(1.15, 2.3, T))
    const swing = -0.62 * orbit + Math.sin(T * 1.1) * 0.05 * orbit
    const lift = -0.36 * orbit
    const dive = span(DIVE[0], DIVE[1], T)
    const kick = T >= FULL ? Math.exp(-(T - FULL) * 7) * 0.035 : 0
    const back = T > DARK ? smooth(DARK, FULL, T) * (1 - smooth(FULL, OPEN[0], T)) * 0.02 : 0
    const d = D * (1 - orbit * 0.17 + kick + back)
    const e = dive ** 2.2
    camera.position.set(Math.sin(swing) * Math.cos(lift) * d, Math.sin(lift) * d, Math.cos(swing) * Math.cos(lift) * d)
    camera.position.z += (DEEP - camera.position.z) * e
    camera.position.y += (TRI.mid - camera.position.y) * smooth(0, 0.6, dive)
    camera.up.set(Math.sin(orbit * 0.09 + dive * dive * 0.32), 1, 0).normalize()
    look.set(0, TRI.mid * smooth(0, 0.6, dive), camera.position.z - 10)
    if (dive <= 0) look.set(0, 0, 0)
    camera.lookAt(look)
    camera.fov = LENS + smooth(0.3, 0.85, dive) * 42 + orbit * 3
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[9] = -drop * (1 - smooth(0.2, 1, dive))
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()

    // seen from outside, the sun must stay hidden behind the body; from inside it fills everything
    const away = Math.max(0.05, camera.position.z)
    sun.scale.setScalar(Math.min(14, (0.62 * (away + 11.6)) / away))

    // parts come out of the dark; at the end the light itself swallows everything
    reactor.uniforms.uAir.value.x = D + 0.5 - smooth(0.35, 0.75, dive) * (D - 0.4)
    reactor.uniforms.uAir.value.y = D + 8.5 - smooth(0.35, 0.95, dive) * (D - 0.5)
    let far = 0
    if (pool) {
      far = smooth(0.1, 1.5, T) * (1 - smooth(0.45, 0.9, dive)) * 0.95
      renderer.getDrawingBufferSize(holo.u.uRes.value)
      holo.u.uPool.value.set(0, drop * (1 - smooth(0.2, 1, dive)), size.compact ? 0.8 : 1.05, far)
    }
    reactor.uniforms.uAirC.value.copy(ground).lerp(holo.u.uShade.value, far * 0.6).lerp(blue, smooth(0.15, 0.5, dive)).lerp(white, smooth(0.6, 1, dive))
    sun.material.uniforms.uFill.value = smooth(0.55, 1, dive)
    renderer.render(scene, camera)

    if (playing && T >= OPEN[0] - 0.1) {
      onOpen?.()
      onOpen = null
    }
    if (playing && T >= LIGHT) {
      onLight?.()
      onLight = null
    }
    if (playing && T >= PEAK) {
      onPeak?.()
      onPeak = null
    }
  }

  let compiled = null
  let warmed = null
  let extra = null
  return {
    /** Hand every shader to the graphics chip. It works on them while the rest of the world is built. */
    compile() {
      return (compiled ??= (async () => {
        burst.visible = tunnel.visible = true
        reactor.update({ t: 0, dt: 0, calm: false }, { ...state, assembly: 0.5, open: 0.5 })
        try {
          await renderer.compileAsync(scene, camera)
        } catch {
          /* they compile when first seen */
        }
      })())
    },
    /** Something else that has to be finished before the film starts. */
    also(job) {
      extra = job.catch(() => {})
    },
    /** One picture with everything in it, so nothing uploads in the middle of the film. */
    warm() {
      return (warmed ??= this.compile().then(() => {
        if (over) return
        T = 3.1
        draw({ t: 0, dt: 0, calm: false })
        T = 0
      }))
    },
    /** Finish every shader and buffer before the first picture, behind the drawing. */
    async ready() {
      await Promise.all([this.warm(), extra])
      if (!over) draw({ t: 0, dt: 0, calm: false })
    },
    frame: draw,
    /** seconds until the peak at normal speed */
    length: PEAK,
    /** `open`: the camera is about to move in. `light`: the window should start to fill with light. `peak`: its height. */
    play(speed = 1) {
      playing = true
      rate = Math.max(rate, speed)
      return { open: new Promise((r) => (onOpen = r)), light: new Promise((r) => (onLight = r)), peak: new Promise((r) => (onPeak = r)) }
    },
    hurry() {
      rate = 3.6
    },
    get time() {
      return T
    },
    set time(t) {
      T = t
    },
    dispose() {
      if (over) return
      over = true
      core.scene.add(g)
      reactor.uniforms.uAir.value.set(1e5, 2e5)
      reactor.settle()
      bits.forEach((b) => {
        b.geometry.dispose()
        b.material.dispose()
      })
      tunnel.traverse((o) => {
        o.geometry?.dispose()
        if (o.material && o.material !== reactor.materials.metal && o.material !== reactor.materials.many) o.material.dispose()
      })
    },
  }
}
