// Where a 3D subject sits in the window: beside the words on wide screens, above them on phones.
// Used by the work and stack sets.

const TAN = Math.tan((20 * Math.PI) / 180) // half of the 40° lens

/** The part of the window that belongs to the picture, in pixels. Keep in step with the words' columns. */
const area = ({ w, h, compact, sideways }) => {
  if (compact) return { l: w * 0.035, r: w * 0.965, t: 72, b: h * 0.47 - 4 }
  const wrap = Math.min(w, 1520)
  const words = (w - wrap) / 2 + wrap * (sideways ? 0.46 : 0.42)
  return { l: words, r: w - Math.max(12, w * 0.022), t: sideways ? 58 : 78, b: h - (sideways ? 8 : 26) }
}

/**
 * Fit a box `wide` x (`top` - `bottom`) units into that area, looking straight at it.
 * Returns the camera distance, the lens shift, pixels per unit, and `px(x, y)` helpers.
 */
export function fit(size, { wide, top, bottom }) {
  const a = area(size)
  const ppu = Math.min((a.r - a.l) / wide, (a.b - a.t) / (top - bottom))
  const cx = (a.l + a.r) / 2
  const cy = (a.t + a.b) / 2
  const y = (top + bottom) / 2
  return {
    ppu,
    y, // height of the look point
    distance: size.h / (2 * TAN * ppu),
    shiftX: (cx / size.w) * 2 - 1,
    shiftY: 1 - (cy / size.h) * 2,
    left: (x) => cx + x * ppu,
    down: (v) => cy - (v - y) * ppu,
  }
}
