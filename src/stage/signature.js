// "Sami", written with one pen and drawn for this site (it is not a real signature): a tall S that
// carries it, small joined letters, one slant, and a single flick to end on.
// Each stroke is a list of points [x, y], y down, joined by a smooth curve. The line gets thinner
// where the pen moves fast, like ink does.

const lean = (points) =>
  points.map(([x, y]) => {
    const sx = x + (230 - y) * 0.3
    const t = -0.085
    return [500 + (sx - 500) * Math.cos(t) - (y - 210) * Math.sin(t), 210 + (sx - 500) * Math.sin(t) + (y - 210) * Math.cos(t)]
  })

const S = [[300, 84], [308, 30], [276, -16], [216, -16], [168, 34], [174, 98], [224, 152], [270, 206], [276, 272], [224, 330], [138, 346], [66, 312], [60, 264], [120, 240]]

/** For a wide window: the S stands left of the head, a-m-i right of it, and the line between them
    passes behind. `gap` is how far a-m-i is moved to the right to clear the head. */
const beside = (gap) => ({
  middle: [570 + gap / 2, 190],
  width: 1160 + gap,
  strokes: [
    [
      ...S, [240, 244], [400, 250], [560 + gap, 240],
      ...[
        [686, 184], [730, 134], [694, 112], [646, 138], [626, 196], [650, 238], [700, 200], [738, 128], [724, 200], [742, 240],
        [784, 180], [808, 130], [822, 146], [806, 238], [838, 170], [864, 128], [878, 146], [862, 236], [894, 170], [920, 128], [932, 150], [918, 216], [940, 240],
        [980, 184], [998, 130], [982, 206], [1006, 240], [1060, 214], [1120, 160],
      ].map(([x, y]) => [x + gap, y]),
    ],
    [[1010 + gap, 78], [1022 + gap, 70], [1034 + gap, 68]], // the dot of the i, flicked
  ].map(lean),
})

/** middle: the point that lies on the middle of the window; width: how much room it takes. */
export const SIGNATURES = {
  wide: beside(50),
  narrow: beside(225), // the head takes more of a narrow window
}

/** For an upright window, where the head leaves only a strip on each side: a tall S beside the face, the
    line behind the neck, and a-m-i coming out above the shoulder. Drawn round the portrait itself: x
    from the middle of the face, y from the top of the photo, in photo pixels times UPRIGHT.
    `half`: how many photo pixels fit between the middle of the face and the window's edge. */
export const UPRIGHT = 3
export const upright = (half) => {
  const edge = half - 9
  // the S gets wider towards its foot, as the face does the other way round
  const sx = (edge - 132) / 248
  const tall = Math.min(320, Math.max(232, sx * 440))
  const s = S.map(([x, y]) => [-edge + (x - 60) * sx * (1 + 0.32 * Math.max(0, y / 330)), 402 - ((346 - y) * tall) / 362])
  // a-m-i stands on the shoulder and keeps to the free side of the neck
  const fx = Math.min(0.46, (edge - 92) / 478)
  const fy = Math.min(0.6, fx * 1.95)
  const letter = ([x, y]) => [92 + (x - 352) * fx + (240 - y) * fy * 0.16, 386 - (240 - y) * fy - (x - 352) * fx * 0.05]
  return {
    middle: [0, 0],
    width: 2 * half * UPRIGHT,
    strokes: [
      [
        ...s, [-70, 372], [0, 384], [62, 384],
        ...[
          [416, 184], [456, 134], [420, 112], [372, 138], [352, 196], [376, 238], [426, 200], [464, 128], [450, 200], [468, 240],
          [510, 180], [534, 130], [548, 146], [532, 238], [564, 170], [590, 128], [604, 146], [588, 236], [620, 170], [646, 128], [658, 150], [644, 216], [666, 240],
          [706, 184], [724, 130], [708, 206], [732, 240], [772, 212], [810, 130],
        ].map(letter),
      ],
      [[700, 92], [728, 70], [764, 58]].map(letter),
    ].map((points) => points.map(([x, y]) => [x * UPRIGHT, y * UPRIGHT])),
  }
}

/** Centripetal Catmull-Rom through the points → evenly spaced [x, y, width 0..1]. */
export function trace(points, step = 4) {
  const dense = []
  const P = [points[0], ...points, points.at(-1)]
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]]
    const d = (a, b) => Math.max(0.001, Math.hypot(a[0] - b[0], a[1] - b[1]) ** 0.5)
    const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3)
    const n = Math.max(6, Math.ceil(Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) / 2))
    for (let j = 0; j < n; j++) {
      const t = t1 + ((t2 - t1) * j) / n
      const q = [0, 1].map((k) => {
        const A1 = ((t1 - t) * p0[k] + t * p1[k]) / t1
        const A2 = ((t2 - t) * p1[k] + (t - t1) * p2[k]) / (t2 - t1)
        const A3 = ((t3 - t) * p2[k] + (t - t2) * p3[k]) / (t3 - t2)
        const B1 = ((t2 - t) * A1 + t * A2) / t2
        const B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1)
        return ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1)
      })
      dense.push(q)
    }
  }
  dense.push(points.at(-1))
  // even steps
  const out = [dense[0]]
  let left = step
  for (let i = 1; i < dense.length; i++) {
    let [ax, ay] = dense[i - 1]
    const [bx, by] = dense[i]
    let len = Math.hypot(bx - ax, by - ay)
    while (len >= left) {
      ax += ((bx - ax) * left) / len
      ay += ((by - ay) * left) / len
      len -= left
      out.push([ax, ay])
      left = step
    }
    left -= len
  }
  // pen pressure: heavy on the way down, light on the way up, tapered ends
  const w = out.map((p, i) => {
    const a = out[Math.max(0, i - 2)], b = out[Math.min(out.length - 1, i + 2)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const down = (b[1] - a[1]) / l
    const end = Math.min(1, (i + 1) / 10, (out.length - i) / 26)
    return (0.5 + 0.5 * Math.max(-0.7, down)) * (0.25 + 0.75 * end)
  })
  const smooth = w.map((_, i) => {
    let s = 0, n = 0
    for (let k = -5; k <= 5; k++) if (w[i + k] !== undefined) { s += w[i + k]; n++ }
    return s / n
  })
  return out.map((p, i) => [p[0], p[1], smooth[i]])
}
