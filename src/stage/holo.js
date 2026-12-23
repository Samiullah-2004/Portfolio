// Shared look of everything made of light. In the dark, light adds up; by day the same drawings
// become dark steel-blue ink. Every act takes its materials from a `set`, so it can fade as one
// and follows the theme without doing anything.

import * as THREE from 'three'

export const TONES = {
  night: { ground: '#08090b', ink: '#e8f1f5', glow: '#7fe3ff', deep: '#1d9fd0', dim: '#4d6a78', brass: '#d9b06a', warm: '#ffd9a0' },
  day: { ground: '#e6e9ec', ink: '#14202b', glow: '#0b6c86', deep: '#0a4a63', dim: '#7d8c97', brass: '#8a6424', warm: '#a06a1c' },
}

export function createHolo(night) {
  const u = {
    uTime: { value: 0 },
    uNight: { value: night ? 1 : 0 },
    uGround: { value: new THREE.Color() },
    uInk: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color() },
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
    if (o.blend !== false) m.blending = isNight ? THREE.AdditiveBlending : THREE.NormalBlending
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
      add(m, { tone = 'glow', opacity = 1, day = 1, blend } = {}) {
        m.transparent = true
        m.depthWrite = false
        m.toneMapped = false
        m.userData.holo = { tone, opacity, day, blend, set }
        mats.push(m)
        paint(m)
        return m
      },
      /** thin lines */
      line: (o = {}) => set.add(new THREE.LineBasicMaterial(), { opacity: 0.6, ...o }),
      /** flat surfaces of light */
      flat: ({ side = THREE.DoubleSide, map = null, alphaMap = null, vertexColors = false, ...o } = {}) =>
        set.add(new THREE.MeshBasicMaterial({ side, map, alphaMap, vertexColors }), { opacity: 0.4, ...o }),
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

  theme(night)
  return { u, set: createSet, theme, glowMap, get night() { return isNight } }
}
