// Where every tile goes. Each layout is prepared once per frame with `begin(ctx)` and then asked
// for tiles one by one: `place(i, out)` fills out.x/y/z, out.q* (orientation) and out.s (tile size
// in pixels). World units are CSS pixels, with the origin in the middle of the window.

import { Euler, Quaternion, Vector3 } from 'three'
import { isLand } from './land'

const quat = new Quaternion()
const quat2 = new Quaternion()
const euler = new Euler()
const vec = new Vector3()
const Z = new Vector3(0, 0, 1)

/** Position + turn of a whole sheet of tiles. */
class Frame {
  q = new Quaternion()
  x = 0
  y = 0
  z = 0
  set(rx, ry, rz, x, y, z) {
    this.q.setFromEuler(euler.set(rx, ry, rz, 'YXZ'))
    this.x = x
    this.y = y
    this.z = z
  }
  /** Local point (and optional surface normal) to world. */
  apply(lx, ly, lz, out, nx = 0, ny = 0) {
    vec.set(lx, ly, lz).applyQuaternion(this.q)
    out.x = vec.x + this.x
    out.y = vec.y + this.y
    out.z = vec.z + this.z
    quat.copy(this.q)
    if (nx || ny) quat.multiply(quat2.setFromUnitVectors(Z, vec.set(nx, ny, 1).normalize()))
    out.qx = quat.x
    out.qy = quat.y
    out.qz = quat.z
    out.qw = quat.w
  }
}

const fit = (rect, tiles) => Math.min(rect.w / tiles.cols, rect.h / tiles.rows)

/** Stars across and down: fewer on phones. */
export const gridFor = (small) => (small ? { cols: 22, rows: 12 } : { cols: 32, rows: 18 })

/** Width of one tile when the wall covers the window, in pixels. On a tall window the wall lies on its side. */
export const coverPitch = ({ cols, rows }, vw, vh) => {
  const [across, down] = vh > vw ? [rows, cols] : [cols, rows]
  return Math.max(vw / (across - 2), vh / (down - 2))
}

export function createLayouts(tiles) {
  const { cols, rows, count, gx, gy, isStar, index, rand } = tiles

  /** Flat against the glass, larger than the window. Used by the intro and page changes. */
  const cover = {
    frame: new Frame(),
    begin(c) {
      this.turn = c.vh > c.vw
      this.p = coverPitch(tiles, c.vw, c.vh)
      this.frame.set(0, 0, 0, 0, 0, 0)
    },
    place(i, out) {
      const x = this.turn ? gy[i] : gx[i]
      const y = this.turn ? gx[i] : gy[i]
      this.frame.apply(x * this.p, y * this.p, 0, out)
      out.s = this.p * 1.012
    },
  }

  /** Each tile behind its place in `cover`, face down and too small to see: where the opening starts. */
  const loose = {
    begin(c) {
      cover.begin(c)
      this.deep = Math.max(c.vw, c.vh) * 0.35
    },
    place(i, out) {
      cover.place(i, out)
      const a = rand[i] * Math.PI * 2
      out.z = -this.deep
      out.qx = Math.cos(a)
      out.qy = Math.sin(a)
      out.qz = 0
      out.qw = 0
      out.s = 0
    },
  }

  /** A sheet of tilework that moves like cloth. */
  const wave = {
    frame: new Frame(),
    moving: true,
    begin(c) {
      const { rect, t, pointer } = c
      this.t = t
      this.tall = rect.w > c.vw * 0.9 // full width, under the text
      // sized to spill past the edges of its slot
      this.p = this.tall ? (rect.w * 1.62) / cols : Math.max(rect.w * 1.66, rect.h * 1.55) / cols
      this.a = this.p * 1.9
      this.frame.set(
        -0.62 + pointer.y * 0.05,
        -0.42 + pointer.x * 0.08,
        this.tall ? 0.34 : 0.3,
        this.tall ? rect.x + rect.w * 0.02 : rect.x - rect.w / 2 + this.p * (cols * 0.46 + rows * 0.15), // its nearest corner touches the slot's left edge
        rect.y,
        -this.p * 2
      )
    },
    place(i, out) {
      const x = gx[i]
      const y = gy[i]
      const { t, a, p } = this
      const k1 = 0.3
      const k2 = 0.21
      const w1 = x * k1 + y * 0.13 - t * 0.75
      const w2 = y * k2 * 1.5 - x * 0.1 + t * 0.5
      const z = Math.sin(w1) * a + Math.sin(w2) * a * 0.55
      const dx = (Math.cos(w1) * a * k1 - Math.cos(w2) * a * 0.55 * 0.1) / p
      const dy = (Math.cos(w1) * a * 0.13 + Math.cos(w2) * a * 0.55 * k2 * 1.5) / p
      this.frame.apply(x * p, y * p, z, out, -dx, -dy)
      out.s = p
    },
  }

  /** Flat and readable: screenshots and spelled-out words. */
  const panel = {
    frame: new Frame(),
    begin(c) {
      const { rect, pointer, opts } = c
      this.p = fit(rect, tiles)
      const tilt = c.calm ? 0 : opts.tilt ?? 1
      this.frame.set((-pointer.y * 0.05 - 0.02) * tilt, (pointer.x * 0.09 - 0.05) * tilt, 0, rect.x, rect.y, 0)
    },
    place(i, out) {
      this.frame.apply(gx[i] * this.p, gy[i] * this.p, 0, out)
      out.s = this.p
    },
  }

  /** Five floating floors, one per part of the stack. */
  const LAYERS = 5
  let nStars = 0
  for (let i = 0; i < count; i++) nStars += isStar[i]
  const side = Math.floor(Math.sqrt(nStars / LAYERS))
  const layerOf = new Int8Array(count)
  const lx = new Float32Array(count)
  const ly = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const n = index[i]
    const w = isStar[i] ? side : side - 1
    const layer = Math.floor(n / (w * w))
    layerOf[i] = layer < LAYERS ? layer : -1
    const m = n % (w * w)
    lx[i] = (m % w) - (w - 1) / 2
    ly[i] = Math.floor(m / w) - (w - 1) / 2
  }
  const layers = {
    frame: new Frame(),
    slide: new Float32Array(LAYERS),
    begin(c) {
      const { rect, pointer, opts, dt } = c
      this.p = Math.min(rect.w / (side * 1.75), rect.h / (side * 1.78))
      this.gap = this.p * side * 0.235
      this.frame.set(0, 0, 0, rect.x, rect.y, 0)
      this.frame.q.setFromEuler(euler.set(-0.98 + pointer.y * 0.05, 0, 0))
      this.frame.q.multiply(quat.setFromEuler(euler.set(0, 0, Math.PI / 4 + pointer.x * 0.12)))
      const ease = 1 - Math.exp(-dt * 6)
      this.moving = false
      for (let k = 0; k < LAYERS; k++) {
        const to = k === opts.active ? 1 : 0
        const next = c.calm ? to : this.slide[k] + (to - this.slide[k]) * ease
        if (Math.abs(next - this.slide[k]) > 0.0005) this.moving = true
        this.slide[k] = next
      }
    },
    place(i, out) {
      const layer = layerOf[i]
      if (layer < 0) {
        this.frame.apply(0, 0, 0, out)
        out.s = 0
        return
      }
      const s = this.slide[layer]
      this.frame.apply(lx[i] * this.p, ly[i] * this.p, 0, out)
      out.y += ((LAYERS - 1) / 2 - layer) * this.gap + s * this.p * 0.35
      // the chosen floor slides out towards the reader
      out.x += s * this.p * side * 0.2
      out.z += s * this.p * side * 0.16
      out.s = this.p
    },
  }

  /** The Earth, with land raised in tilework and one tile marking Lahore. */
  const TILT = 0.36
  const LAHORE = [31.52, 74.36]
  const dir = new Float32Array(count * 3)
  const land = new Uint8Array(count)
  const golden = Math.PI * (3 - Math.sqrt(5))
  const toDir = (lat, lon) => {
    const la = (lat * Math.PI) / 180
    const lo = (lon * Math.PI) / 180
    return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]
  }
  let home = 0
  let best = -2
  const target = toDir(...LAHORE)
  for (let i = 0; i < count; i++) {
    // spread stars and crosses evenly instead of all stars first
    const n = (i * 377) % count
    const y = 1 - (2 * (n + 0.5)) / count
    const rad = Math.sqrt(1 - y * y)
    const a = n * golden
    const x = Math.sin(a) * rad
    const z = Math.cos(a) * rad
    dir.set([x, y, z], i * 3)
    land[i] = isLand((Math.asin(y) * 180) / Math.PI, (Math.atan2(x, z) * 180) / Math.PI) ? 1 : 0
    const d = x * target[0] + y * target[1] + z * target[2]
    if (d > best && isStar[i]) {
      best = d
      home = i
    }
  }
  land[home] = 2
  const globe = {
    frame: new Frame(),
    moving: true,
    spin: 0,
    radius: 0,
    /** Always arrive looking at Lahore. */
    enter() {
      this.spin = (-LAHORE[1] * Math.PI) / 180 - 0.25
    },
    begin(c) {
      const { rect, dt, pointer } = c
      this.radius = Math.min(rect.w, rect.h) * 0.455
      this.p = this.radius * Math.sqrt((4 * Math.PI) / count)
      if (!c.calm) this.spin += dt * 0.1 + c.drag
      this.frame.q.setFromEuler(euler.set(TILT + pointer.y * 0.06, 0, 0.12, 'XYZ'))
      this.frame.q.multiply(quat.setFromEuler(euler.set(0, this.spin, 0)))
      this.frame.x = rect.x
      this.frame.y = rect.y
      this.frame.z = 0
    },
    place(i, out) {
      const k = i * 3
      const kind = land[i]
      const R = this.radius * (kind === 2 ? 1.05 : kind ? 1.012 : 0.985)
      const q = this.frame.q
      vec.set(dir[k], dir[k + 1], dir[k + 2])
      quat.setFromUnitVectors(Z, vec)
      quat2.copy(q).multiply(quat)
      vec.multiplyScalar(R).applyQuaternion(q)
      out.x = vec.x + this.frame.x
      out.y = vec.y + this.frame.y
      out.z = vec.z + this.frame.z
      out.qx = quat2.x
      out.qy = quat2.y
      out.qz = quat2.z
      out.qw = quat2.w
      out.s = this.p * (kind === 2 ? 1.75 : kind ? 1.06 : 0.42)
    },
  }

  return { cover, loose, wave, panel, word: panel, layers, globe, land, layerOf }
}
