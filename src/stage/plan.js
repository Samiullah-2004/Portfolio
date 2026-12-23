// The plan of the reactor: every part as an outline, in one place. src/stage/reactor.js cuts the
// metal from it, and scripts/inline-boot.js puts its lines into index.html for the drawing that
// opens the site, so the drawing and the machine are the same thing. Pure data, no three.js.
//
// Unit: half the width of the reactor. Centre 0,0. +x right, +y up, +z towards the viewer.

const mirror = (pts) => pts.map(([x, y]) => [-x, y]).reverse()
/** Right half given top to bottom, mirrored into a closed outline. */
const both = (pts) => [...pts, ...mirror(pts)]
const turn = (pts, deg, [cx, cy] = [0, 0]) => {
  const c = Math.cos((deg * Math.PI) / 180)
  const s = Math.sin((deg * Math.PI) / 180)
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c])
}
export const area = (p) => p.reduce((a, [x, y], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2
export const ccw = (p) => (area(p) < 0 ? [...p].reverse() : p)

/** Moves every side of a closed outline outwards by d (corners stay sharp). */
export function offset(poly, d) {
  const n = poly.length
  const s = area(poly) < 0 ? -1 : 1
  const out = []
  for (let i = 0; i < n; i++) {
    const [x, y] = poly[i]
    const [ax, ay] = poly[(i + n - 1) % n]
    const [bx, by] = poly[(i + 1) % n]
    let ux = x - ax, uy = y - ay, vx = bx - x, vy = by - y
    const ul = Math.hypot(ux, uy) || 1, vl = Math.hypot(vx, vy) || 1
    ux /= ul; uy /= ul; vx /= vl; vy /= vl
    const k = (d * s) / Math.max(0.35, 1 + uy * vy + ux * vx)
    out.push([x + (uy + vy) * k, y - (ux + vx) * k])
  }
  return out
}
const inset = (poly, d) => offset(poly, -d)

// ── the window of light ────────────────────────────────────────────────────
const SLOPE = 0.4976
/** The opening in the front, clockwise from top left. */
export const glass = both([[0.38, 0.455], [0.49, 0.585], [0.615, 0.585], [0.78, 0.24], [0.27, -0.785]])
export const TRI = { half: 0.455, top: 0.257, tip: 0.257 - 0.455 * Math.sqrt(3), mid: 0.257 - (0.455 * Math.sqrt(3)) / 3 }
const C = [0, TRI.mid]
export const triangle = [[-TRI.half, TRI.top], [TRI.half, TRI.top], [0, TRI.tip]]

const barOut = (y) => 0.745 - 0.5066 * (0.36 - y)
const barIn = (y) => 0.672 - 0.5374 * (0.36 - y)
const edge = (y) => 0.78 - SLOPE * (0.24 - y)

const paneRight = [
  { name: 'brow', order: 2, poly: [[0, 0.5], [0.4, 0.5], [0.5, 0.6], [0.545, 0.6], [0.65, 0.355], [0.44, TRI.top], [0, TRI.top]] },
  { name: 'cheek', order: 3, poly: [[0.445, 0.262], [0.665, 0.355], [0.43, -0.14], [0.215, -0.14]] },
  { name: 'chin', order: 3, poly: [[0.215, -0.13], [0.43, -0.14], [0.08, -0.8], [0, -0.8], [0, -0.52]] },
  { name: 'corner', order: 0, poly: [[0.545, 0.6], [0.63, 0.6], [0.755, 0.33], [0.65, 0.35]] },
  { name: 'lane a', order: 0, poly: [[barOut(0.34) - 0.02, 0.34], [0.77, 0.3], [0.797, 0.25], [edge(-0.18) + 0.012, -0.18], [barOut(-0.18) - 0.02, -0.18]] },
  { name: 'lane b', order: 1, poly: [[barOut(-0.18) - 0.02, -0.18], [edge(-0.18) + 0.012, -0.18], [edge(-0.45) + 0.012, -0.45], [barOut(-0.45) - 0.02, -0.45]] },
  { name: 'lane c', order: 1, poly: [[barOut(-0.45) - 0.02, -0.45], [edge(-0.45) + 0.012, -0.45], [0.28, -0.8], [barOut(-0.8) - 0.02, -0.8]] },
]
/** 0 is the triangle; then seven on each side. `order`: when it lights, from the outside in. */
export const panes = [
  { id: 0, name: 'heart', order: 4, poly: triangle, cx: 0, cy: TRI.mid },
  ...paneRight.flatMap((p, i) => [
    { ...p, id: 1 + i * 2, side: 1 },
    { ...p, id: 2 + i * 2, side: -1, poly: mirror(p.poly) },
  ]),
]

// ── the frame around it, drawn as a profile pulled along the edge of the glass ───────────────
export const RIM = 0.122
/** [distance from the glass, height, tone of the face that starts here] */
export const rimProfile = [
  [0, -0.07, 'steel'], [0, 0.052, 'silver'], [0.01, 0.063, 'silver'], [0.026, 0.063, 'silver'], [0.034, 0.055, 'gun'], [0.038, 0.026, 'cast'],
  [0.056, 0.022, 'cast'], [0.074, 0.028, 'gun'], [0.08, 0.072, 'silver'], [0.088, 0.083, 'silver'], [0.106, 0.083, 'silver'], [RIM, 0.068, 'steel'], [RIM, -0.12, 'steel'],
]
// glass is listed from the top right corner downwards: 0..4 on the right, 5..9 on the left
export const rimPieces = [
  { name: 'rim top', from: 8, count: 3 },
  { name: 'rim shoulder right', from: 1, count: 2 },
  { name: 'rim side right', from: 3, count: 1 },
  { name: 'rim foot', from: 4, count: 1 },
  { name: 'rim side left', from: 5, count: 1 },
  { name: 'rim shoulder left', from: 6, count: 2 },
]

// ── flat parts ─────────────────────────────────────────────────────────────
const parts = []
const put = (name, poly, o = {}) => parts.push({ name, poly, holes: [], z0: 0, z1: 0.05, bevel: 0.01, tone: 'silver', grain: 0, stage: 3, ...o })
const pair = (name, poly, o = {}) => {
  put(`${name} right`, poly, { ...o, side: 1 })
  put(`${name} left`, mirror(poly), {
    ...o, side: -1, holes: (o.holes ?? []).map(mirror), grain: -(o.grain ?? 0),
    marks: o.marks?.map(mirror), mesh: o.mesh && { ...o.mesh, poly: mirror(o.mesh.poly) }, extra: o.extra?.map((e) => ({ ...e, poly: mirror(e.poly), holes: (e.holes ?? []).map(mirror) })),
  })
}
const three = (name, poly, o = {}) =>
  ['top', 'left', 'right'].forEach((at, i) => put(`${name} ${at}`, turn(poly, i * 120, C), { ...o, grain: i * 120 + (o.grain ?? 0), third: i, marks: o.marks?.map((m) => turn(m, i * 120, C)) }))
/** A thick straight stroke with cut ends. */
const stroke = ([ax, ay], [bx, by], w, cut = w * 0.35) => {
  const l = Math.hypot(bx - ax, by - ay)
  const ux = (bx - ax) / l, uy = (by - ay) / l
  const p = (u, v) => [ax + ux * u - uy * v, ay + uy * u + ux * v]
  return [p(0, -w / 2 + cut), p(cut, -w / 2), p(l - cut, -w / 2), p(l, -w / 2 + cut), p(l, w / 2 - cut), p(l - cut, w / 2), p(cut, w / 2), p(0, w / 2 - cut)]
}

// behind everything
put('shell', both([[0.5, 0.84], [0.755, 0.7], [0.9, 0.3], [0.815, 0.05], [0.85, -0.1], [0.49, -0.89], [0.27, -0.945]]), { z0: -0.38, z1: -0.09, bevel: 0.02, bevelBack: 0.17, tone: 'black', stage: 0, holes: [offset(triangle, -0.02)] })
/** The way through the middle, open while the triangle is */
const heart = offset(triangle, -0.02)
put('cover', offset(triangle, 0.1), { z0: -0.42, z1: -0.36, bevel: 0.01, bevelBack: 0.02, tone: 'steel', stage: 0, covers: true })
put('tray', offset(glass, 0.06), { z0: -0.115, z1: -0.082, bevel: 0.01, tone: 'cast', stage: 1, holes: [heart] })

// lattice
three('blade', [[-0.47, 0.264], [0.47, 0.264], [0.447, 0.229], [0.212, 0.229], [0.19, 0.2], [-0.19, 0.2], [-0.212, 0.229], [-0.447, 0.229]], {
  z0: -0.03, z1: 0.055, bevel: 0.008, stage: 3, opens: true, marks: [[[-0.17, 0.216], [0.17, 0.216]]],
})
three('joint', [[-0.056, 0.46], [0.056, 0.46], [0.066, 0.44], [0.062, 0.415], [0.026, 0.365], [0.026, 0.345], [0.062, 0.3], [0.062, 0.25], [-0.062, 0.25], [-0.062, 0.3], [-0.026, 0.345], [-0.026, 0.365], [-0.062, 0.415], [-0.066, 0.44]], { z0: -0.03, z1: 0.066, bevel: 0.009, stage: 3 })
three('strut', turn([[-0.014, -0.475], [0.014, -0.475], [0.03, -0.585], [0.058, -0.625], [0.062, -0.74], [0.054, -0.79], [-0.054, -0.79], [-0.062, -0.74], [-0.058, -0.625], [-0.03, -0.585]].reverse(), 0), { z0: -0.03, z1: 0.06, bevel: 0.009, stage: 3, grain: 90, marks: [[[-0.04, -0.7], [0.04, -0.7]]] })
const barAngle = 63
pair('bar', [[0.697, 0.41], [0.735, 0.332], [barOut(-0.79), -0.79], [barIn(-0.79), -0.79]], {
  z0: -0.03, z1: 0.074, bevel: 0.016, grain: barAngle, stage: 3,
  marks: [[[barIn(0.3) + 0.026, 0.3], [barIn(-0.7) + 0.028, -0.7]], [[barIn(0.3) + 0.042, 0.3], [barIn(-0.7) + 0.05, -0.7]]],
})
pair('brace', [[0.652, 0.325], [0.698, 0.345], [0.585, 0.59], [0.533, 0.59]], { z0: -0.03, z1: 0.058, bevel: 0.01, grain: 115, stage: 3 })
pair('rung', [[barOut(-0.165) - 0.03, -0.165], [edge(-0.165) + 0.02, -0.165], [edge(-0.198) + 0.02, -0.198], [barOut(-0.198) - 0.03, -0.198]], { z0: -0.03, z1: 0.044, bevel: 0.008, stage: 3 })
pair('step', [[barOut(-0.47) - 0.03, -0.49], [barOut(-0.45) - 0.03, -0.45], [edge(-0.4) + 0.02, -0.4], [edge(-0.43) + 0.02, -0.44]], { z0: -0.03, z1: 0.044, bevel: 0.008, grain: 30, stage: 3 })

// rails down the lower sides
const RA = [0.888, -0.1], RB = [0.522, -0.905]
const rl = Math.hypot(RB[0] - RA[0], RB[1] - RA[1])
const ru = [(RB[0] - RA[0]) / rl, (RB[1] - RA[1]) / rl]
const rp = (u, v) => [RA[0] + ru[0] * u - ru[1] * v, RA[1] + ru[1] * u + ru[0] * v]
const oval = (u, v, a, b, tilt = 0) =>
  Array.from({ length: 14 }, (_, i) => {
    const t = (i / 14) * Math.PI * 2
    const c = Math.cos(t), s = Math.sin(t)
    const x = Math.sign(c) * Math.abs(c) ** 0.72 * a, y = Math.sign(s) * Math.abs(s) ** 0.72 * b
    return rp(u + x + y * tilt, v + y)
  })
const slot = [rp(0.085, -0.052), rp(0.13, -0.034), rp(0.6, -0.034), rp(0.645, -0.06), rp(0.62, -0.112), rp(0.17, -0.098), rp(0.11, -0.082)]
const foot = [rp(0.72, -0.038), rp(0.8, -0.038), rp(0.815, -0.054), rp(0.79, -0.112), rp(0.72, -0.112), rp(0.705, -0.09)]
const railAngle = (Math.atan2(ru[1], ru[0]) * 180) / Math.PI
pair('rail', [[0.812, 0.068], [0.845, -0.02], RA, RB, [0.455, -0.945], [0.4, -0.94], [0.362, -0.86], [0.7, -0.17]], {
  z0: -0.2, z1: 0.036, bevel: 0.012, holeBevel: 0.008, tone: 'silver', holes: [slot, foot], grain: railAngle, stage: 4, marks: [[rp(0.02, -0.02), rp(0.86, -0.02)]],
})
pair('rail bed', offset(slot, 0.012), {
  z0: -0.2, z1: -0.035, bevel: 0.004, tone: 'cast', grain: railAngle, stage: 4,
  extra: [
    { poly: offset(foot, 0.012), z0: -0.2, z1: -0.05, bevel: 0.004, tone: 'cast' },
    ...[0.185, 0.305, 0.43, 0.55].flatMap((u, i) => {
      const o = oval(u, -0.062 - i * 0.0025, 0.054, 0.033, i % 2 ? 0.5 : -0.4)
      return [{ poly: o, holes: [inset(o, 0.0085)], z0: -0.05, z1: 0.01 + (i % 2) * 0.008, bevel: 0.004, tone: 'steel' }]
    }),
    { poly: oval(0.76, -0.072, 0.03, 0.026), holes: [oval(0.76, -0.072, 0.02, 0.016)], z0: -0.06, z1: -0.005, bevel: 0.004, tone: 'steel' },
  ],
})
;[0.17, 0.4, 0.63].forEach((u, i) =>
  pair(`tab ${i + 1}`, [rp(u - 0.07, -0.03), rp(u - 0.045, 0.04), rp(u + 0.045, 0.04), rp(u + 0.07, -0.03)], { z0: -0.17, z1: -0.03, bevel: 0.014, bevelBack: 0.014, tone: 'blue', grain: railAngle, stage: 4 })
)

// shoulders and claws
const lean = { x: 0.7, k: 0.5 } // the further out, the further back
pair('shoulder', [[0.6, 0.712], [0.665, 0.8], [0.8, 0.7], [0.95, 0.36], [0.905, 0.19], [0.86, 0.17], [0.87, 0.24], [0.7, 0.7]], {
  z0: -0.24, z1: 0.045, bevel: 0.016, tone: 'steel', grain: 115, stage: 5, lean,
  marks: [[[0.72, 0.7], [0.765, 0.66], [0.885, 0.39], [0.868, 0.29]], [[0.735, 0.72], [0.785, 0.68], [0.91, 0.39], [0.888, 0.27]]],
})
pair('claw', [[0.7, 0.86], [0.795, 0.83], [0.948, 0.57], [0.93, 0.52], [0.862, 0.51], [0.845, 0.555], [0.77, 0.69], [0.7, 0.745]], {
  z0: -0.06, z1: 0.125, bevel: 0.022, tone: 'gun', grain: 118, stage: 6, lean, marks: [[[0.76, 0.795], [0.905, 0.555]]],
  extra: [{ poly: [[0.775, 0.775], [0.8, 0.79], [0.9, 0.62], [0.872, 0.61]], z0: 0.1, z1: 0.14, bevel: 0.007, tone: 'silver' }],
})
pair('finger', [[0.872, 0.545], [0.94, 0.55], [0.998, 0.42], [0.99, 0.365], [0.945, 0.35], [0.915, 0.39]], { z0: -0.06, z1: 0.105, bevel: 0.016, tone: 'steel', grain: 115, stage: 6, lean, marks: [[[0.918, 0.51], [0.957, 0.415]]] })
const hex = (cx, cy, r, squash = 1, rot = 0) => Array.from({ length: 6 }, (_, i) => [cx + Math.cos((i * Math.PI) / 3 + rot) * r * squash, cy + Math.sin((i * Math.PI) / 3 + rot) * r])
pair('tip', hex(0.955, 0.325, 0.056, 1, 0.5), { z0: -0.06, z1: 0.13, bevel: 0.01, holes: [hex(0.955, 0.325, 0.03, 1, 0.5)], tone: 'silver', stage: 6, lean, extra: [{ poly: hex(0.955, 0.325, 0.034, 1, 0.5), z0: 0, z1: 0.085, bevel: 0.004, tone: 'cast' }] })

// crown
put('crown bed', both([[0.3, 0.925], [0.46, 0.895], [0.53, 0.83], [0.53, 0.72], [0.42, 0.595], [0.34, 0.555]]), { z0: -0.2, z1: 0.05, bevel: 0.02, tone: 'cast', stage: 5 })
pair('mesh', [[0.17, 0.915], [0.3, 0.915], [0.44, 0.885], [0.5, 0.83], [0.5, 0.735], [0.17, 0.735]], { z0: 0.04, z1: 0.056, bevel: 0.004, tone: 'gun', stage: 5, mesh: { poly: [[0.16, 0.918], [0.3, 0.918], [0.45, 0.888], [0.5, 0.835], [0.5, 0.72], [0.16, 0.72]], z: 0.082, r: 0.0165 } })
pair('tooth', [[0.215, 0.735], [0.338, 0.735], [0.326, 0.565], [0.2, 0.565], [0.17, 0.62]], { z0: -0.04, z1: 0.15, bevel: 0.03, tone: 'silver', grain: 90, stage: 5, marks: [[[0.235, 0.69], [0.3, 0.69]]] })
pair('molar', [[0.352, 0.735], [0.47, 0.735], [0.515, 0.7], [0.45, 0.61], [0.4, 0.572], [0.34, 0.565]], { z0: -0.04, z1: 0.125, bevel: 0.028, tone: 'steel', grain: 60, stage: 5, marks: [[[0.38, 0.69], [0.45, 0.69]]] })
const vee = both([[0.2, 0.79], [0.242, 0.745], [0.15, 0.635], [0.064, 0.612], [0.046, 0.56]])
const veeHole = both([[0.12, 0.742], [0.072, 0.668]])
put('keystone', vee, { z0: 0, z1: 0.178, bevel: 0.02, tone: 'silver', holes: [veeHole], stage: 6, marks: [[[-0.03, 0.62], [0.03, 0.62]]], extra: [{ poly: offset(veeHole, 0.01), z0: 0.05, z1: 0.11, bevel: 0.004, tone: 'cast' }], mesh: { poly: veeHole, z: 0.135, r: 0.0125 } })
const seal = both([[0.115, 0.932], [0.18, 0.848], [0.115, 0.764]])
put('seal', seal, { z0: 0.06, z1: 0.242, bevel: 0.016, holes: [inset(seal, 0.036)], tone: 'silver', stage: 7 })
put('seal plate', inset(seal, 0.03), { z0: 0.06, z1: 0.2, bevel: 0.02, tone: 'gun', grain: 0, stage: 6, extra: [{ poly: inset(seal, 0.058), holes: [inset(seal, 0.064)], z0: 0.19, z1: 0.207, bevel: 0.002, tone: 'silver' }] })
const pod = [[0.452, 0.8], [0.512, 0.888], [0.665, 0.9], [0.765, 0.82], [0.7, 0.732], [0.535, 0.715]]
pair('pod', pod, { z0: 0, z1: 0.172, bevel: 0.018, holes: [inset(pod, 0.038)], tone: 'silver', stage: 6, lean: { x: 0.56, k: 0.34 } })
pair('pod core', inset(pod, 0.03), { z0: 0, z1: 0.1, bevel: 0.006, tone: 'cast', stage: 5, lean: { x: 0.56, k: 0.34 }, mesh: { poly: inset(pod, 0.036), z: 0.135, r: 0.0145 } })
pair('branch', stroke([0.232, 0.752], [0.345, 0.832], 0.036), {
  z0: 0.03, z1: 0.128, bevel: 0.009, tone: 'brass', grain: 35, stage: 7,
  extra: [
    { poly: stroke([0.337, 0.822], [0.296, 0.945], 0.036), z0: 0.03, z1: 0.128, bevel: 0.009, tone: 'brass', grain: 110 },
    { poly: stroke([0.33, 0.83], [0.455, 0.812], 0.032), z0: 0.03, z1: 0.122, bevel: 0.009, tone: 'brass', grain: 0 },
    { poly: hex(0.294, 0.94, 0.036, 1.1), z0: 0.03, z1: 0.136, bevel: 0.009, tone: 'brass' },
  ],
})
pair('lug', [[0.225, 0.925], [0.262, 0.968], [0.335, 0.968], [0.37, 0.915]], { z0: -0.1, z1: 0.075, bevel: 0.014, tone: 'silver', stage: 6 })

// bottom
const at = (d, i) => offset(glass, d)[i]
const e1 = [0.4346, 0.9006]
const clip = [
  [at(0.138, 4)[0] + e1[0] * 0.13, at(0.138, 4)[1] + e1[1] * 0.13], at(0.138, 4), [at(0.138, 4)[0] - 0.12, at(0.138, 4)[1]],
  [at(0.062, 4)[0] - 0.085, at(0.062, 4)[1]], at(0.062, 4), [at(0.062, 4)[0] + e1[0] * 0.1, at(0.062, 4)[1] + e1[1] * 0.1],
]
pair('clip', clip, { z0: -0.05, z1: 0.108, bevel: 0.01, tone: 'brass', stage: 7 })
put('grille', both([[0.235, -0.89], [0.29, -0.9], [0.262, -0.968], [0.17, -0.985]]), {
  z0: -0.2, z1: 0.02, bevel: 0.01, holeBevel: 0.004, tone: 'gun', stage: 6,
  holes: [-3, -2, -1, 0, 1, 2, 3].map((i) => [[i * 0.032 - 0.009, -0.962], [i * 0.032 + 0.009, -0.962], [i * 0.032 + 0.013, -0.925], [i * 0.032 - 0.005, -0.925]]),
  extra: [{ poly: [[-0.13, -0.975], [0.13, -0.975], [0.13, -0.915], [-0.13, -0.915]], z0: -0.15, z1: -0.03, bevel: 0.002, tone: 'black' }],
})
export { parts }

const rot3 = (x, y) => [0, 120, 240].map((d) => turn([[x, y]], d, C)[0])
/** [x, y, height, radius, tone] */
export const screws = [
  ...rot3(0, 0.43).map((p) => [...p, 0.066, 0.0125]),
  ...rot3(0, 0.285).map((p) => [...p, 0.066, 0.0125]),
  ...rot3(0, -0.655).map((p) => [...p, 0.06, 0.012]),
  ...rot3(0, -0.745).map((p) => [...p, 0.06, 0.012]),
  ...[1, -1].flatMap((s) => [
    [0.592 * s, 0.505, 0.058, 0.011], [s * rp(0.035, -0.052)[0], rp(0.035, -0.052)[1], 0.036, 0.015], [s * rp(0.677, -0.075)[0], rp(0.677, -0.075)[1], 0.036, 0.013],
    [s * rp(0.856, -0.066)[0], rp(0.856, -0.066)[1], 0.036, 0.0115], [0.294 * s, 0.94, 0.136, 0.016], [0.215 * s, -0.935, 0.02, 0.013], [0.367 * s, -0.822, 0.108, 0.011], [0.29 * s, -0.885, 0.108, 0.011],
    [0.205 * s, 0.755, 0.178, 0.011],
  ]),
]

// ── what the pen draws ─────────────────────────────────────────────────────
const round = (p) => p.map((q) => q.map((v) => Math.round(v * 1000) / 1000))
const INK = { silver: 1, steel: 2, gun: 3, blue: 3, black: 4, cast: 4, brass: 5 }
/**
 * Every line of the drawing: { p: points, z: height, g: turn it is drawn in, w: 0 hairline, 1 thin,
 * 2 outline, m: also mirrored to the left, k: stage it is built in, f: metal it is filled with,
 * o: order of filling }. All are closed.
 */
export function lines() {
  const out = []
  const add = (p, z, g, w, k, f, o, m = 0) => out.push({ p: round(p), z: Math.round(z * 1000) / 1000, g, w, k, f, o, m })
  parts.forEach((q) => {
    if (q.name === 'tray' || q.name === 'cover' || q.name.startsWith('mesh') || q.side < 0) return
    const g = { 0: 5, 3: 2, 4: 4, 5: 5, 6: 6, 7: 6 }[q.stage]
    const m = q.side ? 1 : 0
    const o = q.stage < 3 ? 0 : q.name.startsWith('tab') ? 1 : q.stage === 4 ? 2 : q.name.startsWith('shoulder') ? 3 : q.stage === 3 ? 6 : 7 + Math.max(0, q.z1)
    add(q.poly, q.stage ? q.z1 : q.z0, g, q.name.startsWith('blade') || q.stage > 3 ? 2 : 1, q.stage, INK[q.tone], o, m)
    if (q.stage) q.holes.forEach((h) => add(h, q.z1, g + 1, 1, q.stage, 4, o + 0.001, m))
    if (q.stage > 3) q.extra?.forEach((e) => add(e.poly, e.z1, g + 1, 0, q.stage, INK[e.tone], o + 0.002, m))
  })
  const rim = (d, z, w, f) => add(offset(glass, d), z, 3, w, 3.5, f, 4 - d)
  rim(0, 0.063, 2, 4); rim(0.034, 0.055, 0, 1); rim(0.08, 0.072, 0, 4); rim(RIM, 0.068, 2, 1)
  screws.forEach(([x, y, z, r]) => add(hex(x, y, r), z, 7, 0, 7, 1, 9))
  return out
}

/** What the inline drawing needs, small enough to live in index.html. */
export const drawingData = () => ({
  lines: lines(),
  panes: panes.filter((p) => p.side !== -1).map((p) => ({ p: round(p.poly), o: p.order, m: p.side ? 1 : 0 })),
  tri: round(triangle),
  mid: Math.round(TRI.mid * 1000) / 1000,
  lens: LENS,
})

/** How big the reactor is in the window while the site opens, and where. Pixels. */
export const placing = (w, h) => ({ s: Math.min(w * 0.4, h * 0.315), x: w / 2, y: h * 0.465 })
/** Lens of the opening (degrees, top to bottom) */
export const LENS = 24

// ── how it comes together ──────────────────────────────────────────────────
/** One part's journey as a share of the whole assembly: free flight until FLY, home at HIT, settled at 1. */
export const FLIGHT = 0.36
export const FLY = 0.72
export const HIT = 0.84
