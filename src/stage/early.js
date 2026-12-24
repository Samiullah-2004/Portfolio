// A head start for the 3D. The room's light needs three heavy shaders, and asking the graphics chip
// for them at the moment they are used makes the page stand still for most of a second. src/main.jsx
// asks for them here first, so the chip works on them while the page itself is being built.
// Whatever goes wrong, the world (world.js) simply makes its own.

import * as THREE from 'three'
import { createBaker } from './bake.js'

export const newRenderer = (canvas) =>
  new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false })

/** Has three.js hand the shaders of its light filter to the chip, without waiting for them. */
function order(renderer, rooms) {
  const maker = rooms._cubeMapGenerator
  const draw = maker?.render
  if (!draw || !maker._compileMaterial) return // another version of three.js: no head start
  const materials = new Set()
  let target
  try {
    maker.render = (t, lod, material) => materials.add(material) // only see which ones it would use
    target = rooms.fromScene(new THREE.Scene(), 0.035)
  } finally {
    delete maker.render // the class's own again
  }
  renderer.setRenderTarget(target) // a shader is made for the kind of picture it draws into
  materials.forEach((m) => maker._compileMaterial(m))
  renderer.setRenderTarget(null)
  target.dispose()
}

let early = null
let baker = null
/** The helper that works out shapes beside the page. Used up by the first world: a later one starts its own. */
export function takeBaker() {
  const b = baker ?? createBaker()
  baker = null
  return b
}

export function prepare() {
  if (early) return
  baker ??= createBaker()
  try {
    const canvas = document.createElement('canvas')
    const renderer = newRenderer(canvas)
    renderer.debug.checkShaderErrors = false
    const rooms = new THREE.PMREMGenerator(renderer)
    early = { canvas, renderer, rooms }
    order(renderer, rooms)
  } catch {
    /* the world tries for itself */
  }
}

/** What was prepared, once: { canvas, renderer, rooms }, or null. */
export function takeEarly() {
  const e = early
  early = null
  if (!e) return null
  if (!e.renderer.getContext().isContextLost()) return e
  e.renderer.dispose()
  return null
}
