// The portrait. Samiullah's own photo, cut into about twenty thousand pieces: every piece is a
// tiny crop of a screenshot from one of his projects, given the photo's light at that spot.
//
// Each piece floats at its own depth but is scaled so that, from the camera's place, all of them
// add up to one flat picture. Move the camera and it comes apart; scroll and you fly through it.
// The photo is never altered: under the pointer (and in one scan on arrival) it shows as it is.

import * as THREE from 'three'
import photoUrl from '../../assets/images/hero/samiullah.webp'
import piecesUrl from '../../assets/images/hero/pieces.webp'
import { SIGNATURES, trace } from '../signature.js'

const D = 10 // camera distance
const FOV = 32
const TALL = 2 * D * Math.tan(((FOV / 2) * Math.PI) / 180) // height of the window, in units, at the portrait
const FACE = { x: 328, y: 215, rx: 135, ry: 215 } // in photo pixels: finer pieces here
const HEAD = 356 // from the hair to the chin, in photo pixels
const SECONDS = 3.5

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)

/** Photo → pieces. Fine squares where there is detail, larger ones on the plain jumper. */
function cut(img, fine) {
  const W = img.width
  const H = img.height
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(img, 0, 0)
  const px = g.getImageData(0, 0, W, H).data
  const read = (x, y, s) => {
    let r = 0, gr = 0, b = 0, a = 0, n = 0
    for (let j = Math.floor(y); j < y + s; j++)
      for (let i = Math.floor(x); i < x + s; i++) {
        if (i < 0 || j < 0 || i >= W || j >= H) continue
        const k = (j * W + i) * 4
        const al = px[k + 3] / 255
        r += px[k] * al
        gr += px[k + 1] * al
        b += px[k + 2] * al
        a += al
        n++
      }
    return a ? { r: r / a / 255, g: gr / a / 255, b: b / a / 255, a: a / Math.max(1, n) } : { r: 0, g: 0, b: 0, a: 0 }
  }
  const out = []
  const big = fine * 2
  for (let y = 0; y < H; y += big)
    for (let x = 0; x < W; x += big) {
      const q = [read(x, y, fine), read(x + fine, y, fine), read(x, y + fine, fine), read(x + fine, y + fine, fine)]
      const face = ((x - FACE.x) / FACE.rx) ** 2 + ((y - FACE.y) / FACE.ry) ** 2 < 1
      const l = q.map((p) => (p.a > 0.4 ? p.r * 0.3 + p.g * 0.59 + p.b * 0.11 : 0))
      const detail = Math.max(...l) - Math.min(...l)
      if (face || (detail > 0.09 && q.some((p) => p.a > 0.5)))
        q.forEach((p, i) => p.a > 0.5 && out.push([x + (i % 2) * fine + fine / 2, y + (i > 1 ? fine : 0) + fine / 2, fine, p, face]))
      else {
        const p = read(x, y, big)
        if (p.a > 0.5) out.push([x + fine, y + fine, big, p, false])
      }
    }
  return { cells: out, W, H }
}

export default function hero(core) {
  const { holo, picture, quality, emit, alive } = core
  const group = new THREE.Group()
  const u = {
    ...holo.u,
    uPx: { value: 0.01 }, // units per photo pixel
    uOff: { value: new THREE.Vector2() },
    uForm: { value: 0 }, // 0 nothing, 1 the portrait
    uBurst: { value: 1 }, // 1: out of the reactor's light, 0: out of the air
    uFly: { value: 0 },
    uLevel: { value: 0 },
    uLens: { value: new THREE.Vector3(-999, -999, 0) }, // x, y, radius in photo pixels
    uScan: { value: -200 },
    uScanEnd: { value: 2000 }, // the scan fades out here (photo pixels)
    uPieces: { value: null },
    uPhoto: { value: null },
    uView: { value: 900 }, // window height in real pixels
    uSize: { value: new THREE.Vector2(666, 918) },
    uName: { value: new THREE.Vector2(600, 700) }, // where the big name begins, in photo pixels: quieter from there on
    uText: { value: new THREE.Vector4(-9999, -9999, -9998, -9998) }, // the sentence: left, top, right, bottom in photo pixels
    uInkWidth: { value: 1 },
    uWords: { value: new THREE.Vector2(-9, 9) }, // the sentence ends here, the menu begins here (-1..1 across the window)
  }

  const common = /* glsl */ `
    uniform vec3 uLens; uniform float uScan, uScanEnd;
    float scanned(float y) { return 1. - smoothstep(uScanEnd - 70., uScanEnd, y); }
    // how much the real photo shows at this spot (photo pixels)
    float reveal(vec2 q) {
      float lens = 1. - smoothstep(uLens.z * .72, uLens.z, distance(q, uLens.xy));
      float band = (1. - smoothstep(18., 52., abs(q.y - uScan))) * scanned(q.y);
      return max(lens * step(.5, uLens.z), band);
    }`

  let pieces = null
  const build = (img) => {
    const { cells, W, H } = cut(img, quality === 'low' ? 4 : 3)
    const n = cells.length
    const HALO = quality === 'low' ? 500 : 1100
    const geo = new THREE.InstancedBufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3))
    geo.setIndex([0, 1, 2, 0, 2, 3])
    const home = new Float32Array((n + HALO) * 4) // x, y, size, kind (0 body, 1 face, 2 halo)
    const tone = new Float32Array((n + HALO) * 4) // colour, light
    const rnd = new Float32Array((n + HALO) * 4)
    for (let i = 0; i < n + HALO; i++) {
      rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4)
      if (i < n) {
        const [x, y, s, p, face] = cells[i]
        const L = p.r * 0.3 + p.g * 0.59 + p.b * 0.11
        // mostly silver, with a little of the photo's own colour left in
        const keep = 0.42
        home.set([x - W / 2, y, s, face ? 1 : 0], i * 4)
        tone.set([lin(L + (p.r - L) * keep), lin(L + (p.g - L) * keep), lin(L + (p.b - L) * keep), lin(L)], i * 4)
      } else {
        const c = cells[Math.floor(Math.random() * n)]
        home.set([c[0] - W / 2, c[1], 3 + Math.random() * 4, 2], i * 4)
        const L = 0.25 + Math.random() * 0.6
        tone.set([L, L, L, L], i * 4)
      }
    }
    geo.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 4))
    geo.setAttribute('aTone', new THREE.InstancedBufferAttribute(tone, 4))
    geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4))
    geo.instanceCount = n + HALO
    u.uSize.value.set(W, H)

    const mat = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: /* glsl */ `
        attribute vec4 aHome, aTone, aRnd;
        uniform float uPx, uForm, uBurst, uFly, uTime, uNight, uView; uniform vec2 uOff, uName; uniform vec4 uText;
        varying vec2 vUv, vTile; varying vec3 vTone; varying float vShow, vA, vHot;
        ${common}
        mat3 turn(vec3 ax, float a) {
          float s = sin(a), c = cos(a), o = 1. - c;
          return mat3(o*ax.x*ax.x+c, o*ax.x*ax.y+ax.z*s, o*ax.z*ax.x-ax.y*s,
                      o*ax.x*ax.y-ax.z*s, o*ax.y*ax.y+c, o*ax.y*ax.z+ax.x*s,
                      o*ax.z*ax.x+ax.y*s, o*ax.y*ax.z-ax.x*s, o*ax.z*ax.z+c);
        }
        void main() {
          bool halo = aHome.w > 1.5;
          vec3 cam = vec3(0., 0., ${D.toFixed(1)});
          vec3 flat_ = vec3(aHome.x * uPx + uOff.x, uOff.y - aHome.y * uPx, 0.);
          float deep = aHome.w > .5 ? .13 : .5;
          float k = 1. + (aRnd.x - .42) * deep;
          vec3 there = cam + (flat_ - cam) * k; // same place in the picture, its own depth

          // where it comes from: thrown out of the light, or adrift in the room
          vec3 dir = normalize(vec3(aRnd.y - .5, aRnd.z - .5, (aRnd.x - .5) * .7) + 1e-4);
          vec3 cloud = dir * (2.2 + 6.5 * aRnd.w * aRnd.w) * vec3(1.5, 1., 1.) + vec3(0., 0., 1.5);
          float ang = uForm * 1.6 + aRnd.w * 2.;
          cloud.xy = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * cloud.xy;
          vec3 light = vec3(0., 0., ${(D - 2.4).toFixed(1)});
          float out_ = mix(1., 1. - pow(1. - clamp(uForm / .34, 0., 1.), 3.), uBurst);
          vec3 from = mix(light, cloud, out_);
          // the outline settles first, the eyes last
          float mid = 1. - clamp(length((aHome.xy - vec2(0., 200.)) / vec2(330., 420.)), 0., 1.);
          float wait = mix(aRnd.z, mid, .45);
          float g = clamp((uForm - .2 - .4 * wait) / .4, 0., 1.);
          g = g * g * (3. - 2. * g);
          if (halo) { // stragglers that keep streaming in
            float life = fract(uTime * (.035 + .05 * aRnd.x) + aRnd.y);
            g = smoothstep(0., .9, life) * smoothstep(.3, .8, uForm);
            vec2 away = normalize(there.xy - uOff + vec2(0., 210. * uPx) + 1e-3);
            from = there + vec3((away + dir.xy) * (1. + 2.6 * aRnd.w), dir.z * 4.);
          }
          vec3 p = mix(from, there, g);
          float swirl = (1. - g) * g * 2.6 * (aRnd.x > .5 ? 1. : -1.);
          vec2 c = uOff + vec2(0., -200. * uPx);
          p.xy = c + mat2(cos(swirl), -sin(swirl), sin(swirl), cos(swirl)) * (p.xy - c);
          p.z += sin(g * 3.1416) * (aRnd.w - .3) * 3.;

          // breathing
          p.xy += vec2(sin(uTime * .7 + aRnd.x * 40.), cos(uTime * .6 + aRnd.y * 40.)) * uPx * (halo ? 6. : .35);

          // flying through: pieces open up around the camera and grow into the screens they are made of
          float fly = smoothstep(0., .5, uFly);
          p.xy += (p.xy - c) * fly * (.6 + 2.6 * aRnd.w);
          p.z += (aRnd.y - .5) * 7. * fly;

          // size: brighter spot, bigger piece (by day: darker spot, bigger piece)
          float L = aTone.w;
          float want = mix(1. - pow(L, .62), max(L, .011), uNight);
          float s = clamp(.24 + .74 * pow(want, mix(1.05, .3, uNight)), .2, .97);
          float quiet = halo ? 0. : smoothstep(uName.x, uName.y, aHome.y);
          s *= mix(1., mix(.42, .62, uNight), quiet);
          // almost nothing behind the sentence
          vec2 out2 = max(max(uText.xy - aHome.xy, aHome.xy - uText.zw), 0.);
          if (!halo) s *= mix(mix(.16, .4, uNight), 1., smoothstep(0., 1., length(out2 * uPx) / .5));
          float near_ = halo ? 0. : step(.955, aRnd.w);
          float loose = 1.6 + 1.6 * aRnd.x + 16. * near_;
          float size = aHome.z * uPx * k * mix(loose, s, halo ? g * .6 : g);
          size *= 1. + fly * (1.2 + 24. * step(.982, aRnd.w) + 3. * aRnd.x);
          size *= mix(smoothstep(0., .1, uForm), 1., 1. - uBurst) * step(.001, uForm);
          float seen = halo ? 0. : reveal(aHome.xy + vec2(333., 0.)) * g * (1. - fly);
          size *= 1. - seen;
          if (halo) size *= .42 * smoothstep(0., .15, g) * (1. - smoothstep(.75, 1., g)) * (1. - fly);

          // never a wall of squares: loose pieces stay small in the window, only a few come close
          float far_ = -(modelViewMatrix * vec4(p, 1.)).z;
          float cap = mix(.009 + .011 * aRnd.x, .09, near_) + fly * mix(.03, .34, step(.982, aRnd.w));
          if (g < .999 || fly > 0.) size = min(size, cap * 2. * max(far_, .05) / projectionMatrix[1][1]);

          float a = (1. - g) * (3. + aRnd.y * 7.) + fly * (aRnd.x - .5) * 2.;
          vec3 q = turn(normalize(aRnd.xyz - .5 + 1e-3), a) * (position * size);
          vec4 mv = modelViewMatrix * vec4(p + q, 1.);
          gl_Position = projectionMatrix * mv;

          float px = size * projectionMatrix[1][1] * uView * .5 / max(.1, -mv.z);
          vShow = smoothstep(9., 26., px);
          vUv = position.xy + .5;
          float id = floor(aRnd.y * 36.);
          vTile = vec2(mod(id, 6.), floor(id / 6.));
          // night: the piece gives off the light its area would need; day: it is ink
          vec3 lit = aTone.rgb * min(1.04 / (s * s), 7.5) * mix(1., .28, quiet * smoothstep(.1, .4, L)) * (.86 + .28 * aRnd.z) + vec3(.004, .007, .009);
          vec3 ink = mix(vec3(.012, .02, .03), aTone.rgb * .55, .55);
          vTone = mix(ink, min(lit, vec3(1.)), uNight);
          vHot = uBurst * (1. - smoothstep(0., .42, uForm));
          vA = smoothstep(.25, 1.1, -mv.z);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uPieces; uniform float uLevel, uNight; uniform vec3 uGround;
        varying vec2 vUv, vTile; varying vec3 vTone; varying float vShow, vA, vHot;
        void main() {
          vec3 c = vTone;
          if (vShow > .01) {
            vec3 t = texture2D(uPieces, vec2((vTile.x + clamp(vUv.x, .01, .99)) / 6., 1. - (vTile.y + 1. - clamp(vUv.y, .01, .99)) / 6.)).rgb;
            c = mix(c, t, vShow * .95);
          }
          c = mix(c, vec3(.75, .95, 1.), vHot * .9);
          float a = uLevel * vA;
          if (a < .02) discard;
          gl_FragColor = vec4(mix(uGround, c, a), 1.); // solid pieces: no sorting needed
          #include <colorspace_fragment>
        }`,
    })
    pieces = new THREE.Mesh(geo, mat)
    pieces.frustumCulled = false
    pieces.renderOrder = 2
    group.add(pieces)
  }

  // the photo itself, seen only where it is revealed
  const photo = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: /* glsl */ `
        uniform float uPx; uniform vec2 uOff, uSize; varying vec2 vQ;
        void main() {
          vec2 q = vec2(uv.x, 1. - uv.y) * uSize; vQ = q;
          gl_Position = projectionMatrix * modelViewMatrix * vec4((q.x - uSize.x * .5) * uPx + uOff.x, uOff.y - q.y * uPx, 0., 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uPhoto; uniform vec2 uSize; uniform float uForm, uFly, uLevel, uNight; uniform vec3 uGlow;
        varying vec2 vQ; ${common}
        void main() {
          float r = reveal(vQ) * smoothstep(.9, 1., uForm) * (1. - smoothstep(0., .15, uFly)) * uLevel;
          vec4 t = texture2D(uPhoto, vec2(vQ.x, uSize.y - vQ.y) / uSize);
          float edge = smoothstep(46., 50., abs(vQ.y - uScan)) * (1. - smoothstep(50., 53., abs(vQ.y - uScan))) * scanned(vQ.y);
          vec3 c = t.rgb + uGlow * edge * .35 * uNight;
          float a = t.a * max(r, edge * .3 * smoothstep(.95, 1., uForm) * step(-60., uScan));
          if (a < .004) discard;
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    })
  )
  photo.frustumCulled = false
  photo.visible = false // until it has arrived
  photo.renderOrder = 3
  group.add(photo)

  // ── the signature, behind the head ─────────────────────────────────────
  const pen = { value: 0 }
  /** One way of writing it as a ribbon, with `tips`: where the pen is at each moment, [0..1, x, y]. */
  const written = ({ strokes, middle: [mx, my], width }) => {
    const tips = []
    const lines = strokes.map((s) => trace(s, 3))
    const total = lines.reduce((n, l) => n + l.length, 0) + 60 // the hop to the dot of the i
    const pos = [], side = [], at = [], idx = []
    let done = 0
    lines.forEach((l, li) => {
      if (li) done += 60
      const base = pos.length / 3
      l.forEach(([x, y, w], i) => {
        const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)]
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
        const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len
        const t = (done + i) / total
        tips.push([t, x - mx, my - y])
        for (const e of [-1, 1]) {
          pos.push(x - mx, my - y, 0)
          side.push(nx * e, -ny * e, w, e)
          at.push(t)
        }
        if (i < l.length - 1) {
          const k = base + i * 2
          idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
        }
      })
      done += l.length
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 4))
    geo.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 1))
    geo.setIndex(idx)
    return { geo, tips, width }
  }
  const hands = { wide: written(SIGNATURES.wide), narrow: written(SIGNATURES.narrow), close: written(SIGNATURES.close) }
  let hand = hands.wide
  {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...u, uPen: pen, uSig: { value: new THREE.Vector4() } }, // centre x, y, scale; 1 = over the shirt instead of behind the head
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: /* glsl */ `
        attribute vec4 aSide; attribute float aAt; uniform vec4 uSig; uniform float uInkWidth, uPx; uniform vec2 uOff, uSize;
        varying float vAt, vE; varying vec2 vQ, vN;
        void main() {
          vec2 p = uSig.xy + position.xy * uSig.z + aSide.xy * uInkWidth * (.45 + 1.7 * aSide.z);
          vAt = aAt; vE = aSide.w;
          vQ = vec2((p.x - uOff.x) / uPx + uSize.x * .5, (uOff.y - p.y) / uPx);
          vec4 q = projectionMatrix * modelViewMatrix * vec4(p, -.35, 1.);
          vN = q.xy / q.w;
          gl_Position = q;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uPen, uLevel, uFly, uNight; uniform vec4 uSig; uniform vec2 uWords; uniform vec3 uInk, uGlow; uniform sampler2D uPhoto; uniform vec2 uSize;
        varying float vAt, vE; varying vec2 vQ, vN;
        void main() {
          if (vAt > uPen) discard;
          float tip = smoothstep(.03, 0., uPen - vAt) * step(uPen, .999);
          vec2 q = vec2(vQ.x, uSize.y - vQ.y) / uSize;
          float head = q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. ? textureLod(uPhoto, q, 4.).a * (1. - uSig.w) : 0.;
          float a = mix(mix(.46, .62, uNight), .04, head) * (1. - .72 * (1. - uSig.w) * smoothstep(-.28, -.62, vN.y)); // quieter behind the head and the name
          a *= 1. - .62 * (1. - smoothstep(uWords.x - .1, uWords.x + .1, vN.x)) * (1. - smoothstep(-.2, -.02, vN.y)); // behind the sentence
          a *= 1. - .62 * smoothstep(uWords.y - .1, uWords.y, vN.y); // behind the menu
          a *= 1. - smoothstep(.55, 1., abs(vE));
          vec3 ink = uInk * mix(1., .62, uNight);
          ink = mix(ink, vec3(.86, .9, .93), uSig.w * (1. - uNight)); // by day the shirt is dark: light ink on it
          a *= mix(1., mix(1.9, 1.35, uNight), uSig.w);
          vec3 c = mix(ink, mix(uGlow, ink, uSig.w * (1. - uNight)), tip);
          gl_FragColor = vec4(c, (a + tip * (1. - head * .8)) * uLevel * (1. - smoothstep(0., .4, uFly)));
          #include <colorspace_fragment>
        }`,
    })
    const mesh = new THREE.Mesh(hand.geo, mat)
    mesh.frustumCulled = false
    mesh.renderOrder = 1
    mesh.name = 'signature'
    group.add(mesh)
  }
  const signature = group.getObjectByName('signature')
  const set = holo.set()
  const nib = set.glow({ size: 0.55, opacity: 0.9, day: 0.6 })
  nib.renderOrder = 4
  nib.material.depthTest = false
  group.add(nib)

  // ── time ───────────────────────────────────────────────────────────────
  let clock = -1 // seconds since the pieces started; -1 = waiting to be asked
  let lens = 0
  let lensed = false
  const local = { px: 0, py: 0 }
  const place = { scale: 1, cx: 0, top: 0 } // the photo, in window pixels

  let start = 600 // the name's first row, in photo pixels
  let under = false
  let sentence = null // where the page has put it, in window pixels
  const around = () => {
    if (!sentence) return
    const [l, t, r, b] = sentence
    const x = (v) => (v - place.cx) / place.scale // the pieces count x from the middle
    const y = (v) => (v - place.top) / place.scale
    u.uText.value.set(x(l), y(t), x(r), y(b))
    // on phones and tablets the sentence lies on the shirt: thin the whole width from there down
    if (under) u.uName.value.set(Math.min(start, y(t) - 75), Math.min(start + 110, y(t)))
  }
  /** The signature: behind the head, or in an upright window, where the head leaves no room beside
      it, across the shirt, between the chin and the sentence. */
  let page = null
  let onShirt = false
  const sign = () => {
    if (!page) return
    const { w, h } = page
    const unit = TALL / h
    hand = onShirt ? hands.close : w / h > 1.62 ? hands.wide : hands.narrow
    let wide = Math.min(w * 0.94, h * 1.86)
    let cy = h * 0.38
    if (onShirt) {
      const from = place.top + place.scale * HEAD * 1.1
      const to = sentence ? sentence[1] - 14 : Infinity
      // the hand reaches 215 above its middle and 165 below
      const k = Math.min(Math.min(w * 0.62, 600) / hand.width, Math.max(0, to - from) / 380)
      wide = k * 380 < 64 ? 0 : k * hand.width // no room for it at all: rather none than an unreadable one
      cy = Math.min(place.top + place.scale * HEAD * 1.385, to - 165 * k)
    }
    signature.geometry = hand.geo
    signature.renderOrder = onShirt ? 4 : 1
    signature.visible = wide > 0
    signature.material.uniforms.uSig.value.set(0, TALL / 2 - cy * unit, (wide / hand.width) * unit, onShirt ? 1 : 0)
    u.uWords.value.set(onShirt ? -9 : -0.3, 1 - 168 / h)
    u.uInkWidth.value = Math.max(1.05, wide / (onShirt ? 330 : 900)) * unit
  }
  const layout = (size) => {
    const { w, h } = size
    // the page's first screen, which is lower than the canvas while a phone shows its browser bars
    const shown = Math.min(h, document.getElementById('home')?.offsetHeight || h)
    if (size.compact) {
      const phone = w < 640
      place.scale = Math.min((w * (phone ? 0.6 : 0.5)) / 255, (shown * 0.37) / HEAD)
      place.top = shown * (phone ? 0.105 : 0.1)
    } else {
      place.scale = (shown * (size.sideways ? 0.6 : 0.52)) / HEAD
      place.top = shown * (size.sideways ? 0.08 : 0.085)
    }
    place.cx = w / 2
    const unit = TALL / h
    u.uPx.value = place.scale * unit
    u.uOff.value.set((place.cx - w / 2) * unit, TALL / 2 - place.top * unit)
    u.uView.value = h * size.dpr
    // how tall the name is on the page (.hero-name in index.css)
    const name = size.compact ? w * 0.17 : Math.min(w * 0.12, shown * (size.sideways ? 0.2 : 0.21)) * 1.03
    const from = (shown - name - place.top) / place.scale
    start = from - 95 // the shirt has thinned out before the first letters begin
    under = size.compact
    u.uName.value.set(start, start + 110)
    onShirt = !size.sideways && w / h < 1.1
    page = { w, h }
    around()
    sign()
  }

  let plain = false // the page shows the photo itself for now
  const pictures = () => Promise.all([picture(photoUrl, { width: 666, readable: true }), picture(piecesUrl, { width: 768 })])
  pictures().catch(() => {}) // on their way while the other sets are built; load() picks them up
  const load = async () => {
    const [p, t] = await pictures()
    u.uPhoto.value = p
    u.uPieces.value = t
    build(p.image)
    photo.visible = true
  }
  const retry = async () => {
    plain = true
    emit('plain', true)
    for (const seconds of [2, 5, 12, 30]) {
      await new Promise((r) => setTimeout(r, seconds * 1000))
      if (!alive()) return
      try {
        await load()
      } catch {
        continue
      }
      if (clock >= 0) {
        clock = 0 // the portrait forms now
        u.uBurst.value = 0
      }
      plain = false
      emit('plain', false)
      return
    }
  }

  const penAt = (t) => {
    const { tips } = hand
    let a = 0, b = tips.length - 1
    while (a < b) {
      const m = (a + b) >> 1
      if (tips[m][0] < t) a = m + 1
      else b = m
    }
    return tips[a]
  }

  return {
    group,
    async init() {
      try {
        await load()
      } catch {
        retry() // the site opens anyway, with the plain photo until the pieces are here
      }
    },
    layout,
    camera(p, out) {
      out.pos.set(0, 0, D)
      out.look.set(0, 0, 0)
      out.fov = FOV
      out.sway = 0.42
    },
    reactor(p, out) {
      // waits behind the visitor's shoulder, so scrolling makes it overtake the camera
      out.pos.set(1.2, -0.6, D + 3)
      out.scale = 0.5
      out.show = 0
    },
    message(type, data) {
      if (type === 'form') {
        if (clock >= 0 && data?.from !== 'burst') return
        u.uBurst.value = data?.from === 'burst' ? 1 : 0
        clock = data?.done ? 99 : 0
      }
      if (type === 'reset') {
        clock = -1
        if (lensed) emit('lens', (lensed = false)) // the page is left: nobody updates this act any more
      }
      if (type === 'ask') emit('plain', plain)
      if (type === 'words') {
        sentence = data
        around()
        sign()
      }
    },
    update(f) {
      if (clock >= 0) clock += f.dt
      if (f.calm && clock >= 0) clock = 99
      const c = Math.max(0, clock)
      u.uForm.value = Math.min(1, c / SECONDS)
      u.uFly.value = f.leave
      u.uLevel.value = f.vis
      set.fade(f.vis)

      // writing: starts once the outline stands
      const w = Math.min(1, Math.max(0, (c - 1.5) / 3.4))
      pen.value = clock < 0 ? 0 : w < 1 ? (w < 0.5 ? 2 * w * w * 0.6 + w * 0.4 : 1 - (2 * (1 - w) * (1 - w) * 0.6 + (1 - w) * 0.4)) : 1
      nib.visible = pen.value > 0.001 && pen.value < 0.999
      if (nib.visible) {
        const [, x, y] = penAt(pen.value)
        const s = signature.material.uniforms.uSig.value
        nib.position.set(s.x + x * s.z, s.y + y * s.z, -0.35)
        // never a spot of light on the face
        const dx = (nib.position.x - u.uOff.value.x) / (215 * u.uPx.value)
        const dy = (nib.position.y - u.uOff.value.y + 235 * u.uPx.value) / (300 * u.uPx.value)
        nib.visible = onShirt ? signature.visible && u.uNight.value > 0.5 : dx * dx + dy * dy > 1
      }

      // one scan down the finished portrait, showing the photo as it is; by day it stops above the
      // dark name, which would vanish against the dark shirt
      u.uScanEnd.value = u.uNight.value > 0.5 ? 2000 : u.uName.value.x
      const scan = (c - 4.6) / 2.6
      u.uScan.value = !f.calm && scan > 0 && scan < 1 ? -60 + 700 * scan : -200

      // the pointer is a lens onto the photo
      const { pointer, size } = f
      local.px = (pointer.px - place.cx) / place.scale + 333
      local.py = (pointer.py - place.top) / place.scale
      const over = pointer.active && !f.calm && clock > 4 && f.inside && local.px > 40 && local.px < 630 && local.py > -40 && local.py < 640
      if (over !== lensed) emit('lens', (lensed = over)) // the cursor opens into a ring round it
      lens += ((over ? 1 : 0) - lens) * (1 - Math.exp(-f.dt * 7))
      const L = u.uLens.value
      const k = 1 - Math.exp(-f.dt * 14)
      if (lens < 0.02) {
        L.x = local.px
        L.y = local.py
      } else {
        L.x += (local.px - L.x) * k
        L.y += (local.py - L.y) * k
      }
      L.z = lens < 0.02 ? 0 : (lens * Math.min(105, size.h * 0.12)) / place.scale
    },
  }
}
