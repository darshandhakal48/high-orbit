import * as THREE from "three";

import { GLSL_NOISE_3D } from "../config/shaders";

export interface EarthFireController {
  root: THREE.Group;
  update: (params: {
    elapsed: number;
    earthWorldPos: THREE.Vector3;
    earthRadius: number;
    fireIntensity: number;
    smokeIntensity: number;
  }) => void;
  dispose: () => void;
}

const FLAME_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uFire;

varying vec2 vUv;
varying float vPhase;

void main() {
  vUv = uv;
  vPhase = uPhase;
  vec3 pos = position;

  float h = uv.y;
  float flicker = sin(uTime * 11.5 + h * 6.5 + uPhase * 6.2831) * 0.16
                + cos(uTime * 17.3 - h * 9.0 + uPhase * 3.7) * 0.08;
  float curlZ = cos(uTime * 9.8 + h * 5.2 + uPhase * 4.9) * 0.14;

  pos.x += flicker * h * h * (0.65 + 0.55 * uFire);
  pos.z += curlZ * h * h * (0.65 + 0.55 * uFire);
  pos.y *= (0.45 + 0.72 * uFire) * (0.9 + 0.14 * sin(uTime * 14.0 + uPhase * 9.0));

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const FLAME_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uFire;

varying vec2 vUv;
varying float vPhase;

${GLSL_NOISE_3D}

void main() {
  if (uFire <= 0.01) discard;

  vec2 uv = vUv;
  vec3 sampleP = vec3((uv.x - 0.5) * 3.4, uv.y * 3.2 - uTime * 3.8, vPhase * 5.3 + uTime * 0.65);
  float n1 = fbm3(sampleP);
  float n2 = noise3D(sampleP * 2.3 + vec3(n1 * 1.4, -uTime * 2.4, 0.0));
  float turb = n1 * 0.68 + n2 * 0.32;

  float halfWidth = mix(0.46, 0.03, pow(uv.y, 0.85));
  float xDist = abs(uv.x - 0.5) / max(0.02, halfWidth);
  float shape = 1.0 - smoothstep(0.32, 1.0, xDist + (turb - 0.5) * 0.62);

  float heightFade = smoothstep(0.0, 0.14, uv.y) * smoothstep(1.0, 0.18 + turb * 0.45, uv.y);
  float flameMask = shape * heightFade;

  if (flameMask < 0.025) discard;

  float heat = clamp((1.0 - uv.y * 0.82) * 0.7 + turb * 0.52 - xDist * 0.28, 0.0, 1.0);
  vec3 deepCrimson = vec3(0.86, 0.06, 0.02);
  vec3 blazingOrange = vec3(1.0, 0.38, 0.04);
  vec3 brightAmber = vec3(1.0, 0.78, 0.18);
  vec3 hotCore = vec3(1.0, 0.96, 0.74);

  vec3 col = mix(deepCrimson, blazingOrange, smoothstep(0.14, 0.46, heat));
  col = mix(col, brightAmber, smoothstep(0.44, 0.74, heat));
  col = mix(col, hotCore, smoothstep(0.76, 0.96, heat));

  float alpha = clamp(flameMask * (0.72 + 0.35 * heat) * uFire, 0.0, 0.94);
  gl_FragColor = vec4(col * 1.18, alpha);
}
`;

const BOWL_SMOKE_VERTEX = /* glsl */ `
attribute float aSeed;
attribute float aAngle;
attribute float aSpeed;
attribute float aSpread;

uniform float uTime;
uniform float uSmoke;
uniform float uFire;
uniform float uPixelRatio;

varying float vLife;
varying float vSeed;
varying float vFire;

void main() {
  vSeed = aSeed;
  vFire = uFire;

  float life = fract(aSeed + uTime * aSpeed * (0.28 + 0.18 * uSmoke));
  vLife = life;

  float y = 0.35 + pow(life, 0.92) * 3.35;
  float curlAngle = aAngle + life * 3.8 + sin(uTime * 1.2 + aSeed * 12.0) * 0.6;
  float r = (0.14 + life * aSpread) * (0.7 + 0.3 * sin(uTime * 1.6 + aSeed * 19.0));

  vec3 pos = vec3(
    cos(curlAngle) * r + sin(life * 4.5 + uTime * 0.8 + aSeed * 6.0) * 0.18 * life,
    y,
    sin(curlAngle) * r + cos(life * 3.8 + uTime * 0.7 + aSeed * 9.0) * 0.15 * life
  );

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  float dist = max(1.0, -mvPos.z);
  float puffSize = mix(10.0, 44.0, pow(life, 0.75)) * (0.75 + 0.5 * fract(aSeed * 7.3));
  gl_PointSize = clamp(puffSize * uPixelRatio * (18.0 / dist) * (0.55 + 0.45 * uSmoke), 3.0, 74.0);
  gl_Position = projectionMatrix * mvPos;
}
`;

const BOWL_SMOKE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uSmoke;

varying float vLife;
varying float vSeed;
varying float vFire;

${GLSL_NOISE_3D}

void main() {
  if (uSmoke <= 0.01) discard;

  vec2 uv = gl_PointCoord - 0.5;
  float r = length(uv);
  if (r > 0.5) discard;

  float ang = vSeed * 6.2831 + vLife * 1.8;
  float c = cos(ang), s = sin(ang);
  vec2 rotUv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);

  float cloud = fbm3(vec3(rotUv * 4.4, vSeed * 8.0 + uTime * 0.25));
  float radial = smoothstep(0.5, 0.08, r);
  float wisp = radial * smoothstep(0.26, 0.78, cloud);

  float fadeIn = smoothstep(0.0, 0.14, vLife);
  float fadeOut = smoothstep(1.0, 0.42, vLife);

  vec3 emberLitSmoke = vec3(0.95, 0.42, 0.16);
  vec3 ashGrey = vec3(0.68, 0.66, 0.76);
  vec3 paleWisp = vec3(0.84, 0.82, 0.92);
  vec3 col = mix(ashGrey, paleWisp, smoothstep(0.25, 0.85, vLife));
  col = mix(col, emberLitSmoke, smoothstep(0.42, 0.0, vLife) * (0.45 + 0.5 * vFire));

  float alpha = wisp * fadeIn * fadeOut * uSmoke * 0.44;
  if (alpha < 0.006) discard;

  gl_FragColor = vec4(col, alpha);
}
`;

const EMBER_SPARK_VERTEX = /* glsl */ `
attribute float aSeed;
attribute float aAngle;
attribute float aSpeed;

uniform float uTime;
uniform float uFire;
uniform float uPixelRatio;

varying float vAlpha;
varying float vHeat;

void main() {
  float cycle = fract(aSeed + uTime * aSpeed * (0.65 + 0.55 * uFire));
  float y = 0.25 + cycle * 2.35;
  float r = (0.18 + cycle * 0.68) * (0.7 + 0.3 * sin(uTime * 5.0 + aSeed * 25.0));
  float ang = aAngle + cycle * 4.5 + uTime * 1.4;

  vec3 pos = vec3(cos(ang) * r, y, sin(ang) * r);
  float fade = smoothstep(0.0, 0.12, cycle) * smoothstep(1.0, 0.55, cycle);
  vAlpha = fade * uFire;
  vHeat = 1.0 - cycle;

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  float dist = max(1.0, -mvPos.z);
  gl_PointSize = clamp((2.0 + fract(aSeed * 11.1) * 2.8) * uPixelRatio * (18.0 / dist), 1.5, 7.0);
  gl_Position = projectionMatrix * mvPos;
}
`;

const EMBER_SPARK_FRAGMENT = /* glsl */ `
varying float vAlpha;
varying float vHeat;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5 || vAlpha < 0.01) discard;

  float core = smoothstep(0.5, 0.0, d);
  vec3 col = mix(vec3(1.0, 0.22, 0.04), vec3(1.0, 0.88, 0.42), vHeat * core);
  gl_FragColor = vec4(col * 1.3, core * vAlpha);
}
`;

const FLAME_CONFIGS = [
  {
    w: 1.05,
    h: 1.95,
    ry: 0.0,
    rx: 0.06,
    offX: 0.0,
    offZ: 0.0,
    curve: 0.1,
    phase: 0.08,
  },
  {
    w: 0.98,
    h: 1.82,
    ry: Math.PI / 3,
    rx: -0.05,
    offX: 0.05,
    offZ: -0.04,
    curve: -0.08,
    phase: 0.31,
  },
  {
    w: 0.96,
    h: 1.78,
    ry: (Math.PI * 2) / 3,
    rx: 0.05,
    offX: -0.06,
    offZ: 0.05,
    curve: 0.09,
    phase: 0.57,
  },
  {
    w: 0.72,
    h: 1.38,
    ry: Math.PI / 6,
    rx: 0.14,
    offX: 0.24,
    offZ: 0.12,
    curve: 0.16,
    phase: 0.74,
  },
  {
    w: 0.7,
    h: 1.32,
    ry: Math.PI * 0.85,
    rx: 0.12,
    offX: -0.22,
    offZ: 0.14,
    curve: 0.14,
    phase: 0.19,
  },
  {
    w: 0.68,
    h: 1.28,
    ry: -Math.PI * 0.45,
    rx: 0.12,
    offX: 0.02,
    offZ: -0.24,
    curve: 0.15,
    phase: 0.89,
  },
] as const;

function createCurvedFlameRibbon(
  width: number,
  height: number,
  curveOut: number,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 6, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i) + height * 0.5;
    const hNorm = y / height;
    const cup =
      Math.cos((x / (width * 0.5)) * Math.PI * 0.5) * 0.12 * (1 - hNorm * 0.5);
    const lean = Math.sin(hNorm * Math.PI) * curveOut;
    pos.setXYZ(i, x, y, cup + lean);
  }
  geo.computeVertexNormals();
  return geo;
}

function createFlameGroup(
  sharedTime: { value: number },
  sharedFire: { value: number },
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const flameGroup = new THREE.Group();
  for (const cfg of FLAME_CONFIGS) {
    const geo = createCurvedFlameRibbon(cfg.w, cfg.h, cfg.curve);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedTime,
        uPhase: { value: cfg.phase },
        uFire: sharedFire,
      },
      vertexShader: FLAME_VERTEX_SHADER,
      fragmentShader: FLAME_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
    disposables.push(geo, mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cfg.offX, 0.26, cfg.offZ);
    mesh.rotation.set(cfg.rx, cfg.ry, 0);
    mesh.renderOrder = 11;
    flameGroup.add(mesh);
  }
  return flameGroup;
}

function createBowlSmokePoints(params: {
  nextR: () => number;
  sharedTime: { value: number };
  sharedSmoke: { value: number };
  sharedFire: { value: number };
  pixelRatio: number;
  particleScale: number;
  disposables: Array<{ dispose: () => void }>;
}): THREE.Points {
  const {
    nextR,
    sharedTime,
    sharedSmoke,
    sharedFire,
    pixelRatio,
    particleScale,
    disposables,
  } = params;
  const smokeCount = Math.max(40, Math.round(96 * particleScale));
  const sPos = new Float32Array(smokeCount * 3);
  const sSeed = new Float32Array(smokeCount);
  const sAngle = new Float32Array(smokeCount);
  const sSpeed = new Float32Array(smokeCount);
  const sSpread = new Float32Array(smokeCount);

  for (let i = 0; i < smokeCount; i++) {
    sSeed[i] = nextR();
    sAngle[i] = nextR() * Math.PI * 2;
    sSpeed[i] = 0.42 + nextR() * 0.48;
    sSpread[i] = 0.55 + nextR() * 0.85;
  }

  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  smokeGeo.setAttribute("aSeed", new THREE.BufferAttribute(sSeed, 1));
  smokeGeo.setAttribute("aAngle", new THREE.BufferAttribute(sAngle, 1));
  smokeGeo.setAttribute("aSpeed", new THREE.BufferAttribute(sSpeed, 1));
  smokeGeo.setAttribute("aSpread", new THREE.BufferAttribute(sSpread, 1));

  const smokeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
      uSmoke: sharedSmoke,
      uFire: sharedFire,
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: BOWL_SMOKE_VERTEX,
    fragmentShader: BOWL_SMOKE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  disposables.push(smokeGeo, smokeMat);

  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  smokePoints.frustumCulled = false;
  smokePoints.renderOrder = 12;
  return smokePoints;
}

function createEmberSparkPoints(params: {
  nextR: () => number;
  sharedTime: { value: number };
  sharedFire: { value: number };
  pixelRatio: number;
  particleScale: number;
  disposables: Array<{ dispose: () => void }>;
}): THREE.Points {
  const {
    nextR,
    sharedTime,
    sharedFire,
    pixelRatio,
    particleScale,
    disposables,
  } = params;
  const sparkCount = Math.max(18, Math.round(42 * particleScale));
  const ePos = new Float32Array(sparkCount * 3);
  const eSeed = new Float32Array(sparkCount);
  const eAngle = new Float32Array(sparkCount);
  const eSpeed = new Float32Array(sparkCount);

  for (let i = 0; i < sparkCount; i++) {
    eSeed[i] = nextR();
    eAngle[i] = nextR() * Math.PI * 2;
    eSpeed[i] = 0.55 + nextR() * 0.75;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(ePos, 3));
  sparkGeo.setAttribute("aSeed", new THREE.BufferAttribute(eSeed, 1));
  sparkGeo.setAttribute("aAngle", new THREE.BufferAttribute(eAngle, 1));
  sparkGeo.setAttribute("aSpeed", new THREE.BufferAttribute(eSpeed, 1));

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
      uFire: sharedFire,
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: EMBER_SPARK_VERTEX,
    fragmentShader: EMBER_SPARK_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(sparkGeo, sparkMat);

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 13;
  return sparkPoints;
}

/**
 * Builds the 3-layer volumetric fire, curling bowl smoke, and rising ember sparks
 * that sit directly on top of Earth inside the glass bong bowl during ignition.
 */
export function createEarthFire(
  pixelRatio: number,
  particleScale = 1,
): EarthFireController {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = "earth-bowl-fire-and-smoke";
  root.visible = false;

  const sharedTime = { value: 0 };
  const sharedFire = { value: 0 };
  const sharedSmoke = { value: 0 };

  let rng = 61420;
  const nextR = (): number => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 4294967296;
  };

  const flameGroup = createFlameGroup(sharedTime, sharedFire, disposables);
  const smokePoints = createBowlSmokePoints({
    nextR,
    sharedTime,
    sharedSmoke,
    sharedFire,
    pixelRatio,
    particleScale,
    disposables,
  });
  const sparkPoints = createEmberSparkPoints({
    nextR,
    sharedTime,
    sharedFire,
    pixelRatio,
    particleScale,
    disposables,
  });

  root.add(flameGroup, smokePoints, sparkPoints);

  return {
    root,
    update({
      elapsed,
      earthWorldPos,
      earthRadius,
      fireIntensity,
      smokeIntensity,
    }): void {
      const active = fireIntensity > 0.008 || smokeIntensity > 0.008;
      root.visible = active;
      if (!active) {
        return;
      }

      root.position.copy(earthWorldPos);
      root.scale.setScalar(Math.max(0.55, earthRadius));

      sharedTime.value = elapsed;
      sharedFire.value = fireIntensity;
      sharedSmoke.value = smokeIntensity;

      flameGroup.visible = fireIntensity > 0.01;
      sparkPoints.visible = fireIntensity > 0.01;
      smokePoints.visible = smokeIntensity > 0.01;
    },
    dispose(): void {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

