// The screen of the theatre and everything that draws its picture: the sharp surface at rest, the
// tiles it breaks into, its frame, the light behind it and the fan of light that carries it.
// They share one set of uniforms: uU runs 0..1 from picture A to picture B, uBuild 0..1 from
// "still in the beam" to "standing".

import * as THREE from 'three'

export const COLS = 48
export const ROWS = 27
const THUMB_COLS = 16
const THUMB_ROWS = 9
export const ATLAS_COLS = 4
export const ATLAS_ROWS = 2
/** How far the change spreads over the picture (0 = all tiles at once) */
export const SPREAD = 0.95

const common = /* glsl */ `
  uniform float uR;
  // a point on the curved screen; z is the distance towards the viewer
  vec3 bend(vec2 q, float z) {
    float a = q.x / uR;
    return vec3(sin(a) * (uR - z), q.y, uR - cos(a) * (uR - z));
  }`

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([6, 9, 12, 255]), 1, 1)
  t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}

/** `lens` is where the light leaves the reactor; `slots` are the thumbnails' centres, `thumb` their size. */
export function createScreen({ holo, set, lens, slots, thumb }) {
  const none = blank()
  const u = {
    ...holo.u,
    uLevel: set.uLevel,
    uR: { value: 9.5 },
    uMapA: { value: none },
    uMapB: { value: none },
    uHalfA: { value: new THREE.Vector2(3.2, 1.8) },
    uHalfB: { value: new THREE.Vector2(3.2, 1.8) },
    uWallA: { value: 0 },
    uWallB: { value: 0 },
    uU: { value: 0 },
    uFlip: { value: 0 },
    uBuild: { value: 0 },
    uHalf: { value: new THREE.Vector2(3.2, 1.8) }, // the frame's size, eased
    uOpen: { value: 0 }, // 0 closed round the picture, 1 stepped back while it changes
    uSweep: { value: 1 }, // a line of light passing over a new picture
    uHot: { value: new Float32Array(slots.length) }, // thumbnails pointed at
    uAnyHot: { value: 0 },
    uSlots: { value: slots },
    uThumb: { value: thumb },
    uLens: { value: lens },
    uPower: { value: 1 },
  }
  const group = new THREE.Group()

  // ── at rest: one surface, every pixel of the picture ───────────────────
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1, 48, 1),
    new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: /* glsl */ `
        uniform vec2 uHalfA; varying vec2 vUv; varying vec2 vQ;
        ${common}
        void main() {
          vUv = uv;
          vQ = position.xy * 2. * uHalfA;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(bend(vQ, 0.), 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMapA; uniform vec2 uHalfA; uniform vec3 uLight; uniform float uSweep, uTime;
        varying vec2 vUv; varying vec2 vQ;
        void main() {
          vec3 c = texture2D(uMapA, vUv, -.55).rgb;
          vec2 e = uHalfA - abs(vQ);
          float d = min(e.x, e.y);
          // the surface is light: its outermost rim glows and carries a hint of scan lines
          float rim = exp(-d * 40.);
          float scan = .5 + .5 * sin(vQ.y * 150. + uTime * 2.);
          c = mix(c, uLight, rim * (.36 + .16 * scan));
          c += uLight * exp(-d * 9.) * scan * .02;
          float s = (vUv.y - (1.15 - uSweep * 1.3)) * 14.;
          c += uLight * (exp(-abs(s) * 1.6) * .2 + smoothstep(0., 3., s) * smoothstep(5., 1., s) * .03) * step(uSweep, .999);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    })
  )
  face.frustumCulled = false

  // ── changing: the picture as tiles ─────────────────────────────────────
  const n = COLS * ROWS
  const cell = new Float32Array(n * 3)
  const wall = new Float32Array(n * 4)
  const rnd = new Float32Array(n * 4)
  let k = 0
  let far = 0
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++, k++) {
      const cx = (x + 0.5) / COLS
      const cy = (y + 0.5) / ROWS
      // the change starts where the beam meets the picture and spreads up and out
      const delay = Math.hypot((cx - 0.5) * 1.5, cy) + Math.random() * 0.16
      far = Math.max(far, delay)
      cell.set([cx, cy, delay], k * 3)
      const slot = Math.floor(k / (THUMB_COLS * THUMB_ROWS))
      const inSlot = k % (THUMB_COLS * THUMB_ROWS)
      wall.set(
        slot < slots.length
          ? [slot, ((inSlot % THUMB_COLS) + 0.5) / THUMB_COLS - 0.5, (Math.floor(inSlot / THUMB_COLS) + 0.5) / THUMB_ROWS - 0.5, 1]
          : [0, 0, 0, 0],
        k * 4
      )
      rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], k * 4)
    }
  for (let i = 0; i < n; i++) cell[i * 3 + 2] /= far
  const box = new THREE.BoxGeometry(1, 1, 1)
  box.translate(0, 0, -0.5) // the front lies exactly on the screen
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = box.index
  geo.setAttribute('position', box.attributes.position)
  geo.setAttribute('normal', box.attributes.normal)
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 3))
  geo.setAttribute('aWall', new THREE.InstancedBufferAttribute(wall, 4))
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4))
  geo.instanceCount = n
  const tiles = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: u,
      defines: { SLOTS: slots.length },
      vertexShader: /* glsl */ `
        attribute vec3 aCell; attribute vec4 aWall, aRnd;
        uniform float uU, uFlip, uBuild, uWallA, uWallB, uTime, uLevel, uAnyHot;
        uniform vec2 uHalfA, uHalfB, uThumb; uniform vec2 uSlots[SLOTS]; uniform float uHot[SLOTS]; uniform vec3 uLens;
        varying vec2 vUv, vIn; varying float vSide, vLight, vFront, vSpark, vDim, vHot, vIsWall;
        ${common}
        vec3 turn(vec3 p, vec3 k, float a) { return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1. - cos(a)); }
        void main() {
          float S = ${SPREAD.toFixed(2)};
          float t = clamp(uU * (1. + S) - mix(aCell.z, 1. - aCell.z, uFlip) * S, 0., 1.);
          float s = smoothstep(0., 1., t);
          float gone = 1. - smoothstep(0., 1., clamp(uBuild * (1. + S) - aCell.z * S, 0., 1.));
          float away = max(smoothstep(0., .43, t) * (1. - smoothstep(.57, 1., t)), gone);
          float dir = 1. - 2. * uFlip;
          vSide = step(.5, t);

          // where this tile belongs: a spot on the screen or in one of the thumbnails
          float isWall = mix(uWallA, uWallB, vSide);
          vec2 q, size; float lift = 0.;
          vec3 p = position; p.xy *= 1.012;
          int slot = int(aWall.x + .5);
          if (isWall < .5) {
            vec2 h = mix(uHalfA, uHalfB, vSide);
            q = (aCell.xy - .5) * 2. * h;
            size = 2. * h / vec2(${COLS}., ${ROWS}.);
            vUv = aCell.xy + p.xy / vec2(${COLS}., ${ROWS}.);
            vIn = vUv; vDim = 0.; vHot = 0.;
          } else {
            float hot = uHot[slot];
            float grow = 1. + hot * .34;
            q = uSlots[slot] * (1. - hot * .1) + aWall.yz * uThumb * grow;
            size = uThumb * grow / vec2(${THUMB_COLS}., ${THUMB_ROWS}.) * aWall.w;
            vIn = aWall.yz + .5 + p.xy / vec2(${THUMB_COLS}., ${THUMB_ROWS}.);
            float col = mod(aWall.x, ${ATLAS_COLS}.), row = floor(aWall.x / ${ATLAS_COLS}. + .001);
            vUv = vec2(col + vIn.x, ${ATLAS_ROWS}. - 1. - row + vIn.y) / vec2(${ATLAS_COLS}., ${ATLAS_ROWS}.);
            lift = hot * .75;
            vDim = uAnyHot * (1. - hot); vHot = hot;
          }
          vIsWall = isWall;

          // up off the surface, then round and round through the light
          vec3 home = bend(q, lift + .25 * sin(away * 3.14159) + 1.5 * aRnd.w * smoothstep(0., .6, away));
          float h = pow(aRnd.x, .8);
          // three arms of a rising spiral, loose at their edges
          float arm = floor(aRnd.z * 3.) * 2.0944 + (fract(aRnd.z * 3.) - .5) * (.55 + aRnd.w * aRnd.w * 2.4);
          float ang = arm + h * 4.4 + uTime * .9 + dir * (s - .5) * 5. + gone * 2.6;
          float rad = mix(.14, 2.6, h * h * .5 + h * .5) * (.82 + .3 * aRnd.y);
          vec3 swirl = uLens + vec3(cos(ang) * rad, .25 + h * 4.1 + sin(ang * 2. + aRnd.y * 6.) * .08, sin(ang) * rad * .62);
          vec3 at = mix(home, swirl, smoothstep(.12, 1., away));

          float small = mix(.035, .12, aRnd.y * aRnd.y);
          vec3 dim = mix(vec3(size, .05), vec3(small), smoothstep(0., .75, away));
          dim *= smoothstep(0., .12, uLevel);
          p *= dim;
          vec3 N = normal;
          vec3 axis = normalize(aRnd.xyz - vec3(.5, .35, .52));
          float spin = dir * 6.28318 * s + gone * 4. + away * sin(uTime * 2. + aRnd.x * 9.) * .5;
          p = turn(p, axis, spin); N = turn(N, axis, spin);
          float a = -q.x / uR * (1. - away);
          p = turn(p, vec3(0., 1., 0.), a); N = turn(N, vec3(0., 1., 0.), a);
          vFront = step(.5, normal.z);
          vLight = smoothstep(.02, .8, away);
          vSpark = pow(aRnd.w, 5.) * (.5 + .5 * sin(uTime * 6. + aRnd.x * 40.)) + max(0., N.y) * .35 + max(0., N.z) * .15;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(at + p, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMapA, uMapB; uniform vec3 uLight, uDeep, uBlack; uniform float uNight;
        varying vec2 vUv, vIn; varying float vSide, vLight, vFront, vSpark, vDim, vHot, vIsWall;
        void main() {
          vec3 a = texture2D(uMapA, vUv, -.5).rgb, b = texture2D(uMapB, vUv, -.5).rgb;
          vec3 c = mix(a, b, vSide);
          c = mix(c, uBlack, vDim * .62);
          vec2 e = min(vIn, 1. - vIn) * vec2(16., 9.);
          float rim = smoothstep(.16, .04, min(e.x, e.y));
          c = mix(c, uLight, rim * mix(.3, 1., vHot) * vIsWall);
          vec3 own = textureLod(uMapB, vUv, 4.).rgb; // a memory of the colour it is about to be
          vec3 light = mix(uDeep * mix(1., .32, uNight), uLight, vSpark * mix(1.1, 1.5, uNight)) + own * .6 / (1. + 2. * dot(own, vec3(.33)));
          light = mix(light, vec3(.807, .880, .913), clamp(vSpark - .55, 0., 1.));
          c = mix(light, c, vFront * (1. - vLight * .82));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    })
  )
  tiles.frustumCulled = false

  // ── the frame: brackets, ticks, hairlines; it fits itself to every picture ──
  const frame = (() => {
    const pos = [], anchor = [], strength = [], index = []
    // a thin quad from a to b; each end = [anchorX, anchorY, offsetX, offsetY]
    const line = (a, b, w, s) => {
      const i = pos.length / 3
      const dx = b[0] * 3 + b[2] - a[0] * 3 - a[2]
      const dy = b[1] * 1.7 + b[3] - a[1] * 1.7 - a[3]
      const l = Math.hypot(dx, dy) || 1
      const nx = (-dy / l) * w * 0.5
      const ny = (dx / l) * w * 0.5
      ;[[a, 1], [a, -1], [b, 1], [b, -1]].forEach(([e, m]) => {
        pos.push(e[2] + nx * m, e[3] + ny * m, 0)
        anchor.push(e[0], e[1])
        strength.push(s)
      })
      index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    }
    const g = 0.13 // air between picture and frame
    ;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y]) => {
      const c = (ox, oy) => [x, y, x * ox, y * oy]
      line(c(g, g - 0.12), c(g, g - 0.72), 0.026, 1)
      line(c(g - 0.12, g), c(g - 0.72, g), 0.026, 1)
      line(c(g, g - 0.12), c(g - 0.12, g), 0.026, 1)
      line(c(g + 0.09, g - 0.12), c(g + 0.09, g - 0.4), 0.01, 0.5)
    })
    line([-1, -1, 0.7, -g], [1, -1, -0.7, -g], 0.007, 0.35)
    line([-1, 1, 0.7, g], [1, 1, -0.7, g], 0.007, 0.35)
    for (let i = 0; i <= 40; i++) {
      const x = -0.78 + (1.56 * i) / 40
      const long = i % 10 === 0
      line([x, -1, 0, -g - 0.03], [x, -1, 0, -g - (long ? 0.13 : 0.07)], 0.008, long ? 0.8 : 0.36)
    }
    for (let i = 0; i <= 10; i++) {
      const y = -0.5 + i / 10
      for (const x of [-1, 1]) line([x, y, x * (g + 0.0), 0], [x, y, x * (g + (i === 5 ? 0.14 : 0.06)), 0], 0.008, i === 5 ? 0.9 : 0.4)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('aAnchor', new THREE.Float32BufferAttribute(anchor, 2))
    geo.setAttribute('aS', new THREE.Float32BufferAttribute(strength, 1))
    geo.setIndex(index)
    const mat = set.add(
      new THREE.ShaderMaterial({
        uniforms: u,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          attribute vec2 aAnchor; attribute float aS; uniform vec2 uHalf; uniform float uOpen; varying float vS;
          ${common}
          void main() {
            vS = aS;
            vec2 q = aAnchor * (uHalf + uOpen * vec2(.2, .16)) + position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(bend(q, .04 - uOpen * .35), 1.);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uGlow; uniform float uLevel, uNight, uOpen; varying float vS;
          void main() {
            gl_FragColor = vec4(uGlow, min(1., vS * mix(1.5, .95, uNight)) * uLevel * (1. - .35 * uOpen));
            #include <colorspace_fragment>
          }`,
      })
    )
    const m = new THREE.Mesh(geo, mat)
    m.frustumCulled = false
    m.renderOrder = 3
    return m
  })()

  // ── the picture's own colours, soft, on the air behind it ──────────────
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    set.add(
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: /* glsl */ `
          uniform vec2 uHalf; varying vec2 vP;
          void main() {
            vP = position.xy * (uHalf + 1.5);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, -.55, 1.);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMapA, uMapB; uniform vec2 uHalf; uniform vec3 uDeep, uBlack; uniform float uU, uLevel, uNight, uWallA, uWallB, uPower;
          varying vec2 vP;
          vec3 soft(sampler2D m, vec2 uv) {
            return (textureLod(m, uv + vec2(.05, .04), 6.).rgb + textureLod(m, uv + vec2(-.05, .04), 6.).rgb + textureLod(m, uv - vec2(.05, .04), 6.).rgb + textureLod(m, uv + vec2(.05, -.04), 6.).rgb) * .25;
          }
          void main() {
            vec2 uv = clamp(vP / uHalf * .5 + .5, .04, .96);
            vec3 c = mix(mix(soft(uMapA, uv), uDeep * .06, uWallA), mix(soft(uMapB, uv), uDeep * .06, uWallB), smoothstep(.3, .7, uU));
            vec2 o = max(abs(vP) - uHalf, 0.);
            float d = length(o);
            float a = pow(max(0., 1. - d / 1.45), 2.6) * uLevel;
            vec2 deep = uHalf - abs(vP);
            float open = mix(1., .12, smoothstep(0., 1.1, deep.x) * smoothstep(0., .8, deep.y)); // darker in the empty frame
            vec3 night = (c * .8 / (1. + 2.4 * dot(c, vec3(.33))) + uDeep * .075 * uPower) * open * mix(1., .16, mix(uWallA, uWallB, uU));
            // by day: a sheet of dark glass in the frame, and round it the shade it throws
            vec3 day = mix(uDeep * .8, uBlack + uDeep * .1 * uPower, smoothstep(-.1, .5, min(deep.x, deep.y)));
            float in_ = smoothstep(-.02, .02, min(deep.x, deep.y));
            gl_FragColor = vec4(mix(day, night, uNight), mix(mix(a * .55, .9 * uLevel, in_), a, uNight));
            #include <colorspace_fragment>
          }`,
      })
    )
  )
  halo.frustumCulled = false
  halo.renderOrder = -2

  // ── the fan of light, from the reactor's lens up to the picture ────────
  const fan = (() => {
    const pos = [], index = []
    const layers = 3
    for (let l = 0; l < layers; l++) {
      const i = pos.length / 3
      // 0 the lens, 1 the lower edge of the picture, 2 its upper edge
      for (let a = 0; a <= 24; a++) for (const v of [0, 1, 2]) pos.push(a / 12 - 1, v, l)
      for (let a = 0; a < 24; a++)
        for (const v of [0, 1]) {
          const j = i + a * 3 + v
          index.push(j, j + 1, j + 3, j + 1, j + 4, j + 3)
        }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(index)
    const mat = set.add(
      new THREE.ShaderMaterial({
        uniforms: u,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          uniform vec2 uHalf; uniform vec3 uLens; varying vec2 vF; varying float vW, vUp;
          ${common}
          void main() {
            float s = position.x, v = position.y, l = position.z - 1.;
            vec3 a = uLens + vec3(s * .3, 0., l * .12);
            vec2 half_ = uHalf * vec2(.985, .985);
            vec3 p = v < .5 ? a : bend(vec2(s * half_.x, half_.y * (v < 1.5 ? -1. : 1.)), -.1 + l * .06);
            vW = v < .5 ? .3 : uHalf.x;
            vUp = v < 1.5 ? v * .42 : 1.;
            // keep straight rays although the shape is a trapezoid
            vF = vec2(s * vW, l);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMapA, uMapB; uniform vec3 uGlow, uDeep, uLight; uniform float uLevel, uTime, uNight, uPower, uU, uOpen, uWallA, uWallB;
          varying vec2 vF; varying float vW, vUp;
          float h1(float x) { return fract(sin(x * 91.345) * 47453.5453); }
          float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
          void main() {
            float s = vF.x / vW, l = vF.y;
            float ray = n1(s * 7. + l * 13. + uTime * .16) * .5 + n1(s * 26. - l * 7. - uTime * .3) * .34 + n1(s * 90. + l * 31.) * .3;
            ray = smoothstep(.22, 1., ray);
            float edge = 1. - smoothstep(.72, 1., abs(s));
            float line = smoothstep(.972, .985, abs(s)) * smoothstep(1., .99, abs(s));
            float fall = pow(1. - vUp, 1.9) + .05 * (1. - vUp);
            fall *= mix(1., .55, step(.42, vUp)) * mix(1., .1, step(.42, vUp) * mix(uWallA, uWallB, uU));
            vec2 at = vec2(clamp(s * .5 + .5, .03, .97), .12);
            vec3 pic = mix(mix(textureLod(uMapA, at, 5.).rgb, uDeep, uWallA), mix(textureLod(uMapB, at, 5.).rgb, uDeep, uWallB), uU);
            vec3 c = mix(uGlow, pic / max(.25, max(pic.r, max(pic.g, pic.b))), .32 * uNight * vUp);
            float a = (ray * edge * .5 * fall + line * .35 * (1. - vUp) * step(abs(l), .5)) * (1. + uOpen * .6) * uPower;
            // the foot of the beam is almost white
            c = mix(c, vec3(1.), pow(1. - vUp, 9.) * .7 * uNight);
            if (uNight < .5) {
              // in a bright room a beam is a body of blue air with white rays in it
              c = mix(mix(vec3(.0, .36, .72), uLight, smoothstep(.1, .75, ray)), vec3(1.), smoothstep(.55, 1., ray) * .75 + pow(1. - vUp, 5.) * .6);
              a = (edge * (.34 + .9 * ray) * (fall * .9 + .1) * mix(.38, 1., smoothstep(.02, .26, vUp)) + line * .8 * (1. - vUp * .6) * step(abs(l), .5)) * (1. + uOpen * .5) * uPower;
            }
            gl_FragColor = vec4(c, clamp(a, 0., 1.) * uLevel * mix(.8, .85, uNight));
            #include <colorspace_fragment>
          }`,
      })
    )
    const m = new THREE.Mesh(geo, mat)
    m.frustumCulled = false
    m.renderOrder = -1
    return m
  })()

  group.add(face, tiles, frame, halo, fan)
  return { group, u, face, tiles, frame, halo, fan, none }
}
