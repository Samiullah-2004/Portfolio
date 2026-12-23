// Cuts metal: flat plates with chamfered edges, profiles pulled along an outline, honeycomb mesh.
// Everything a part needs (colour, roughness, grain, shade in the corners, light falling on it)
// travels in its vertices, so the whole machine is one material and one draw call.

import * as THREE from 'three'
import { area, ccw, offset } from './plan.js'

/** colour, roughness, how much brushing shows */
const TONES = {
  silver: ['#c3cad0', 0.27, 1],
  steel: ['#848d95', 0.33, 1],
  gun: ['#4b535b', 0.38, 1],
  blue: ['#4d6474', 0.24, 0.6],
  black: ['#22262b', 0.42, 0.5],
  cast: ['#343a41', 0.58, 0.3],
  brass: ['#b98d4b', 0.27, 0.8],
}
const tone = Object.fromEntries(Object.entries(TONES).map(([k, [c, r, g]]) => [k, { c: new THREE.Color(c), r, g }]))

const inside = ([x, y], poly) => {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}

export class Forge {
  pos = []
  nor = []
  uv = []
  col = []
  surf = []

  vertex(x, y, z, nx, ny, nz, u, v, t, shade) {
    const l = Math.hypot(nx, ny, nz) || 1
    this.pos.push(x, y, z)
    this.nor.push(nx / l, ny / l, nz / l)
    this.uv.push(u, v)
    this.col.push(t.c.r, t.c.g, t.c.b)
    this.surf.push(t.r, t.g, shade)
  }

  /** Four corners, counter-clockwise from outside. `sa`,`sb`: shade at the first and second pair. */
  quad(a, b, c, d, t, sa = 1, sb = 1, bow = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    let l = Math.hypot(nx, ny, nz)
    if (l < 1e-12) {
      const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]
      nx = uy * wz - uz * wy; ny = uz * wx - ux * wz; nz = ux * wy - uy * wx
      l = Math.hypot(nx, ny, nz) || 1
    }
    nx /= l; ny /= l; nz /= l
    const len = Math.hypot(ux, uy, uz) || 1, wide = Math.hypot(vx, vy, vz)
    // `bow` leans the light a little towards the ends, so long faces are never one flat grey
    const ex = (ux / len) * bow, ey = (uy / len) * bow, ez = (uz / len) * bow
    const o = a[0] * 3.7 + a[1] * 5.3 + a[2]
    const put = (p, k, u, v, s) => this.vertex(p[0], p[1], p[2], nx + ex * k, ny + ey * k, nz + ez * k, o + u, v, t, s)
    put(a, -1, 0, 0, sa); put(b, 1, len, 0, sa); put(c, 1, len, wide, sb)
    put(a, -1, 0, 0, sa); put(c, 1, len, wide, sb); put(d, -1, 0, wide, sb)
  }

  /** A flat plate from z0 to z1 with a chamfer. */
  plate({ poly, holes = [], z0, z1, bevel = 0.01, bevelBack = 0, holeBevel = bevel, tone: name = 'silver', grain = 0, marks, mesh, extra, dome = 0.5 }) {
    const t = tone[name]
    const outer = ccw(poly)
    const cut = holes.map((h) => (area(h) > 0 ? [...h].reverse() : h))
    const loops = [outer, ...cut]
    // for a hole (clockwise) "inwards" is away from its middle: the sign follows the winding
    const step = (p, d) => offset(p, area(p) > 0 ? -d : d)
    const cx = outer.reduce((s, p) => s + p[0], 0) / outer.length
    const cy = outer.reduce((s, p) => s + p[1], 0) / outer.length
    const cg = Math.cos((grain * Math.PI) / 180), sg = Math.sin((grain * Math.PI) / 180)

    const face = (rings, z, side) => {
      const v = rings.map((r) => r.map(([x, y]) => new THREE.Vector2(x, y)))
      const flat = rings.flat()
      const reach = Math.max(...flat.map(([x, y]) => Math.hypot(x - cx, y - cy))) || 1
      for (const tri of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) {
        const k = side > 0 ? tri : [tri[0], tri[2], tri[1]]
        for (const i of k) {
          const [x, y] = flat[i]
          const bend = (dome * 0.32) / reach
          this.vertex(x, y, z, (x - cx) * bend, (y - cy) * bend, side, x * cg + y * sg, y * cg - x * sg, t, 1)
        }
      }
    }
    const front = loops.map((l, i) => step(l, i ? holeBevel : bevel))
    face(front, z1, 1)
    const back = bevelBack ? loops.map((l, i) => (i ? l : step(l, bevelBack))) : loops
    face(back, z0, -1)
    loops.forEach((l, k) => {
      const f = front[k], b = back[k], n = l.length
      const wall = k ? 0.3 : 0.45
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        const zb = z1 - (k ? holeBevel : bevel)
        this.quad([l[i][0], l[i][1], zb], [l[j][0], l[j][1], zb], [f[j][0], f[j][1], z1], [f[i][0], f[i][1], z1], t, 1, 1, 0.12)
        const zs = z0 + (k ? 0 : bevelBack)
        this.quad([l[i][0], l[i][1], zs], [l[j][0], l[j][1], zs], [l[j][0], l[j][1], zb], [l[i][0], l[i][1], zb], t, wall, 0.9, 0.12)
        if (bevelBack && !k) this.quad([b[i][0], b[i][1], z0], [b[j][0], b[j][1], z0], [l[j][0], l[j][1], zs], [l[i][0], l[i][1], zs], t, 0.8, 0.9, 0.12)
      }
    })
    marks?.forEach((m) => this.groove(m, z1))
    if (mesh) this.mesh(mesh, 'steel')
    extra?.forEach((e) => this.plate({ grain, ...e }))
    return this
  }

  /** A fine engraved line: dark, with one lit lip. */
  groove(pts, z, w = 0.0036) {
    const dark = { c: new THREE.Color('#07090b'), r: 0.9, g: 0 }
    const lit = tone.silver
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      const nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w
      const strip = (k0, k1, t, h) =>
        this.quad([a[0] + nx * k0, a[1] + ny * k0, h], [b[0] + nx * k0, b[1] + ny * k0, h], [b[0] + nx * k1, b[1] + ny * k1, h], [a[0] + nx * k1, a[1] + ny * k1, h], t)
      strip(-0.5, 0.5, dark, z + 0.0009)
      strip(0.5, 0.95, lit, z + 0.0011)
    }
  }

  /** Honeycomb: open hexagonal tubes standing on a dark bed. */
  mesh({ poly, z, r }, name) {
    const t = tone[name]
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1])
    const dx = r * 1.5, dy = r * Math.sqrt(3)
    const keep = offset(ccw(poly), -r * 0.55)
    let col = 0
    for (let x = Math.min(...xs); x <= Math.max(...xs) + dx; x += dx, col++) {
      for (let y = Math.min(...ys) + (col % 2 ? dy / 2 : 0); y <= Math.max(...ys) + dy; y += dy) {
        if (!inside([x, y], keep)) continue
        const at = (rad, i) => [x + Math.cos((i * Math.PI) / 3) * rad, y + Math.sin((i * Math.PI) / 3) * rad]
        for (let i = 0; i < 6; i++) {
          const a = at(r * 0.99, i), b = at(r * 0.99, i + 1), c = at(r * 0.78, i + 1), d = at(r * 0.78, i)
          this.quad([...a, z - r * 0.12], [...b, z - r * 0.12], [...c, z], [...d, z], t)
          this.quad([...d, z], [...c, z], [...c, z - r * 2.2], [...d, z - r * 2.2], t, 0.7, 0.05)
        }
      }
    }
  }

  /** A profile pulled along sides [from, from+count) of a closed outline (given clockwise). */
  sweep(path, profile, from, count) {
    const n = path.length
    const rows = profile.map(([d]) => offset(path, d))
    for (let s = 0; s < count; s++) {
      const i = (from + s) % n, j = (from + s + 1) % n
      for (let k = 0; k < profile.length - 1; k++) {
        const [, za, name] = profile[k], [, zb] = profile[k + 1]
        const a = rows[k][i], b = rows[k][j], c = rows[k + 1][j], d = rows[k + 1][i]
        const low = (z) => (z < 0 ? 0.35 : z < 0.04 ? 0.62 : 1)
        this.quad([...a, za], [...b, za], [...c, zb], [...d, zb], tone[name], low(za), low(zb), 0.1)
      }
    }
    // closed ends and back, seen while the piece tumbles in
    const cap = (i, flip) => {
      const ring = profile.map(([d, z]) => new THREE.Vector2(d, z))
      for (const tri of THREE.ShapeUtils.triangulateShape(ring, [])) {
        const p = tri.map((q) => [...rows[q][i], profile[q][1]])
        const [a, b, c] = flip ? [p[0], p[2], p[1]] : p
        this.quad(a, b, c, c, tone.steel, 0.6, 0.6)
      }
    }
    cap(from % n, false)
    cap((from + count) % n, true)
    const last = profile.length - 1
    for (let s = 0; s < count; s++) {
      const i = (from + s) % n, j = (from + s + 1) % n
      this.quad([...rows[0][j], profile[0][1]], [...rows[0][i], profile[0][1]], [...rows[last][i], profile[last][1]], [...rows[last][j], profile[last][1]], tone.black, 0.6, 0.6)
    }
    return this
  }

  /** z falls away behind `x`, so side parts wrap around the body. */
  lean({ x, k }) {
    for (let i = 0; i < this.pos.length; i += 3) {
      const over = Math.abs(this.pos[i]) - x
      if (over <= 0) continue
      const s = Math.sign(this.pos[i])
      this.pos[i + 2] -= over * k
      const nx = this.nor[i] + s * k * this.nor[i + 2]
      const l = Math.hypot(nx, this.nor[i + 1], this.nor[i + 2]) || 1
      this.nor[i] = nx / l
      this.nor[i + 1] /= l
      this.nor[i + 2] /= l
    }
    return this
  }

  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.surf, 3))
    return g
  }
}

/** How much light from the panes reaches each corner of the metal, worked out once. */
export function bakeSpill(geo, lamps) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array
  const count = p.length / 3
  const out = new Float32Array(count)
  const L = Float32Array.from(lamps.flat()), last = L.length
  for (let i = 0, k = 0; i < count; i++, k += 3) {
    const nx = n[k], ny = n[k + 1], nz = n[k + 2]
    const dz = -0.05 - p[k + 2]
    // the panes shine forwards: nothing below them, nothing that faces away
    if (dz >= 0 || nz > 0.98) continue
    if (k > 8 && p[k] === p[k - 9] && p[k + 1] === p[k - 8] && p[k + 2] === p[k - 7] && nz === n[k - 7]) {
      out[i] = out[i - 3] // the second triangle of a side starts where the first did
      continue
    }
    let sum = 0
    for (let j = 0; j < last; j += 3) {
      const dx = L[j] - p[k], dy = L[j + 1] - p[k + 1]
      const flat = dx * dx + dy * dy
      if (flat > 0.42) continue
      const f = nx * dx + ny * dy + nz * dz
      if (f <= 0) continue
      const d2 = flat + dz * dz + 0.004
      const d = Math.sqrt(d2)
      sum += ((f / d) * (0.12 - dz / d) * L[j + 2]) / d2
    }
    out[i] = Math.min(1.6, sum)
  }
  geo.setAttribute('aSpill', new THREE.BufferAttribute(out, 1))
  return geo
}

/** Joins geometries with the same attributes into one. */
export function join(list) {
  const g = new THREE.BufferGeometry()
  for (const name of Object.keys(list[0].attributes)) {
    const size = list[0].attributes[name].itemSize
    const data = new Float32Array(list.reduce((s, x) => s + x.attributes[name].count * size, 0))
    let at = 0
    for (const x of list) {
      data.set(x.attributes[name].array, at)
      at += x.attributes[name].array.length
    }
    g.setAttribute(name, new THREE.BufferAttribute(data, size))
  }
  return g
}
