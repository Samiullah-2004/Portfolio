// The two tiles of the star-and-cross pattern. They fit together exactly: stars sit on a square
// grid (one unit apart) touching tip to tip, and each cross fills the gap between four stars.

import { ExtrudeGeometry, Shape } from 'three'

const R = 0.5 // star tip radius, so neighbouring tips meet
const r = (R * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8) // inner corner radius
export const STAR_EDGE = R * Math.SQRT1_2 // distance from the centre to a side of either square

const polar = (rad, deg) => [rad * Math.cos((deg * Math.PI) / 180), rad * Math.sin((deg * Math.PI) / 180)]

const starPoints = () => {
  const pts = []
  for (let k = 0; k < 8; k++) pts.push(polar(R, k * 45), polar(r, k * 45 + 22.5))
  return pts
}

const crossPoints = () => {
  // One corner, taken from the star at (.5, -.5), then repeated for the other three
  const corner = [
    [0, -0.5],
    [0.5 + polar(r, 157.5)[0], -0.5 + polar(r, 157.5)[1]],
    [0.5 + polar(R, 135)[0], -0.5 + polar(R, 135)[1]],
    [0.5 + polar(r, 112.5)[0], -0.5 + polar(r, 112.5)[1]],
  ]
  const pts = []
  for (let k = 0; k < 4; k++) {
    const c = Math.round(Math.cos((k * Math.PI) / 2))
    const s = Math.round(Math.sin((k * Math.PI) / 2))
    corner.forEach(([x, y]) => pts.push([x * c - y * s, x * s + y * c]))
  }
  return pts
}

export const THICKNESS = 0.2

const extrude = (pts) => {
  const shape = new Shape()
  pts.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  const bevel = 0.028
  const grout = 0.007
  const geo = new ExtrudeGeometry(shape, {
    depth: THICKNESS - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -(bevel + grout),
    bevelSegments: 1,
    curveSegments: 1,
  })
  geo.translate(0, 0, -(THICKNESS - bevel * 2) / 2)
  geo.deleteAttribute('uv')
  return geo
}

export const starGeometry = () => extrude(starPoints())
export const crossGeometry = () => extrude(crossPoints())
