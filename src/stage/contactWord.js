// Where the particles go: places inside the letters of a word, and rings round the reactor.

const SIZE = 200 // letter size on the drawing sheet
let sheet = null

const lines = (text) => {
  // long messages take two or three lines, broken where they balance best
  const words = text.trim().split(/\s+/)
  if (text.length < 9 || words.length < 2) return [words.join(' ')]
  const rows = text.length > 15 && words.length > 2 ? 3 : 2
  let best = null
  const cut = (from, left, done) => {
    if (left === 1) {
      const all = [...done, words.slice(from).join(' ')]
      const longest = Math.max(...all.map((l) => l.length))
      if (!best || longest < best.longest) best = { longest, all }
      return
    }
    for (let i = from + 1; i <= words.length - left + 1; i++) cut(i, left - 1, [...done, words.slice(from, i).join(' ')])
  }
  cut(0, rows, [])
  return best.all
}

/**
 * Fills `out` (x, y, z per particle, ordered from left to right) with places inside the letters.
 * The word fits a box of w × h, centred on 0,0. Returns false when there is nothing to draw.
 */
export function placeWord(text, count, w, h, out) {
  const rows = lines(text)
  if (!rows[0]) return false
  sheet ??= document.createElement('canvas')
  const g = sheet.getContext('2d', { willReadFrequently: true })
  const font = `italic 700 ${SIZE}px Playfair, Georgia, serif`
  g.font = font
  const wide = Math.max(...rows.map((r) => g.measureText(r).width))
  const lead = SIZE * 0.98
  const cw = Math.ceil(wide + SIZE * 0.7)
  const ch = Math.ceil(rows.length * lead + SIZE * 0.55)
  // very long words are drawn smaller, so reading the pixels back stays quick
  const k = Math.min(1, 1500 / cw)
  sheet.width = Math.ceil(cw * k)
  sheet.height = Math.ceil(ch * k)
  g.setTransform(k, 0, 0, k, 0, 0)
  g.font = font
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.fillStyle = '#fff'
  rows.forEach((r, i) => g.fillText(r, cw / 2, SIZE * 0.92 + i * lead))
  const W = sheet.width
  const H = sheet.height
  const px = g.getImageData(0, 0, W, H).data
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && px[(y * W + x) * 4 + 3] > 127
  const inner = []
  const edge = []
  let x0 = W, x1 = 0, y0 = H, y1 = 0
  // columns first: the list comes out ordered from left to right
  for (let x = 0; x < W; x++)
    for (let y = 0; y < H; y++) {
      if (!on(x, y)) continue
      const e = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)
      ;(e ? edge : inner).push(x, y)
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  if (!edge.length) return false
  const s = Math.min(w / (x1 - x0), h / (y1 - y0), h / (SIZE * k * 0.78))
  const mx = (x0 + x1) / 2
  const my = (y0 + y1) / 2
  const rims = Math.round(count * 0.42)
  let o = 0
  let e = 0
  let q = 0
  const put = (list, at, deep) => {
    const j = Math.min(list.length / 2 - 1, Math.floor(at)) * 2
    out[o++] = (list[j] + Math.random() - 0.5 - mx) * s
    out[o++] = -(list[j + 1] + Math.random() - 0.5 - my) * s
    out[o++] = (deep ? Math.random() - 0.5 : Math.random() < 0.72 ? 0.5 : -0.5) * 0.2
  }
  // outline and filling side by side, both running from left to right
  for (let i = 0; i < count; i++) {
    if (e / rims <= q / (count - rims) || !inner.length) put(edge, (e++ / rims) * (edge.length / 2), false)
    else put(inner, ((q++ + Math.random()) / (count - rims)) * (inner.length / 2), true)
  }
  return { width: (x1 - x0) * s, height: (y1 - y0) * s }
}

/** Rings for the last scene: [radius, start angle, height] per particle. */
export function placeRings(count, out) {
  for (let i = 0; i < count; i++) {
    const u = Math.random()
    // three bands with clear gaps between them
    const band = u < 0.5 ? 0 : u < 0.82 ? 1 : 2
    const r = [1.72, 2.2, 2.62][band] + (Math.random() - 0.5) * [0.26, 0.2, 0.06][band]
    out[i * 3] = r
    out[i * 3 + 1] = Math.random() * Math.PI * 2
    out[i * 3 + 2] = (Math.random() - 0.5) * 0.03
  }
}
