// All logos in one texture. Single-colour logos and icons are drawn white and coloured by the
// theme in the shader; a logo with a second file for the dark theme gets two cells.

import * as THREE from 'three'

const COLS = 14

const withNamespace = (svg) => (/xmlns=/.test(svg) ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))

/** An svg needs a size of its own before every browser will draw it on a canvas. */
async function drawable(url) {
  const img = new Image()
  if (/\.svg|image\/svg/.test(url.slice(0, 400))) {
    const text = await (await fetch(url)).text()
    img.src = asUrl(text)
  } else img.src = url
  await img.decode()
  return img
}
const asUrl = (text) => {
  const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
  const [, , w, h] = (svg.getAttribute('viewBox') ?? `0 0 ${parseFloat(svg.getAttribute('width'))} ${parseFloat(svg.getAttribute('height'))}`).split(/[\s,]+/).map(Number)
  if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
  const k = 144 / Math.max(w, h)
  svg.setAttribute('width', w * k)
  svg.setAttribute('height', h * k)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
}

/**
 * `icons`: name → svg text, for tools without a logo.
 * Returns { map, cells: Float32Array(n * 4) = day u,v and night u,v, mono: Float32Array(n), grid }
 */
export async function createAtlas(tools, icons, { cell = 144, renderer }) {
  const jobs = []
  const cells = new Float32Array(tools.length * 4)
  const mono = new Float32Array(tools.length)
  const put = (url, white) => jobs.push({ url, white }) - 1
  const where = tools.map(({ name, item }) => {
    if (item.icon) return [put(icons[name] ? asUrl(withNamespace(icons[name].replace(/currentColor/g, '#fff'))) : null, true)]
    const day = put(item.logo, item.mono)
    return [day, item.night ? put(item.night, false) : day]
  })
  const rows = Math.ceil(jobs.length / COLS)
  where.forEach(([day, night = day], i) => {
    ;[day, night].forEach((at, k) => {
      cells[i * 4 + k * 2] = (at % COLS) / COLS
      cells[i * 4 + k * 2 + 1] = 1 - (Math.floor(at / COLS) + 1) / rows
    })
    mono[i] = jobs[day].white ? 1 : 0
  })

  const c = document.createElement('canvas')
  c.width = COLS * cell
  c.height = rows * cell
  const g = c.getContext('2d')
  g.imageSmoothingQuality = 'high'
  const one = document.createElement('canvas')
  one.width = one.height = cell
  const o = one.getContext('2d')
  o.imageSmoothingQuality = 'high'
  const pictures = await Promise.all(jobs.map((j) => (j.url ? drawable(j.url).catch(() => null) : null)))
  for (const [i, img] of pictures.entries()) {
    if (!img) continue
    if (i % 6 === 5) await new Promise(requestAnimationFrame) // a few in each frame, so nothing stutters
    o.globalCompositeOperation = 'source-over'
    o.clearRect(0, 0, cell, cell)
    const k = (cell * 0.84) / Math.max(img.naturalWidth, img.naturalHeight)
    const w = img.naturalWidth * k
    const h = img.naturalHeight * k
    o.drawImage(img, (cell - w) / 2, (cell - h) / 2, w, h)
    if (jobs[i].white) {
      o.globalCompositeOperation = 'source-in'
      o.fillStyle = '#fff'
      o.fillRect(0, 0, cell, cell)
    }
    g.drawImage(one, (i % COLS) * cell, Math.floor(i / COLS) * cell)
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 2
  renderer.initTexture(map)
  c.width = c.height = 1 // the graphics card has it now
  return { map, cells, mono, grid: new THREE.Vector2(1 / COLS, 1 / rows) }
}
