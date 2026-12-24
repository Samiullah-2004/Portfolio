// Everything about the reactor that is only numbers: its cut metal, the brushing, the soft light of
// its panes. No page and no graphics chip needed, so bake.worker.js can work it out beside the page.
// docs: src/stage/README.md

import * as THREE from 'three'
import { bakeSpill, Forge, join } from './forge.js'
import { raw } from './raw.js'
import { TRI, ccw, glass, offset, panes, parts as flat, rimPieces, rimProfile, triangle } from './plan.js'

const dice = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Brushed metal: fine streaks. r = height slope, g = roughness. */
function brushed() {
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
  return { n, rough, normal }
}

/** The panes as a soft picture: r = slightly soft, g = the bloom around them. */
function softMask() {
  const n = 192
  const c = typeof document === 'undefined' ? new OffscreenCanvas(n, n) : Object.assign(document.createElement('canvas'), { width: n, height: n })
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
  return { n, data: out }
}

export function cutReactor() {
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
  const addMetal = (name, forge, o) => made.push({ name, geo: bakeSpill(forge.build(), lamps), mat: 'metal', ...o })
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
    if (p.id) made.push({ name: p.name, geo: paneGeo(offset(p.poly, -0.002), p.id), mat: 'glass', stage: 2, side: p.side })
    else
      // the triangle is three petals that meet in the middle: top, left, right like the blades
      [0, 2, 1].forEach((i, third) => made.push({ name: 'petal', geo: paneGeo([triangle[i], triangle[(i + 1) % 3], [0, TRI.mid]], 0), mat: 'glass', stage: 2, opens: true, third }))
  })
  const screwGeo = (() => {
    const f = new Forge()
    const ring = (r, n = 10, turnBy = 0) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2 + turnBy) * r, Math.sin((i / n) * Math.PI * 2 + turnBy) * r])
    f.plate({ poly: ring(1), holes: [ring(0.5, 6)], z0: -2.5, z1: 0.5, bevel: 0.2, holeBevel: 0.05, tone: 'silver', dome: 0.8 })
    f.plate({ poly: ring(0.54, 6), z0: -0.4, z1: 0.1, bevel: 0.03, tone: 'black' })
    const g = f.build()
    g.setAttribute('aSpill', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1))
    return g
  })()
  const solid = (mat) => raw(join(made.filter((m) => !m.opens && !m.covers && m.mat === mat).map((m) => m.geo)), true)
  return {
    metal: solid('metal'),
    glass: solid('glass'),
    parts: made.map(({ geo, ...m }) => {
      geo.computeBoundingBox()
      return { ...m, box: [geo.boundingBox.min.toArray(), geo.boundingBox.max.toArray()], geo: raw(geo) }
    }),
    screw: raw(screwGeo),
    brushed: brushed(),
    mask: softMask(),
  }
}
