// Shared look of everything made of light. Every act takes its materials from a `set`, so it can fade
// as one and follows the theme without doing anything.
//
// By day it is the same machine with the lights on in the room. Things keep their dark metal and dark
// glass, and what glows ON them stays bright (uLight on uBlack). What is drawn on the bare air becomes
// deep blue ink (uGlow). Light needs something darker behind it, so a soft shade stands behind every
// set (the backdrop, below); whatever fades into the air must fade into that: `backdrop()`, not uGround.

import * as THREE from 'three'

export const TONES = {
  night: { ground: '#08090b', ink: '#e8f1f5', glow: '#7fe3ff', deep: '#1d9fd0', dim: '#4d6a78', brass: '#d9b06a', warm: '#ffd9a0', mid: '#7fe3ff' },
  day: { ground: '#ecf1f4', ink: '#14202b', glow: '#04688f', deep: '#07405c', dim: '#7d8c97', brass: '#8a6424', warm: '#a06a1c', mid: '#0f95c8' },
}
const LIGHT = '#7fe3ff'
const BLACK = { night: '#08090b', day: '#0a131a' }

/** For shaders that already have uGround and uNight: the colour of the air behind this pixel. */
export const BACKDROP = /* glsl */ `
  uniform vec2 uRes; uniform vec4 uPool; uniform vec3 uShade;
  vec3 backdrop() {
    vec2 q = (gl_FragCoord.xy / uRes * 2. - 1. - uPool.xy) * vec2(uRes.x / uRes.y, 1.) / uPool.z;
    return mix(uGround, uShade, exp(-dot(q, q)) * uPool.w * (1. - uNight));
  }`

export function createHolo(night) {
  const u = {
    uTime: { value: 0 },
    uNight: { value: night ? 1 : 0 },
    uGround: { value: new THREE.Color() },
    uInk: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color() },
    uLight: { value: new THREE.Color(LIGHT) }, // light on something dark, in both themes
    uBlack: { value: new THREE.Color() }, // dark glass, in both themes
    uRes: { value: new THREE.Vector2(1, 1) }, // the canvas in its own pixels
    uPool: { value: new THREE.Vector4(0, 0, 1, 0) }, // the shade: centre (-1..1), size in half windows, strength
    uShade: { value: new THREE.Color('#4a88a8') },
  }
  const sets = new Set()
  let isNight = night

  const glowMap = (() => {
    const n = 128
    const c = document.createElement('canvas')
    c.width = c.height = n
    const g = c.getContext('2d')
    const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
    // close to 1/r² without the hard edge a linear ramp leaves
    for (let i = 0; i <= 16; i++) {
      const x = i / 16
      r.addColorStop(x, `rgba(255,255,255,${(Math.pow(1 - x, 3.2)).toFixed(4)})`)
    }
    g.fillStyle = r
    g.fillRect(0, 0, n, n)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  })()

  const paint = (m) => {
    const o = m.userData.holo
    const tones = TONES[isNight ? 'night' : 'day']
    m.color?.set(tones[o.tone] ?? o.tone)
    if (o.blend !== false) m.blending = isNight || o.shine ? THREE.AdditiveBlending : THREE.NormalBlending
    if (o.shine && !isNight) m.color.set('#8fdcff')
    m.opacity = o.opacity * (isNight ? 1 : o.day) * o.set.level * (m.userData.level ?? 1)
    m.visible = m.opacity > 0.003
  }

  const theme = (next) => {
    isNight = next
    const t = TONES[next ? 'night' : 'day']
    u.uNight.value = next ? 1 : 0
    u.uGround.value.set(t.ground)
    u.uInk.value.set(t.ink)
    u.uGlow.value.set(t.glow)
    u.uDeep.value.set(t.deep)
    u.uBlack.value.set(BLACK[next ? 'night' : 'day'])
    sets.forEach((s) => s.repaint())
  }

  /** A family of materials that fades together. */
  const createSet = () => {
    const mats = []
    const set = {
      level: 0,
      /** uniform { value } equal to the set's level, for your own shaders */
      uLevel: { value: 0 },
      repaint: () => mats.forEach(paint),
      fade(level) {
        if (Math.abs(level - set.level) < 0.002 && level !== 0 && level !== 1) return
        if (level === set.level) return
        set.level = level
        set.uLevel.value = level
        set.repaint()
      },
      add(m, { tone = 'glow', opacity = 1, day = 1, blend, shine } = {}) {
        m.transparent = true
        m.depthWrite = false
        m.toneMapped = false
        m.userData.holo = { tone, opacity, day, blend, shine, set }
        mats.push(m)
        paint(m)
        return m
      },
      /** thin lines */
      line: (o = {}) => set.add(new THREE.LineBasicMaterial(), { opacity: 0.6, ...o }),
      /** flat surfaces of light */
      flat: ({ side = THREE.DoubleSide, map = null, alphaMap = null, vertexColors = false, ...o } = {}) =>
        set.add(new THREE.MeshBasicMaterial({ side, map, alphaMap, vertexColors, forceSinglePass: true /* flat: both sides in one go look the same */ }), { opacity: 0.4, ...o }),
      points: ({ size = 0.05, map = glowMap, ...o } = {}) => set.add(new THREE.PointsMaterial({ size, map, sizeAttenuation: true }), o),
      /** a soft ball of light that always faces the camera */
      glow: ({ size = 1, ...o } = {}) => {
        const s = new THREE.Sprite(set.add(new THREE.SpriteMaterial({ map: glowMap }), { opacity: 0.8, day: 0.35, ...o }))
        s.scale.setScalar(size)
        return s
      },
      /** change one material's own strength (0..1), on top of the set's */
      level_: (m, v) => {
        m.userData.level = v
        paint(m)
      },
      dispose() {
        mats.forEach((m) => m.dispose())
        sets.delete(set)
      },
    }
    sets.add(set)
    return set
  }

  // the shade behind the sets, by day
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: /* glsl */ `
        uniform vec3 uGround; uniform float uNight; ${BACKDROP}
        void main() {
          gl_FragColor = vec4(backdrop(), 1.);
          #include <colorspace_fragment>
          // a grain finer than one step of colour, or a wide soft gradient shows rings
          gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 200.;
        }`,
    })
  )
  back.frustumCulled = false
  back.renderOrder = -1000
  back.visible = false // until there is a place to shade (world.js)
  // and in front of them, along the top: the menu bar has to stay readable above dark metal
  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { ...u, uBar: { value: 0.1 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'uniform float uBar; varying float vY; void main() { vY = uv.y; gl_Position = vec4(position.x, 1. - (1. - uv.y) * 2. * uBar, 0., 1.); }',
      fragmentShader: /* glsl */ `
        uniform vec3 uGround; uniform float uNight; varying float vY; ${BACKDROP}
        void main() {
          gl_FragColor = vec4(mix(backdrop(), uGround, .45), smoothstep(0., .62, vY) * .94);
          #include <colorspace_fragment>
        }`,
    })
  )
  veil.frustumCulled = false
  veil.renderOrder = 1000
  veil.visible = false

  theme(night)
  return { u, back, veil, set: createSet, theme, glowMap, get night() { return isNight } }
}
