// The reactor: the machine that runs the site. Cut from the plan (plan.js) by the forge (forge.js).
//
//   const r = createReactor(core)
//   r.group                       half-width 1, faces +Z, centre 0,0. Posed by the world.
//   r.update(f, { power, assembly, open, panes })
//     power     0..1.5  the light
//     assembly  0..1    0 = every part adrift, 1 = one machine (a handful of draw calls)
//     open      0..1    the triangle slides apart, the way into the light is free
//     panes     15 levels 0..1, to light the panes one by one (plan.js, panes[].id). Optional.
//   r.theme(night)
//   r.parts                       [{ name, home, land, stage }], land = the moment it hits home
//   r.opening(world)              the film that opens the site (opening.js)
//   r.settle()                    drop the single parts once the opening is over

import * as THREE from 'three'
import { bakeSpill, Forge, join } from './forge.js'
import { createOpening } from './opening.js'
import { FLIGHT, FLY, HIT, TRI, area, ccw, glass, offset, panes, parts as flat, rimPieces, rimProfile, screws, triangle } from './plan.js'

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const dice = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/**
 * What the metal sees: a photographer's room with big soft lamps, a horizon and a dark floor.
 * Put into core.room (or used for scene.environment) it is made once instead of twice.
 */
export function lightRoom(renderer, pm = new THREE.PMREMGenerator(renderer)) {
  const room = new THREE.Scene()
  room.background = new THREE.Color(0x030506)
  const wall = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; void main() {
        vec3 d = normalize(vP);
        float up = smoothstep(-.12, .9, d.y);
        vec3 c = mix(vec3(.02, .026, .032), vec3(.36, .41, .46), up * up);
        c += vec3(.5, .56, .6) * exp(-pow((d.y - .02) * 9., 2.)) * .5;       // horizon
        c *= mix(.6, 1.15, smoothstep(-.6, 1., d.z));
        gl_FragColor = vec4(c, 1.); }`,
    })
  )
  room.add(wall)
  const lamp = (w, h, x, y, z, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    room.add(m)
  }
  lamp(9, 2.4, -3, 8, 6, '#ffffff', 11)
  lamp(1.6, 9, -9, 2, 3, '#eaf4fa', 8)
  lamp(1.1, 8, 9, 1, 2.5, '#bfe9ff', 9)
  lamp(5, 1, 4, -4, 8, '#dff3ff', 3.2)
  lamp(3.2, 1.6, 3.4, 3.6, 9, '#ffffff', 5)
  lamp(7, 3, 0, 5, -8, '#cfeeff', 5)
  const target = pm.fromScene(room, 0.02)
  room.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
  return target.texture
}

/** Brushed metal: fine streaks. r = height slope, g = roughness. */
function brushed(renderer) {
  const n = 256
  const rnd = dice(5)
  const row = new Float32Array(n * n)
  for (let y = 0; y < n; y++) {
    const base = rnd()
    const first = base * 0.35 + rnd() * 0.65
    let v = first, left = 30 + rnd() * 100
    for (let x = 0; x < n; x++) {
      if (x === n - 30) {
        v = first // the picture repeats: the last streak runs into the first
        left = 99
      } else if (left-- <= 0) {
        v = base * 0.35 + rnd() * 0.65
        left = 30 + rnd() * 160
      }
      row[y * n + x] = v
    }
  }
  const rough = new Uint8Array(n * n * 4)
  const normal = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x
      const h = row[i], up = row[((y + 1) % n) * n + x]
      const g = Math.round(150 + (h - 0.5) * 84)
      rough.set([g, g, g, 255], i * 4)
      normal.set([128, Math.round(128 + (h - up) * 46), 250, 255], i * 4)
    }
  const make = (data) => {
    const t = new THREE.DataTexture(data, n, n)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1.3, 5.5)
    t.magFilter = THREE.LinearFilter
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    t.needsUpdate = true
    return t
  }
  return { rough: make(rough), normal: make(normal) }
}

/** The panes as a soft picture: r = slightly soft, g = the bloom around them. */
function softMask() {
  const n = 192
  const c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d', { willReadFrequently: true })
  const path = (p) => p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x * 0.4 + 0.5) * n, (0.5 - y * 0.4) * n))
  g.fillRect(0, 0, n, n)
  g.fillStyle = '#fff'
  g.beginPath()
  path(glass)
  g.closePath()
  g.fill()
  g.fillStyle = '#000'
  flat.forEach((p) => {
    if (p.stage !== 3) return
    g.beginPath()
    path(p.poly)
    g.closePath()
    g.fill()
  })
  const src = g.getImageData(0, 0, n, n).data
  const blur = (from, r, times) => {
    let a = from
    for (let k = 0; k < times * 2; k++) {
      const b = new Float32Array(n * n)
      const step = k % 2 ? n : 1, other = k % 2 ? 1 : n
      for (let i = 0; i < n; i++) {
        let sum = 0
        for (let j = -r; j < n; j++) {
          if (j + r < n) sum += a[i * other + (j + r) * step]
          if (j - r - 1 >= 0) sum -= a[i * other + (j - r - 1) * step]
          if (j >= 0) b[i * other + j * step] = sum / (2 * r + 1)
        }
      }
      a = b
    }
    return a
  }
  const flatMask = Float32Array.from({ length: n * n }, (_, i) => src[i * 4] / 255)
  const near = blur(flatMask, 2, 2)
  const mid = blur(flatMask, 4, 2)
  const wide = blur(flatMask, 11, 3)
  const out = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (n - 1 - y) * n + x // rows from the bottom up, as textures are read
      out.set([near[i] * 255, (mid[i] * 0.45 + wide[i] * 0.55) * 255, 0, 255], (y * n + x) * 4)
    }
  const t = new THREE.DataTexture(out, n, n)
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

export function createReactor(core) {
  const { renderer, holo } = core
  const group = new THREE.Group()
  const u = {
    uLight: { value: 1 },
    uPane: { value: new Float32Array(15).fill(1) },
    uMask: { value: softMask() },
    uGlowC: { value: new THREE.Color() },
    uDeepC: { value: new THREE.Color() },
    uHot: { value: new THREE.Color() },
    // the air of the opening: parts come out of the dark. Built in here instead of scene.fog, so the
    // opening and the page share the same two shaders and nothing is compiled twice
    uAir: { value: new THREE.Vector2(1e5, 2e5) },
    uAirC: { value: new THREE.Color() },
  }
  const AIR = 'uniform vec2 uAir; uniform vec3 uAirC;'
  const airy = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${AIR}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uAirC, 1.)).rgb, smoothstep(uAir.x, uAir.y, length(vViewPosition)));`)
  }

  // ── metal ────────────────────────────────────────────────────────────────
  const tex = brushed(renderer)
  const room = core.room ?? lightRoom(renderer, core.rooms)
  const metal = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1, vertexColors: true, roughnessMap: tex.rough, normalMap: tex.normal, envMap: room, fog: false })
  metal.normalScale.set(0.16, 0.16)
  metal.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    airy(s)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSurf; attribute float aSpill; varying vec3 vSurf; varying float vSpill;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf; vSpill = aSpill;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurf; varying float vSpill; uniform float uLight; uniform vec3 uGlowC, uDeepC;')
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = clamp(vSurf.x * mix(1., texture2D(roughnessMap, vRoughnessMapUv).g * 1.7, vSurf.y), .05, 1.);`)
      .replace('#include <aomap_fragment>', `
        float shade = vSurf.z * mix(vSurf.z, 1., .3);
        reflectedLight.indirectDiffuse *= shade; reflectedLight.indirectSpecular *= shade;`)
      .replace('#include <emissivemap_fragment>', `
        float spill = vSpill * uLight;
        totalEmissiveRadiance += (mix(uDeepC, uGlowC, min(1., vSpill)) * spill + vec3(.9, 1., 1.) * spill * spill * .22) * (diffuseColor.rgb * .75 + .25);`)
  }

  // ── glass ────────────────────────────────────────────────────────────────
  const glassMat = new THREE.MeshStandardMaterial({ color: '#04090c', metalness: 0, roughness: 0.16, envMap: room, fog: false })
  glassMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    airy(s)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPane; uniform float uPane[15]; varying float vLevel, vHeart; varying vec3 vP, vEye;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vP = position; vLevel = uPane[int(aPane + .5)]; vHeart = aPane < .5 ? 1. : 0.;
        vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - position;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vLevel, vHeart; varying vec3 vP, vEye;
        uniform float uLight; uniform vec3 uGlowC, uDeepC, uHot; uniform sampler2D uMask;
        const vec2 S = vec2(1., 1.7320508);
        vec2 cell(vec2 p) {
          vec4 c = floor(vec4(p, p - vec2(.5, 1.)) / S.xyxy) + .5;
          vec4 h = vec4(p - c.xy * S, p - (c.zw + .5) * S);
          return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw;
        }
        float hexd(vec2 p) { p = abs(p); return max(dot(p, S * .5), p.x); }
        float lineOf(float d, float w, float aa) { return 1. - smoothstep(w, w + aa, d); }`)
      .replace('#include <emissivemap_fragment>', `
        vec3 eye = normalize(vEye);
        vec2 slip = eye.xy / max(.3, abs(eye.z));
        vec2 deep = vP.xy - slip * .055;              // the lamps sit behind the glass
        vec2 back = vP.xy - slip * .02;               // the pattern sits just under its surface
        float soft = texture2D(uMask, deep * .4 + .5).r;
        float wide = texture2D(uMask, deep * .4 + .5).g;
        float r = length((deep - vec2(0., .02)) * vec2(1., .92));
        float body = smoothstep(.12, .98, soft);
        float hot = body * exp(-r * r * mix(9., 10., vHeart)) * mix(.4, .85, vHeart);
        float detail, lens;
        if (vHeart > .5) {
          // three families of lines and a dot where they meet
          vec2 q = (back - vec2(0., ${TRI.top.toFixed(4)})) / .0565;
          vec3 k = vec3(q.y * 1.1547, dot(q, vec2(1., .57735)), dot(q, vec2(1., -.57735)));
          vec3 e = abs(fract(k - .5) - .5);
          float aa = fwidth(k.x) + fwidth(k.y) * .5;
          vec3 l = 1. - smoothstep(vec3(.018), vec3(.018 + aa), e);
          float far = 1. - smoothstep(.12, .4, aa);
          float dotAt = 1. - smoothstep(.07, .07 + aa * 1.6, length(e) * .8);
          detail = (max(max(l.x, l.y), l.z) * .55 + dotAt * .8) * far;
          lens = 1. + (floor(mod(floor(k.y) + floor(k.z) + floor(k.x), 2.)) - .5) * .16 * far;
        } else {
          vec2 h = cell(back / .037);
          float d = hexd(h);
          float aa = fwidth(back.x) / .037 + fwidth(back.y) / .037;
          float far = 1. - smoothstep(.22, .7, aa);
          float ring = smoothstep(.30 - aa, .335, d) * (1. - smoothstep(.40, .40 + aa, d));
          float gap = smoothstep(.455 - aa, .475, d);
          detail = ring * .5 * far;
          lens = (1. - gap * .5 * far) * (1. + dot(h, vec2(-.25, .5)) * .45 * far);
        }
        vec3 lit = mix(uDeepC * .34, uGlowC, smoothstep(.1, 1., wide * .55 + body * .5)) * mix(.35, 1., body) * lens;
        lit += uHot * hot * lens * mix(1., 1. - detail * .62, smoothstep(.25, .8, hot));
        lit += mix(uGlowC, vec3(1.), .5) * detail * (.3 + body * .4) * (1. - smoothstep(.15, .6, hot));
        float level = vLevel * uLight;
        float rim = pow(1. - abs(eye.z), 3.);
        totalEmissiveRadiance += lit * level + vec3(.012, .03, .036) * (1. + detail * 1.6) * lens + uDeepC * rim * .05;`)
  }

  // ── the parts ────────────────────────────────────────────────────────────
  const lamps = []
  panes.forEach((p) => {
    const poly = ccw(p.poly)
    const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1])
    const step = 0.095
    for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step)
      for (let y = Math.min(...ys) + step / 2; y < Math.max(...ys); y += step) {
        let hit = false
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const [ax, ay] = poly[i], [bx, by] = poly[j]
          if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
        }
        if (hit) lamps.push([x, y, 0.00385 * (0.6 + 0.8 * Math.exp(-(x * x + y * y) * 3))])
      }
  })

  const made = [] // { name, geo, mat, stage, opens, third }
  const addMetal = (name, forge, o) => made.push({ name, geo: bakeSpill(forge.build(), lamps), mat: metal, ...o })
  flat.forEach((p) => {
    const f = new Forge().plate(p)
    if (p.lean) f.lean(p.lean)
    if (p.name === 'tray') {
      // small lamps on the board, seen before the glass goes on
      lamps.forEach(([x, y], i) => {
        const free = [0, 1, 2].some((k) => { // outside the triangle
          const w = Math.PI / 2 + (k * Math.PI * 2) / 3
          return x * Math.cos(w) + (y - TRI.mid) * Math.sin(w) > TRI.top - TRI.mid + 0.03
        })
        if (i % 2 || !free) return
        const r = 0.011
        f.plate({ poly: [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], z0: -0.085, z1: -0.07, bevel: 0.003, tone: i % 3 ? 'silver' : 'brass' })
      })
    }
    if (p.name === 'cover') for (let i = 0; i < 5; i++) f.plate({ poly: [[-0.3 + i * 0.05, 0.2 - i * 0.075], [0.3 - i * 0.05, 0.2 - i * 0.075], [0.285 - i * 0.05, 0.172 - i * 0.075], [-0.285 + i * 0.05, 0.172 - i * 0.075]], z0: -0.45, z1: -0.4, bevel: 0.004, bevelBack: 0.008, tone: 'gun' })
    addMetal(p.name, f, { stage: p.stage, opens: !!p.opens, third: p.third, covers: !!p.covers, side: p.side ?? 0 })
  })
  rimPieces.forEach((p) => addMetal(p.name, new Forge().sweep(glass, rimProfile, p.from, p.count), { stage: 3.5, side: p.name.includes('left') ? -1 : p.name.includes('right') ? 1 : 0 }))
  const paneGeo = (poly, id) => {
    const g = new Forge().plate({ poly, z0: -0.05, z1: 0, bevel: 0.003, dome: 0.25 }).build()
    const out = new THREE.BufferGeometry()
    out.setAttribute('position', g.attributes.position)
    out.setAttribute('normal', g.attributes.normal)
    out.setAttribute('aPane', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1))
    return out
  }
  panes.forEach((p) => {
    if (p.id) made.push({ name: p.name, geo: paneGeo(offset(p.poly, -0.002), p.id), mat: glassMat, stage: 2, side: p.side })
    else
      // the triangle is three petals that meet in the middle: top, left, right like the blades
      [0, 2, 1].forEach((i, third) => made.push({ name: 'petal', geo: paneGeo([triangle[i], triangle[(i + 1) % 3], [0, TRI.mid]], 0), mat: glassMat, stage: 2, opens: true, third }))
  })

  // ── one machine ──────────────────────────────────────────────────────────
  const solid = made.filter((m) => !m.opens && !m.covers)
  const fused = new THREE.Group()
  const one = (mat) => {
    const list = solid.filter((m) => m.mat === mat).map((m) => m.geo)
    const mesh = new THREE.Mesh(join(list), mat)
    mesh.matrixAutoUpdate = false
    fused.add(mesh)
    return mesh
  }
  one(metal)
  one(glassMat)
  group.add(fused)

  const rnd = dice(20)
  const WINDOW = { 0: [0, 0.03], 1: [0.04, 0.05], 2: [0.07, 0.22], 3: [0.16, 0.34], 3.5: [0.3, 0.42], 4: [0.38, 0.5], 5: [0.42, 0.53], 6: [0.48, 0.58], 7: [0.56, 0.63] }
  const c = new THREE.Vector3()
  const parts = made.map((m, i) => {
    const mesh = new THREE.Mesh(m.geo, m.mat)
    mesh.matrixAutoUpdate = false
    mesh.frustumCulled = false
    mesh.visible = false
    group.add(mesh)
    m.geo.computeBoundingBox()
    m.geo.boundingBox.getCenter(c)
    const [from, to] = WINDOW[m.stage]
    const out = Math.atan2(c.y + (rnd() - 0.5) * 0.7, c.x || (rnd() - 0.5)) + (rnd() - 0.5) * 0.9
    const close = i % 4 === 1 // some come from beside the viewer
    const reach = close ? 1.7 + rnd() * 1.2 : 3 + rnd() * 5
    const a = new THREE.Vector3(Math.cos(out) * reach * 1.25, Math.sin(out) * reach, close ? 6.2 + rnd() * 2.4 : -9 + rnd() * 10)
    const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 7, (rnd() - 0.5) * 7, (rnd() - 0.5) * 5))
    const behind = m.stage < 1 // the body itself rises out of the dark behind the drawing
    if (behind) a.set((m.covers ? 1 : -1) * 2.6, -1.6, -13)
    return {
      ...m, mesh, home: c.clone(), away: a,
      via: new THREE.Vector3(c.x * 1.7 + Math.cos(out + 1.4) * (0.8 + rnd()), c.y * 1.7 + Math.sin(out + 1.4) * (0.8 + rnd()), behind ? -3.5 : 1.4 + rnd() * 2),
      axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), turns: (rnd() < 0.5 ? -1 : 1) * (2.4 + rnd() * 3), spin,
      start: from + (to - from) * rnd(), lift: (behind ? -1 : 1) * (0.34 + rnd() * 0.25),
    }
  })
  parts.forEach((p) => (p.land = p.start + FLIGHT * HIT))

  // screws spin in at the very end
  const screwGeo = (() => {
    const f = new Forge()
    const ring = (r, n = 10, turnBy = 0) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2 + turnBy) * r, Math.sin((i / n) * Math.PI * 2 + turnBy) * r])
    f.plate({ poly: ring(1), holes: [ring(0.5, 6)], z0: -2.5, z1: 0.5, bevel: 0.2, holeBevel: 0.05, tone: 'silver', dome: 0.8 })
    f.plate({ poly: ring(0.54, 6), z0: -0.4, z1: 0.1, bevel: 0.03, tone: 'black' })
    const g = f.build()
    g.setAttribute('aSpill', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1))
    return g
  })()
  const bolts = new THREE.InstancedMesh(screwGeo, metal, screws.length)
  bolts.frustumCulled = false
  bolts.renderOrder = 1
  group.add(bolts)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1)
  const turned = screws.map(() => rnd() * 6)
  const order = screws.map((_, i) => 0.74 + (i / screws.length) * 0.17)
  const SCREW = 0.09
  const layScrews = (a) => {
    screws.forEach(([x, y, z, r], i) => {
      const k = clamp01((a - order[i]) / SCREW)
      const e = 1 - (1 - k) ** 3
      q.setFromAxisAngle(Z, turned[i] + (1 - e) * 16)
      m4.compose(v.set(x, y, z + (1 - e) * 0.9), q, s3.setScalar(k > 0 ? r * (0.4 + 0.6 * e) : 0))
      bolts.setMatrixAt(i, m4)
    })
    bolts.instanceMatrix.needsUpdate = true
  }
  layScrews(1)

  // ── light that leaves the machine ────────────────────────────────────────
  const bloomMat = new THREE.ShaderMaterial({
    uniforms: { uMask: u.uMask, uLight: u.uLight, uGlowC: u.uGlowC, uPower: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uMask; uniform float uLight, uPower; uniform vec3 uGlowC; varying vec2 vUv;
      void main() {
        float g = texture2D(uMask, vUv).g;
        g *= smoothstep(0., .12, min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y)));
        gl_FragColor = vec4(uGlowC * g * g * uLight * uPower, 1.);
        #include <colorspace_fragment>
      }`,
  })
  const bloom = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), bloomMat)
  bloom.position.z = 0.09
  bloom.renderOrder = 20
  // drawn first and untouched by depth: always behind the machine, whichever way it faces
  const airMat = new THREE.SpriteMaterial({ map: holo.glowMap, transparent: false, depthTest: false, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending })
  const air = new THREE.Sprite(airMat)
  air.scale.setScalar(6.4)
  air.renderOrder = -50
  group.add(bloom, air)

  // ── moving ───────────────────────────────────────────────────────────────
  const pos = new THREE.Vector3(), hover = new THREE.Vector3(), mid = new THREE.Vector3(), hinge = new THREE.Vector3(), edge = new THREE.Vector3()
  const HINGE = TRI.top - TRI.mid
  const openDir = [0, 1, 2].map((i) => new THREE.Vector3(Math.cos(Math.PI / 2 + (i * Math.PI * 2) / 3), Math.sin(Math.PI / 2 + (i * Math.PI * 2) / 3), 0))
  const place = (p, a, open, t) => {
    const k = clamp01((a - p.start) / FLIGHT)
    const fly = clamp01(k / FLY)
    const e = fly * fly * (3 - 2 * fly) * 0.55 + (1 - (1 - fly) ** 2.4) * 0.45
    hover.set(p.home.x * 1.06, p.home.y * 1.06, p.home.z + p.lift)
    if (k < FLY) {
      const n = 1 - e
      pos.copy(p.away).multiplyScalar(n * n).addScaledVector(p.via, 2 * n * e).addScaledVector(hover, e * e)
      pos.x += Math.sin(t * 0.5 + p.turns * 3) * 0.12 * n
      pos.y += Math.cos(t * 0.43 + p.turns * 5) * 0.12 * n
      q.setFromAxisAngle(p.axis, p.turns * n * n + Math.sin(t * 0.3 + p.turns) * 0.2 * n)
      q2.copy(p.spin).slerp(identity, smooth(0, 0.92, e))
      q.multiply(q2)
    } else {
      q.identity()
      const hit = (k - FLY) / (HIT - FLY)
      if (hit < 1) pos.copy(hover).lerp(p.home, hit * hit * hit)
      else {
        // it lands with weight: a short dip into the frame and out again
        const x = (k - HIT) / (1 - HIT)
        pos.copy(p.home)
        pos.z -= Math.sin(x * Math.PI * 2.2) * Math.exp(-x * 4.5) * 0.035
      }
    }
    if (open > 0 && p.opens) {
      // the three petals swing out like a hatch, each on the edge its blade sits on
      const o = clamp01(open)
      const lift = Math.min(1, o * 5)
      const d = openDir[p.third]
      q.setFromAxisAngle(hinge.set(-d.y, d.x, 0), -(o * o * (3 - 2 * o)) * 2.05)
      edge.copy(d).multiplyScalar(HINGE)
      edge.y += TRI.mid
      edge.z = 0.03
      pos.copy(p.home).sub(edge).applyQuaternion(q).add(edge)
      pos.z += lift * 0.05
    }
    // turn around the part's own middle
    m4.makeRotationFromQuaternion(q)
    mid.copy(p.home).applyQuaternion(q)
    m4.setPosition(pos.x - mid.x, pos.y - mid.y, pos.z - mid.z)
    p.mesh.matrix.copy(m4)
    p.mesh.matrixWorldNeedsUpdate = true
  }
  const identity = new THREE.Quaternion()

  let shown = null // what the meshes currently show: assembly and open
  let single = true // the separate parts are still there
  const show = (a, open, t) => {
    const key = a >= 1 && open <= 0 ? 'whole' : 'moving'
    if (key === 'whole' && shown === 'whole') return
    const whole = a >= 1
    fused.visible = whole || !single
    parts.forEach((p) => {
      p.mesh.visible = p.opens || p.covers ? !(p.covers && open > 0) : !whole && single
      if (p.mesh.visible) place(p, whole ? 9 : a, open, t)
    })
    layScrews(whole ? 9 : a)
    shown = key
  }

  const strong = { night: true }
  const reactor = {
    group,
    parts,
    uniforms: u,
    materials: { metal, glass: glassMat },
    update(f, { power = 1, assembly = 1, open = 0, panes: levels = null } = {}) {
      show(assembly, open, f.t)
      const breath = f.calm ? 1 : 1 + Math.sin(f.t * 1.3) * 0.035
      const level = power * breath
      u.uLight.value = level
      let sum = 0
      for (let i = 0; i < 15; i++) {
        u.uPane.value[i] = levels ? levels[i] : 1
        sum += u.uPane.value[i]
      }
      const share = sum / 15
      if (levels) u.uLight.value = level // the panes carry their own level, metal and air follow the average
      bloomMat.uniforms.uPower.value = share * (strong.night ? 0.34 : 0.12)
      airMat.opacity = Math.min(1, level * share * (strong.night ? 0.3 : 0.22))
      bloom.visible = air.visible = level * share > 0.01
      metalLevel.value = level * share
    },
    theme(night) {
      strong.night = night
      u.uGlowC.value.setRGB(night ? 0.045 : 0.01, night ? 0.5 : 0.4, night ? 0.86 : 0.8)
      u.uDeepC.value.setRGB(0.004, night ? 0.16 : 0.12, night ? 0.42 : 0.38)
      u.uHot.value.setRGB(night ? 0.95 : 0.8, night ? 1.25 : 1.15, night ? 1.35 : 1.35)
      airMat.color.set(night ? '#4fcdfb' : '#ffffff')
      metal.envMapIntensity = night ? 1.5 : 2.7
      glassMat.envMapIntensity = night ? 1 : 1.2
    },
    opening: createOpening,
    /** The opening is over: only the whole machine and its moving middle stay. */
    settle() {
      single = false
      parts.forEach((p) => {
        if (p.opens || p.covers) return
        p.mesh.removeFromParent()
        p.geo.dispose()
      })
      shown = null
    },
    dispose() {
      group.traverse((o) => o.geometry?.dispose())
      ;[metal, glassMat, bloomMat, airMat, tex.rough, tex.normal, u.uMask.value].forEach((x) => x.dispose())
    },
  }
  const metalLevel = { value: 1 }
  const shine = metal.onBeforeCompile
  metal.onBeforeCompile = (s) => {
    shine(s)
    s.uniforms.uLight = metalLevel // the metal glows with the average of the panes
  }
  reactor.theme(holo.night)
  reactor.update({ t: 0, calm: true }, {})
  // the two big shaders are the slowest thing of all: the graphics driver starts on them right away,
  // while the rest of the world is still being built
  renderer.compile(group, core.camera, core.scene)
  if (import.meta.env?.DEV && area(glass) > 0) console.warn('reactor: the glass outline must run clockwise')
  return reactor
}
