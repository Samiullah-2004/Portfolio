// A geometry as plain numbers, so it can travel between threads, and back.

import * as THREE from 'three'

export function raw(geo, sphere = false) {
  const o = { attributes: {}, index: geo.index ? geo.index.array : null }
  for (const [k, a] of Object.entries(geo.attributes)) o.attributes[k] = [a.array, a.itemSize, a.normalized]
  if (sphere) {
    geo.computeBoundingSphere()
    o.sphere = [...geo.boundingSphere.center.toArray(), geo.boundingSphere.radius]
  }
  return o
}

export function geometry(o) {
  const g = new THREE.BufferGeometry()
  for (const [k, [array, size, normalized]] of Object.entries(o.attributes)) g.setAttribute(k, new THREE.BufferAttribute(array, size, normalized))
  if (o.index) g.setIndex(new THREE.BufferAttribute(o.index, 1))
  if (o.sphere) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...o.sphere), o.sphere[3])
  return g
}

/** Every block of memory inside, to hand over instead of copying. */
export function blocks(x, found = new Set()) {
  if (ArrayBuffer.isView(x)) found.add(x.buffer)
  else if (x && typeof x === 'object') Object.values(x).forEach((v) => blocks(v, found))
  return found
}
