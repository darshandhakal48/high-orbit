import type * as THREE from "three";

import { GLSL_NOISE_3D } from "../config/shaders";

export const VORTEX_VERTEX_SHADER = /* glsl */ `
attribute float aAngle;
attribute float aRadius;
attribute float aHeight;
attribute float aSpeed;
attribute float aSize;
attribute vec3 aColor;

uniform float uTime;
uniform float uVortex;
uniform float uDissolve;
uniform float uPixelRatio;

varying vec3 vColor;
varying float vAlpha;

void main() {
  float tighten = mix(1.85, 0.72, uDissolve);
  float angle = aAngle + uTime * aSpeed * (1.2 + uVortex * 1.4) + aHeight * 0.55;
  float pulse = 1.0 + 0.14 * sin(uTime * 2.2 + aAngle * 3.0);
  float r = aRadius * tighten * pulse;

  float y = mod(aHeight + uTime * (0.45 + uVortex * 0.9) + 4.5, 9.8) - 4.2;

  vec3 pos = vec3(cos(angle) * r, y, sin(angle) * r);
  vColor = aColor;
  float edgeFade = smoothstep(-4.2, -2.6, y) * smoothstep(5.6, 3.4, y);
  vAlpha = uVortex * edgeFade * (0.55 + 0.45 * sin(uTime * 3.5 + aAngle * 5.0));

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  float dist = max(1.0, -mvPos.z);
  gl_PointSize = clamp(aSize * uPixelRatio * (170.0 / dist) * (0.7 + 0.6 * uVortex), 1.5, 16.0);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const VORTEX_FRAGMENT_SHADER = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5 || vAlpha < 0.005) discard;

  float core = smoothstep(0.2, 0.0, d);
  float halo = pow(max(0.0, 1.0 - d * 2.0), 2.4);
  vec3 col = mix(vColor, vec3(1.0, 0.96, 0.86), core * 0.65);

  gl_FragColor = vec4(col * 1.25, (halo * 0.85 + core * 0.9) * vAlpha);
}
`;

export const DICHROIC_SHELL_VERTEX = /* glsl */ `
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;

void main() {
  vLocalPos = position;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const DICHROIC_SHELL_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uDissolve;
uniform float uLightEmission;

varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;

${GLSL_NOISE_3D}

void main() {
  float n = fbm3(vLocalPos * 0.85 + vec3(0.0, uTime * 0.16, 0.0));
  float heightNorm = clamp((vLocalPos.y + 4.0) / 8.8, 0.0, 1.0);
  float field = mix(n, heightNorm, 0.45);
  float threshold = mix(-0.18, 1.18, uDissolve);

  if (field > threshold) discard;

  float edgeDist = threshold - field;
  float edgeGlow = (1.0 - smoothstep(0.0, 0.14, edgeDist)) * smoothstep(0.0, 0.08, uDissolve) * (1.0 - smoothstep(0.92, 1.0, uDissolve));

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndotv = abs(dot(N, V));
  float fresnel = pow(1.0 - ndotv, 3.3);

  float phase = ndotv * 5.2 + vLocalPos.y * 0.48 + uTime * 0.35;
  vec3 irid = 0.55 + 0.45 * cos(phase + vec3(0.0, 2.094, 4.188));
  vec3 glassRim = mix(vec3(0.76, 0.92, 1.0), irid, 0.42);

  vec3 L = normalize(vec3(0.45, 0.72, 0.65));
  vec3 H = normalize(L + V);
  float spec = pow(max(0.0, dot(N, H)), 112.0) * 1.55;

  vec3 edgeCol = mix(vec3(1.0, 0.78, 0.28), vec3(0.74, 0.36, 1.0), sin(vLocalPos.y * 2.0 + uTime * 4.0) * 0.5 + 0.5);

  vec3 col = glassRim * (0.04 + fresnel * 1.05) + vec3(1.0, 0.98, 0.94) * spec;
  col = mix(col, edgeCol * 1.9, edgeGlow);
  col *= (0.88 + 0.16 * uLightEmission);

  float alpha = clamp(0.010 + fresnel * 0.44 + spec * 0.58 + edgeGlow * 0.92, 0.0, 0.86);
  gl_FragColor = vec4(col, alpha);
}
`;

export const WATER_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uSloshX;
uniform float uSloshZ;
uniform float uBubble;

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vec3 pos = position;

  float topMask = smoothstep(-2.4, -1.55, pos.y);
  float waveA = sin(pos.x * 2.8 + uTime * 2.8) * cos(pos.z * 2.8 - uTime * 2.2) * 0.07;
  float boil = sin(pos.x * 6.5 + uTime * 11.5) * cos(pos.z * 6.5 - uTime * 9.5) * (0.03 + 0.13 * uBubble);
  float tiltSlosh = (pos.x * uSloshX + pos.z * uSloshZ) * 0.26;
  pos.y += (waveA + boil + tiltSlosh) * topMask;

  vLocalPos = pos;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const WATER_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uGlow;
uniform float uBubble;

varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${GLSL_NOISE_3D}

void main() {
  if (uGlow < 0.01) discard;

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);

  float caustic = fbm3(vLocalPos * 2.6 + vec3(0.0, -uTime * (0.65 + uBubble * 1.5), uTime * 0.3));
  vec3 deepAqua = vec3(0.04, 0.36, 0.56);
  vec3 brightCyan = vec3(0.18, 0.9, 0.88);
  vec3 violetTint = vec3(0.48, 0.28, 0.88);
  vec3 crimsonGlow = vec3(1.0, 0.28, 0.14);

  vec3 col = mix(deepAqua, brightCyan, smoothstep(0.26, 0.78, caustic));
  col = mix(col, violetTint, fresnel * 0.45);
  col += crimsonGlow * uBubble * (0.24 + 0.32 * smoothstep(0.45, 0.85, caustic));

  float meniscus = smoothstep(-1.72, -1.52, vLocalPos.y);
  col += vec3(0.84, 1.0, 0.98) * meniscus * 0.65;

  float alpha = clamp((0.48 + fresnel * 0.28 + meniscus * 0.22 + uBubble * 0.12) * uGlow, 0.0, 0.88);
  gl_FragColor = vec4(col * (0.95 + uBubble * 0.3), alpha);
}
`;

export const HERB_VERTEX_SHADER = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vWorldNormal;

void main() {
  vLocalPos = position;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const HERB_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uGlow;
uniform float uIgnite;

varying vec3 vLocalPos;
varying vec3 vWorldNormal;

${GLSL_NOISE_3D}

void main() {
  if (uGlow < 0.01) discard;

  float n = fbm3(vLocalPos * 6.5 + vec3(uTime * 0.18));
  float sparkle = smoothstep(0.66, 0.88, noise3D(vLocalPos * 22.0 + vec3(uTime * 0.5)));

  vec3 cosmicEmerald = vec3(0.12, 0.58, 0.36);
  vec3 violetPollen = vec3(0.56, 0.28, 0.86);
  vec3 goldDust = vec3(1.0, 0.84, 0.36);
  vec3 crimsonCherry = vec3(1.0, 0.16, 0.05);

  vec3 col = mix(cosmicEmerald, violetPollen, smoothstep(0.35, 0.72, n));
  col += goldDust * sparkle * 0.9;

  float emberPulse = 0.75 + 0.25 * sin(uTime * 9.5 + n * 8.0);
  vec3 ignited = mix(crimsonCherry, vec3(1.0, 0.74, 0.22), smoothstep(0.45, 0.82, n));
  col = mix(col, ignited * (1.65 * emberPulse), clamp(uIgnite * 1.18, 0.0, 1.0));

  gl_FragColor = vec4(col, uGlow);
}
`;

export const BUBBLE_VERTEX_SHADER = /* glsl */ `
attribute float aSeed;
attribute float aRadius;
attribute float aSpeed;

uniform float uTime;
uniform float uIntensity;
uniform float uPixelRatio;

varying float vAlpha;
varying float vSeed;

void main() {
  vSeed = aSeed;
  float cycle = fract(aSeed + uTime * aSpeed * (0.45 + uIntensity * 1.7));
  float y = mix(-3.45, -1.55, cycle);
  float r = aRadius * (0.45 + 0.55 * (1.0 - cycle * 0.32));
  float ang = aSeed * 18.8 + uTime * (1.6 + uIntensity * 2.5);

  vec3 pos = vec3(cos(ang) * r, y, sin(ang) * r);
  float fade = smoothstep(0.0, 0.14, cycle) * smoothstep(1.0, 0.84, cycle);
  vAlpha = fade * (0.22 + uIntensity * 0.48);

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  float dist = max(1.0, -mvPos.z);
  gl_PointSize = clamp((2.2 + fract(aSeed * 7.3) * 3.0) * (0.72 + uIntensity * 0.45) * uPixelRatio * (125.0 / dist), 2.0, 11.5);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const BUBBLE_FRAGMENT_SHADER = /* glsl */ `
varying float vAlpha;
varying float vSeed;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5 || vAlpha < 0.01) discard;

  float rim = smoothstep(0.24, 0.46, d) * smoothstep(0.5, 0.44, d);
  float glint = smoothstep(0.14, 0.0, length(uv - vec2(-0.14, -0.14)));
  vec3 col = mix(vec3(0.5, 0.98, 1.0), vec3(1.0, 0.82, 0.96), fract(vSeed * 3.7));
  col += vec3(1.0) * glint * 0.95;

  gl_FragColor = vec4(col, (rim * 0.88 + glint * 0.92 + 0.14) * vAlpha);
}
`;

export const PIPE_SMOKE_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vUv = uv;
  vLocalPos = position;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const PIPE_SMOKE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uFill;
uniform float uMode;

varying vec2 vUv;
varying vec3 vLocalPos;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${GLSL_NOISE_3D}

void main() {
  if (uIntensity < 0.005 || uFill < 0.005) discard;

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float centerThickness = pow(abs(dot(N, V)), 0.65);

  float pathT = 0.0;
  vec3 sampleP = vLocalPos;

  if (uMode < 0.5) {
    pathT = 1.0 - vUv.x;
    sampleP = vLocalPos * 2.6 + vec3(0.0, uTime * 4.4, uTime * 1.1);
  } else if (uMode < 1.5) {
    pathT = clamp((vLocalPos.y + 1.52) / 1.18, 0.0, 1.0);
    float swirlAng = uTime * 1.35 + pathT * 2.8;
    vec3 rotPos = vec3(
      vLocalPos.x * cos(swirlAng) - vLocalPos.z * sin(swirlAng),
      vLocalPos.y,
      vLocalPos.x * sin(swirlAng) + vLocalPos.z * cos(swirlAng)
    );
    sampleP = rotPos * 1.65 - vec3(0.0, uTime * 2.1, 0.0);
  } else {
    pathT = vUv.x;
    float twist = vUv.y * 6.28318 + vUv.x * 5.2 - uTime * 2.2;
    sampleP = vec3(cos(twist) * 1.25, vUv.x * 5.4 - uTime * 4.1, sin(twist) * 1.25);
  }

  float frontMask = smoothstep(uFill + 0.14, uFill - 0.16, pathT);
  if (frontMask < 0.005) discard;

  float n1 = fbm3(sampleP);
  float n2 = fbm3(sampleP * 2.15 + vec3(3.1, -uTime * 1.4, 1.7));
  float billow = smoothstep(0.18, 0.86, n1 * 0.65 + n2 * 0.52);

  vec3 milkyCore = vec3(0.95, 0.96, 0.99);
  vec3 warmEmberSmoke = vec3(1.0, 0.84, 0.64);
  vec3 aquaWaterTint = vec3(0.76, 0.97, 0.98);
  vec3 lilacMist = vec3(0.90, 0.82, 1.0);

  vec3 col = mix(vec3(0.74, 0.78, 0.88), milkyCore, billow);
  if (uMode < 0.5) {
    col = mix(col, warmEmberSmoke, (1.0 - smoothstep(0.0, 0.42, pathT)) * 0.48);
  } else if (uMode < 1.5) {
    col = mix(col, aquaWaterTint, (1.0 - smoothstep(0.0, 0.45, pathT)) * 0.34);
    col = mix(col, lilacMist, smoothstep(0.55, 0.95, n2) * 0.24);
  } else {
    col = mix(col, lilacMist, smoothstep(0.52, 0.92, n2) * 0.26);
    col = mix(col, aquaWaterTint, smoothstep(0.58, 0.95, n1) * 0.18);
  }

  float endSoft = uMode > 1.5
    ? smoothstep(0.0, 0.06, pathT) * smoothstep(1.02, 0.96, pathT)
    : (uMode > 0.5 ? smoothstep(0.0, 0.1, pathT) * smoothstep(1.0, 0.88, pathT) : smoothstep(0.0, 0.05, pathT) * smoothstep(1.0, 0.86, pathT));

  float baseDensity = uMode < 0.5 ? 0.82 : (uMode < 1.5 ? 0.72 : 0.88);
  float alpha = clamp((0.34 + billow * 0.66) * (0.44 + centerThickness * 0.56) * frontMask * endSoft * baseDensity * uIntensity, 0.0, 0.90);
  gl_FragColor = vec4(col, alpha);
}
`;

export const PIPE_WISP_VERTEX = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute float aSeed;

uniform float uPixelRatio;

varying float vAlpha;
varying float vSeed;

void main() {
  vAlpha = aAlpha;
  vSeed = aSeed;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  float dist = max(1.0, -mvPos.z);
  gl_PointSize = clamp(aSize * uPixelRatio * (190.0 / dist), 3.0, 42.0);
  gl_Position = projectionMatrix * mvPos;
}
`;

export const PIPE_WISP_FRAGMENT = /* glsl */ `
varying float vAlpha;
varying float vSeed;

void main() {
  if (vAlpha < 0.005) discard;
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  float soft = pow(max(0.0, 1.0 - d * 2.0), 1.85);
  vec3 milky = mix(vec3(0.92, 0.95, 0.99), vec3(0.96, 0.88, 1.0), fract(vSeed * 3.7) * 0.35);
  milky = mix(milky, vec3(0.84, 0.98, 1.0), fract(vSeed * 7.1) * 0.25);
  gl_FragColor = vec4(milky, soft * vAlpha);
}
`;

export function injectDissolveIntoMaterial(
  mat: THREE.Material,
  sharedUniforms: { uTime: { value: number }; uDissolve: { value: number } },
): void {
  mat.onBeforeCompile = (shader): void => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uDissolve = sharedUniforms.uDissolve;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vBongLocalPos;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vBongLocalPos = position;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uTime;
         uniform float uDissolve;
         varying vec3 vBongLocalPos;
         ${GLSL_NOISE_3D}`,
      )
      .replace(
        "#include <dithering_fragment>",
        `float bNoise = fbm3(vBongLocalPos * 0.85 + vec3(0.0, uTime * 0.16, 0.0));
         float bHeight = clamp((vBongLocalPos.y + 4.0) / 8.8, 0.0, 1.0);
         float bField = mix(bNoise, bHeight, 0.45);
         float bThresh = mix(-0.18, 1.18, uDissolve);
         if (bField > bThresh) discard;
         float bEdge = (1.0 - smoothstep(0.0, 0.12, bThresh - bField)) * smoothstep(0.0, 0.08, uDissolve) * (1.0 - smoothstep(0.92, 1.0, uDissolve));
         gl_FragColor.rgb += mix(vec3(1.0, 0.76, 0.28), vec3(0.76, 0.35, 1.0), 0.5) * bEdge * 2.0;
         #include <dithering_fragment>`,
      );
  };
}

