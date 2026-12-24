// The same few thousand points, in five arrangements: the land of the Earth, four rings, a
// graduate's cap, a branch merged into a trunk, and a seal. Each returns { pos, nor }.

import { isLand } from './land.js'

const TAU = Math.PI * 2
export const GAP = 0.0215 // between two plates, in radians

/** Land between the grid's cells is blended, so coasts are smooth instead of stepped. */
const land = (lat, lon) => {
  const y = (90 - lat) / 4 - 0.5
  const x = (lon + 180) / 4 - 0.5
  const y0 = Math.floor(y)
  const x0 = Math.floor(x)
  const at = (r, c) => (isLand(90 - (r + 0.5) * 4, (c + 0.5) * 4 - 180) ? 1 : 0)
  const u = x - x0
  const v = y - y0
  return (at(y0, x0) * (1 - u) + at(y0, x0 + 1) * u) * (1 - v) + (at(y0 + 1, x0) * (1 - u) + at(y0 + 1, x0 + 1) * u) * v
}

/** Direction on the globe: longitude 0 looks along +z, north is +y. */
export const direction = (lat, lon) => {
  const a = (lat * Math.PI) / 180
  const b = (lon * Math.PI) / 180
  return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]
}

/** Points in staggered rows, `gap` radians apart, only where there is land. The fourth number is 1 on the coast, 0 inland. */
export function globe(gap) {
  const out = []
  const rows = Math.round(Math.PI / (gap * 0.866))
  for (let r = 1; r < rows; r++) {
    const lat = 90 - (r / rows) * 180
    const n = Math.max(6, Math.round((TAU * Math.cos((lat * Math.PI) / 180)) / gap))
    for (let i = 0; i < n; i++) {
      const lon = ((i + (r % 2) / 2) / n) * 360 - 180
      const here = land(lat, lon)
      if (here > 0.46) out.push(...direction(lat, lon), Math.max(0, 1 - (here - 0.46) / 0.3))
    }
  }
  return new Float32Array(out)
}

const make = (n, fn) => {
  const pos = new Float32Array(n * 3)
  const nor = new Float32Array(n * 3)
  const part = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const o = fn(i, i / n)
    pos.set(o.p, i * 3)
    const l = Math.hypot(...o.n) || 1
    nor.set([o.n[0] / l, o.n[1] / l, o.n[2] / l], i * 3)
    part[i] = o.part ?? 0
  }
  return { pos, nor, part }
}

/** The j-th of m places on a neat staggered grid of `rows` rows: [along 0..1, across 0..1]. */
const lattice = (j, m, rows) => {
  const row = j % rows
  return [((Math.floor(j / rows) + (row % 2) / 2) / Math.ceil(m / rows)) % 1, rows > 1 ? row / (rows - 1) : 0.5]
}
/** Runs `fn(along, across)` for the part that holds point i. list: [share, rows, fn] */
const pieces = (n, list) => {
  let from = 0
  const all = list.map(([share, rows, fn]) => {
    const o = { from, m: Math.round(share * n), rows, fn }
    from += o.m
    return o
  })
  all.at(-1).m = n - all.at(-1).from
  return make(n, (i) => {
    let k = all.length - 1
    while (i < all[k].from) k--
    const o = all[k]
    return o.fn(...lattice(i - o.from, o.m, o.rows), i - o.from, o.m)
  })
}

const spin = ([x, y, z], ax, az) => {
  const y1 = y * Math.cos(ax) - z * Math.sin(ax)
  const z1 = y * Math.sin(ax) + z * Math.cos(ax)
  return [x * Math.cos(az) - y1 * Math.sin(az), x * Math.sin(az) + y1 * Math.cos(az), z1]
}

/** Four rings inside one another, one for each thing I build. `part` says which ring. */
export const RINGS = [0.78, 1.14, 1.5, 1.86]
export function rings(n) {
  const all = RINGS.reduce((a, b) => a + b)
  const tilt = [[0.35, 0.5], [-0.5, -0.35], [0.62, -0.7], [-0.28, 0.28]]
  const rows = 7
  return make(n, (i, t) => {
    let k = 0
    let x = t * all
    while (x > RINGS[k] && k < 3) x -= RINGS[k++]
    const inRing = Math.round((n * RINGS[k]) / all)
    const j = Math.floor((x / RINGS[k]) * inRing)
    const per = Math.ceil(inRing / rows)
    const row = j % rows
    const a = ((Math.floor(j / rows) + (row % 2) / 2) / per) * TAU
    const r = RINGS[k]
    const h = (row - (rows - 1) / 2) * 0.046
    return { p: spin([Math.cos(a) * r, h, Math.sin(a) * r], ...tilt[k]), n: spin([Math.cos(a), 0, Math.sin(a)], ...tilt[k]), part: k }
  })
}

/** A graduate's cap with its tassel. */
export function cap(n) {
  const S = 1.72 // half the board
  const top = 0.52
  const D = Math.SQRT1_2
  const X = S * 1.38
  const board = Math.floor(Math.sqrt(n * 0.42))
  return pieces(n, [
    [(board * board) / n, 1, (a, b, j) => {
      // the board: a square grid, turned so one corner points at the visitor
      const u = ((j % board) / (board - 1)) * 2 - 1
      const v = (Math.floor(j / board) / (board - 1)) * 2 - 1
      return { p: [(u - v) * S * D, top, (u + v) * S * D], n: [0, 1, 0] }
    }],
    [0.13, 4, (a, b) => {
      const e = Math.min(3, Math.floor(a * 4))
      const u = (a * 4 - e) * 2 - 1
      const c = [[u, 1], [u, -1], [1, u], [-1, u]][e]
      const m = [[0, 1], [0, -1], [1, 0], [-1, 0]][e]
      return { p: [(c[0] - c[1]) * S * D, top - 0.03 - b * 0.13, (c[0] + c[1]) * S * D], n: [m[0] - m[1], 0, m[0] + m[1]] }
    }],
    [0.29, 17, (a, b) => {
      // the part that sits on the head, its edge dipping front and back
      const w = a * TAU
      const r = 0.94 + b * 0.05
      return { p: [Math.sin(w) * r, top - 0.18 - b * (0.72 + 0.16 * Math.cos(w * 2)), Math.cos(w) * r], n: [Math.sin(w), 0.05, Math.cos(w)] }
    }],
    [0.02, 5, (a, b) => {
      const w = a * TAU
      const h = 0.15 + b * 1.4
      return { p: [Math.sin(w) * Math.sin(h) * 0.13, top + 0.02 + Math.cos(h) * 0.08, Math.cos(w) * Math.sin(h) * 0.13], n: [Math.sin(w) * Math.sin(h), Math.cos(h), Math.cos(w) * Math.sin(h)] }
    }],
    [0.05, 7, (a, b) => {
      // the cord: over the board to the right corner, then down to the fringe
      const w = b * TAU * 0.857
      const x = a * X
      return { p: [x, top + 0.05 + Math.cos(w) * 0.03, 0.12 * Math.sin(a * Math.PI) + Math.sin(w) * 0.03], n: [0, Math.cos(w), Math.sin(w)] }
    }],
    [0.025, 7, (a, b) => {
      const w = b * TAU * 0.857
      return { p: [X + Math.cos(w) * 0.03, top + 0.05 - a * 0.78, Math.sin(w) * 0.03], n: [Math.cos(w), 0, Math.sin(w)] }
    }],
    [0.05, 16, (b, a) => {
      const w = b * TAU
      const r = a < 0.16 ? 0.09 : 0.055 + a * 0.085
      return { p: [X + Math.cos(w) * r, top - 0.73 - a * 0.62, Math.sin(w) * r], n: [Math.cos(w), 0, Math.sin(w)] }
    }],
  ])
}

/** A branch that leaves the trunk and is merged back into it. Two stops on the branch: two rounds of review. */
export function merge(n) {
  const X = 0.66
  const B = 0.98
  const T = 1.42
  const H = 0.42 // how much of the branch each bend takes
  const bend = (t) => (1 - Math.cos(t * Math.PI)) / 2
  const branch = (t) => {
    const out = t < H ? bend(t / H) : t > 1 - H ? bend((1 - t) / H) : 1
    // it leaves sideways and only then turns up
    const lift = t < H ? Math.pow(t / H, 1.55) * H : t > 1 - H ? 1 - Math.pow((1 - t) / H, 1.55) * H : t
    return [-X + out * (B + X), -T + lift * 2 * T]
  }
  const RINGS_ = 16
  const tube = (x, y, dx, dy, b, r) => {
    const w = b * TAU * ((RINGS_ - 1) / RINGS_)
    const l = Math.hypot(dx, dy) || 1
    const px = -dy / l
    const py = dx / l
    const c = Math.cos(w)
    const s = Math.sin(w)
    return { p: [x + px * c * r, y + py * c * r, s * r], n: [px * c, py * c, s] }
  }
  const node = (x, y, r, part) => (a, b, j, m) => {
    const c = 1 - (2 * (j + 0.5)) / m
    const h = Math.sqrt(1 - c * c)
    const w = j * 2.399963
    const d = [h * Math.sin(w), c, h * Math.cos(w)]
    return { p: [x + d[0] * r, y + d[1] * r, d[2] * r], n: d, part }
  }
  return pieces(n, [
    [0.29, RINGS_, (a, b) => tube(-X, -1.92 + a * 3.84, 0, 1, b, 0.075)],
    [0.33, RINGS_, (a, b) => {
      const [x, y] = branch(a)
      const [x2, y2] = branch(Math.min(1, a + 0.004))
      const [x1, y1] = branch(Math.max(0, a - 0.004))
      return { ...tube(x, y, x2 - x1, y2 - y1, b, 0.075), part: 1 }
    }],
    [0.06, 1, node(-X, -T, 0.19, 2)],
    [0.08, 1, node(B, -0.33, 0.21, 2)],
    [0.08, 1, node(B, 0.33, 0.21, 2)],
    [0.16, 1, node(-X, T, 0.32, 3)],
  ])
}

/** A seal: a scalloped rim, a raised tick, two ribbons. */
export function seal(n) {
  const Y = 0.42
  const lobe = (a) => 1.3 + 0.07 * Math.cos(a * 20)
  const tick = [[-0.42, 0.02], [-0.12, -0.3], [0.5, 0.36]]
  const l1 = Math.hypot(tick[1][0] - tick[0][0], tick[1][1] - tick[0][1])
  const l2 = Math.hypot(tick[2][0] - tick[1][0], tick[2][1] - tick[1][1])
  const ribbon = (s) => (b, a) => {
    const x = (b - 0.5) * 0.52
    const len = 1.42 - 0.2 * (1 - Math.abs(x) / 0.26)
    const y = 0.75 + a * len
    const c = Math.cos(s * 0.33)
    const d = Math.sin(s * 0.33)
    return { p: [x * c + y * d, Y + x * d - y * c, -0.14 - 0.05 * Math.sin(y * 5)], n: [0, 0.25 * Math.cos(y * 5), 1], part: 2 }
  }
  return pieces(n, [
    [0.42, 8, (a, k) => {
      // the rim, rounded like a coin's
      const w = a * TAU
      const r = 1.0 + (lobe(w) - 1.0) * k
      return { p: [Math.cos(w) * r, Y + Math.sin(w) * r, 0.1 - 0.05 * Math.abs(k * 2 - 1)], n: [Math.cos(w) * (k - 0.5) * 0.9, Math.sin(w) * (k - 0.5) * 0.9, 1] }
    }],
    [0.12, 3, (a, b) => {
      const w = a * TAU
      return { p: [Math.cos(w) * lobe(w), Y + Math.sin(w) * lobe(w), 0.03 - b * 0.12], n: [Math.cos(w), Math.sin(w), 0.2] }
    }],
    [0.08, 2, (a, b) => {
      const w = a * TAU
      const r = 0.86 + b * 0.045
      return { p: [Math.cos(w) * r, Y + Math.sin(w) * r, 0.03], n: [0, 0, 1] }
    }],
    [0.13, 7, (a, b) => {
      const s = a * (l1 + l2)
      const first = s < l1
      const [p, q] = first ? [tick[0], tick[1]] : [tick[1], tick[2]]
      const u = first ? s / l1 : (s - l1) / l2
      const L = first ? l1 : l2
      const nx = -(q[1] - p[1]) / L
      const ny = (q[0] - p[0]) / L
      const o = (b - 0.5) * 0.2
      return { p: [p[0] + (q[0] - p[0]) * u + nx * o, Y + p[1] + (q[1] - p[1]) * u + ny * o, 0.2], n: [nx * o * 3, ny * o * 3, 1], part: 1 }
    }],
    [0.125, 26, ribbon(1)],
    [0.125, 26, ribbon(-1)],
  ])
}

/** Put a shape's points in the same order as the globe's (from pole to pole), so a change flows instead of exploding. */
export function sorted(shape) {
  const n = shape.part.length
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => shape.pos[b * 3 + 1] - shape.pos[a * 3 + 1] || a - b)
  const pos = new Float32Array(n * 3)
  const nor = new Float32Array(n * 3)
  const part = new Float32Array(n)
  order.forEach((from, to) => {
    pos.set(shape.pos.subarray(from * 3, from * 3 + 3), to * 3)
    nor.set(shape.nor.subarray(from * 3, from * 3 + 3), to * 3)
    part[to] = shape.part[from]
  })
  return { pos, nor, part }
}

/** All the numbers of the globe's plates: { home, shapes }. */
export function cutGlobe() {
  const home = globe(GAP)
  return { home, shapes: [rings, cap, merge, seal].map((shape) => sorted(shape(home.length / 4))) }
}

/** Where the sun stands above the Earth at this moment, as a direction on the globe. */
export function sunNow(date = new Date()) {
  const days = date.getTime() / 86400000 + 2440587.5 - 2451545
  const rad = Math.PI / 180
  const g = (357.529 + 0.98560028 * days) * rad
  const q = 280.459 + 0.98564736 * days
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad
  const e = 23.439 * rad
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / rad
  const lat = Math.asin(Math.sin(e) * Math.sin(l)) / rad
  const gmst = (18.697374558 + 24.06570982441908 * days) * 15
  return direction(lat, ((((ra - gmst) % 360) + 540) % 360) - 180)
}
