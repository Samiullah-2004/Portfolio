// Fine dust in the air everywhere. It is wrapped around the camera, so it never ends, and each
// grain stretches into a streak when the camera flies.

import * as THREE from 'three'

export function createDust(holo, count) {
  const box = new THREE.Vector3(46, 30, 60)
  const pos = new Float32Array(count * 6)
  const end = new Float32Array(count * 2)
  const seed = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const x = Math.random() * box.x
    const y = Math.random() * box.y
    const z = Math.random() * box.z
    pos.set([x, y, z, x, y, z], i * 6)
    end.set([0, 1], i * 2)
    const s = Math.random()
    seed.set([s, s], i * 2)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  const uniforms = {
    uTime: holo.u.uTime,
    uTint: holo.u.uGlow,
    uNight: holo.u.uNight,
    uCam: { value: new THREE.Vector3() },
    uVel: { value: new THREE.Vector3() },
    uBox: { value: box },
    uLevel: { value: 1 },
  }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aEnd; attribute float aSeed;
      uniform float uTime; uniform vec3 uCam, uVel, uBox;
      varying float vA;
      void main() {
        vec3 drift = vec3(sin(uTime * .11 + aSeed * 40.), cos(uTime * .09 + aSeed * 70.), sin(uTime * .07 + aSeed * 20.)) * .6;
        vec3 p = mod(position + drift - uCam, uBox) - uBox * .5;
        float speed = length(uVel);
        // a grain is a tiny dash at rest and a streak along the flight when moving
        vec3 tail = uVel * .045 + vec3(0., .022, 0.);
        p += tail * aEnd;
        vec4 mv = viewMatrix * vec4(p + uCam, 1.);
        gl_Position = projectionMatrix * mv;
        float d = length(p);
        vA = smoothstep(26., 12., d) * smoothstep(.6, 3., d) * mix(.18, .85, aSeed * aSeed) * mix(1., .25, aEnd * min(1., speed * .1));
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint; uniform float uLevel, uNight; varying float vA;
      void main() {
        gl_FragColor = vec4(uTint, vA * uLevel * mix(.55, .7, uNight));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.LineSegments(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -5
  return {
    mesh,
    uniforms,
    update(cam, vel, level) {
      uniforms.uCam.value.copy(cam)
      uniforms.uVel.value.copy(vel)
      uniforms.uLevel.value = level
      mesh.visible = level > 0.01
    },
  }
}
