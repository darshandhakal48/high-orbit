import * as THREE from "three";

import { GLSL_NOISE_3D } from "../config/shaders";

export interface PsychedelicSmokeController {
  root: THREE.Group;
  update: (params: {
    elapsed: number;
    exhaleIntensity: number;
    psychedelicWave: number;
    psychedelicWaveRadius: number;
    lipsWorldPos: THREE.Vector3;
    bowlWorldPos: THREE.Vector3;
    turbulence?: number;
    lightEmission?: number;
  }) => void;
  dispose: () => void;
}

const SMOKE_PLUME_VERTEX = /* glsl */ `
attribute float aSeed;
attribute float aSpeed;
attribute float aSpread;
attribute float aSource;
attribute vec3 aColorA;
attribute vec3 aColorB;

uniform float uTime;
uniform float uExhale;
uniform float uTurbulence;
uniform float uPixelRatio;
uniform float uMaxPointSize;
uniform vec3 uLipsOrigin;
uniform vec3 uBowlOrigin;

varying vec3 vColor;
varying float vAlpha;
varying float vAge;
varying float vSeed;

void main() {
  vSeed = aSeed;
  float age = fract(aSeed + uTime * aSpeed * (0.14 + uExhale * 0.16));
  vAge = age;

  vec3 origin = mix(uLipsOrigin, uBowlOrigin, aSource);

  float angle = aSeed * 18.8495 + age * (4.2 + uTurbulence * 2.2) + uTime * 0.55;
  float expand = pow(age, 0.85) * (6.5 + aSpread * 24.0) * (0.55 + uExhale * 0.65);

  float curlX = sin(age * 7.5 + aSeed * 12.0 + uTime * 1.1) * 2.4 * uTurbulence * age;
  float curlY = cos(age * 6.2 + aSeed * 9.0 - uTime * 0.9) * 2.0 * uTurbulence * age;
  float curlZ = sin(age * 5.8 - aSeed * 15.0 + uTime * 0.8) * 2.2 * uTurbulence * age;

  vec3 drift = vec3(
    cos(angle) * expand * mix(0.58, 0.82, aSource) + curlX,
    age * mix(8.2, 5.5, aSource) + sin(angle * 0.7) * expand * 0.24 + curlY,
    age * mix(18.5, 5.2, aSource) + abs(sin(angle)) * expand * 0.42 + curlZ
  );

  vec3 pos = origin + drift;

  float colorCycle = 0.5 + 0.5 * sin(age * 5.0 + uTime * 0.9 + aSeed * 6.2831);
  vColor = mix(aColorA, aColorB, colorCycle);

  float fadeIn = smoothstep(0.0, 0.12, age);
  float fadeOut = smoothstep(1.0, 0.34, age);
  vAlpha = fadeIn * fadeOut * uExhale * mix(0.42, 0.24, aSource);

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  float dist = max(1.0, -mvPos.z);
  float puffScale = mix(18.0, 68.0, pow(age, 0.62)) * (0.76 + 0.45 * aSpread);
  gl_PointSize = vAlpha <= 0.004
    ? 0.0
    : clamp(puffScale * uPixelRatio * (52.0 / dist), 5.0, uMaxPointSize);
  gl_Position = projectionMatrix * mvPos;
}
`;

const SMOKE_PLUME_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uLightEmission;

varying vec3 vColor;
varying float vAlpha;
varying float vAge;
varying float vSeed;

void main() {
  if (vAlpha <= 0.004) discard;

  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;

  float ang = atan(uv.y, uv.x) + vAge * 1.9 + vSeed * 6.2831;
  float curl = 0.86 + 0.14 * sin(ang * 2.0 + uTime * 1.1 + vSeed * 5.0);
  float soft = smoothstep(0.5, 0.04, d) * pow(max(0.0, 1.0 - d * 2.0), 1.65) * curl;

  float emissionGain = mix(0.86, 1.26, clamp((uLightEmission - 0.2) / 1.4, 0.0, 1.0));
  vec3 col = vColor * (0.94 + 0.24 * smoothstep(0.42, 0.0, d)) * emissionGain;
  gl_FragColor = vec4(col, clamp(soft * vAlpha * 1.15, 0.0, 0.78));
}
`;

const RIBBON_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uExhale;
uniform float uTurbulence;
uniform float uPhase;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vUv = uv;
  vec3 pos = position;

  float distMask = smoothstep(0.0, 0.9, uv.x);
  pos.x += sin(uv.x * 9.0 - uTime * 1.8 + uPhase) * 1.35 * uTurbulence * distMask;
  pos.y += cos(uv.x * 7.5 - uTime * 1.5 + uPhase * 1.4) * 1.15 * uTurbulence * distMask;
  pos.z += sin(uv.x * 6.0 + uTime * 1.2 - uPhase) * 0.9 * uTurbulence * distMask;

  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RIBBON_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uExhale;
uniform float uPhase;
uniform float uLightEmission;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${GLSL_NOISE_3D}

void main() {
  if (uExhale <= 0.005) discard;

  float head = smoothstep(uExhale * 1.15, uExhale * 1.15 - 0.28, vUv.x);
  float tailFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.65, vUv.x);

  float swirl = fbm3(vec3(vUv.x * 5.5 - uTime * 0.7, vUv.y * 3.0, uPhase));

  vec3 magenta = vec3(1.0, 0.22, 0.80);
  vec3 gold = vec3(1.0, 0.82, 0.30);
  vec3 turquoise = vec3(0.18, 0.95, 0.84);
  vec3 tangerine = vec3(1.0, 0.48, 0.18);
  vec3 violet = vec3(0.62, 0.34, 1.0);

  float t = fract(vUv.x * 1.6 - uTime * 0.25 + swirl * 0.65 + uPhase * 0.17);
  vec3 col = mix(magenta, gold, smoothstep(0.0, 0.25, t));
  col = mix(col, turquoise, smoothstep(0.25, 0.5, t));
  col = mix(col, tangerine, smoothstep(0.5, 0.75, t));
  col = mix(col, violet, smoothstep(0.75, 1.0, t));

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float softEdge = pow(abs(dot(N, V)), 2.2);

  float wispMask = smoothstep(0.30, 0.84, swirl) * smoothstep(0.18, 0.75, fbm3(vec3(vUv.x * 9.0 - uTime * 0.9, vUv.y * 5.0 + swirl, uPhase)));
  float alpha = clamp(head * tailFade * softEdge * wispMask * 0.42 * uExhale, 0.0, 0.26);
  if (alpha < 0.01) discard;

  float emissionGain = mix(0.88, 1.24, clamp((uLightEmission - 0.2) / 1.4, 0.0, 1.0));
  gl_FragColor = vec4(col * (1.02 + swirl * 0.24) * emissionGain, alpha);
}
`;

const SHOCKWAVE_VERTEX = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHOCKWAVE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uWave;
uniform float uRadiusNorm;

varying vec2 vUv;

void main() {
  if (uWave <= 0.005 || uRadiusNorm <= 0.005) discard;
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float leadR = clamp(uRadiusNorm * 1.15, 0.02, 1.05);
  float leadRing = exp(-pow((r - leadR) * 10.5, 2.0));
  float pulseR = fract(uTime * 0.22) * leadR;
  float trailRing = exp(-pow((r - pulseR) * 14.0, 2.0)) * smoothstep(0.25, 0.75, uRadiusNorm);

  float ang = atan(p.y, p.x);
  vec3 prism = 0.55 + 0.45 * cos(ang * 2.0 + r * 6.0 - uTime * 2.2 + vec3(0.0, 2.094, 4.188));
  float fade = smoothstep(0.02, 0.14, r) * smoothstep(1.0, 0.45, r);
  float alpha = (leadRing * 0.85 + trailRing * 0.42) * fade * uWave * 0.36;

  gl_FragColor = vec4(prism * 1.25, alpha);
}
`;

function createPlumePoints(params: {
  sharedTime: { value: number };
  sharedExhale: { value: number };
  sharedTurbulence: { value: number };
  sharedEmission: { value: number };
  uLipsOrigin: THREE.Vector3;
  uBowlOrigin: THREE.Vector3;
  pixelRatio: number;
  particleScale: number;
  maxPointSizeScale: number;
  disposables: Array<{ dispose: () => void }>;
}): THREE.Points {
  const {
    sharedTime,
    sharedExhale,
    sharedTurbulence,
    sharedEmission,
    uLipsOrigin,
    uBowlOrigin,
    pixelRatio,
    particleScale,
    maxPointSizeScale,
    disposables,
  } = params;
  const count = Math.max(800, Math.round(2200 * particleScale));
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const speeds = new Float32Array(count);
  const spreads = new Float32Array(count);
  const sources = new Float32Array(count);
  const colorA = new Float32Array(count * 3);
  const colorB = new Float32Array(count * 3);

  const palette = [
    new THREE.Color("#ff3ecf"),
    new THREE.Color("#ffd05b"),
    new THREE.Color("#2ef2d6"),
    new THREE.Color("#ff7832"),
    new THREE.Color("#9b5cff"),
  ];

  let rng = 420999;
  const nextRand = (): number => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    seeds[i] = nextRand();
    speeds[i] = 0.45 + nextRand() * 0.95;
    spreads[i] = 0.2 + Math.pow(nextRand(), 1.2) * 1.15;
    sources[i] = i < count * 0.72 ? 0 : 1;

    const idxA = Math.floor(nextRand() * palette.length);
    const idxB =
      (idxA + 1 + Math.floor(nextRand() * (palette.length - 1))) %
      palette.length;
    colorA[i * 3] = palette[idxA].r;
    colorA[i * 3 + 1] = palette[idxA].g;
    colorA[i * 3 + 2] = palette[idxA].b;

    colorB[i * 3] = palette[idxB].r;
    colorB[i * 3 + 1] = palette[idxB].g;
    colorB[i * 3 + 2] = palette[idxB].b;
  }

  const plumeGeo = new THREE.BufferGeometry();
  plumeGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  plumeGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  plumeGeo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  plumeGeo.setAttribute("aSpread", new THREE.BufferAttribute(spreads, 1));
  plumeGeo.setAttribute("aSource", new THREE.BufferAttribute(sources, 1));
  plumeGeo.setAttribute("aColorA", new THREE.BufferAttribute(colorA, 3));
  plumeGeo.setAttribute("aColorB", new THREE.BufferAttribute(colorB, 3));

  const plumeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
      uExhale: sharedExhale,
      uTurbulence: sharedTurbulence,
      uPixelRatio: { value: pixelRatio },
      uMaxPointSize: { value: 108.0 * maxPointSizeScale },
      uLipsOrigin: { value: uLipsOrigin },
      uBowlOrigin: { value: uBowlOrigin },
      uLightEmission: sharedEmission,
    },
    vertexShader: SMOKE_PLUME_VERTEX,
    fragmentShader: SMOKE_PLUME_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  disposables.push(plumeGeo, plumeMat);

  const plumePoints = new THREE.Points(plumeGeo, plumeMat);
  plumePoints.frustumCulled = false;
  plumePoints.renderOrder = 12;
  return plumePoints;
}

function createSmokeRibbons(params: {
  sharedTime: { value: number };
  sharedExhale: { value: number };
  sharedTurbulence: { value: number };
  sharedEmission: { value: number };
  disposables: Array<{ dispose: () => void }>;
}): THREE.Group {
  const {
    sharedTime,
    sharedExhale,
    sharedTurbulence,
    sharedEmission,
    disposables,
  } = params;
  const ribbonGroup = new THREE.Group();
  const ribbonCount = 6;
  for (let i = 0; i < ribbonCount; i++) {
    const frac = i / (ribbonCount - 1) - 0.5;
    const spreadX = frac * 1.45;
    const swaySign = i % 2 === 0 ? 1 : -1;
    const liftY = 1.6 + (i % 3) * 1.65;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.04, 0.28),
      new THREE.Vector3(
        spreadX * 2.2 + swaySign * 0.8,
        0.95 + liftY * 0.25,
        3.8 + Math.abs(frac) * 1.6,
      ),
      new THREE.Vector3(
        spreadX * 6.8 - swaySign * 1.9,
        2.8 + liftY * 0.65,
        8.6 + (1 - Math.abs(frac)) * 3.4,
      ),
      new THREE.Vector3(
        spreadX * 13.5 + swaySign * 2.6,
        5.1 + liftY * 0.95,
        14.5 + (1 - Math.abs(frac)) * 4.5,
      ),
      new THREE.Vector3(spreadX * 21.0 - swaySign * 2.2, 6.8 + liftY, 21.5),
    ]);

    const rGeo = new THREE.TubeGeometry(
      curve,
      52,
      0.42 + (i % 3) * 0.18,
      10,
      false,
    );
    const rMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedTime,
        uExhale: sharedExhale,
        uTurbulence: sharedTurbulence,
        uPhase: { value: i * 1.35 },
        uLightEmission: sharedEmission,
      },
      vertexShader: RIBBON_VERTEX_SHADER,
      fragmentShader: RIBBON_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
    disposables.push(rGeo, rMat);

    const ribbonMesh = new THREE.Mesh(rGeo, rMat);
    ribbonMesh.renderOrder = 11;
    ribbonGroup.add(ribbonMesh);
  }
  return ribbonGroup;
}

/**
 * Builds the multicolored psychedelic smoke plume, forward ribbons, and ecliptic shockwave.
 */
export function createPsychedelicSmoke(
  pixelRatio: number,
  particleScale = 1,
  maxPointSizeScale = 1,
): PsychedelicSmokeController {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = "psychedelic-smoke-system";

  const sharedTime = { value: 0 };
  const sharedExhale = { value: 0 };
  const sharedTurbulence = { value: 1.0 };
  const sharedEmission = { value: 1.0 };

  const uLipsOrigin = new THREE.Vector3(0, 5.0, -6.8);
  const uBowlOrigin = new THREE.Vector3(2.8, 1.5, 0.8);

  const plumePoints = createPlumePoints({
    sharedTime,
    sharedExhale,
    sharedTurbulence,
    sharedEmission,
    uLipsOrigin,
    uBowlOrigin,
    pixelRatio,
    particleScale,
    maxPointSizeScale,
    disposables,
  });
  const ribbonGroup = createSmokeRibbons({
    sharedTime,
    sharedExhale,
    sharedTurbulence,
    sharedEmission,
    disposables,
  });

  const shockGeo = new THREE.PlaneGeometry(110, 110);
  const shockMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
      uWave: { value: 0 },
      uRadiusNorm: { value: 0 },
    },
    vertexShader: SHOCKWAVE_VERTEX,
    fragmentShader: SHOCKWAVE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  disposables.push(shockGeo, shockMat);

  const shockMesh = new THREE.Mesh(shockGeo, shockMat);
  shockMesh.rotation.x = -Math.PI / 2;
  shockMesh.position.y = -0.35;
  shockMesh.renderOrder = 3;

  root.add(plumePoints, ribbonGroup, shockMesh);
  root.visible = false;

  return {
    root,
    update({
      elapsed,
      exhaleIntensity,
      psychedelicWave,
      psychedelicWaveRadius,
      lipsWorldPos,
      bowlWorldPos,
      turbulence = 1.0,
      lightEmission = 1.0,
    }): void {
      const active = exhaleIntensity > 0.005 || psychedelicWave > 0.005;
      root.visible = active;
      if (!active) {
        return;
      }

      sharedTime.value = elapsed;
      sharedExhale.value = exhaleIntensity;
      sharedTurbulence.value = turbulence;
      sharedEmission.value = lightEmission;

      uLipsOrigin.copy(lipsWorldPos);
      uBowlOrigin.copy(bowlWorldPos);
      ribbonGroup.position.copy(lipsWorldPos);
      shockMesh.position.set(lipsWorldPos.x, -0.35, lipsWorldPos.z * 0.45);
      shockMat.uniforms.uWave.value = psychedelicWave;
      shockMat.uniforms.uRadiusNorm.value = psychedelicWaveRadius;
    },
    dispose(): void {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

