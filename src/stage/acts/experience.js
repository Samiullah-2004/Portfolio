// A dark hall with three bays, one for each place I worked. A bay wakes when the camera reaches
// it: light runs up its gates, the ring in the floor comes on, and the real screens of that job
// fan out in the air under the reactor, which hangs there as the lamp.

import * as THREE from 'three'
import { experiences } from '../../data/experience.js'
import { BAY, bayMetal, bayStrips } from '../experienceBay.js'
import { BACKDROP } from '../holo.js'
import { geometry } from '../raw.js'

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mix = (a, b, t) => a + (b - a) * t

const N = 3
const TURN = -0.56 // the bays look back at the visitor
const STEP = 13
const SIDE = 4.9
const REACH = 11.2 // from a bay to the camera that looks at it
const rnd = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}

export default function experience(core) {
  const { holo, picture } = core
  const group = new THREE.Group()
  const set = holo.set()
  const U = {
    uTime: holo.u.uTime,
    uNight: holo.u.uNight,
    uGround: holo.u.uGround,
    uGlow: holo.u.uGlow,
    uInk: holo.u.uInk,
    uLight: holo.u.uLight,
    uBlack: holo.u.uBlack,
    uRes: holo.u.uRes,
    uPool: holo.u.uPool,
    uShade: holo.u.uShade,
    uLevel: set.uLevel,
    uWake: { value: new THREE.Vector3() },
    uTall: { value: 1 },
  }
  const glass = (o) => set.add(new THREE.ShaderMaterial({ side: THREE.DoubleSide, ...o, uniforms: { ...U, ...o.uniforms } }))

  // ── the bays ───────────────────────────────────────────────────────────
  const bays = Array.from({ length: N }, (_, k) => ({ pos: new THREE.Vector3(SIDE, 0, -k * STEP), quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), TURN) }))
  const face = new THREE.Vector3(Math.sin(TURN), 0, Math.cos(TURN))
  const right = new THREE.Vector3(Math.cos(TURN), 0, -Math.sin(TURN))
  const one = new THREE.Vector3(1, 1, 1)
  const m4 = new THREE.Matrix4()
  const three = (geo, mat, order) => {
    geo.setAttribute('aBay', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2]), 1))
    const real = new THREE.InstancedMesh(geo, mat, N)
    bays.forEach((b, i) => real.setMatrixAt(i, m4.compose(b.pos, b.quat, one)))
    real.frustumCulled = false
    real.renderOrder = order
    return real
  }
  // everything is drawn a second time upside down: that is the reflection in the polished floor
  const upright = new THREE.Group()
  const mirror = new THREE.Group()
  mirror.scale.y = -1
  const shell = new THREE.Group()
  const shellMirror = new THREE.Group()
  upright.add(shell)
  mirror.add(shellMirror)
  group.add(mirror, upright)

  const wakeOf = /* glsl */ `float wakeOf(float i) { return i < .5 ? uWake.x : i < 1.5 ? uWake.y : uWake.z; }`

  const metal = new THREE.MeshStandardMaterial({ color: '#6a737b', metalness: 1, roughness: 0.34 })
  // the reflection is dim and broken up, so it gets the same light without the mirror-like metal
  const metalBelow = new THREE.MeshBasicMaterial({ color: '#6a737b' })
  const dress = (cheap) => (s) => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aBay; uniform vec3 uWake; uniform float uTall; varying vec3 vB, vBN; varying float vW, vDown, vFar;\n${wakeOf}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvB = position; vBN = normal; vW = wakeOf(aBay);`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvDown = max(0., -(modelMatrix * instanceMatrix * vec4(transformed, 1.)).y + modelMatrix[3].y); vFar = -mvPosition.z;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        uniform vec3 uGround, uLight; uniform float uNight, uLevel, uTall; varying vec3 vB, vBN; varying float vW, vDown, vFar;
        ${BACKDROP}
        // distance to the outline of a gate (straight posts, cut corners, lintel)
        float gate(vec2 p, vec2 h, float c) {
          p.x = abs(p.x);
          float side = abs(p.x - h.x) + step(h.y - c, p.y) * 9.;
          float top = abs(p.y - h.y) + step(h.x - c, p.x) * 9.;
          vec2 a = vec2(h.x, h.y - c), b = vec2(h.x - c, h.y), q = p - a, d = b - a;
          float slant = length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.));
          return min(min(side, top), slant);
        }`)
      .replace('#include <opaque_fragment>', /* glsl */ `#include <opaque_fragment>
        {
          ${cheap ? 'gl_FragColor.rgb *= .22;' : ''}
          vec3 n = normalize(vBN);
          float k = clamp(-vB.z / .62, 0., 2.6);
          float gz = floor(k + .35);
          vec2 half_ = vec2(${(BAY.w / 2 - 0.3).toFixed(3)} - gz * .245, ${(BAY.h - 0.3).toFixed(3)} - gz * .345);
          float d = gate(vB.xy, half_, ${(BAY.cut * 0.92).toFixed(3)} - gz * .083);
          float fill = smoothstep(-.6, .1, vW * 8.6 - vB.y);          // the light has run up this far
          float near = (exp(-d * 13.) * .9 + exp(-d * 4.) * .16) * (.25 + .75 * max(n.z, 0.)) * fill;
          vec3 toL = vec3(0., 5.7, .9) - vB; float l2 = dot(toL, toL);
          float lamp = pow(max(dot(n, toL * inversesqrt(l2)), 0.), 1.5) * 2.2 / (.8 + l2);
          vec3 up = vec3(0., .3, -.5) - vB;
          float ring = max(dot(n, normalize(up)), 0.) * .8 / (.6 + dot(up, up));
          vec3 light = mix(uLight, vec3(.85, .97, 1.), .35);
          // brushed steel: fine lines, and a broad sheen that differs from plate to plate
          float grain = fract(sin(dot(floor(vB.xy * vec2(260., 7.)), vec2(12.9898, 78.233))) * 43758.5453);
          float band = .5 + .5 * sin(vB.y * 1.35 + vB.z * 3.1 + abs(vB.x) * 1.7);
          float deep = mix(1., .42, clamp(-vB.z / 1.9, 0., 1.));
          gl_FragColor.rgb *= mix(1., (.42 + .9 * band * band) * (.86 + .28 * grain) * deep, 1.);
          gl_FragColor.rgb = gl_FragColor.rgb * mix(mix(.6, .09, uNight), 1., vW) + light * diffuseColor.rgb * (near + lamp + ring) * vW;
          // the same dark metal by day, with some of the room's light on it
          float shade = (.5 + .34 * n.y + .3 * n.z + .14 * n.x) * deep * (.8 + .3 * band) * (.9 + .16 * grain);
          gl_FragColor.rgb += diffuseColor.rgb * shade * .34 * (1. - uNight);
        }`)
      .replace('#include <colorspace_fragment>', /* glsl */ `
        {
          float haze = smoothstep(13., 46., vFar) * .75;
          haze = max(haze, (1. - vW) * mix(.66, .25, uNight));
          haze = max(haze, vDown > 0. ? 1. - exp(-vDown * mix(1.9, .75, uTall * 3.85 - 2.85)) * mix(.8, .7, uNight) : 0.);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, backdrop(), 1. - (1. - haze) * uLevel);
        }
        #include <colorspace_fragment>`)
  }
  metal.onBeforeCompile = dress(false)
  metalBelow.onBeforeCompile = dress(true)
  metalBelow.customProgramCacheKey = () => 'bay-below'
  const metalGeo = core.baked?.bay ? geometry(core.baked.bay) : bayMetal()
  shell.add(three(metalGeo, metal, 0))
  shellMirror.add(three(metalGeo, metalBelow, 0))

  const strip = glass({
    vertexShader: /* glsl */ `
      attribute float aBay, aLane; uniform vec3 uWake; varying vec2 vUv; varying float vW, vDown;
      ${wakeOf}
      void main() {
        vUv = uv; vW = clamp(wakeOf(aBay) * 1.5 - aLane * .22, 0., 1.);
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
        vDown = max(0., modelMatrix[3].y - w.y);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight; uniform float uLevel, uTime; varying vec2 vUv; varying float vW, vDown;
      void main() {
        float e = abs(vUv.y), px = fwidth(vUv.y);
        float core = 1. - smoothstep(.05, .05 + px * 1.5, e);
        float halo = pow(1. - e, 3.) * .3;
        float head = vW * 1.25;
        float lit = max(smoothstep(head, head - .22, vUv.x) * step(.001, vW), .09 * (1. - vW));
        float spark = exp(-pow((vUv.x - head + .1) * 11., 2.)) * smoothstep(1., .7, vW) * step(.01, vW);
        float run = exp(-pow((fract(uTime * .07) * 1.6 - .3 - vUv.x) * 9., 2.)) * .35 * vW;
        float a = (core * (.72 + run) + halo * (1. + run)) * lit + (core + halo * 2.) * spark;
        a *= vDown > 0. ? exp(-vDown * .8) * .55 : 1.;
        gl_FragColor = vec4(mix(uLight, vec3(.9, .98, 1.), core * .55), a * uLevel);
        #include <colorspace_fragment>
      }`,
  })
  const stripGeo = bayStrips()
  shell.add(three(stripGeo, strip, 1))
  shellMirror.add(three(stripGeo, strip, -6))

  // ── the floor ──────────────────────────────────────────────────────────
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 92),
    glass({
      side: THREE.FrontSide,
      uniforms: { uBay: { value: bays.map((b) => b.pos.clone().addScaledVector(face, -0.5)) }, uWalk: { value: 0 }, uGuide: { value: 1 } },
      vertexShader: /* glsl */ `
        varying vec3 vP; varying float vZ;
        void main() {
          vP = (modelMatrix * vec4(position, 1.)).xyz - modelMatrix[3].xyz; vP.z += modelMatrix[3].z * 0.;
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          vZ = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uGround, uGlow, uWake, uBay[3]; uniform float uLevel, uNight, uWalk, uGuide; varying vec3 vP; varying float vZ;
        ${BACKDROP}
        float seam(vec2 p, float s) { vec2 q = abs(fract(p / s + .5) - .5) * s, w = fwidth(p) * 1.1; vec2 l = 1. - smoothstep(w * .4, w * 1.4 + .006, q); return max(l.x, l.y) * (1. - smoothstep(.1, .5, max(w.x, w.y))); }
        void main() {
          vec2 p = vP.xz + vec2(0., -26.);
          vec3 d = vec3(distance(p, uBay[0].xz), distance(p, uBay[1].xz), distance(p, uBay[2].xz));
          vec3 pool = exp(-d * d * .055) * uWake;
          float lit = pool.x + pool.y + pool.z;
          vec3 rim = (1. - smoothstep(vec3(0.), .035 + fwidth(d), abs(d - 2.35))) * uWake;
          float ring = (rim.x + rim.y + rim.z) * mix(.35, 1., uGuide);
          // a line of light leads down the hall
          float lx = abs(p.x - 1.15), lw = fwidth(p.x);
          float guide = (1. - smoothstep(.012, .012 + lw * 1.4, lx)) * .8 + exp(-lx * 5.) * .10;
          guide *= uGuide * smoothstep(12., 6., p.y - uWalk) * smoothstep(-24., -2., p.y - uWalk);
          float s = seam(p + vec2(.35, 0.), 3.2);
          float edge = smoothstep(33., 14., abs(p.x)) * smoothstep(46., 24., abs(vP.z));
          vec3 light = uGlow * (lit * .035 + s * (.004 + lit * .05) + ring * .4 + guide * .34);
          vec3 night = uGround + light;
          vec3 air = backdrop();
          vec3 day = mix(mix(air, uGround, .16), uGlow, clamp(s * (.12 + lit * .22) + ring * .95 + guide, 0., 1.));
          gl_FragColor = vec4(mix(day, night, uNight), mix(.74, .58, uNight) * edge * uLevel);
          gl_FragColor.a = max(gl_FragColor.a, clamp(ring + guide, 0., 1.) * edge * uLevel);
          #include <colorspace_fragment>
        }`,
    })
  )
  floor.material.userData.holo.blend = false
  floor.material.blending = THREE.NormalBlending
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, -26)
  floor.renderOrder = -4
  group.add(floor)

  // the dial of light on each plinth
  const dialGeo = new THREE.PlaneGeometry(3.1, 3.1)
  dialGeo.rotateX(-Math.PI / 2)
  dialGeo.translate(0, 0.215, -0.55)
  const dial = glass({
    vertexShader: /* glsl */ `
      attribute float aBay; uniform vec3 uWake; varying vec2 vUv; varying float vW;
      ${wakeOf}
      void main() { vUv = uv * 2. - 1.; vW = wakeOf(aBay); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight; uniform float uLevel, uTime; varying vec2 vUv; varying float vW;
      float line(float x, float w) { float f = fwidth(x); return 1. - smoothstep(w, w + f * 1.4, abs(x)); }
      void main() {
        float r = length(vUv), a = atan(vUv.y, vUv.x) / 6.28318 + .5;
        float sweep = smoothstep(vW * 1.15, vW * 1.15 - .1, a);
        float o = line(r - .84, .012) * 1.1 + line(r - .52, .005) * .7;
        float t = fract((a + uTime * .006) * 72.);
        o += step(.72, r) * step(r, .79) * smoothstep(.14, .08, abs(t - .5)) * .7;
        float b = fract((a - uTime * .012) * 3.);
        o += line(r - .64, .014) * step(b, .62) * .8;
        o += exp(-pow((r - .84) * 9., 2.)) * .35 + (1. - smoothstep(.0, .84, r)) * .16;
        gl_FragColor = vec4(uLight, min(o, 1.) * sweep * uLevel * step(.01, vW) * .95);
        #include <colorspace_fragment>
      }`,
  })
  group.add(three(dialGeo, dial, 2))

  // the beam from the reactor down to the dial
  const beamGeo = new THREE.CylinderGeometry(0.2, 1.3, 1, 40, 1, true)
  beamGeo.translate(0, 0.5, -0.55)
  const beam = glass({
    uniforms: { uLamp: { value: 6 } },
    vertexShader: /* glsl */ `
      attribute float aBay; uniform vec3 uWake; uniform float uLamp; varying float vW, vY, vF;
      ${wakeOf}
      void main() {
        vW = wakeOf(aBay); vY = position.y;
        vec3 q = vec3(position.x, .2 + position.y * (uLamp - .2), position.z + position.y * .75);
        vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(q, 1.);
        vec3 n = normalize(mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vF = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight; uniform float uLevel; varying float vW, vY, vF;
      void main() {
        gl_FragColor = vec4(uLight, pow(vF, 2.4) * mix(.035, .2, vY * vY) * smoothstep(.3, 1., vW) * uLevel * .8);
        #include <colorspace_fragment>
      }`,
  })
  const beams = three(beamGeo, beam, 1)
  group.add(beams)

  // ── the screens ────────────────────────────────────────────────────────
  const paneGeo = new THREE.PlaneGeometry(1, 1)
  const blank = new THREE.DataTexture(new Uint8Array([20, 30, 36, 255]), 1, 1)
  blank.colorSpace = THREE.SRGBColorSpace
  blank.needsUpdate = true
  const holders = bays.map((b) => {
    const pair = [upright, mirror].map((parent) => {
      const h = new THREE.Group()
      h.position.copy(b.pos)
      h.quaternion.copy(b.quat)
      parent.add(h)
      return h
    })
    return pair
  })
  const paneMaterial = (own) =>
    glass({
      uniforms: own,
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying float vDown, vF;
        void main() {
          vUv = uv;
          vec4 w = modelMatrix * vec4(position, 1.);
          vDown = determinant(mat3(modelMatrix)) < 0. ? 1. : 0.;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map; uniform float uHas, uShow, uFront, uAlpha, uAspect, uLevel, uNight, uTime, uTall; uniform vec3 uLight; varying vec2 vUv; varying float vDown;
        void main() {
          vec2 q = (vUv - .5) * vec2(uAspect, 1.), h = vec2(uAspect, 1.) * .5;
          vec2 e = h - abs(q);
          float d = min(min(e.x, e.y), (e.x + e.y - .075) * .7071);   // inside distance to a plate with cut corners
          float px = fwidth(d);
          float inside = smoothstep(0., px * 1.2, d);
          float line = 1. - smoothstep(px * 1.1, px * 2.2, d);
          float rise = uShow * 1.25 - vUv.y;                            // drawn from the bottom up
          float drawn = smoothstep(0., .03, rise);
          float hot = exp(-pow(rise * 22., 2.)) * step(uShow, .995);
          vec3 c = texture2D(map, vUv).rgb;
          float lum = dot(c, vec3(.3, .6, .1));
          c = mix(c, uLight * (lum * .8 + .02), (1. - uFront) * .45);    // the ones behind are still half light
          c *= mix(.42, mix(1., .93, uNight), uFront);
          float sheen = exp(-pow((vUv.x + vUv.y * .35 - fract(uTime * .035) * 3.) * 5., 2.)) * .05 * uFront;
          c += sheen * uLight + uLight * hot * 1.4;
          c = mix(c, uLight, line * mix(.35, .85, uFront));
          float a = inside * max(drawn * mix(.12, mix(.8, .985, uFront), uHas), max(hot, line * drawn)) * uAlpha;
          if (vDown > .5) a *= .34 * smoothstep(mix(.45, 1.1, uTall * 3.85 - 2.85), 0., vUv.y);
          gl_FragColor = vec4(c, a * uLevel);
          #include <colorspace_fragment>
        }`,
    })
  const panes = []
  experiences.slice(0, N).forEach((e, k) => {
    e.images.forEach((url, i) => {
      const own = { map: { value: blank }, uHas: { value: 0 }, uShow: { value: 0 }, uFront: { value: 1 }, uAlpha: { value: 1 }, uAspect: { value: 1.77 } }
      const mat = paneMaterial(own)
      mat.userData.holo.blend = false
      mat.blending = THREE.NormalBlending
      const real = new THREE.Mesh(paneGeo, mat)
      const twin = new THREE.Mesh(paneGeo, mat)
      holders[k][0].add(real)
      holders[k][1].add(twin)
      panes.push({ k, i, n: e.images.length, url, own, real, twin, aspect: 1.77, seed: rnd(k * 7 + i + 1) })
    })
  })

  let asked = false
  const load = async () => {
    if (asked) return
    asked = true
    for (const p of panes) {
      try {
        const t = await picture(p.url, { width: 1280 })
        p.own.map.value = t
        p.aspect = p.own.uAspect.value = t.image.width / t.image.height
        p.own.uHas.value = 1
      } catch {
        /* the frame stays, without its picture */
      }
    }
  }

  // ── size ───────────────────────────────────────────────────────────────
  const L = { reach: REACH, tall: 1, lamp: 5.75, lampSize: 0.72, eye: 2.7, look: 2.95, sx: 0.4, sy: 0, wide: 3.45, mid: 2.85, up: 0.9, back: 0.5, aside: 0.5, go: [0.27, 0.86], lead: [0.17, 0.7], wake: 0.56 }
  const layout = (s) => {
    const half = Math.tan((20 * Math.PI) / 180)
    if (s.compact) {
      L.tall = 0.74
      L.reach = Math.max(2.25 / (half * s.aspect), 4.7 / (2 * half * 0.47)) + 1.7
      L.lamp = 4.08
      L.lampSize = 0.5
      L.eye = 2.9
      L.look = 2.25
      L.sx = 0
      L.sy = 0.525
      L.wide = 3.3
      L.mid = 1.95
      L.up = 0.5
      L.back = 0.5
      L.aside = 0.12
      L.go = [0.42, 0.96]
      L.lead = [0.32, 0.82]
      L.wake = 0.66
      floor.material.uniforms.uGuide.value = 0.25
    } else {
      L.tall = 1
      L.reach = Math.max(REACH, 3.1 / (half * s.aspect * 0.5))
      L.lamp = 5.75
      L.lampSize = 0.72
      L.eye = 2.7
      L.look = 3.15
      L.sx = 0.4
      L.sy = 0
      L.wide = 3.45
      L.mid = 2.85
      L.up = 0.9
      L.back = 0.5
      L.aside = 0.5
      L.go = [0.27, 0.86]
      L.lead = [0.17, 0.7]
      L.wake = 0.56
      floor.material.uniforms.uGuide.value = 1
    }
    shell.scale.y = shellMirror.scale.y = L.tall
    U.uTall.value = L.tall
    beam.uniforms.uLamp.value = L.lamp - 0.15
  }

  // ── scrolling ──────────────────────────────────────────────────────────
  let stops = null // scroll positions of the heading and the three jobs
  /** 0 at the heading, 1..3 at the jobs, with the parts in between. */
  const walk = (p) => {
    const at = api.place
    if (!stops || stops.length < N + 1 || !at) return p * N
    const y = at.start + (at.end - at.start) * p
    if (y <= stops[0]) return 0
    for (let i = 1; i < stops.length; i++) if (y < stops[i]) return i - 1 + (y - stops[i - 1]) / (stops[i] - stops[i - 1])
    return N + 0.2 * clamp01((y - stops[N]) / Math.max(1, at.end - stops[N]))
  }
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const eyeAt = (k, out) => {
    if (k < 1) return out.set(L.sx ? -0.5 : 0.6, L.eye + 0.5, L.reach * 0.84 + (L.sx ? 7.5 : 8))
    const bay = bays[k - 1].pos
    return out.copy(bay).addScaledVector(face, L.reach).addScaledVector(right, L.aside).setY(L.eye)
  }
  const lookAt = (k, out) => {
    if (k < 1) return out.set(L.sx ? 3.7 : 3.9, L.look - 0.2, -9)
    return out.copy(bays[k - 1].pos).setY(L.look)
  }
  const lampAt = (k, out) => {
    if (k < 1) return L.sx ? out.set(2.6, 3.2, 3.5) : out.set(1.9, 2.5, 2.5)
    return out.copy(bays[k - 1].pos).addScaledVector(face, 0.35).setY(L.lamp)
  }

  const wake = [0, 0, 0]
  const turn = [0, 0, 0] // which screen is in front, as it glides
  const next = [0, 0, 0]
  const held = [0, 0, 0] // seconds it has been in front
  const api = {
    group,
    layout,
    init: async () => {
      // the pictures come later, while nothing else is happening
      setTimeout(() => (window.requestIdleCallback ?? ((f) => f()))(load), 3500)
    },
    message(type, data) {
      if (type === 'stops') stops = data
    },
    camera(p, out) {
      const s = walk(p)
      const k = Math.min(N - 1, Math.floor(s))
      const e = smooth(L.go[0], L.go[1], s - k)
      eyeAt(k, a)
      eyeAt(k + 1, b)
      out.pos.copy(a).lerp(b, e)
      out.pos.y += Math.sin(e * Math.PI) * 0.12
      lookAt(k, a)
      lookAt(k + 1, b)
      out.look.copy(a).lerp(b, e)
      out.fov = 40
      out.shift.set(L.sx, L.sy)
      out.sway = 0.35
    },
    reactor(p, out, f) {
      const s = walk(p)
      const k = Math.min(N - 1, Math.floor(s))
      const e = smooth(L.lead[0], L.lead[1], s - k) // ahead of the camera
      lampAt(k, a)
      lampAt(k + 1, b)
      out.pos.copy(a).lerp(b, e)
      const mid = Math.sin(e * Math.PI)
      out.pos.x -= mid * 1.6
      out.pos.y += (f.calm ? 0 : Math.sin(f.t * 0.9) * 0.05) - mid * 0.6 * L.tall
      const there = k ? 1 : e
      out.rot.set(mix(0.05, 0.42, there) - mid * 0.25, mix(-0.3, TURN, there) + mid * 0.5, 0)
      out.scale = mix(L.sx ? 0.62 : 0.55, L.lampSize, there)
      out.power = 1.05 + mid * 0.3
    },
    update(f) {
      set.fade(f.vis)
      if (f.vis > 0.05) load()
      const s = walk(f.p)
      const awake = f.vis > 0.35 ? Math.min(N, Math.floor(s + 1 - L.wake)) : 0
      floor.material.uniforms.uWalk.value = mix(8, -(N - 1) * STEP + 7, clamp01(s / N))
      for (let k = 0; k < N; k++) {
        // from the doorway all three glimmer, low along the floor
        const to = awake === k + 1 ? 1 : awake === 0 && f.vis > 0.35 ? 0.3 - k * 0.06 : 0
        wake[k] = f.calm ? to : wake[k] + (to - wake[k]) * (1 - Math.exp(-f.dt * (to ? 2.1 : 3.2)))
        if (Math.abs(to - wake[k]) < 0.002) wake[k] = to
      }
      U.uWake.value.set(wake[0], wake[1], wake[2])
      let last = -1
      for (let j = 0; j < panes.length; j++) {
        const o = panes[j]
        const w = wake[o.k]
        const on = w > 0.32
        o.real.visible = o.twin.visible = on
        if (!on) {
          if (o.i === 0) turn[o.k] = next[o.k] = held[o.k] = 0
          continue
        }
        if (last !== o.k) {
          last = o.k
          // the front screen goes to the back of the stack every few seconds
          held[o.k] = w > 0.9 ? held[o.k] + f.dt : 0
          if (held[o.k] > 3.6 && o.n > 1 && !f.calm) {
            held[o.k] = 0
            next[o.k]++
          }
          turn[o.k] += (next[o.k] - turn[o.k]) * (f.calm ? 1 : 1 - Math.exp(-f.dt * 3))
        }
        const open = smooth(0.4, 1, w)
        let d = (((o.i - turn[o.k]) % o.n) + o.n) % o.n // 0 = front
        let alpha = 1
        let drop = 0
        if (d > o.n - 1 && o.n > 1) {
          // on its way from the front to the back: slip down and away, come back at the far end
          const t = o.n - d
          if (t < 0.5) {
            drop = t * 2
            d = 0
          } else {
            drop = -(1 - t) * 2
            d = o.n - 1
          }
          alpha = Math.abs(t - 0.5) * 2
        }
        const width = o.n === 1 ? L.wide * 1.02 : L.wide
        const height = width / o.aspect
        const lift = ((o.n - 1) * L.up * open) / 2
        const sway = f.calm ? 0 : Math.sin(f.t * 0.6 + o.seed * 6.3)
        const y = L.mid - lift * 0.86 + d * L.up * open + sway * 0.018 - Math.max(0, drop) * 0.55 - Math.min(0, drop) * 0.35
        const z = 0.75 - d * L.back * open + Math.max(0, drop) * 0.5
        const x = d * 0.07 * open * (L.sx ? 1 : 0.4)
        const scale = 1 - d * 0.025
        o.real.position.set(x, y, z)
        o.real.rotation.set(-0.02 - d * 0.035 * open, d * 0.06 * open + (f.calm ? 0 : Math.sin(f.t * 0.35 + o.k) * 0.02), 0)
        o.real.scale.set(width * scale, height * scale, 1)
        o.twin.position.copy(o.real.position)
        o.twin.rotation.copy(o.real.rotation)
        o.twin.scale.copy(o.real.scale)
        o.real.renderOrder = 6 + (o.n - Math.ceil(d))
        o.twin.renderOrder = -10 + (o.n - Math.ceil(d)) * 0.5
        o.own.uShow.value = smooth(0.34 + 0.08 * Math.min(3, d), 0.94, w)
        o.own.uFront.value = clamp01(1 - d * 0.42)
        o.own.uAlpha.value = alpha * smooth(0.32, 0.55, w)
      }
    },
    theme(night) {
      metal.color.set(night ? '#59626a' : '#76828c')
      metalBelow.color.copy(metal.color)
      metal.envMapIntensity = night ? 0.7 : 1
    },
  }
  layout(core.size)
  return api
}
