// The Earth, drawn with the land itself: thousands of small plates of light, day and night where
// they are right now. It turns until Lahore faces the visitor. Then the same plates leave the
// globe and become four rings (what I build), a graduate's cap, a merged branch and a seal.

import * as THREE from 'three'
import { GAP as gap, cutGlobe, direction, sunNow } from '../aboutShapes.js'

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t
const RAD = Math.PI / 180
const R = 2
const LAHORE = [31.55, 74.35]
// what each stop on the page shows: the globe, a ring for each of four strengths, then the rest
const FORM = [0, 1, 1, 1, 1, 2, 3, 4]

const word = (text, size = 96) => {
  const c = document.createElement('canvas')
  const g = c.getContext('2d')
  const font = `italic 500 ${size}px Playfair, Georgia, serif`
  g.font = font
  c.width = Math.ceil(g.measureText(text).width + size * 0.5)
  c.height = Math.ceil(size * 1.4)
  g.font = font
  g.fillStyle = '#fff'
  g.textBaseline = 'middle'
  g.fillText(text, size * 0.2, c.height * 0.52)
  return c
}

export default function about(core) {
  const { holo, camera } = core
  const group = new THREE.Group()
  const set = holo.set()
  const base = {
    uTime: holo.u.uTime, uNight: holo.u.uNight, uGround: holo.u.uGround, uGlow: holo.u.uGlow, uDeep: holo.u.uDeep, uInk: holo.u.uInk, uLight: holo.u.uLight, uBlack: holo.u.uBlack,
    uLevel: set.uLevel,
    uSun: { value: new THREE.Vector3(0, 0, 1) }, // in the world's frame
    uGlobe: { value: 1 }, // how much of the globe is there
  }
  const light = (o, look) => set.add(new THREE.ShaderMaterial({ ...o, uniforms: { ...base, ...o.uniforms } }), look)
  const plain = (m) => {
    m.userData.holo.blend = false
    m.blending = THREE.NormalBlending
    return m
  }

  // ── the plates ─────────────────────────────────────────────────────────
  const { home, shapes } = core.baked?.globe ?? cutGlobe()
  const count = home.length / 4
  const plate = new THREE.InstancedBufferGeometry()
  const hex = new THREE.CircleGeometry(1, 6)
  plate.setAttribute('position', hex.attributes.position)
  plate.setIndex(hex.index)
  const put = (name, data, n) => plate.setAttribute(name, new THREE.InstancedBufferAttribute(data, n))
  put('aGlobe', home, 4)
  const parts = new Float32Array(count * 4)
  shapes.forEach((o, s) => {
    put(`aP${s + 1}`, o.pos, 3)
    put(`aN${s + 1}`, o.nor, 3)
    for (let i = 0; i < count; i++) parts[i * 4 + s] = o.part[i]
  })
  put('aPart', parts, 4)
  put('aSeed', Float32Array.from({ length: count }, (_, i) => (Math.sin(i * 91.7) * 43758.5453) % 1).map(Math.abs), 1)
  plate.instanceCount = count

  const P = {
    uFrom: { value: 0 }, uTo: { value: 0 }, uMix: { value: 1 },
    uSpin: { value: new THREE.Matrix3() }, uTurn: { value: new THREE.Matrix3() },
    uLit: { value: new THREE.Vector4(1, 1, 1, 1) },
    uSize: { value: gap * R * 0.4 },
  }
  const plates = new THREE.Mesh(
    plate,
    light({
      side: THREE.DoubleSide,
      uniforms: P,
      vertexShader: /* glsl */ `
        attribute vec4 aGlobe; attribute vec3 aP1, aN1, aP2, aN2, aP3, aN3, aP4, aN4; attribute vec4 aPart; attribute float aSeed;
        uniform float uFrom, uTo, uMix, uSize, uTime, uNight; uniform mat3 uSpin, uTurn; uniform vec4 uLit; uniform vec3 uSun, uGlow, uDeep, uInk, uLight; uniform float uGlobe;
        varying vec4 vC;
        // place, direction and brightness of this plate in one of the arrangements
        void form(float k, out vec3 p, out vec3 n, out float b, out float s) {
          s = 1.; b = 1.;
          if (k < .5) {
            n = uSpin * aGlobe.xyz; p = n * ${R.toFixed(1)};
            float day = smoothstep(-.12, .32, dot(n, uSun));
            b = mix(.33, .68, day) * (.86 + .28 * aSeed) + aGlobe.w * mix(.22, .5, day); s = mix(.8, .98, day) + aGlobe.w * .16;
          } else {
            float e = 1.;
            if (k < 1.5) { p = aP1; n = aN1; e = aPart.x < .5 ? uLit.x : aPart.x < 1.5 ? uLit.y : aPart.x < 2.5 ? uLit.z : uLit.w; s = .72 + .4 * e; }
            else if (k < 2.5) { p = aP2; n = aN2; s = .98; }
            else if (k < 3.5) { p = aP3; n = aN3; e = aPart.z > .5 ? 1. : .5; s = .74; }
            else { p = aP4; n = aN4; e = aPart.w > .5 && aPart.w < 1.5 ? 1.25 : .8; s = .84; }
            p = uTurn * p; n = uTurn * n;
            b = (.3 + .85 * max(dot(n, vec3(.36, .48, .8)), 0.)) * e;
          }
        }
        void main() {
          vec3 p, n; float b, s;
          form(uTo, p, n, b, s);
          float t = 1.;
          if (uMix < 1.) {
            vec3 p0, n0; float b0, s0;
            form(uFrom, p0, n0, b0, s0);
            float late = aSeed * .3 + (.5 + .5 * aGlobe.y) * .28;
            t = smoothstep(late, late + .42, uMix);
            float mid = sin(3.14159 * t);
            // on the way they rise off, drift round the axis and come down
            float w = mid * (.35 + aSeed * .9);
            vec3 q = mix(p0, p, t);
            q *= 1. + mid * (.12 + .3 * aSeed);
            q.xz = mat2(cos(w), -sin(w), sin(w), cos(w)) * q.xz;
            p = q; n = normalize(mix(n0, n, t) + vec3(0., .001, 0.)); b = mix(b0, b, t) + mid * .25; s = mix(s0, s, t) * (1. - mid * .3);
          }
          vec4 c = modelViewMatrix * vec4(p, 1.);
          vec3 nv = normalize(mat3(modelViewMatrix) * n);
          float to = dot(nv, normalize(-c.xyz));
          float front = smoothstep(-.12, .16, to);
          vec3 a = normalize(cross(abs(n.y) > .98 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), n)), o = cross(n, a);
          // on the dark globe the land is light in both themes; the shapes in the bare air are ink by day
          float shine = max(uNight, smoothstep(.3, .8, uGlobe));
          vec3 v = p + (a * position.x + o * position.y) * uSize * s * mix(1.2, 1., shine);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(v, 1.);
          float l = clamp(b, 0., 1.4);
          vec3 tone = mix(mix(vec3(.012, .347, .631), uLight, smoothstep(.2, .85, l)), vec3(.86, .97, 1.), smoothstep(.85, 1.35, l) * .8);
          vC.rgb = mix(mix(uInk, mix(uDeep, uGlow, .45), smoothstep(.45, 1.35, l)), tone, shine);
          vC.a = mix(.10, 1., front) * mix(1., .14 + .86 * min(l, 1.), shine);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uLevel; varying vec4 vC;
        void main() { gl_FragColor = vec4(vC.rgb, vC.a * uLevel);
          #include <colorspace_fragment>
        }`,
    })
  )
  plates.frustumCulled = false
  plates.renderOrder = 4
  group.add(plates)

  // ── the globe's body, air and grid ─────────────────────────────────────
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(R * 0.985, 64, 40),
    plain(
      light({
        vertexShader: `varying vec3 vN, vV; void main() { vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uLight, uBlack, uSun; uniform float uLevel, uGlobe; varying vec3 vN, vV;
          void main() {
            vec3 n = normalize(vN);
            float day = smoothstep(-.15, .7, dot(n, uSun)), rim = pow(1. - max(dot(n, normalize(vV)), 0.), 3.2);
            vec3 dark = uBlack + uLight * (.004 + .026 * day + rim * (.10 + .34 * day));
            gl_FragColor = vec4(dark, .96 * uGlobe * uLevel);
            #include <colorspace_fragment>
          }`,
      })
    )
  )
  body.renderOrder = 2
  const airGeo = new THREE.PlaneGeometry(R * 4, R * 4)
  const air = new THREE.Mesh(
    airGeo,
    light({
      uniforms: { uEdge: { value: R }, uSunView: { value: new THREE.Vector3() } },
      vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uGlow, uLight, uSunView; uniform float uLevel, uNight, uGlobe, uEdge; varying vec2 vP;
        void main() {
          float r = length(vP) / uEdge, out_ = r - 1.;
          float a = out_ > 0. ? exp(-out_ * 13.) * .62 + exp(-out_ * 3.6) * .12 : exp(out_ * 34.) * .62;
          a *= smoothstep(1.9, 1.3, r);
          float side = dot(vP / max(length(vP), .001), uSunView.xy) * .75 + uSunView.z * .45;
          a *= .16 + .95 * smoothstep(-.55, .75, side);
          gl_FragColor = vec4(mix(mix(vec3(.0, .42, .78), uLight, clamp(a * 1.6, 0., 1.)), uGlow, uNight), min(1., a * mix(1.5, 1., uNight)) * uGlobe * uLevel);
          #include <colorspace_fragment>
        }`,
    })
  )
  air.renderOrder = 1
  const grid = (() => {
    const p = []
    const line = (fn, n) => {
      for (let i = 0; i < n; i++) p.push(...fn(i / n), ...fn((i + 1) / n))
    }
    for (let lon = 0; lon < 360; lon += 30) line((t) => direction(-75 + t * 150, lon), 40)
    for (let lat = -60; lat <= 60; lat += 30) line((t) => direction(lat, t * 360), 96)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    return new THREE.LineSegments(
      g,
      light({
        uniforms: { uSpin: P.uSpin },
        vertexShader: `uniform mat3 uSpin; varying float vF; void main() { vec3 n = uSpin * position; vec4 c = modelViewMatrix * vec4(n * ${(R * 0.995).toFixed(3)}, 1.); vF = smoothstep(-.1, .4, dot(normalize(mat3(modelViewMatrix) * n), normalize(-c.xyz))); gl_Position = projectionMatrix * c; }`,
        fragmentShader: /* glsl */ `uniform vec3 uLight; uniform float uLevel, uGlobe; varying float vF; void main() { gl_FragColor = vec4(uLight, mix(.02, .13, vF) * uGlobe * uLevel);
          #include <colorspace_fragment>
        }`,
      })
    )
  })()
  grid.renderOrder = 3
  group.add(air, body, grid)

  // ── Lahore ─────────────────────────────────────────────────────────────
  const spot = new THREE.Vector3(...direction(...LAHORE))
  const beaconMat = light({
    uniforms: { uOn: { value: 0 }, uBeat: { value: 0 } },
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight; uniform float uLevel, uOn, uBeat; varying vec2 vP;
      void main() {
        float r = length(vP), f = fwidth(r), a = 0.;
        for (int i = 0; i < 3; i++) {
          float t = fract(uBeat + float(i) / 3.);
          a += (1. - smoothstep(.006, .006 + f * 1.6, abs(r - .1 - t * .85))) * pow(1. - t, 1.6);
        }
        a += (1. - smoothstep(.075, .075 + f * 1.5, r)) + exp(-r * r * 40.) * .5;
        gl_FragColor = vec4(mix(uLight, vec3(1.), .6), min(a, 1.) * uOn * uLevel);
        #include <colorspace_fragment>
      }`,
  })
  const beacon = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), beaconMat)
  beacon.renderOrder = 6
  const mast = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), set.line({ opacity: 0.9, tone: 'mid' }))
  mast.renderOrder = 6
  mast.frustumCulled = false
  const label = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), set.flat({ tone: 'ink', opacity: 1, blend: false }))
  label.material.blending = THREE.NormalBlending
  label.renderOrder = 7
  label.visible = false
  group.add(beacon, mast, label)
  const LABEL = 0.35

  // ── the reactor's path round the globe, and its beam once it projects from below ─────────────
  const TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0, 1.02))
  const ORBIT = 2.95
  const track = (() => {
    const n = 220
    const p = new Float32Array((n + 1) * 3)
    const a = new Float32Array(n + 1)
    for (let i = 0; i <= n; i++) {
      const w = (i / n) * Math.PI * 2
      p.set([Math.cos(w) * ORBIT, 0, Math.sin(w) * ORBIT], i * 3)
      a[i] = i / n
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aT', new THREE.BufferAttribute(a, 1))
    const l = new THREE.Line(
      g,
      light({
        uniforms: { uAt: { value: 0 } },
        vertexShader: `attribute float aT; varying float vT, vZ; void main() { vT = aT; vec4 c = modelViewMatrix * vec4(position, 1.); vZ = c.z - modelViewMatrix[3].z; gl_Position = projectionMatrix * c; }`,
        fragmentShader: /* glsl */ `uniform vec3 uGlow; uniform float uLevel, uGlobe, uAt; varying float vT, vZ; void main() {
          float behind = fract(uAt - vT);
          gl_FragColor = vec4(uGlow, (.1 + .75 * exp(-behind * 7.)) * smoothstep(-3.2, 1., vZ) * uGlobe * uLevel);
          #include <colorspace_fragment>
        }`,
      })
    )
    l.quaternion.copy(TILT)
    l.renderOrder = 5
    return l
  })()
  const beamGeo = new THREE.CylinderGeometry(1.75, 0.3, 1.9, 48, 1, true)
  beamGeo.translate(0, 0.95, 0)
  const beam = new THREE.Mesh(
    beamGeo,
    light({
      side: THREE.DoubleSide,
      vertexShader: `varying float vY, vF; void main() { vY = uv.y; vec4 c = modelViewMatrix * vec4(position, 1.); vF = abs(dot(normalize(normalMatrix * normal), normalize(-c.xyz))); gl_Position = projectionMatrix * c; }`,
      fragmentShader: /* glsl */ `uniform vec3 uGlow; uniform float uLevel, uGlobe, uNight; varying float vY, vF; void main() {
        gl_FragColor = vec4(mix(mix(vec3(.0, .36, .72), vec3(.85, .97, 1.), pow(1. - vY, 3.)), uGlow, uNight), mix(2.4, 1., uNight) * pow(vF, 1.8) * pow(1. - vY, 1.7) * .3 * (1. - uGlobe) * uLevel);
        #include <colorspace_fragment>
      }`,
    })
  )
  beam.renderOrder = 1
  group.add(track, beam)

  // ── size ───────────────────────────────────────────────────────────────
  const L = { orb: 1, tag: 1.72, far: 9, sx: 0.42, sy: 0, low: -2.35 }
  const layout = (s) => {
    const half = Math.tan(20 * RAD)
    if (s.compact) {
      L.far = Math.max(4.6 / (2 * half * 0.44), 2.45 / (half * s.aspect))
      L.sx = 0
      L.tag = 1.34
      L.orb = 0.84
      L.sy = 0.5
    } else {
      L.far = Math.max(8.7, 2.5 / (half * s.aspect * 0.58))
      L.sx = 0.42
      L.tag = 1.5
      L.orb = 1
      L.sy = 0.02
    }
    P.uSize.value = gap * R * 0.4 * (s.h * s.dpr < 800 && !s.compact ? 1.12 : 1)
  }

  // ── scrolling ──────────────────────────────────────────────────────────
  let stops = null
  const beatOf = (p) => {
    const at = api.place
    if (!stops?.length || !at) return p * (FORM.length - 1)
    const y = at.start + (at.end - at.start) * p
    if (y <= stops[0]) return 0
    for (let i = 1; i < stops.length; i++) if (y < stops[i]) return i - 1 + (y - stops[i - 1]) / Math.max(1, stops[i] - stops[i - 1])
    return stops.length - 1
  }

  const m4 = new THREE.Matrix4()
  const m4b = new THREE.Matrix4()
  const sunMap = new THREE.Vector3()
  const v = new THREE.Vector3()
  const at = new THREE.Vector3()
  const tip = new THREE.Vector3()
  const Z = new THREE.Vector3(0, 0, 1)
  const q = new THREE.Quaternion()
  let sunAge = 99
  let away = 0 // 0 = globe with the reactor in orbit, 1 = the reactor projects from below
  let turned = 0
  let pulse = 0
  const lit = [1, 1, 1, 1]

  const api = {
    group,
    layout,
    init: async () => {
      try {
        await document.fonts.load('italic 500 64px Playfair', 'Lahore')
      } catch {
        /* the fallback serif is fine */
      }
      const c = word('Lahore')
      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 4
      label.material.map = t
      label.material.needsUpdate = true
      label.scale.set((LABEL * c.width) / c.height, LABEL, 1)
      label.userData.ready = true
    },
    message(type, data) {
      if (type === 'stops') stops = data
    },
    camera(p, out) {
      const e = smooth(0.25, 0.9, beatOf(p))
      out.pos.set(mix(0.5, 0, e), mix(0.35, 0.5, e), L.far * mix(1, 1.1, e))
      out.look.set(0, mix(0, -0.28, e), 0)
      out.shift.set(L.sx, L.sy)
      out.sway = 0.45
    },
    reactor(p, out, f) {
      const w = 0.9 + (f.calm ? 0 : f.t * 0.16) + p * 2
      track.material.uniforms.uAt.value = (w / (Math.PI * 2)) % 1
      v.set(Math.cos(w) * ORBIT, 0, Math.sin(w) * ORBIT).multiplyScalar(L.orb).applyQuaternion(TILT)
      track.scale.setScalar(L.orb)
      out.pos.copy(v)
      at.set(0, L.low, 0.35)
      if (!f.calm) at.y += Math.sin(f.t * 0.8) * 0.03
      out.pos.lerp(at, away)
      out.pos.z += Math.sin(away * Math.PI) * 1.4
      out.rot.set(mix(0.06, -0.98, away), mix(Math.sin(w) * -0.35, 0, away), 0)
      out.scale = mix(0.27, 0.42, away)
      out.power = 1.05
    },
    update(f) {
      const dt = f.dt
      const ease = (r) => (f.calm ? 1 : 1 - Math.exp(-dt * r))
      set.fade(f.vis)
      const beat = beatOf(f.p)
      const step = Math.max(0, Math.min(FORM.length - 1, Math.round(beat)))
      const want = FORM[step]

      // from one arrangement to the next, always finishing what was begun
      if (P.uTo.value !== want && P.uMix.value >= 1) {
        P.uFrom.value = P.uTo.value
        P.uTo.value = want
        P.uMix.value = 0
      }
      if (P.uMix.value < 1) P.uMix.value = f.calm ? 1 : Math.min(1, P.uMix.value + dt * (P.uTo.value === want ? 0.52 : 1.6))
      const m = smooth(0.05, 0.75, P.uMix.value)
      const isGlobe = P.uTo.value === 0 ? m : P.uFrom.value === 0 ? 1 - smooth(0, 0.4, P.uMix.value) : 0
      base.uGlobe.value = isGlobe
      away += ((want === 0 ? 0 : 1) - away) * ease(1.9)
      if (away < 0.001) away = 0

      // turning: the flight in ends with Lahore in front; afterwards it only breathes
      const arrive = f.calm ? 1 : smooth(0, 1, f.vis)
      turned += (arrive - turned) * ease(1.5)
      const drift = f.calm ? 0 : Math.sin(f.t * 0.13) * 0.07
      const lon = -LAHORE[1] * RAD - (1 - turned) * 2.6 + drift + f.pointer.x * 0.22 - Math.max(0, beat) * 0.25
      m4.makeRotationX(0.36 - f.pointer.y * 0.1).multiply(m4b.makeRotationY(lon))
      P.uSpin.value.setFromMatrix4(m4)
      sunAge += dt
      if (sunAge > 30) {
        sunAge = 0
        sunMap.set(...sunNow())
      }
      base.uSun.value.copy(sunMap).applyMatrix3(P.uSpin.value)
      // the others sway, so their depth shows and they never turn edge-on
      m4.makeRotationX((want === 2 ? 0.42 : want === 1 ? 0.1 : 0.06) - f.pointer.y * 0.14).multiply(m4b.makeRotationY((want === 1 ? (f.calm ? 0 : f.t * 0.1) : (f.calm ? -0.3 : Math.sin(f.t * 0.34) * 0.42 - 0.12)) + f.pointer.x * 0.3))
      P.uTurn.value.setFromMatrix4(m4)
      for (let i = 0; i < 4; i++) lit[i] += ((want !== 1 ? 0.8 : step === i + 1 ? 1.25 : 0.42) - lit[i]) * ease(4)
      P.uLit.value.set(lit[0], lit[1], lit[2], lit[3])

      const g = isGlobe > 0.004 && f.vis > 0.004
      body.visible = air.visible = grid.visible = track.visible = g
      beam.visible = isGlobe < 0.996
      beam.position.set(0, L.low + 0.06, 0.28)
      if (g) {
        air.quaternion.copy(camera.quaternion)
        const d = L.far
        air.material.uniforms.uEdge.value = R / Math.sqrt(1 - (R * R) / (d * d))
        air.material.uniforms.uSunView.value.copy(base.uSun.value)
        at.copy(spot).applyMatrix3(P.uSpin.value)
        const face = smooth(0.35, 0.8, at.z) * smooth(0.75, 1, isGlobe) * smooth(0.75, 1, f.vis)
        beacon.visible = mast.visible = label.visible = face > 0.01
        if (!f.calm) pulse = (pulse + dt * 0.26) % 1
        beaconMat.uniforms.uBeat.value = f.calm ? 0.18 : pulse
        beaconMat.uniforms.uOn.value = face
        beacon.quaternion.setFromUnitVectors(Z, at)
        beacon.position.copy(at).multiplyScalar(R * 1.012)
        // a mast from the city, and its name at the end
        const a = mast.geometry.attributes.position
        tip.copy(at).multiplyScalar(R * 1.02)
        a.setXYZ(0, tip.x, tip.y, tip.z)
        tip.set(at.x * R + L.tag * 0.66, at.y * R + L.tag, at.z * R - 0.2)
        a.setXYZ(1, mix(at.x * R, tip.x, face), mix(at.y * R, tip.y, face), mix(at.z * R, tip.z, face))
        a.setXYZ(2, tip.x + 0.2 * face, tip.y, tip.z)
        a.needsUpdate = true
        set.level_(mast.material, face)
        label.position.set(tip.x + 0.26 + label.scale.x / 2, tip.y + 0.01, tip.z)
        label.quaternion.copy(q.copy(camera.quaternion))
        set.level_(label.material, label.userData.ready ? face : 0)
      } else beacon.visible = mast.visible = label.visible = false
    },
    theme() {},
  }
  layout(core.size)
  return api
}
