// The tile material: a glossy ceramic glaze with a hand-painted motif, where either face of a
// tile can show its piece of a screenshot instead. In the opening a tile starts as bare clay and the
// glaze is poured over it, from its middle outwards.

import { MeshPhysicalMaterial, MeshStandardMaterial, Vector4 } from 'three'
import { STAR_EDGE } from './shapes'

/** `faces` are the two sides of every tile: { tex, rect (cx, cy, half w, half h in tiles), mix }. */
export function createGlaze({ kind, light, faces, colors }) {
  const base = { color: 0xffffff, roughness: 0.34, metalness: 0 }
  const mat = light
    ? new MeshStandardMaterial({ ...base, roughness: 0.22 })
    : new MeshPhysicalMaterial({ ...base, clearcoat: 1, clearcoatRoughness: 0.09 })

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTexA: faces[0].tex,
      uTexB: faces[1].tex,
      uRectA: faces[0].rect,
      uRectB: faces[1].rect,
      uMixA: faces[0].mix,
      uMixB: faces[1].mix,
      uLine: colors.line,
      uCentre: colors.centre,
      uClay: colors.clay,
    })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 aHome;
        attribute vec4 aGlaze; // rgb + how strongly the motif is painted
        attribute float aFired; // 0 bare clay, 1 glazed all over
        varying vec2 vHome;
        varying vec4 vGlaze;
        varying vec3 vLocal;
        varying float vFace;
        varying float vFired;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vHome = aHome;
        vGlaze = aGlaze;
        vFired = aFired;
        vLocal = position;
        vFace = normal.z;`
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform vec4 uRectA;
        uniform vec4 uRectB;
        uniform float uMixA;
        uniform float uMixB;
        uniform vec3 uLine;
        uniform vec3 uCentre;
        varying vec2 vHome;
        varying vec4 vGlaze;
        varying vec3 vLocal;
        uniform vec3 uClay;
        varying float vFace;
        varying float vFired;
        float starField(vec2 p) {
          p = abs(p);
          return min(max(p.x, p.y), (p.x + p.y) * 0.70710678) / ${STAR_EDGE.toFixed(6)};
        }
        float band(float d, float at, float halfWidth) {
          float w = fwidth(d);
          return 1.0 - smoothstep(halfWidth - w, halfWidth + w, abs(d - at));
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float isFace = step(0.5, abs(vFace));
        bool sideA = vFace > 0.0;
        vec3 glaze = vGlaze.rgb;
        ${
          kind === 'star'
            ? `float d = starField(vLocal.xy);
        float ring = band(d, 0.70, 0.032);
        float w = fwidth(d);
        float dotIn = 1.0 - smoothstep(0.30 - w, 0.30 + w, d);`
            : `float d = starField(vec2(0.5) - abs(vLocal.xy));
        float ring = band(d, 1.24, 0.030);
        float q = (abs(vLocal.x) + abs(vLocal.y));
        float w = fwidth(q);
        float dotIn = 1.0 - smoothstep(0.075 - w, 0.075 + w, q);`
        }
        vec3 painted = mix(glaze, uLine, ring * 0.92);
        painted = mix(painted, uCentre, dotIn);
        glaze = mix(glaze, painted, isFace * vGlaze.a);

        vec4 rect = sideA ? uRectA : uRectB;
        vec2 wallPos = vHome + vec2(sideA ? vLocal.x : -vLocal.x, vLocal.y);
        vec2 uv = (wallPos - rect.xy) / (2.0 * rect.zw) + 0.5;
        vec2 dx = dFdx(uv);
        vec2 dy = dFdy(uv);
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        vec3 photo = sideA ? textureGrad(uTexA, uv, dx, dy).rgb : textureGrad(uTexB, uv, dx, dy).rgb;
        float showPhoto = isFace * inside * (sideA ? uMixA : uMixB);
        diffuseColor.rgb = mix(glaze, photo, showPhoto);
        float poured = vFired >= 1.0 ? 1.0 : 1.0 - smoothstep(vFired * 0.82 - 0.06, vFired * 0.82, length(vLocal.xy) + 0.02);
        diffuseColor.rgb = mix(uClay * (0.86 + 0.28 * vGlaze.g), diffuseColor.rgb, poured);`
      )
      // clay is matt, glaze is wet
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.95, roughnessFactor, poured);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= poured;
        #endif`
      )
  }
  mat.customProgramCacheKey = () => `glaze-${kind}-${light}`
  return mat
}

export const createFace = (blank) => ({
  tex: { value: blank },
  rect: { value: new Vector4(0, 0, 1, 1) },
  mix: { value: 0 },
})
