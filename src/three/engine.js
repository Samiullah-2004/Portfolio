// The tile wall: one set of ceramic tiles behind the whole site. Every section reserves a slot in
// the page (see components/WallSlot) and the same tiles fly there and take that slot's shape.

import {
  BackSide,
  BoxGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShadowMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three'
import { createFace, createGlaze } from './glaze'
import { coverPitch, createLayouts, gridFor } from './layouts'
import { spell } from './font'
import { crossGeometry, starGeometry, THICKNESS } from './shapes'


const FOV = 26
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOut = (t) => 1 - Math.pow(1 - t, 3)

const THEMES = {
  day: {
    lapis: '#0f42cf', deep: '#0a2382', white: '#f4f7fc', turq: '#10a8a2', saffron: '#ffbe12',
    line: '#f4f7fc', crossLine: '#0f42cf', clay: '#c4774c', sun: 2.5, env: 0.62, shadow: 0.2, exposure: 1,
  },
  night: {
    lapis: '#1a50e2', deep: '#0f2fa0', white: '#c9d8f4', turq: '#12b3ac', saffron: '#ffc21a',
    line: '#dbe5ff', crossLine: '#0f42cf', clay: '#bd6f45', sun: 1.9, env: 0.5, shadow: 0.5, exposure: 0.95,
  },
}

/** Softboxes around the scene; their reflections are what make the glaze look wet. */
function studio(renderer) {
  const scene = new Scene()
  const box = new BoxGeometry(1, 1, 1)
  const add = (color, power, x, y, z, w, h, d) => {
    const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    scene.add(m)
  }
  scene.add(new Mesh(new BoxGeometry(40, 40, 40), new MeshBasicMaterial({ color: new Color('#a3bbd6').multiplyScalar(0.7), side: BackSide })))
  add('#ffffff', 9, -7, 11, 7, 7, 0.4, 5)
  add('#ffffff', 5, 11, 5, 5, 0.4, 7, 3)
  add('#fff1cf', 4, -13, 0, 3, 0.4, 5, 5)
  add('#ffffff', 3, 2, 3, 16, 9, 1.2, 0.4)
  add('#5c8fd6', 0.7, 0, -14, 0, 30, 0.4, 30)
  const pmrem = new PMREMGenerator(renderer)
  const env = pmrem.fromScene(scene, 0.02).texture
  pmrem.dispose()
  scene.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
  return env
}

export { coverPitch, gridFor }

export function createEngine(canvas, { small, theme, calm, onFail, onLost, onRestored }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = !small
  renderer.shadowMap.type = PCFShadowMap
  renderer.setClearColor(0x000000, 0)
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())

  const scene = new Scene()
  scene.environment = studio(renderer)
  const camera = new PerspectiveCamera(FOV, 1, 10, 10000)
  const sun = new DirectionalLight(0xffffff, 2.4)
  sun.castShadow = !small
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 5
  scene.add(sun, sun.target)

  // ── Tiles ──────────────────────────────────────────────────────────────
  const { cols, rows } = gridFor(small)
  const nStars = cols * rows
  const nCross = (cols - 1) * (rows - 1)
  const count = nStars + nCross
  const gx = new Float32Array(count)
  const gy = new Float32Array(count)
  const isStar = new Uint8Array(count)
  const index = new Uint16Array(count) // position within its own kind
  const rand = new Float32Array(count)
  let n = 0
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++, n++) {
      gx[n] = i - (cols - 1) / 2
      gy[n] = (rows - 1) / 2 - j
      isStar[n] = 1
      index[n] = n
    }
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++, n++) {
      gx[n] = i + 0.5 - (cols - 1) / 2
      gy[n] = (rows - 1) / 2 - j - 0.5
      index[n] = n - nStars
    }
  // repeatable "random", so the pattern is the same on every visit
  for (let i = 0; i < count; i++) {
    const v = Math.sin(i * 127.1 + 311.7) * 43758.5453
    rand[i] = v - Math.floor(v)
  }

  const blank = new DataTexture(new Uint8Array([15, 66, 207, 255]), 1, 1)
  blank.colorSpace = SRGBColorSpace
  blank.needsUpdate = true
  const faces = [createFace(blank), createFace(blank)]
  const paint = {}
  const clay = { value: new Color() }
  const starColors = { line: { value: new Color() }, centre: { value: new Color() }, clay }
  const crossColors = { line: { value: new Color() }, centre: { value: new Color() }, clay }

  const makeMesh = (geo, amount, kind, colors, offset) => {
    const mesh = new InstancedMesh(geo, createGlaze({ kind, light: small, faces, colors }), amount)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = !small
    const home = new Float32Array(amount * 2)
    for (let i = 0; i < amount; i++) {
      home[i * 2] = gx[offset + i]
      home[i * 2 + 1] = gy[offset + i]
    }
    geo.setAttribute('aHome', new InstancedBufferAttribute(home, 2))
    const glaze = new InstancedBufferAttribute(new Float32Array(amount * 4), 4)
    glaze.setUsage(DynamicDrawUsage)
    geo.setAttribute('aGlaze', glaze)
    const fired = new InstancedBufferAttribute(new Float32Array(amount).fill(1), 1)
    fired.setUsage(DynamicDrawUsage)
    geo.setAttribute('aFired', fired)
    scene.add(mesh)
    return mesh
  }
  const stars = makeMesh(starGeometry(), nStars, 'star', starColors, 0)
  const crosses = makeMesh(crossGeometry(), nCross, 'cross', crossColors, nStars)

  // The finished screenshot, laid over the tiles once they have settled so it is perfectly crisp
  const photo = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false, depthWrite: false }))
  photo.visible = false
  photo.renderOrder = 3
  scene.add(photo)

  // Catches the wall's shadow so it seems to float just above the page
  const catcher = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ opacity: 0, depthWrite: false }))
  catcher.receiveShadow = true
  catcher.renderOrder = -1
  catcher.visible = false
  scene.add(catcher)

  const core = new Mesh(new SphereGeometry(1, small ? 40 : 64, small ? 28 : 44), new MeshStandardMaterial({ roughness: 0.62 }))
  core.visible = false
  core.receiveShadow = !small
  scene.add(core)

  const tiles = { cols, rows, count, gx, gy, isStar, index, rand }
  const layouts = createLayouts(tiles)

  // ── Per-tile state ─────────────────────────────────────────────────────
  const F = 8 // x y z qx qy qz qw s
  const now = new Float32Array(count * F)
  const from = new Float32Array(count * F)
  const delay = new Float32Array(count)
  const flipAt = new Float32Array(count).fill(-1e6) // when each tile starts its half turn
  const turns = new Float32Array(count) // completed half turns
  const lift = new Float32Array(count)
  const liftV = new Float32Array(count)
  const col = new Float32Array(count * 4)
  const colTo = new Float32Array(count * 4)
  const colAt = new Float32Array(count) // when the new colour may start
  const fireAt = new Float32Array(count) // when the glaze is poured over a clay tile

  const state = {
    slot: null, // { mode, rect(), opts }
    mode: 'cover',
    time: 0,
    morphStart: -1e6,
    morphDur: 0.001,
    morphSpread: 0,
    settled: true,
    hasPose: false,
    calm,
    drag: 0,
    dirty: 3,
    flipDur: 0.75,
    flipEnd: -1,
    face: 0,
    shown: null, // src on the visible face
    wanted: null,
    photoOn: false,
    vw: 1,
    vh: 1,
    d: 1000,
    springs: false,
    recolour: false,
    firing: false,
    disposed: false,
    lit: null,
    level: 0,
    odd: false,
    remeasure: false,
    wantedAt: 0,
  }
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, px: 1e5, py: 1e5, active: false, moved: 0 }
  const rect = { x: 0, y: 0, w: 1, h: 1 }
  const lastRect = { x: 0, y: 0, w: 0, h: 0 }
  const ctx = { rect, t: 0, dt: 0, pointer, opts: {}, vw: 1, vh: 1, calm, drag: 0 }
  const out = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, s: 1 }
  const m4 = new Matrix4()
  const q = new Quaternion()
  const qFlip = new Quaternion()
  const qSpin = new Quaternion()
  const pos = new Vector3()
  const scl = new Vector3()
  const axisY = new Vector3(0, 1, 0)
  const axisSpin = new Vector3(0.6, 0.8, 0).normalize()

  // ── Colour ─────────────────────────────────────────────────────────────
  const setCol = (i, c, motif, shade = 0) => {
    const k = 1 + (rand[(i * 7) % count] - 0.5) * 0.14 + shade // fired by hand: no two tiles match
    colTo[i * 4] = c.r * k
    colTo[i * 4 + 1] = c.g * k
    colTo[i * 4 + 2] = c.b * k
    colTo[i * 4 + 3] = motif
  }
  const patterns = {
    kashi(i, variant) {
      const v = rand[i]
      // turquoise gathers towards one corner and thins out across the sheet
      const drift = clamp01(0.5 + (gx[i] / cols) * 0.75 + (gy[i] / rows) * 0.65 + Math.sin(gx[i] * 0.5 + gy[i] * 0.35) * 0.12)
      const turq = v < Math.pow(variant ? 1 - drift : drift, 2.2) * 0.95
      if (isStar[i]) {
        const gold = rand[(i * 13 + 5) % count] > 0.972
        setCol(i, gold ? paint.saffron : turq ? paint.turq : v > 0.82 ? paint.deep : paint.lapis, gold ? 0 : 1)
      } else setCol(i, paint.white, 0)
    },
    frame(i) {
      if (isStar[i]) setCol(i, rand[i] > 0.9 ? paint.turq : paint.lapis, 1)
      else setCol(i, paint.white, 0)
    },
    word(i) {
      if (isStar[i]) {
        const on = state.lit?.[index[i]]
        setCol(i, on ? paint.saffron : paint.lapis, on ? 0 : 0.35)
      } else setCol(i, paint.deep, 0)
    },
    layers(i, _, opts) {
      const k = layouts.layerOf[i]
      const palette = [paint.lapis, paint.turq, paint.saffron, paint.white, paint.deep]
      const c = palette[k] ?? paint.lapis
      const on = opts.active === k
      setCol(i, isStar[i] ? c : k === 3 ? paint.lapis : paint.white, isStar[i] && k !== 3 ? (on ? 1 : 0.55) : 0)
    },
    globe(i) {
      const kind = layouts.land[i]
      if (kind === 2) setCol(i, paint.saffron, 0)
      else if (kind) setCol(i, isStar[i] ? paint.turq : paint.white, isStar[i] ? 0.9 : 0.3)
      else setCol(i, paint.lapis, 0)
    },
  }
  const patternFor = (mode) => ({ loose: 'kashi', cover: 'kashi', wave: 'kashi', panel: 'frame', word: 'word', layers: 'layers', globe: 'globe' })[mode]
  let variant = 0
  const repaint = (when) => {
    const fn = patterns[patternFor(state.mode)]
    for (let i = 0; i < count; i++) {
      fn(i, variant, state.slot?.opts ?? {})
      colAt[i] = when ? when(i) : state.time
    }
    state.recolour = true
  }

  const setTheme = (name) => {
    const t = THEMES[name] ?? THEMES.day
    for (const key of ['lapis', 'deep', 'white', 'turq', 'saffron']) paint[key] = new Color(t[key])
    starColors.line.value.set(t.line)
    starColors.centre.value.set(t.saffron)
    crossColors.line.value.set(t.crossLine)
    crossColors.centre.value.set(t.turq)
    clay.value.set(t.clay)
    core.material.color.set(t.deep)
    sun.intensity = t.sun
    scene.environmentIntensity = t.env
    renderer.toneMappingExposure = t.exposure
    state.shadow = t.shadow
    repaint()
    state.dirty = 3
  }

  // ── Screenshots ────────────────────────────────────────────────────────
  const keep = small ? 5 : 8
  const textures = new Map() // src -> { promise, tex, w, h, used }
  const loadTexture = (src) => {
    let entry = textures.get(src)
    if (entry?.failed && state.time > entry.retryAt) entry = null
    if (entry) return entry
    entry = { tex: null, ok: false }
    entry.promise = (async () => {
      const res = await fetch(src)
      if (!res.ok) throw new Error(`${res.status} ${src}`)
      const blob = await res.blob()
      const opts = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
      Object.assign(opts, { resizeWidth: small ? 1080 : 1536, resizeQuality: 'high' })
      const bmp = await createImageBitmap(blob, opts)
      if (state.disposed || textures.get(src) !== entry) return bmp.close()
      const tex = new Texture(bmp)
      tex.colorSpace = SRGBColorSpace
      tex.flipY = false
      tex.anisotropy = maxAniso
      tex.minFilter = LinearMipmapLinearFilter
      tex.magFilter = LinearFilter
      tex.needsUpdate = true
      entry.aspect = bmp.width / bmp.height
      renderer.initTexture(tex)
      bmp.close() // it lives on the graphics card now
      entry.tex = tex
      entry.ok = true
    })().catch(() => {
      entry.failed = true
      entry.retryAt = state.time + 3
    })
    textures.set(src, entry)
    // keep a handful on the graphics card; the rest can be fetched from the browser cache again
    if (textures.size > keep) {
      for (const [key, old] of textures) {
        if (textures.size <= keep) break
        if (key === state.shown || key === state.wanted || key === src || !old.tex) continue
        if (photo.material.map === old.tex || faces.some((f) => f.tex.value === old.tex)) continue
        old.tex.dispose()
        textures.delete(key)
      }
    }
    return entry
  }

  /** Where a screenshot of this shape sits on the wall, in tiles. At least one tile of border. */
  const photoRect = (aspect, target) => {
    const maxW = cols - 2
    const maxH = rows - 2
    const w = Math.min(maxW, maxH * aspect)
    return target.set(0, 0, w / 2, w / aspect / 2)
  }

  const startFlip = (src, entry, origin) => {
    const next = (state.face + 1) % 2
    const f = faces[next]
    if (entry) {
      f.tex.value = entry.tex
      photoRect(entry.aspect, f.rect.value)
    }
    f.mix.value = entry ? 1 : 0
    state.face = next
    state.shown = src
    const spread = state.calm ? 0 : 0.5
    let end = 0
    for (let i = 0; i < count; i++) {
      const wait = origin ? origin(i) : ((gx[i] / cols + 0.5) * 0.75 + (0.5 - gy[i] / rows) * 0.25) * spread + rand[i] * 0.06
      if (flipAt[i] > -1e5) turns[i] = (turns[i] + 1) % 2 // its last turn ended this very frame
      flipAt[i] = state.time + (state.calm ? 0 : wait)
      end = Math.max(end, flipAt[i])
    }
    state.flipDur = state.calm ? 0.001 : 0.72
    state.flipEnd = end + state.flipDur
  }
  const want = (slot) => {
    const src = slot.mode === 'panel' ? slot.opts.image ?? null : null
    if (src !== state.wanted) state.wantedAt = state.time
    state.wanted = src
  }
  const flipping = () => state.time < state.flipEnd
  const updatePhoto = () => {
    if (flipping()) return
    if (state.shown === state.wanted) return
    if (state.wanted === null) {
      if (state.shown !== null) startFlip(null, null)
      return
    }
    const entry = loadTexture(state.wanted)
    if (entry.ok) startFlip(state.wanted, entry)
    // failed, or slow to arrive: show plain tiles, never another project's picture
    else if (state.shown !== null && (entry.failed || state.time - state.wantedAt > 0.7)) startFlip(null, null)
  }

  // ── Moving between slots ───────────────────────────────────────────────
  /**
   * @param slot { mode, el?, opts }
   * @param move { duration, spread, from: 'centre' | 'left' | 'random' | 'edge', instant }
   */
  const goTo = (slot, move = {}) => {
    const sameShape = state.mode === slot.mode && state.slot === slot
    if (sameShape) return
    state.slot = slot
    state.mode = slot.mode
    state.lit = slot.mode === 'word' ? spell(slot.opts.text ?? '', cols, rows) : null
    ctx.opts = slot.opts
    want(slot)
    const instant = move.instant || state.calm || !state.hasPose
    state.morphDur = instant ? 0.001 : move.duration ?? 1.15
    state.morphSpread = instant ? 0 : move.spread ?? 0.55
    state.morphStart = state.time
    state.settled = false
    layouts[slot.mode].enter?.()
    from.set(now)
    for (let i = 0; i < count; i++) {
      const d = Math.hypot(gx[i] / cols, gy[i] / rows) * 1.41
      const base = move.from === 'centre' ? d : move.from === 'edge' ? 1 - d : gx[i] / cols + 0.5
      delay[i] = (base * 0.7 + rand[i] * 0.3) * state.morphSpread
    }
    repaint((i) => state.time + delay[i] + state.morphDur * 0.3)
    // the opening: bare clay on its way up, glazed as soon as it lies in its place
    if (slot.mode === 'loose') {
      fireAt.fill(Infinity)
      state.firing = true
    } else if (fireAt[0] === Infinity) {
      for (let i = 0; i < count; i++) fireAt[i] = instant ? 0 : state.time + delay[i] + state.morphDur * 0.88
    }
    state.dirty = 3
  }

  /** The slot's settings changed while the tiles are already there. */
  const refresh = () => {
    if (!state.slot) return
    ctx.opts = state.slot.opts
    want(state.slot)
    if (state.mode === 'word') {
      const before = state.lit
      state.lit = spell(state.slot.opts.text ?? '', cols, rows)
      for (let i = 0; i < nStars; i++) if (before?.[i] !== state.lit[i] && !state.calm) liftV[i] += state.lit[i] ? 9 : -4
      state.springs = true
      repaint((i) => state.time + (gx[i] / cols + 0.5) * 0.18)
    } else if (state.mode === 'layers') repaint()
    state.dirty = 3
  }

  // ── Pointer ────────────────────────────────────────────────────────────
  const setPointer = (x, y, active) => {
    pointer.px = active ? x - state.vw / 2 : 1e5
    pointer.py = active ? state.vh / 2 - y : 1e5
    pointer.tx = active ? pointer.px / (state.vw / 2) : 0
    pointer.ty = active ? pointer.py / (state.vh / 2) : 0
    pointer.active = active
    pointer.moved = state.time
  }

  const screenDist = (i, x, y) => {
    const k = i * F
    const persp = state.d / Math.max(1, state.d - now[k + 2])
    return Math.hypot(now[k] * persp - x, now[k + 1] * persp - y)
  }

  /** A tap: tiles flip outwards from that point. Returns false when the tap missed the wall. */
  const tap = (x, y) => {
    if (state.calm || !['wave', 'word', 'globe'].includes(state.mode)) return false
    const px = x - state.vw / 2
    const py = state.vh / 2 - y
    let near = 1e9
    for (let i = 0; i < count; i++) near = Math.min(near, screenDist(i, px, py))
    if (near > now[7] * 0.8) return false
    const speed = Math.max(state.vw, 700) * 1.15
    if (state.mode === 'wave' && !flipping()) {
      variant = 1 - variant
      startFlip(null, null, (i) => screenDist(i, px, py) / speed)
      repaint((i) => flipAt[i] + state.flipDur * 0.45)
    }
    for (let i = 0; i < count; i++) {
      const dist = screenDist(i, px, py)
      liftV[i] += 11 * Math.exp(-dist / (state.vw * 0.12 + 40))
    }
    state.springs = true
    return true
  }

  // ── Frame ──────────────────────────────────────────────────────────────
  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    if (!w || !h || (w === state.vw && h === state.vh && !state.remeasure)) return
    state.remeasure = false
    state.vw = w
    state.vh = h
    state.d = h / 2 / Math.tan((FOV * Math.PI) / 360)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, state.ratio ?? (small ? 2 : 1.75)))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.z = state.d
    camera.near = state.d * 0.05
    camera.far = state.d * 4
    camera.updateProjectionMatrix()
    const span = Math.max(w, h)
    sun.position.set(-span * 0.34, span * 0.62, span * 0.95)
    Object.assign(sun.shadow.camera, { left: -w * 0.72, right: w * 0.72, top: h * 0.85, bottom: -h * 0.85, near: 10, far: span * 3 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 1.5
    sun.shadow.bias = -0.0006
    catcher.scale.set(w * 1.6, h * 1.6, 1)
    state.dirty = 3
  }

  const readRect = () => {
    const el = state.slot?.el
    if (!el) {
      Object.assign(rect, { x: 0, y: 0, w: state.vw, h: state.vh })
      return
    }
    const b = el.getBoundingClientRect()
    if (!b.width) return
    rect.w = b.width
    rect.h = b.height
    rect.x = b.left + b.width / 2 - state.vw / 2
    rect.y = state.vh / 2 - (b.top + b.height / 2)
  }

  const photoLocal = new Vector4()

  const frame = (dtRaw) => {
    if (state.disposed || state.lost) return
    const dt = Math.min(dtRaw, 0.05)
    state.time += dt
    const t = state.time
    resize()
    readRect()
    updatePhoto()

    const ease = 1 - Math.exp(-dt * 5)
    const dx = pointer.tx - pointer.x
    const dy = pointer.ty - pointer.y
    pointer.x += dx * ease
    pointer.y += dy * ease
    const pointerMoving = Math.abs(dx) + Math.abs(dy) > 0.002

    const layout = layouts[state.mode]
    Object.assign(ctx, { t: state.calm ? 0 : t, dt, vw: state.vw, vh: state.vh, calm: state.calm, drag: state.drag })
    state.drag *= Math.exp(-dt * 3.2)

    const morphing = t < state.morphStart + state.morphDur + state.morphSpread + 0.05
    const onScreen =
      state.mode === 'cover' ||
      (rect.y - rect.h * 0.75 < state.vh / 2 && rect.y + rect.h * 0.75 > -state.vh / 2)
    const rectMoved =
      Math.abs(rect.x - lastRect.x) + Math.abs(rect.y - lastRect.y) + Math.abs(rect.w - lastRect.w) + Math.abs(rect.h - lastRect.h) > 0.05
    Object.assign(lastRect, rect)
    const flips = flipping() || t < state.flipEnd + 0.1
    const photoTarget = state.mode === 'panel' && state.shown && state.shown === state.wanted && !flips && !morphing ? 1 : 0
    const fading = Math.abs(photo.material.opacity - photoTarget) > 0.004
    const alive = (layout.moving && !state.calm && onScreen) || layout.moving === true && state.mode === 'layers'
    const busy = morphing || flips || fading || alive || state.springs || state.recolour || (state.firing && fireAt[0] < Infinity) || (rectMoved && (onScreen || state.wasOnScreen)) || (pointerMoving && onScreen)
    if (busy) state.dirty = Math.max(state.dirty, 2)
    if (onScreen !== state.wasOnScreen) state.dirty = 3 // draw the empty window once, or old tiles stay behind
    state.wasOnScreen = onScreen
    if (!state.dirty) return
    state.dirty--

    layout.begin(ctx)
    if (state.mode === 'layers' && layout.moving) state.dirty = 2

    // hover: tiles near the pointer rise towards it
    const hover = pointer.active && !state.calm && !morphing && (state.mode === 'wave' || state.mode === 'word' || state.mode === 'globe')
    const reach = Math.max(70, state.vw * 0.075)
    let springing = false
    const raise = state.mode === 'word'

    let painting = false
    const paintK = state.calm ? 1 : 1 - Math.exp(-dt * 11)

    for (let i = 0; i < count; i++) {
      layout.place(i, out)
      const k = i * F
      let { x, y, z, qx, qy, qz, qw, s } = out
      let spin = 0

      if (morphing) {
        const p = clamp01((t - state.morphStart - delay[i]) / state.morphDur)
        if (p < 1) {
          const e = easeInOut(p)
          const f = 1 - e
          const arc = Math.sin(p * Math.PI)
          x = from[k] * f + x * e
          y = from[k + 1] * f + y * e
          z = from[k + 2] * f + z * e + arc * state.d * (0.05 + rand[i] * 0.13)
          if (qx * from[k + 3] + qy * from[k + 4] + qz * from[k + 5] + qw * from[k + 6] < 0) {
            qx = -qx
            qy = -qy
            qz = -qz
            qw = -qw
          }
          qx = from[k + 3] * f + qx * e
          qy = from[k + 4] * f + qy * e
          qz = from[k + 5] * f + qz * e
          qw = from[k + 6] * f + qw * e
          s = from[k + 7] * f + s * e
          spin = Math.sin(p * Math.PI * 2) * (0.5 + rand[i]) * arc
        }
      }
      now[k] = x
      now[k + 1] = y
      now[k + 2] = z
      now[k + 3] = qx
      now[k + 4] = qy
      now[k + 5] = qz
      now[k + 6] = qw
      now[k + 7] = s

      // springs
      let goal = raise && isStar[i] && state.lit?.[index[i]] ? 0.55 : 0
      if (hover) {
        const dist = screenDist(i, pointer.px, pointer.py)
        if (dist < reach) goal += 0.85 * easeOut(1 - dist / reach)
      }
      if (state.calm) lift[i] = goal
      else {
        const force = (goal - lift[i]) * 130 - liftV[i] * 13
        liftV[i] += force * dt
        lift[i] += liftV[i] * dt
        if (Math.abs(liftV[i]) > 0.01 || Math.abs(goal - lift[i]) > 0.004) springing = true
      }

      // half turns
      let angle = turns[i]
      let flipLift = 0
      if (flipAt[i] > -1e5) {
        const p = clamp01((t - flipAt[i]) / state.flipDur)
        if (p >= 1) {
          turns[i] = angle = (turns[i] + 1) % 2
          flipAt[i] = -1e6
        } else {
          angle += easeInOut(p)
          flipLift = Math.sin(p * Math.PI) * 0.75
        }
      }

      q.set(qx, qy, qz, qw).normalize()
      const up = (lift[i] + flipLift) * s
      pos.set(0, 0, up).applyQuaternion(q)
      pos.x += x
      pos.y += y
      pos.z += z
      if (spin) q.multiply(qSpin.setFromAxisAngle(axisSpin, spin))
      if (angle) q.multiply(qFlip.setFromAxisAngle(axisY, angle * Math.PI))
      scl.setScalar(s || 1e-5)
      m4.compose(pos, q, scl)
      const star = i < nStars
      m4.toArray((star ? stars : crosses).instanceMatrix.array, (star ? i : i - nStars) * 16)

      if (state.recolour) {
        const c = i * 4
        if (t >= colAt[i]) {
          for (let j = 0; j < 4; j++) {
            const diff = colTo[c + j] - col[c + j]
            if (Math.abs(diff) > 0.003) {
              col[c + j] += diff * paintK
              painting = true
            } else col[c + j] = colTo[c + j]
          }
        } else painting = true
      }
    }
    state.hasPose = true
    state.springs = springing

    stars.instanceMatrix.needsUpdate = true
    crosses.instanceMatrix.needsUpdate = true
    if (state.recolour) {
      const a = stars.geometry.attributes.aGlaze
      const b = crosses.geometry.attributes.aGlaze
      a.array.set(col.subarray(0, nStars * 4))
      b.array.set(col.subarray(nStars * 4))
      a.needsUpdate = b.needsUpdate = true
      state.recolour = painting
    }

    if (state.firing) {
      const a = stars.geometry.attributes.aFired
      const b = crosses.geometry.attributes.aFired
      let bare = false
      for (let i = 0; i < count; i++) {
        const v = clamp01((t - fireAt[i]) / 0.34)
        if (i < nStars) a.array[i] = v
        else b.array[i - nStars] = v
        if (v < 1) bare = true
      }
      a.needsUpdate = b.needsUpdate = true
      state.firing = bare
    }

    // crisp screenshot
    const mat = photo.material
    mat.opacity += (photoTarget - mat.opacity) * (state.calm ? 1 : 1 - Math.exp(-dt * (photoTarget ? 9 : 22)))
    if (Math.abs(mat.opacity - photoTarget) < 0.004) mat.opacity = photoTarget
    photo.visible = mat.opacity > 0.01 && state.mode === 'panel'
    if (photo.visible && photoTarget) {
      const entry = textures.get(state.shown)
      if (entry?.tex) {
        if (mat.map !== entry.tex) {
          if (!mat.map) mat.needsUpdate = true
          mat.map = entry.tex
        }
        photoRect(entry.aspect, photoLocal)
      }
    }
    if (photo.visible) {
      const fr = layouts.panel.frame
      const p = layouts.panel.p
      fr.apply(0, 0, (THICKNESS / 2) * p + 1.2, out)
      photo.position.set(out.x, out.y, out.z)
      photo.quaternion.copy(fr.q)
      photo.scale.set(photoLocal.z * 2 * p, photoLocal.w * 2 * p, 1)
    }

    // page shadow
    const wantShadow = !small && (state.mode === 'panel' || state.mode === 'word') ? state.shadow : 0
    catcher.material.opacity += (wantShadow - catcher.material.opacity) * (state.calm ? 1 : 1 - Math.exp(-dt * 5))
    catcher.visible = catcher.material.opacity > 0.01
    catcher.position.z = -(layouts.panel.p || 30) * 1.1

    // globe
    const coreTo = state.mode === 'globe' ? layouts.globe.radius * 0.992 : 0
    const cs = core.scale.x
    const k = state.calm ? 1 : 1 - Math.exp(-dt * (coreTo ? 3.4 : 9))
    core.scale.setScalar(Math.max(0.001, state.mode === 'globe' && !morphing ? coreTo : cs + (coreTo * (morphing ? 0.96 : 1) - cs) * k))
    core.visible = core.scale.x > 2
    if (state.mode === 'globe') core.position.set(layouts.globe.frame.x, layouts.globe.frame.y, 0)

    if (state.level > 0 && state.level < 3) renderer.shadowMap.needsUpdate = (state.odd = !state.odd) || !(morphing || flips || alive)
    renderer.render(scene, camera)

    // Slow graphics: step the quality down until it runs smoothly
    if ((morphing || flips || alive) && state.level < 3) {
      slow = slow * 0.95 + dtRaw * 0.05
      if (++measured > 50 && slow > 0.021) setQuality(state.level + 1)
    }
  }

  // 0 everything, 1 shadows drawn every other frame, 2 also fewer pixels, 3 also no shadows
  let slow = 0.016
  let measured = 0
  const setQuality = (level) => {
    state.level = level
    slow = 0.016
    measured = 0
    renderer.shadowMap.autoUpdate = level < 1
    sun.castShadow = !small && level < 3
    if (level >= 2) state.ratio = Math.max(0.7, Math.min(window.devicePixelRatio || 1, 1.75) * (level === 2 ? 0.8 : 0.7))
    state.remeasure = true
    state.dirty = 3
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault() // ask the browser to give the graphics back if it can
    state.lost = true
    onLost?.()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    scene.environment = studio(renderer)
    // everything on the card is gone: fetch the pictures again
    textures.forEach((t) => t.tex?.dispose())
    textures.clear()
    faces.forEach((f) => {
      f.tex.value = blank
      f.mix.value = 0
    })
    photo.material.opacity = 0
    state.shown = null
    state.lost = false
    state.remeasure = true
    onRestored?.()
  })
  // A shader that won't compile leaves nothing to look at: use the plain images instead
  renderer.debug.onShaderError = () => {
    if (state.lost || renderer.getContext().isContextLost()) return
    state.disposed = true
    onFail?.()
  }

  setTheme(theme)
  // paint straight away, no fade from black
  col.set(colTo)
  resize()

  return {
    goTo,
    refresh,
    frame,
    setTheme,
    setCalm(next) {
      state.calm = next
      state.dirty = 3
    },
    setPointer,
    tap,
    preload: (src) => void loadTexture(src),
    spinBy: (px) => {
      state.drag += px * 0.0009
    },
    isMorphing: () => state.time < state.morphStart + state.morphDur + state.morphSpread,
    setQuality,
    /** Build the shaders without freezing the page, where the browser can. */
    warm: () => {
      photo.visible = catcher.visible = core.visible = true
      return renderer.compileAsync(scene, camera)
    },
    wake: () => {
      state.dirty = 3
    },
    info: () => ({ mode: state.mode, shown: state.shown, wanted: state.wanted, count, dpr: renderer.getPixelRatio(), level: state.level, askew: flipping() ? -1 : turns.reduce((n, side) => n + (side !== state.face ? 1 : 0), 0), ...renderer.info.render }),
    dispose() {
      state.disposed = true
      renderer.dispose()
    },
  }
}
