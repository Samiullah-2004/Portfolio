// What stands around the theatre's screen: the ring on the floor (one arc for every step, the
// current one lit) and the small panes with more screenshots.

import * as THREE from 'three'

/** Flat rings around the projector. `count` arcs = the number of steps. */
export function createFloor({ holo, set, count }) {
  const pos = [], ang = [], step = [], spin = [], strength = [], index = []
  // a piece of ring from angle a to b between two radii, cut in enough parts to look round
  const arc = (r1, r2, a, b, o) => {
    const parts = Math.max(1, Math.ceil((b - a) / 0.09))
    const i = pos.length / 2
    for (let k = 0; k <= parts; k++) {
      const t = a + ((b - a) * k) / parts
      for (const r of [r1, r2]) {
        pos.push(r, 0)
        ang.push(t)
        step.push(o.step ?? -9)
        spin.push(o.spin ?? 0)
        strength.push(o.s)
      }
    }
    for (let k = 0; k < parts; k++) {
      const j = i + k * 2
      index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
    }
  }
  const T = Math.PI * 2
  arc(0.98, 0.992, 0, T, { s: 0.5 })
  for (let i = 0; i < 3; i++) arc(1.06, 1.1, (i * T) / 3, (i * T) / 3 + 0.9, { s: 0.55, spin: 0.22 })
  // the first step lies on the left, the last on the right, along the near side of the ring
  const from = Math.PI * 0.97
  const each = (Math.PI * 0.94) / count
  for (let i = 0; i < count; i++) arc(1.42, 1.56, from - (i + 1) * each + 0.03, from - i * each - 0.03, { s: 0.3, step: i })
  arc(1.42, 1.43, Math.PI + 0.12, T - 0.12, { s: 0.3 })
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * T
    const long = i % 10 === 0
    arc(1.78, long ? 1.96 : 1.85, a - 0.004, a + 0.004, { s: long ? 0.75 : 0.36, spin: -0.05 })
  }
  arc(2.5, 2.508, 0, T, { s: 0.28 })
  for (let i = 0; i < 4; i++) arc(2.46, 2.56, (i * T) / 4 + 0.5, (i * T) / 4 + 0.8, { s: 0.4, spin: 0.08 })

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos.flatMap((v, i) => (i % 2 ? [0, 0] : [v])), 3))
  geo.setAttribute('aAng', new THREE.Float32BufferAttribute(ang, 1))
  geo.setAttribute('aStep', new THREE.Float32BufferAttribute(step, 1))
  geo.setAttribute('aSpin', new THREE.Float32BufferAttribute(spin, 1))
  geo.setAttribute('aS', new THREE.Float32BufferAttribute(strength, 1))
  geo.setIndex(index)
  const uniforms = { ...holo.u, uLevel: set.uLevel, uStep: { value: 0 }, uGrow: { value: 1 } }
  const mat = set.add(
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute float aAng, aStep, aSpin, aS; uniform float uTime, uStep, uGrow; varying float vA;
        void main() {
          float on = max(0., 1. - abs(aStep - uStep));
          float r = position.x * uGrow;
          float a = aAng + uTime * aSpin;
          vA = aS + on * 1.2;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(a) * r, on * .05, sin(a) * r, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uGlow; uniform float uLevel, uNight; varying float vA;
        void main() {
          gl_FragColor = vec4(uGlow * (1. + max(0., vA - .9) * .8), min(1., vA * mix(1.5, 1., uNight)) * uLevel * mix(.95, .8, uNight));
          #include <colorspace_fragment>
        }`,
    })
  )
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  return { mesh, uniforms }
}

/** One small floating picture. `show(texture | null)` changes it; `update` runs the change. */
export function createPane({ holo, set, none }) {
  const u = {
    ...holo.u,
    uLevel: set.uLevel,
    uMap: { value: none },
    uShow: { value: 0 },
    uSize: { value: new THREE.Vector2(1.6, 0.9) },
    uDim: { value: 0.2 },
  }
  const mat = set.add(
    new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: /* glsl */ `
        uniform vec2 uSize; varying vec2 vUv, vP;
        void main() {
          vUv = uv; vP = position.xy * uSize;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0., 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec2 uSize; uniform vec3 uLight, uBlack; uniform float uShow, uLevel, uDim;
        varying vec2 vUv, vP;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5453); }
        void main() {
          vec2 e = uSize * .5 - abs(vP);
          float d = min(min(e.x, e.y), (e.x + e.y - .11) * .7071); // corners cut like the plates of the page
          float w = fwidth(d);
          float inside = smoothstep(-w, w, d);
          // blocks of the picture arrive one after another, bottom first
          vec2 g = floor(vUv * vec2(16., 9.));
          float at = (g.y / 9.) * .55 + h(g) * .4;
          float seen = smoothstep(at, at + .05, uShow * 1.45);
          float fresh = seen * (1. - smoothstep(at + .05, at + .45, uShow * 1.45));
          vec3 c = mix(texture2D(uMap, vUv).rgb, uBlack, uDim);
          c = mix(c, uLight, fresh * .7);
          float line = smoothstep(.022 + w, .012, d);
          c = mix(c, uLight, line * .75);
          float a = inside * max(seen * .96, line * smoothstep(0., .25, uShow));
          if (a < .004) discard;
          gl_FragColor = vec4(c, a * uLevel);
          #include <colorspace_fragment>
        }`,
    }),
    { blend: false }
  )
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat)
  mesh.frustumCulled = false
  mesh.visible = false
  let want = null
  let has = null
  return {
    mesh,
    u,
    show(t) {
      want = t
    },
    update(dt, calm, width) {
      const s = u.uShow
      if (want !== has) {
        s.value = calm ? 0 : Math.max(0, s.value - dt * 3)
        if (s.value === 0) {
          has = want
          if (has) {
            u.uMap.value = has // userData.aspect = its shape
            u.uSize.value.set(width, width / has.userData.aspect)
          }
        }
      } else if (has) s.value = calm ? 1 : Math.min(1, s.value + dt * 0.95)
      mesh.visible = s.value > 0.001 && !!has
    },
  }
}
