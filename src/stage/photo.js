// Cuts the portrait into its pieces. Only numbers, so bake.worker.js can do it beside the page.

export const FACE = { x: 328, y: 215, rx: 135, ry: 215 } // in photo pixels: finer pieces here

export const FIELDS = 7 // numbers per piece: x, y, size, red, green, blue, 1 for the face

/** Photo → pieces. Fine squares where there is detail, larger ones on the plain jumper. */
export function cutPhoto({ px, W, H, fine }) {
  const read = (x, y, s) => {
    let r = 0, gr = 0, b = 0, a = 0, n = 0
    for (let j = Math.floor(y); j < y + s; j++)
      for (let i = Math.floor(x); i < x + s; i++) {
        if (i < 0 || j < 0 || i >= W || j >= H) continue
        const k = (j * W + i) * 4
        const al = px[k + 3] / 255
        r += px[k] * al
        gr += px[k + 1] * al
        b += px[k + 2] * al
        a += al
        n++
      }
    return a ? { r: r / a / 255, g: gr / a / 255, b: b / a / 255, a: a / Math.max(1, n) } : { r: 0, g: 0, b: 0, a: 0 }
  }
  const out = []
  const big = fine * 2
  for (let y = 0; y < H; y += big)
    for (let x = 0; x < W; x += big) {
      const q = [read(x, y, fine), read(x + fine, y, fine), read(x, y + fine, fine), read(x + fine, y + fine, fine)]
      const face = ((x - FACE.x) / FACE.rx) ** 2 + ((y - FACE.y) / FACE.ry) ** 2 < 1
      const l = q.map((p) => (p.a > 0.4 ? p.r * 0.3 + p.g * 0.59 + p.b * 0.11 : 0))
      const detail = Math.max(...l) - Math.min(...l)
      if (face || (detail > 0.09 && q.some((p) => p.a > 0.5)))
        q.forEach((p, i) => p.a > 0.5 && out.push(x + (i % 2) * fine + fine / 2, y + (i > 1 ? fine : 0) + fine / 2, fine, p.r, p.g, p.b, face ? 1 : 0))
      else {
        const p = read(x, y, big)
        if (p.a > 0.5) out.push(x + fine, y + fine, big, p.r, p.g, p.b, 0)
      }
    }
  return Float64Array.from(out)
}
