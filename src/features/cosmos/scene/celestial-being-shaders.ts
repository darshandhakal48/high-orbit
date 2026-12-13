import { GLSL_NOISE_3D } from "../config/shaders";

export const CRYSTAL_SKINNED_VERTEX = /* glsl */ `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>

varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vBindPos;

void main() {
  vBindPos = position;

  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>

  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>

  vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const CRYSTAL_SKINNED_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uReveal;
uniform float uIgnition;
uniform float uLightEmission;
uniform float uIsHead;
uniform float uIsTorso;
uniform float uIsHand;
uniform float uHandEnergy;

varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vBindPos;

${GLSL_NOISE_3D}

void main() {
  float yNorm = clamp((vBindPos.y - 1.04) / 0.82, 0.0, 1.0);
  float dissolveNoise = fbm3(vBindPos * 9.5 + vec3(0.0, -uTime * 0.16, 0.0));
  float revealEdge = mix(-0.18, 1.24, uReveal);
  float maskVal = yNorm + (dissolveNoise - 0.5) * 0.2;

  if (maskVal > revealEdge) discard;

  float edgeSoft = smoothstep(0.0, 0.065, revealEdge - maskVal);
  float edgeBand = (1.0 - smoothstep(0.0, 0.12, revealEdge - maskVal))
                 * smoothstep(0.0, 0.08, uReveal)
                 * (1.0 - smoothstep(0.93, 1.0, uReveal));

  float isCentralTorso = 1.0 - smoothstep(0.155, 0.23, abs(vBindPos.x));
  float mistNoise = (fbm3(vBindPos * 12.5 + vec3(uTime * 0.05, -uTime * 0.24, 0.0)) - 0.5) * 0.12;
  float torsoFade = smoothstep(1.16, 1.42, vBindPos.y + mistNoise);
  float bottomFade = mix(1.0, torsoFade, uIsTorso * isCentralTorso);
  if (bottomFade < 0.025) discard;

  float mistFringe = uIsTorso * isCentralTorso * (1.0 - torsoFade) * smoothstep(0.02, 0.45, torsoFade) * 1.9;

  float collarRegion = uIsTorso * smoothstep(1.48, 1.56, vBindPos.y) * (1.0 - smoothstep(0.08, 0.16, abs(vBindPos.x)));
  float cuffRegion = uIsTorso * smoothstep(0.36, 0.44, abs(vBindPos.x)) * smoothstep(1.18, 1.06, vBindPos.y);
  float seamSoften = 1.0 - clamp(collarRegion * 0.65 + cuffRegion * 0.55, 0.0, 0.72);

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndotv = max(0.0, dot(N, V));
  float fresnel = pow(1.0 - ndotv, 2.35);
  float sharpRim = pow(1.0 - ndotv, 4.4);

  vec3 keyL = normalize(vec3(0.54, 0.52, 0.66));
  vec3 rimL = normalize(vec3(-0.74, 0.36, -0.44));
  vec3 fillL = normalize(vec3(-0.44, -0.18, 0.88));

  float keyDiff = max(0.0, dot(N, keyL));
  float keyHalf = pow(max(0.0, dot(N, keyL) * 0.5 + 0.5), 1.6);
  float rimDiff = max(0.0, dot(N, rimL));
  float fillDiff = max(0.0, dot(N, fillL));

  float specSharp = pow(max(0.0, dot(N, normalize(keyL + V))), 64.0) * seamSoften;
  float specBroad = pow(max(0.0, dot(N, normalize(keyL + V))), 16.0) * seamSoften;
  float specFill = pow(max(0.0, dot(N, normalize(fillL + V))), 38.0) * seamSoften;

  vec3 refractDir = normalize(-V - N * 0.32);
  vec3 innerP1 = vBindPos * 9.2 + refractDir * 0.45;
  vec3 innerP2 = vBindPos * 18.5 + refractDir * 0.86;

  float nebA = fbm3(innerP1 + vec3(uTime * 0.045, -uTime * 0.065, uTime * 0.025));
  float nebB = fbm3(innerP2 - vec3(uTime * 0.035, uTime * 0.055, -uTime * 0.035));
  float nebulaFilaments = smoothstep(0.44, 0.86, nebA * 0.62 + nebB * 0.54);
  float innerStars = smoothstep(0.86, 0.97, noise3D(innerP2 * 4.8 + vec3(0.0, uTime * 0.04, 0.0)));
  float microGlint = smoothstep(0.90, 0.985, noise3D(vBindPos * 150.0 - V * 1.4));

  float veinA = fbm3(vBindPos * 14.5 + vec3(0.0, uTime * 0.025, 0.0));
  float veinB = fbm3(vBindPos * 23.0 - vec3(uTime * 0.02, 0.0, uTime * 0.02));
  float veinRidges = pow(1.0 - abs(veinA * 2.0 - 1.0), 26.0) * 0.72
                   + pow(1.0 - abs(veinB * 2.0 - 1.0), 30.0) * 0.56;

  vec3 gridP = vBindPos * 28.0;
  float lineA = pow(1.0 - abs(fract(gridP.x * 0.7 + gridP.y * 0.45 + veinA * 0.42) * 2.0 - 1.0), 34.0);
  float lineB = pow(1.0 - abs(fract(gridP.y * 0.75 - gridP.z * 0.55 + veinB * 0.38) * 2.0 - 1.0), 34.0);
  float constMesh = clamp((lineA + lineB) * smoothstep(0.32, 0.78, veinA), 0.0, 1.0) * 0.55;

  float veinNodes = smoothstep(0.895, 0.978, noise3D(vBindPos * 68.0 + vec3(0.0, uTime * 0.015, 0.0)));
  float veinPulse = 0.76 + 0.24 * sin(uTime * 1.25 - vBindPos.y * 12.0 + abs(vBindPos.x) * 8.5);
  float veinWeight = mix(0.92, 0.34, uIsHead);

  float handDist = length(vec2(abs(vBindPos.x) - 0.45, vBindPos.y - 1.069));
  float fingerGradient = smoothstep(0.122, 0.188, handDist) * uIsHand;
  float tipStarlight = smoothstep(0.162, 0.222, handDist) * uIsHand;
  float tipSparkle = smoothstep(0.84, 0.965, noise3D(vBindPos * 105.0 + vec3(uTime * 0.3, -uTime * 0.38, 0.0))) * fingerGradient;

  vec3 crystalVoid = vec3(0.016, 0.022, 0.058);
  vec3 deepSapphire = vec3(0.042, 0.115, 0.285);
  vec3 cosmicIndigo = vec3(0.18, 0.105, 0.38);
  vec3 nebulaPlum = vec3(0.42, 0.16, 0.46);
  vec3 iceCyan = vec3(0.42, 0.86, 0.98);
  vec3 softSlate = vec3(0.56, 0.64, 0.92);
  vec3 starGold = vec3(0.98, 0.82, 0.48);

  vec3 interior = mix(crystalVoid, deepSapphire, smoothstep(0.26, 0.78, nebA));
  interior = mix(interior, cosmicIndigo, nebulaFilaments * 0.62);
  interior = mix(interior, nebulaPlum, smoothstep(0.68, 0.95, nebA * nebB * 1.85) * 0.42);

  float bodyDepth = mix(0.86, 1.0, uIsHead);
  vec3 sculpted = interior * bodyDepth * (0.42 + keyDiff * 0.96 + keyHalf * 0.20 + fillDiff * 0.20);
  sculpted += mix(iceCyan, softSlate, 0.5) * (specBroad * 0.24 + rimDiff * 0.26);
  sculpted += vec3(0.92, 0.96, 1.0) * (specSharp * 0.74 + specFill * 0.18);
  sculpted += mix(starGold, iceCyan, 0.5) * (innerStars * 0.85 + microGlint * 0.36);

  vec3 veinCol = mix(iceCyan, starGold, 0.48 + 0.28 * sin(vBindPos.y * 16.0 + uTime * 0.65));
  sculpted += veinCol * (veinRidges + constMesh) * veinPulse * veinWeight * (0.85 + uHandEnergy * 0.35);
  sculpted += vec3(1.0, 0.94, 0.82) * veinNodes * (veinWeight + 0.18) * 1.15;

  float handBoost = 0.78 + uHandEnergy * 0.48;
  vec3 tipCol = mix(iceCyan, starGold, 0.48 + 0.22 * sin(uTime * 2.1 + handDist * 22.0));
  sculpted += iceCyan * fingerGradient * 0.26 * handBoost;
  sculpted += tipCol * tipStarlight * 0.66 * handBoost;
  sculpted += vec3(1.0, 0.96, 0.86) * tipSparkle * 0.92 * handBoost;

  vec3 crystalRim = mix(iceCyan, softSlate, smoothstep(0.18, 0.86, yNorm));
  crystalRim = mix(crystalRim, starGold, 0.18 * (0.5 + 0.5 * sin(vBindPos.y * 14.0 + uTime * 0.45)));
  vec3 col = sculpted + crystalRim * fresnel * (0.72 * seamSoften + 0.18 * uIsHead)
           + vec3(0.84, 0.93, 1.0) * sharpRim * (0.48 * seamSoften + 0.12 * uIsHead);

  col += mix(cosmicIndigo, iceCyan, 0.52) * mistFringe * 0.52;

  if (uIgnition > 0.005 && uIsHead > 0.5) {
    float faceFront = smoothstep(0.03, 0.12, vBindPos.z);
    float eyeBand = exp(-pow((vBindPos.y - 1.72) / 0.075, 2.0));
    float crimsonBounce = faceFront * eyeBand * (0.35 + 0.65 * max(0.0, N.z));
    col += vec3(1.0, 0.14, 0.08) * crimsonBounce * uIgnition * 0.68;
  }

  col += mix(iceCyan, starGold, 0.52) * edgeBand * 1.55;
  col *= (0.86 + 0.16 * uLightEmission);

  float baseAlpha = mix(0.72, 0.80, uIsHead) + fresnel * 0.18 + specSharp * 0.14 + tipStarlight * 0.14 + edgeBand * 0.2;
  float alpha = clamp(baseAlpha * bottomFade * edgeSoft * mix(1.0, 0.78, cuffRegion), 0.0, 0.96);
  gl_FragColor = vec4(col, alpha);
}
`;

export const COSMIC_EYE_VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vUv = uv;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>

  #include <begin_vertex>
  #include <skinning_vertex>

  vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const COSMIC_EYE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uReveal;
uniform float uIgnition;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  if (uReveal < 0.12) discard;

  vec2 d = vUv - vec2(0.50, 0.495);
  float r = length(d);
  float angle = atan(d.y, d.x);

  float irisMask = smoothstep(0.24, 0.205, r);
  float limbal = smoothstep(0.245, 0.215, r) * smoothstep(0.165, 0.205, r);
  float pupilMask = smoothstep(0.098, 0.072, r);

  float fibers = 0.5 + 0.5 * sin(angle * 28.0 + sin(r * 45.0) * 1.4 + uTime * 0.6);
  float innerRing = smoothstep(0.14, 0.09, r) * (1.0 - pupilMask);

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(vec3(0.52, 0.58, 0.72));
  float diff = 0.52 + 0.48 * max(0.0, dot(N, L));
  float corneaSpec = pow(max(0.0, dot(N, normalize(L + V))), 90.0);

  vec3 scleraCol = vec3(0.66, 0.78, 0.94) * diff;
  vec3 irisOuter = vec3(0.10, 0.52, 0.82);
  vec3 irisInner = vec3(0.38, 0.95, 0.98);
  vec3 irisGold = vec3(1.0, 0.84, 0.42);
  vec3 irisCol = mix(irisOuter, irisInner, fibers * 0.75 + 0.15);
  irisCol = mix(irisCol, irisGold, innerRing * 0.65);

  vec3 igniteIris = mix(vec3(0.95, 0.04, 0.02), vec3(1.0, 0.48, 0.14), fibers * 0.65 + innerRing * 0.55) * 1.55;
  irisCol = mix(irisCol, igniteIris, uIgnition);

  vec3 col = mix(scleraCol, irisCol, irisMask);
  col = mix(col, vec3(0.04, 0.07, 0.18), limbal * (1.0 - uIgnition * 0.75) * 0.75);
  vec3 pupilCol = mix(vec3(0.02, 0.02, 0.06), vec3(1.0, 0.78, 0.52) * 1.35, uIgnition);
  col = mix(col, pupilCol, pupilMask);
  col += vec3(1.0) * corneaSpec * 0.95;

  float alpha = smoothstep(0.12, 0.42, uReveal);
  gl_FragColor = vec4(col, alpha);
}
`;

export const CRIMSON_LASER_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

export const CRIMSON_LASER_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform float uCoreMode;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  if (uIntensity <= 0.005) discard;

  float surgeA = 0.7 + 0.3 * sin(vUv.y * 34.0 - uTime * 36.0);
  float surgeB = 0.78 + 0.22 * sin(vUv.y * 16.0 - uTime * 22.0 + vUv.x * 12.56);
  float flicker = 0.92 + 0.08 * sin(uTime * 46.0);
  float endFade = smoothstep(0.0, 0.03, vUv.y) * smoothstep(1.0, 0.94, vUv.y);

  vec3 N = normalize(vNormal);
  vec3 V = normalize(-vViewPos);
  float centerHot = pow(abs(dot(N, V)), mix(1.15, 0.75, uCoreMode));

  if (uCoreMode < 0.5) {
    vec3 darkRuby = vec3(0.68, 0.0, 0.02);
    vec3 vividCrimson = vec3(0.98, 0.04, 0.04);
    vec3 hotScarlet = vec3(1.0, 0.22, 0.08);
    vec3 col = mix(darkRuby, vividCrimson, smoothstep(0.12, 0.62, centerHot * surgeA));
    col = mix(col, hotScarlet, smoothstep(0.62, 0.95, centerHot * surgeB));

    float alpha = clamp((0.34 + centerHot * 0.64) * endFade * flicker * uIntensity, 0.0, 0.92);
    gl_FragColor = vec4(col * 1.12, alpha);
  } else {
    vec3 scarlet = vec3(1.0, 0.14, 0.04);
    vec3 moltenOrange = vec3(1.0, 0.54, 0.16);
    vec3 warmCore = vec3(1.0, 0.84, 0.56);
    vec3 col = mix(scarlet, moltenOrange, smoothstep(0.2, 0.72, centerHot * surgeA));
    col = mix(col, warmCore, smoothstep(0.75, 0.98, centerHot * surgeB));

    float alpha = clamp((0.30 + centerHot * 0.70) * endFade * flicker * uIntensity, 0.0, 0.92);
    gl_FragColor = vec4(col * 1.18, alpha);
  }
}
`;

