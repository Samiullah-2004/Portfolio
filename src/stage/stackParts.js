// The drawn parts of the atom: glass chips with logos, orbit lines, threads of light.
// Each is one draw call; positions are written into plain arrays by acts/stack.js.

import * as THREE from 'three'

// Lines are drawn where they are, but tested a little further back, so they pass behind the chips they carry
const behind = /* glsl */ `
  void setBehind(vec4 mv, float by) {
    gl_Position = projectionMatrix * mv;
    vec4 back = projectionMatrix * (mv - vec4(0., 0., by, 0.));
    gl_Position.z = back.z / back.w * gl_Position.w;
  }`

const instanced = (base, count, fields) => {
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = base.index
  geo.setAttribute('position', base.attributes.position)
  geo.instanceCount = count
  const out = { geo }
  for (const [name, size] of Object.entries(fields)) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size)
    a.setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute(name, a)
    out[name] = a
  }
  return out
}

/** Chips always face the camera. aPos = x, y, z, size; aState = lit 0..1, hot 0..1 */
export function createChips({ holo, count, none }) {
  const u = { ...holo.u, uMap: { value: none }, uGrid: { value: new THREE.Vector2(1, 1) } }
  const parts = instanced(new THREE.PlaneGeometry(2, 2), count, { aPos: 4, aState: 2, aCell: 4, aMono: 1 })
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    alphaToCoverage: true,
    vertexShader: /* glsl */ `
      attribute vec4 aPos, aCell; attribute vec2 aState; attribute float aMono;
      varying vec2 vP, vDay, vNight; varying vec2 vState; varying float vMono;
      void main() {
        vP = position.xy; vDay = aCell.xy; vNight = aCell.zw; vState = aState; vMono = aMono;
        vec4 mv = modelViewMatrix * vec4(aPos.xyz, 1.);
        mv.xy += position.xy * aPos.w * .5;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec2 uGrid; uniform vec3 uGlow, uGround, uInk; uniform float uNight, uTime;
      varying vec2 vP, vDay, vNight; varying vec2 vState; varying float vMono;
      void main() {
        vec2 q = abs(vP);
        float d = min(1. - max(q.x, q.y), (1.62 - q.x - q.y) * .7071); // corners cut
        float w = fwidth(d);
        float a = smoothstep(-w * .5, w * .5, d - .015);
        if (a < .01) discard;
        float lit = vState.x, hot = vState.y;

        // a dark (or, by day, white) glass plate with a slanting reflection
        float shine = smoothstep(-.1, .9, vP.y * .8 - vP.x * .35) * .5 + smoothstep(.03, .0, abs(vP.y * .8 - vP.x * .35 - .42)) * .22;
        vec3 plate = mix(vec3(.93, .955, .965) - .06 * (1. - shine), vec3(.013, .019, .025) + vec3(.030, .046, .058) * shine, uNight);
        plate = mix(plate, uGlow, hot * mix(.07, .1, uNight));
        float edge = smoothstep(.055 + w, .055 - w * .3, d);
        float inner = exp(-max(0., d - .04) * 9.);
        plate += uGlow * inner * mix(-.05, .13 + hot * .2, uNight);
        plate = mix(plate, uGlow, edge * mix(.35, 1., max(hot, lit * .55)));

        vec2 uv = vP * (.74 - hot * .06) + .5; // the logo keeps some glass around it
        vec4 logo = texture2D(uMap, mix(vDay, vNight, uNight) + clamp(uv, .01, .99) * uGrid, -.7);
        logo.a *= step(max(abs(uv.x - .5), abs(uv.y - .5)), .49);
        vec3 ink = mix(logo.rgb, uInk, vMono);
        vec3 c = mix(plate, ink, logo.a);
        c = mix(uGround, c, mix(.3, 1., lit));
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(parts.geo, mat)
  mesh.frustumCulled = false
  return { mesh, u, ...parts }
}

/** Orbit lines. aTurn = quaternion; aRing = radius, strength, phase, ticks */
export function createRings({ holo, set, count }) {
  const seg = 180
  const pos = []
  const index = []
  for (let i = 0; i <= seg; i++) for (const s of [-1, 1]) pos.push(i / seg, s, 0)
  for (let i = 0; i < seg; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  const base = new THREE.BufferGeometry()
  base.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  base.setIndex(index)
  const parts = instanced(base, count, { aTurn: 4, aRing: 4 })
  const mat = set.add(
    new THREE.ShaderMaterial({
      uniforms: { ...holo.u, uLevel: set.uLevel },
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec4 aTurn, aRing; varying float vS, vT; varying vec3 vRing; varying float vNear;
        ${behind}
        vec3 turn(vec3 v, vec4 q) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
        void main() {
          float a = position.x * 6.283185;
          vS = position.y; vT = position.x; vRing = aRing.yzw;
          vec3 p = turn(vec3(cos(a), sin(a), 0.) * (aRing.x + position.y * .07), aTurn);
          vNear = smoothstep(-1.1, 1., p.z / aRing.x);
          setBehind(modelViewMatrix * vec4(p, 1.), .3);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uGlow, uInk; uniform float uLevel, uNight; varying float vS, vT; varying vec3 vRing; varying float vNear;
        void main() {
          float w = fwidth(vS);
          float line = smoothstep(w * 1.25, w * .4, abs(vS));
          // two points of light run round the orbit and leave a trail
          float run = fract(vT * 2. - vRing.y);
          float trail = pow(run, 7.);
          float body = exp(-abs(vS) * 5.) * trail * .5 + smoothstep(w * 2.4, w, abs(vS)) * trail;
          float n = vRing.z;
          float tick = n > 0. ? smoothstep(.02, .0, abs(fract(vT * n + .5) - .5) / n * 90.) * step(.2, vS) * step(vS, .8) : 0.;
          float a = (line * .34 + body + tick * .4) * vRing.x * mix(.25, 1., vNear);
          gl_FragColor = vec4(mix(uGlow, uInk, trail * line * .6 * uNight), clamp(a, 0., 1.) * uLevel);
          #include <colorspace_fragment>
        }`,
    })
  )
  const mesh = new THREE.Mesh(parts.geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  return { mesh, ...parts }
}

/** Threads of light from a picked chip to its companions. aA, aC, aB = start, bend, end; aOn = drawn 0..1 */
export function createThreads({ holo, set, count }) {
  const seg = 36
  const pos = []
  const index = []
  for (let i = 0; i <= seg; i++) for (const s of [-1, 1]) pos.push(i / seg, s, 0)
  for (let i = 0; i < seg; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  const base = new THREE.BufferGeometry()
  base.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  base.setIndex(index)
  const parts = instanced(base, count, { aA: 3, aC: 3, aB: 3, aOn: 2 })
  const mat = set.add(
    new THREE.ShaderMaterial({
      uniforms: { ...holo.u, uLevel: set.uLevel },
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute vec3 aA, aC, aB; attribute vec2 aOn; varying float vS, vT; varying vec2 vOn;
        ${behind}
        vec3 at(float t) { return mix(mix(aA, aC, t), mix(aC, aB, t), t); }
        void main() {
          vS = position.y; vT = position.x; vOn = aOn;
          vec4 p = modelViewMatrix * vec4(at(position.x), 1.);
          vec4 q = modelViewMatrix * vec4(at(position.x + .01), 1.);
          vec2 d = normalize(q.xy - p.xy + 1e-5);
          p.xy += vec2(-d.y, d.x) * position.y * .055;
          setBehind(p, .22);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uGlow, uInk; uniform float uLevel, uTime, uNight; varying float vS, vT; varying vec2 vOn;
        void main() {
          float w = fwidth(vS);
          float line = smoothstep(.12 + w, .12 - w * .3, abs(vS));
          float soft = exp(-abs(vS) * 4.) * (1. - abs(vS));
          float spark = pow(fract(vT * 1.2 - uTime * .55 - vOn.y), 12.);
          float drawn = smoothstep(vOn.x + .001, vOn.x - .06, vT);
          float tip = smoothstep(.1, 0., abs(vT - vOn.x)) * step(vOn.x, .98);
          float a = (line * .75 + soft * (.22 + spark * .9 + tip)) * drawn * step(.002, vOn.x);
          gl_FragColor = vec4(mix(uGlow, uInk, (spark * line + tip) * uNight), a * uLevel);
          #include <colorspace_fragment>
        }`,
    })
  )
  const mesh = new THREE.Mesh(parts.geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return { mesh, ...parts }
}
