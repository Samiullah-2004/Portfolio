// The 3D world behind the page: one scene, one camera, one reactor.
//
// Each part of the page has an "act": a set built somewhere along a path through space. While a
// section is on screen the camera belongs to its act; the one window-height of scrolling between
// two sections is the flight from one set to the next, with the reactor leading the way.
// docs: src/stage/README.md

import * as THREE from 'three'
import { createDust } from './dust.js'
import { newRenderer, takeBaker } from './early.js'
import DecodeWorker from './decode.worker.js?worker'
import { createHolo } from './holo.js'
import { createReactor } from './reactor.js'

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const SPACING = 74
const originOf = (i, v) => v.set(Math.sin(i * 2.1) * 15, Math.sin(i * 1.3 + 0.4) * 6 - Math.sin(0.4) * 6, -i * SPACING)

/** Soft boxes in a dark room, so metal has something to reflect. */
function studio(pm) {
  const room = new THREE.Scene()
  room.background = new THREE.Color(0x05070a)
  const box = (w, h, d, x, y, z, color, power) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }))
    m.position.set(x, y, z)
    room.add(m)
  }
  box(9, 0.3, 6, 0, 7, 2, '#ffffff', 9)
  box(0.3, 7, 4, -8, 1, 2, '#dfeaf2', 5)
  box(0.3, 6, 2, 8, 2, 0, '#bfe9ff', 6)
  box(5, 0.6, 0.3, 3, -2, 9, '#ffffff', 5)
  box(1.4, 4, 0.3, -5, 3, 9, '#ffffff', 6)
  box(12, 0.3, 9, 0, -7, 0, '#24303a', 1)
  box(6, 4, 0.3, 0, 0, -9, '#16303c', 1.5)
  const map = pm.fromScene(room, 0.035).texture
  room.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
  return map
}

/** Lets the page draw and answer between two pieces of work. */
const breathe = () => new Promise((r) => setTimeout(r))

const mark = import.meta.env.DEV ? (n) => performance.mark(`world:${n}`) : () => {}

export async function createWorld({ canvas, acts: makers, night, calm, emit, onLost, film: wanted, early }) {
  mark('start')
  let renderer
  try {
    renderer = early?.renderer ?? newRenderer(canvas)
  } catch {
    takeBaker().stop()
    return null
  }
  // the computer slept, or another program took the graphics chip: the page's side starts a new world
  let lost = false
  let running = true
  const onLoss = (e) => {
    e.preventDefault()
    if (lost) return
    lost = true
    onLost?.()
  }
  canvas.addEventListener('webglcontextlost', onLoss)
  const gl = renderer.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const card = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
  // drawn by the processor instead of a graphics chip: far too slow to be pleasant
  if (/swiftshader|llvmpipe|basic render/i.test(card) && !window.__allowSoftware) {
    canvas.dataset.software = '' // trying again would not help
    renderer.dispose()
    takeBaker().stop()
    return null
  }

  // asking for errors makes the page wait a whole frame per question, for every shader
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, 1, 0.08, 260)
  const holo = createHolo(night)
  scene.background = holo.u.uGround.value
  const rooms = early?.rooms ?? new THREE.PMREMGenerator(renderer) // shared with the reactor's own room, so its shaders are made once
  const env = studio(rooms)
  scene.environment = env

  const dust = createDust(holo, 800)
  scene.add(dust.mesh, holo.back, holo.veil)

  // ── pictures ───────────────────────────────────────────────────────────
  const pictures = new Map()
  // pictures reach the graphics chip one at a time, a frame apart, so scrolling never waits for them
  let queue = Promise.resolve()
  const upload = (t) => {
    const turn = queue.then(
      () =>
        new Promise((r) => {
          const go = () => {
            renderer.initTexture(t)
            r()
          }
          if (document.hidden) go()
          else requestAnimationFrame(go)
        })
    )
    queue = turn.catch(() => {})
    return turn
  }
  // decoded and shrunk by a worker; null when that isn't possible here
  let worker = null
  let broken = false // it could not start or it crashed: from then on the page decodes by itself
  const waiting = new Map()
  const decode = (url, width) =>
    new Promise((r) => {
      if (broken) return r(null)
      try {
        if (!worker) {
          worker = new DecodeWorker()
          worker.onmessage = ({ data }) => {
            waiting.get(data.id)?.(data.bitmap ?? null)
            waiting.delete(data.id)
          }
          worker.onerror = () => {
            broken = true
            worker.terminate()
            waiting.forEach((done) => done(null))
            waiting.clear()
          }
        }
        const id = `${url}@${width}@${waiting.size}@${Math.random()}`
        waiting.set(id, r)
        worker.postMessage({ id, url: new URL(url, location.href).href, width })
      } catch {
        broken = true
        r(null)
      }
    })
  const asCanvas = (img, w, h) => {
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(w))
    c.height = Math.max(1, Math.round(h))
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    return c
  }
  /**
   * A sharp, ready to draw texture. Cached by address. `width` shrinks big files first.
   * `readable: true` keeps an upright canvas in `texture.image` for code that reads pixels.
   */
  const picture = (url, { width = 1280, keep = true, readable = false } = {}) => {
    const key = `${url}@${width}${readable}`
    if (pictures.has(key)) return pictures.get(key)
    const job = (async () => {
      let t
      const bitmap = readable || /\.svg|^data:image\/svg/.test(url) ? null : await decode(url, width)
      if (bitmap) {
        t = new THREE.Texture(bitmap)
        t.flipY = false // the bitmap already is
        t.needsUpdate = true
      } else {
        const img = new Image()
        img.src = url
        await img.decode()
        const [w, h] = [img.naturalWidth || 1, img.naturalHeight || 1]
        const vector = /\.svg|^data:image\/svg/.test(url)
        const k = vector ? width / Math.max(w, h) : Math.min(1, width / w)
        t = new THREE.CanvasTexture(asCanvas(img, w * k, h * k))
      }
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
      await upload(t)
      return t
    })()
    if (keep) pictures.set(key, job)
    job.catch(() => pictures.delete(key))
    return job
  }

  const size = { w: 1, h: 1, dpr: 1, aspect: 1, compact: false, sideways: false }
  const f = {
    t: 0, dt: 0, p: 0, vis: 0, inside: false, leave: 0, enter: 1, travel: 0, speed: 0,
    pointer: { x: 0, y: 0, tx: 0, ty: 0, active: false, px: 0, py: 0 },
    size, night, calm,
  }
  const core = { THREE, renderer, scene, camera, holo, env, size, picture, rooms, night: () => holo.night, calm: () => calm, alive: () => running && !lost }

  mark('studio')
  await breathe()
  let density = 1
  const maxDpr = () => Math.min(window.devicePixelRatio || 1, 2)
  const measureWindow = () => {
    size.w = canvas.clientWidth || window.innerWidth
    size.h = canvas.clientHeight || window.innerHeight
    size.aspect = size.w / size.h
    size.sideways = size.w < 1024 && window.innerHeight <= 500 && size.w > size.h
    size.compact = size.w < 1024 && !size.sideways // words below the picture instead of beside it
    size.dpr = Math.max(0.75, maxDpr() * density)
  }
  measureWindow()

  const baker = takeBaker()
  core.baked = await baker.shapes
  core.ask = baker.ask
  mark('baked')
  const reactor = createReactor(core)
  await breathe()
  rooms.dispose()
  mark('reactor')
  scene.add(reactor.group)
  const light = (next) => {
    holo.theme(next)
    renderer.toneMappingExposure = next ? 1.05 : 1.2
    reactor.theme?.(next)
  }
  light(night)
  // the opening's film is prepared first: the graphics chip works on it while the sets are built
  let film = null
  if (wanted) {
    try {
      film = reactor.opening({ core, reactor })
      film.compile()
    } catch (e) {
      console.error('the opening could not be built', e)
      film?.dispose()
      film = null
    }
  }

  await breathe()
  // ── the sets ───────────────────────────────────────────────────────────
  const stage = [] // in page order
  const byName = new Map()
  const pending = new Map()
  const v = new THREE.Vector3()
  for (const [name, make] of Object.entries(makers)) {
    try {
      const act = make({ ...core, emit: (type, data) => emit(name, type, data) })
      act.name = name
      act.group.visible = false
      act.origin = new THREE.Vector3()
      scene.add(act.group)
      byName.set(name, act)
      stage.push(act)
    } catch (e) {
      console.error(`act "${name}" could not be built`, e)
    }
    await breathe()
  }
  mark('acts')
  film?.warm().catch(() => {}) // while the pictures arrive; the opening asks again and hears of any trouble
  // one set that can't start (a picture that did not arrive) must not take the others with it
  await Promise.all(
    [...stage].map(async (a) => {
      try {
        await a.init?.()
      } catch (e) {
        console.error(`act "${a.name}" could not start`, e)
        scene.remove(a.group)
        byName.delete(a.name)
        stage.splice(stage.indexOf(a), 1)
      }
    })
  )
  mark('init')
  baker.stop()
  core.baked = null

  // ── where the acts are on the page ─────────────────────────────────────
  let placed = [] // { act, el, start, end }
  let elements = new Map()
  let dirty = true
  let first = 0 // height of the page's first screen when the hero was last laid out
  const measure = () => {
    dirty = false
    const H = window.innerHeight
    const list = []
    elements.forEach((el, name) => {
      const act = byName.get(name)
      if (!act || !el.isConnected) return
      const r = el.getBoundingClientRect()
      const top = r.top + window.scrollY
      // coming from another page, the hero's own height is only known now
      if (name === 'hero' && first !== el.offsetHeight) {
        first = el.offsetHeight
        act.layout?.(size)
      }
      list.push({ act, el, start: top, end: Math.max(top, top + r.height - H) })
    })
    list.sort((a, b) => a.start - b.start)
    list.forEach((s, i) => {
      originOf(i, s.act.origin)
      s.act.group.position.copy(s.act.origin)
      s.act.place = s
    })
    if (list.length) list[0].start = Math.min(list[0].start, 0)
    placed = list
  }
  const watcher = new ResizeObserver(() => (dirty = true))
  watcher.observe(document.body)

  // ── size ───────────────────────────────────────────────────────────────
  let measured = ''
  const resize = () => {
    measureWindow()
    dirty = true
    // a phone folding its address bar also says "resize", with the canvas unchanged: remaking the
    // picture then would make the camera jump in the middle of a scroll
    const now = [size.w, size.h, size.dpr, size.compact, size.sideways].join()
    if (now === measured) return
    measured = now
    renderer.setPixelRatio(size.dpr)
    renderer.setSize(size.w, size.h, false)
    camera.aspect = size.aspect
    byName.forEach((a) => a.layout?.(size))
    snap = true
  }
  let snap = true
  window.addEventListener('resize', resize)
  resize()

  // ── pointer ────────────────────────────────────────────────────────────
  const point = (e) => {
    if (e.pointerType === 'touch') return
    const p = f.pointer
    p.tx = (e.clientX / size.w) * 2 - 1
    p.ty = -((e.clientY / size.h) * 2 - 1)
    p.px = e.clientX
    p.py = e.clientY
    p.active = true
  }
  window.addEventListener('pointermove', point, { passive: true })
  const unpoint = () => (f.pointer.active = false)
  document.documentElement.addEventListener('pointerleave', unpoint)

  // ── camera ─────────────────────────────────────────────────────────────
  const shot = () => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40, shift: new THREE.Vector2(), sway: 0.25, shade: 1, quat: new THREE.Quaternion() })
  const pose = () => ({ pos: new THREE.Vector3(), rot: new THREE.Euler(), quat: new THREE.Quaternion(), scale: 1, power: 1, show: 1 })
  const A = shot(), B = shot(), RA = pose(), RB = pose()
  const m4 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0)
  const c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), fwd = new THREE.Vector3()
  const frameOf = (s, p, out) => {
    out.fov = 40
    out.sway = 0.25
    out.shade = 1
    out.shift.set(0, 0)
    out.pos.set(0, 0, 8)
    out.look.set(0, 0, 0)
    s.act.camera(p, out, f)
    out.quat.setFromRotationMatrix(m4.lookAt(out.pos, out.look, up))
    out.pos.add(s.act.origin)
    return out
  }
  const poseOf = (s, p, out) => {
    out.scale = 1
    out.power = 1
    out.show = 1
    out.pos.set(0, 0, 0)
    out.rot.set(0, 0, 0)
    if (s.act.reactor) s.act.reactor(p, out, f)
    else out.show = 0
    out.quat.setFromEuler(out.rot)
    out.pos.add(s.act.origin)
    return out
  }

  const now = { pos: new THREE.Vector3(0, 0, 8), quat: new THREE.Quaternion(), fov: 40, shift: new THREE.Vector2(), sway: 0.2 }
  const lastPos = new THREE.Vector3()
  const vel = new THREE.Vector3()
  let sSmooth = 0
  let chore = null // something to draw just before the next picture
  let override = null // the opening draws its own scene through this
  let slow = 0
  let checked = 0


  const lens = (fov, shift) => {
    camera.fov = fov
    camera.updateProjectionMatrix()
    // move the picture so the subject sits beside the words
    camera.projectionMatrix.elements[8] = -shift.x
    camera.projectionMatrix.elements[9] = -shift.y
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }

  // the shade stands behind whatever the camera looks at
  const shade = (at, strength) => {
    renderer.getDrawingBufferSize(holo.u.uRes.value)
    holo.back.visible = !holo.night && strength > 0.004
    holo.veil.visible = !holo.night && sSmooth > 40
    holo.veil.material.uniforms.uBar.value = 104 / size.h
    holo.u.uPool.value.set(at.x, at.y, size.compact ? 0.8 : 1.12, strength)
  }

  const frame = (t, dt) => {
    if (!running || lost || document.hidden) return
    const began = performance.now()
    dt = Math.min(dt, 0.1)
    f.dt = dt
    if (!calm) f.t += dt
    f.night = holo.night
    f.calm = calm
    holo.u.uTime.value = f.t
    if (dirty) measure()

    const P = f.pointer
    const k = 1 - Math.exp(-dt * 6)
    P.x += ((calm || !P.active ? 0 : P.tx) - P.x) * k
    P.y += ((calm || !P.active ? 0 : P.ty) - P.y) * k

    if (override) {
      override(f)
      return
    }
    chore?.()
    chore = null
    if (!placed.length) {
      byName.forEach((a) => (a.group.visible = false))
      reactor.group.visible = false
      dust.update(now.pos, vel.set(0, 0, 0), 0.6)
      camera.position.copy(now.pos)
      lens(40, now.shift.set(0, 0))
      renderer.render(scene, camera)
      return
    }

    if (!warming && (settled += dt) > 0.4) world.warm()

    // a jump (menu link with animations off, back button) is a cut, not a flight
    const y = window.scrollY
    if (snap || calm || Math.abs(y - sSmooth) > size.h * 3) sSmooth = y
    else sSmooth += (y - sSmooth) * (1 - Math.exp(-dt * 11))
    if (Math.abs(y - sSmooth) < 0.1) sSmooth = y // arrived: a hair above a place would count as still travelling
    const jump = snap
    snap = false

    let i = 0
    while (i < placed.length - 1 && sSmooth >= placed[i + 1].start) i++
    const here = placed[i]
    const next = placed[i + 1]
    const travelling = next && sSmooth > here.end
    const raw = travelling ? clamp01((sSmooth - here.end) / Math.max(1, next.start - here.end)) : 0
    const p = here.end > here.start ? clamp01((sSmooth - here.start) / (here.end - here.start)) : 0
    f.travel = raw

    frameOf(here, travelling ? 1 : p, A)
    poseOf(here, travelling ? 1 : p, RA)
    if (travelling) {
      frameOf(next, 0, B)
      poseOf(next, 0, RB)
      if (calm) {
        const s = raw < 0.5 ? A : B
        A.pos.copy(s.pos); A.quat.copy(s.quat); A.fov = s.fov; A.shift.copy(s.shift); A.shade = s.shade
        const q = raw < 0.5 ? RA : RB
        RA.pos.copy(q.pos); RA.quat.copy(q.quat); RA.scale = q.scale; RA.power = q.power; RA.show = q.show
      } else {
        const e = smooth(0, 1, raw)
        const reach = A.pos.distanceTo(B.pos) * 0.36
        c1.copy(A.pos).addScaledVector(fwd.set(0, 0, -1).applyQuaternion(A.quat), reach)
        c2.copy(B.pos).addScaledVector(fwd.set(0, 0, -1).applyQuaternion(B.quat), -reach)
        const n = 1 - e
        // Bézier: leaves along the old view, arrives along the new one
        v.copy(A.pos).multiplyScalar(n * n * n).addScaledVector(c1, 3 * n * n * e).addScaledVector(c2, 3 * n * e * e).addScaledVector(B.pos, e * e * e)
        const bend = (B.pos.x - A.pos.x) * 0.006 * Math.sin(Math.PI * e)
        A.quat.slerp(B.quat, e)
        A.quat.multiply(new THREE.Quaternion().setFromAxisAngle(fwd.set(0, 0, 1), -bend))
        A.pos.copy(v)
        A.fov += (B.fov - A.fov) * e + Math.sin(Math.PI * e) * 9
        A.shift.lerp(B.shift, e)
        A.sway += (B.sway - A.sway) * e
        A.shade += (B.shade - A.shade) * e
        // the reactor pulls ahead of the camera, turns once, and settles in its next place
        const lead = Math.sin(Math.PI * clamp01(e))
        fwd.set(0, 0, -1).applyQuaternion(A.quat)
        v.copy(A.pos).addScaledVector(fwd, 7.5)
        v.y += Math.sin(raw * 9) * 0.25 - 0.35
        RA.pos.lerp(RB.pos, smooth(0.35, 0.95, raw)).lerp(v, smooth(0.0, 0.55, lead) * (1 - smooth(0.78, 1, raw)))
        RA.quat.slerp(RB.quat, smooth(0.2, 0.95, raw))
        RA.quat.multiply(new THREE.Quaternion().setFromAxisAngle(up, smooth(0.05, 0.9, raw) * Math.PI * 2))
        RA.scale += (RB.scale - RA.scale) * e
        RA.scale = RA.scale * (1 - lead * 0.55) + 0.62 * lead * 0.55
        RA.power += (RB.power - RA.power) * e + lead * 0.5
        // from a page of words there is no free path: it waits until the words are gone
        if (here.act.quiet) RA.show = Math.max(RA.show * (1 - smooth(0, 0.3, raw)), RB.show * smooth(0.8, 1, raw))
        else RA.show = Math.max(RA.show * (1 - smooth(0, 0.4, raw)) + RB.show * smooth(0.5, 1, raw), smooth(0.08, 0.35, raw) * (1 - smooth(0.7, 0.95, raw)))
      }
    }

    placed.forEach((s) => {
      let vis = 0
      if (s === here) vis = travelling ? (calm ? 1 - smooth(0.35, 0.5, raw) : 1 - smooth(0.5, 0.92, raw)) : 1
      else if (travelling && s === next) vis = calm ? smooth(0.5, 0.65, raw) : smooth(here.act.quiet ? 0.6 : 0.12, here.act.quiet ? 0.95 : 0.7, raw)
      const a = s.act
      a.group.visible = vis > 0.002
      if (!a.group.visible && !a.awake) return
      a.awake = a.group.visible
      f.p = s === here ? (travelling ? 1 : p) : 0
      f.vis = vis
      f.inside = s === here && !travelling
      f.leave = s === here ? raw : 0
      f.enter = s === next && travelling ? raw : 1
      a.update?.(f)
    })
    byName.forEach((a) => {
      if (!placed.includes(a.place)) a.group.visible = false
    })

    // breathe with the pointer
    v.set(P.x * A.sway, P.y * A.sway * 0.6, 0).applyQuaternion(A.quat)
    A.pos.add(v)
    now.pos.copy(A.pos)
    now.quat.copy(A.quat)
    camera.position.copy(now.pos)
    camera.quaternion.copy(now.quat)
    lens(A.fov, A.shift)
    camera.updateMatrixWorld()
    shade(A.shift, A.shade)

    if (jump) lastPos.copy(now.pos)
    v.copy(now.pos).sub(lastPos).divideScalar(Math.max(dt, 0.004))
    if (v.length() > 400) v.setLength(400)
    vel.lerp(calm ? v.set(0, 0, 0) : v, 1 - Math.exp(-dt * 10))
    lastPos.copy(now.pos)
    f.speed = vel.length()
    dust.update(now.pos, vel, 1)

    const g = reactor.group
    g.visible = RA.show > 0.01
    if (g.visible) {
      g.position.copy(RA.pos)
      g.quaternion.copy(RA.quat)
      g.scale.setScalar(Math.max(0.0001, RA.scale * RA.show))
      reactor.update(f, { power: RA.power, assembly: 1, open: 0 })
    }
    renderer.render(scene, camera)

    // too slow for this graphics chip: draw a little less finely. Pictures that are late because the
    // page itself was busy don't count: drawing less finely would not make those any faster
    const mine = (performance.now() - began) / 1000
    checked += dt
    slow += dt > 0.024 && mine < dt * 0.6 ? (warmed ? 1 : 0.5) : dt < 0.0175 ? -0.5 : 0 // while the sets are being made ready, less so
    slow = Math.max(0, slow)
    if (checked > 2 && slow > 45 && density > 0.62) {
      density *= 0.82
      slow = 0
      checked = 0
      size.dpr = Math.max(0.75, maxDpr() * density)
      renderer.setPixelRatio(size.dpr)
      renderer.setSize(size.w, size.h, false)
      byName.forEach((a) => a.layout?.(size))
    }
  }

  // Finish each set's shaders and draw it once, very small, so that flying to it for the first time
  // costs nothing. It is drawn into a corner of the canvas just before the real picture covers it:
  // three.js makes other shaders for a hidden render target, and those would be no use here.
  let warming = null
  let warmed = false
  let settled = 0
  const warmUp = async () => {
    for (const a of stage) {
      if (lost || !running) return
      try {
        await renderer.compileAsync(a.group, camera, scene)
      } catch {
        /* they compile when first seen */
      }
      await new Promise((r) => {
        chore = () => {
          if (!a.awake) sketch(a)
          r()
        }
      })
      await new Promise((r) => setTimeout(r, 34)) // let the picture on screen breathe
    }
    warmed = true
    mark('warm')
  }
  const sketch = (a) => {
    const seen = stage.filter((o) => o.group.visible)
    const machine = reactor.group.visible
    const { dt, p, vis, inside, enter, leave } = f
    try {
      seen.forEach((o) => (o.group.visible = false))
      reactor.group.visible = false
      a.group.visible = true
      Object.assign(f, { dt: 0, p: 0, vis: 1, inside: true, enter: 1, leave: 0 })
      a.update?.(f)
      frameOf({ act: a }, 0, A)
      camera.position.copy(A.pos)
      camera.quaternion.copy(A.quat)
      lens(A.fov, A.shift)
      renderer.setViewport(0, 0, 96, 60)
      renderer.setScissor(0, 0, 96, 60)
      renderer.setScissorTest(true)
      renderer.render(scene, camera)
      f.vis = 0
      a.update?.(f)
    } catch {
      /* it will be ready when seen */
    }
    renderer.setScissorTest(false)
    renderer.setScissor(0, 0, size.w, size.h)
    renderer.setViewport(0, 0, size.w, size.h)
    a.group.visible = false
    Object.assign(f, { dt, p, vis, inside, enter, leave })
    seen.forEach((o) => (o.group.visible = true))
    reactor.group.visible = machine
  }

  const world = {
    core, reactor, dust, acts: byName, f,
    places(map) {
      elements = new Map(map)
      dirty = true
      snap = true
    },
    tell(name, type, data) {
      const act = byName.get(name)
      if (act?.message) act.message(type, data)
      else pending.set(`${name}/${type}`, data)
    },
    theme(next) {
      light(next)
      byName.forEach((a) => a.theme?.(next))
    },
    calm(next) {
      calm = next
      snap = true
    },
    frame,
    resize,
    /** Draw something else instead of the page's sets (the opening). null gives the canvas back. */
    override(fn) {
      override = fn
      if (!fn) snap = true
    },
    remeasure: () => (dirty = true),
    /** Make every set ready for its first appearance. Starts by itself once the page has settled. */
    warm: () => (warming ??= warmUp()),
    /** The opening's film, if one was asked for. */
    film,
    /** The opening is over, or never happened: the canvas belongs to the page. */
    page() {
      try {
        film?.dispose()
      } catch (e) {
        console.error(e)
      }
      world.film = film = null
      world.override(null)
    },
    /** Let go of the page. For a world whose graphics chip is gone. */
    stop() {
      running = false
      watcher.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', point)
      document.documentElement.removeEventListener('pointerleave', unpoint)
      canvas.removeEventListener('webglcontextlost', onLoss)
      worker?.terminate()
      renderer.dispose()
    },
    get placed() { return placed },
    get density() { return density },
  }
  world.theme(night)
  if (film) {
    world.override(() => {}) // nobody sees the page's sets behind the drawing
    const first = byName.get('hero')
    if (first && document.getElementById('home')) film.also(renderer.compileAsync(first.group, camera, scene))
  } else frame(0, 0.016)
  mark('first')
  if (!lost) return world
  world.stop()
  return null
}
