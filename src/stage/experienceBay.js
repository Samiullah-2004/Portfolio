// The parts of one bay of the hall: machined metal in a single piece, and the strips of light
// that run up it. A bay stands on the floor at y = 0 and opens towards +z.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const BAY = { w: 4.7, h: 6.7, cut: 1.05 }

// nested gates, each a little smaller and further back
export const GATES = [0, 1, 2, 3].map((k) => ({
  w: BAY.w - k * 0.52,
  h: BAY.h - k * 0.36,
  cut: BAY.cut - k * 0.09,
  z: -k * 0.62,
  thick: 0.27 - k * 0.015,
}))

const clean = (g) => {
  const n = g.index ? g.toNonIndexed() : g
  Object.keys(n.attributes).forEach((k) => k !== 'position' && k !== 'normal' && n.deleteAttribute(k))
  return n
}
const v2 = (x, y) => new THREE.Vector2(x, y)

const gate = ({ w, h, cut, z, thick }) => {
  const a = w / 2
  const b = a - thick
  const c = cut * 0.92
  const s = new THREE.Shape([
    v2(-a, 0), v2(-a, h - cut), v2(-a + cut, h), v2(a - cut, h), v2(a, h - cut), v2(a, 0),
    v2(b, 0), v2(b, h - thick - c), v2(b - c, h - thick), v2(-b + c, h - thick), v2(-b, h - thick - c), v2(-b, 0),
  ])
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 1, curveSegments: 1 })
  g.translate(0, 0, z - 0.36)
  return clean(g)
}

/** A bar with cut corners. */
const bar = (w, h, d, x, y, z, c = 0.06, rot = 0) => {
  const a = w / 2
  const b = h / 2
  const s = new THREE.Shape([v2(-a + c, -b), v2(a - c, -b), v2(a, -b + c), v2(a, b - c), v2(a - c, b), v2(-a + c, b), v2(-a, b - c), v2(-a, -b + c)])
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 1, curveSegments: 1 })
  g.translate(0, 0, -d / 2)
  if (rot) g.rotateZ(rot)
  g.translate(x, y, z)
  return clean(g)
}
const rod = (r, len, x, y, z, axis = 'y', seg = 10) => {
  const g = new THREE.CylinderGeometry(r, r, len, seg)
  if (axis === 'z') g.rotateX(Math.PI / 2)
  if (axis === 'x') g.rotateZ(Math.PI / 2)
  g.translate(x, y, z)
  return clean(g)
}

export function bayMetal() {
  const parts = GATES.map(gate)
  const { w, h, cut } = BAY
  // the back: a plate behind upright fins
  const last = GATES[3]
  const bw = last.w - last.thick * 2
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * (bw / 9)
    const drop = Math.max(0, Math.abs(x) - (bw / 2 - last.cut)) + 0.05
    const fh = last.h - last.thick - drop
    parts.push(bar(0.2, fh, 0.12, x, fh / 2, last.z - 0.42, 0.03))
  }
  for (const s of [-1, 1]) {
    // armour on the outer posts, in two lengths, with a piston in the gap
    parts.push(bar(0.34, 2.5, 0.5, s * (w / 2 + 0.2), 1.35, -0.2, 0.11))
    parts.push(bar(0.34, 1.75, 0.5, s * (w / 2 + 0.2), 4.35, -0.2, 0.11))
    parts.push(rod(0.055, 1.0, s * (w / 2 + 0.2), 3.05, -0.06))
    parts.push(rod(0.055, 1.0, s * (w / 2 + 0.2), 3.05, -0.3))
    // cooling slots
    for (let i = 0; i < 7; i++) parts.push(bar(0.2, 0.045, 0.06, s * (w / 2 + 0.2), 0.62 + i * 0.13, 0.085, 0.01))
    for (let i = 0; i < 4; i++) parts.push(bar(0.2, 0.045, 0.06, s * (w / 2 + 0.2), 4.65 + i * 0.13, 0.085, 0.01))
    // the slanted plate over the cut corner
    parts.push(bar(cut * 1.0, 0.2, 0.46, s * (w / 2 - cut / 2 + 0.1), h - cut / 2 + 0.1, -0.2, 0.06, -s * Math.PI / 4))
    // bolts
    for (const [x, y] of [[w / 2 - 0.13, 0.5], [w / 2 - 0.13, 2.95], [w / 2 - 0.13, h - cut - 0.25], [cut * 0.9, h - 0.13]]) parts.push(rod(0.05, 0.05, s * x, y, 0.04, 'z', 6))
  }
  // the crown that holds the lamp, and its arm
  parts.push(bar(1.5, 0.3, 0.62, 0, h + 0.06, -0.12, 0.13))
  parts.push(bar(0.62, 0.2, 0.7, 0, h - 0.3, -0.1, 0.08))
  // the plinth
  const base = (r1, r2, hh, y) => {
    const g = new THREE.CylinderGeometry(r1, r2, hh, 64)
    g.translate(0, y, -0.55)
    return clean(g)
  }
  parts.push(base(1.62, 1.72, 0.1, 0.05), base(1.36, 1.4, 0.1, 0.15))
  const g = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return g
}

/** Strips along the gates. uv.x runs from the floor (0) to the middle of the lintel (1); uv.y is -1..1 across. */
export function bayStrips() {
  const pos = []
  const uv = []
  const lane = []
  const R = 0.34
  GATES.slice(0, 3).forEach((g, k) => {
    const a = g.w / 2 - g.thick - 0.035
    const h = g.h - g.thick - 0.035
    const c = g.cut * 0.92
    const z = g.z - 0.42
    for (const s of [-1, 1]) {
      const line = [[s * a, 0.02], [s * a, h - c], [s * (a - c), h], [0, h]]
      const len = [0]
      for (let i = 1; i < 4; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
      // sideways direction at each point, mitred at the corners
      const dir = line.map((p, i) => {
        const d = (m, n) => {
          const x = line[n][0] - line[m][0]
          const y = line[n][1] - line[m][1]
          const l = Math.hypot(x, y)
          return [-y / l, x / l]
        }
        const A = i ? d(i - 1, i) : d(0, 1)
        const B = i < 3 ? d(i, i + 1) : A
        const m = [A[0] + B[0], A[1] + B[1]]
        const l = Math.hypot(m[0], m[1])
        const n = [m[0] / l, m[1] / l]
        const f = 1 / Math.max(0.5, n[0] * A[0] + n[1] * A[1])
        return [n[0] * f, n[1] * f]
      })
      for (let i = 0; i < 3; i++) {
        const q = (j, e) => {
          pos.push(line[j][0] + dir[j][0] * R * e, line[j][1] + dir[j][1] * R * e, z)
          uv.push(len[j] / len[3], e)
          lane.push(k)
        }
        q(i, -1); q(i + 1, -1); q(i + 1, 1)
        q(i, -1); q(i + 1, 1); q(i, 1)
      }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('aLane', new THREE.Float32BufferAttribute(lane, 1))
  return g
}
