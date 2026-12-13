import * as THREE from "three";

import { GLSL_NOISE_3D } from "../config/shaders";

export const ASTRAL_HAIR_VERTEX = /* glsl */ `
attribute float aStrandT;
attribute float aStrandSeed;
attribute float aStrandTheta;

uniform float uTime;

varying float vStrandT;
varying float vStrandSeed;
varying float vStrandTheta;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;

void main() {
  vStrandT = aStrandT;
  vStrandSeed = aStrandSeed;
  vStrandTheta = aStrandTheta;
  vLocalPos = position;

  float swayWeight = pow(aStrandT, 1.75);
  vec3 pos = position;
  pos.x += sin(uTime * 1.15 + aStrandSeed * 6.2831 + aStrandT * 4.2) * 0.014 * swayWeight;
  pos.z += cos(uTime * 0.92 + aStrandSeed * 4.7123 + aStrandT * 3.4) * 0.011 * swayWeight;
  pos.y += sin(uTime * 0.78 + aStrandSeed * 5.2) * 0.004 * swayWeight;

  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const ASTRAL_HAIR_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uReveal;
uniform float uLightEmission;

varying float vStrandT;
varying float vStrandSeed;
varying float vStrandTheta;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;

${GLSL_NOISE_3D}

void main() {
  float dissolveNoise = fbm3(vLocalPos * 24.0 + vec3(0.0, -uTime * 0.14, 0.0));
  float revealThreshold = mix(-0.14, 1.18, uReveal);
  float strandField = (1.0 - vStrandT * 0.62) * 0.65 + 0.24 + (dissolveNoise - 0.5) * 0.18;
  if (strandField > revealThreshold) discard;

  vec3 N = normalize(vWorldNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 keyL = normalize(vec3(0.54, 0.52, 0.66));
  vec3 rimL = normalize(vec3(-0.74, 0.36, -0.44));

  float ndotv = max(0.0, dot(N, V));
  float fresnel = pow(1.0 - ndotv, 3.2);
  float keyDiff = max(0.0, dot(N, keyL));
  float rimDiff = max(0.0, dot(N, rimL));
  float spec = pow(max(0.0, dot(N, normalize(keyL + V))), 44.0);

  float strandTone = 0.62 + 0.52 * fract(vStrandSeed * 13.7);
  float hairFibers = 0.72 + 0.28 * sin(vStrandTheta * 8.0 + vStrandT * 14.0 + vStrandSeed * 20.0);
  float waveSheen = pow(0.5 + 0.5 * sin(vStrandT * 18.0 - vStrandSeed * 9.0), 3.0);

  vec3 obsidianRoot = vec3(0.012, 0.016, 0.044);
  vec3 deepSapphire = vec3(0.036, 0.068, 0.195);
  vec3 cosmicIndigo = vec3(0.11, 0.078, 0.28);
  vec3 starCyan = vec3(0.38, 0.78, 0.98);
  vec3 warmGold = vec3(0.95, 0.78, 0.44);

  vec3 baseCol = mix(obsidianRoot, deepSapphire, smoothstep(0.10, 0.65, vStrandT) * strandTone);
  baseCol = mix(baseCol, cosmicIndigo, smoothstep(0.58, 1.0, vStrandT) * 0.68);
  baseCol *= hairFibers;

  vec3 col = baseCol * (0.36 + keyDiff * 0.92 + rimDiff * 0.34);
  col += mix(deepSapphire * 2.2, starCyan, 0.42) * waveSheen * (0.14 + keyDiff * 0.22);
  col += mix(starCyan, warmGold, 0.32) * (spec * 0.42 + fresnel * 0.36);

  float starFleck = smoothstep(0.925, 0.988, noise3D(vLocalPos * 140.0 + vec3(0.0, uTime * 0.06, 0.0)));
  col += mix(warmGold, starCyan, fract(vStrandSeed * 7.3)) * starFleck * 1.35;
  col *= (0.86 + 0.16 * uLightEmission);

  float tipFade = 1.0 - smoothstep(0.86, 1.0, vStrandT) * 0.65;
  float edgeFade = smoothstep(0.0, 0.08, revealThreshold - strandField);
  float alpha = clamp(0.94 * tipFade * edgeFade, 0.0, 0.96);

  gl_FragColor = vec4(col, alpha);
}
`;

interface LockSpec {
  pts: THREE.Vector3[];
  baseRadius: number;
  tipRadius: number;
  seed: number;
}

interface RawLockSpec {
  pts: Array<[number, number, number]>;
  baseR: number;
  tipR: number;
  seed: number;
}

const FRONT_SIDE_STRANDS: readonly RawLockSpec[] = [
  {
    pts: [
      [0.008, 0.174, 0.058],
      [0.056, 0.156, 0.068],
      [0.088, 0.102, 0.044],
      [0.092, 0.024, 0.028],
      [0.104, -0.058, 0.01],
      [0.096, -0.132, -0.004],
    ],
    baseR: 0.011,
    tipR: 0.0022,
    seed: 0.11,
  },
  {
    pts: [
      [0.016, 0.178, 0.036],
      [0.072, 0.152, 0.04],
      [0.098, 0.084, 0.016],
      [0.094, 0.004, -0.002],
      [0.114, -0.088, -0.016],
      [0.108, -0.178, -0.024],
    ],
    baseR: 0.014,
    tipR: 0.003,
    seed: 0.19,
  },
  {
    pts: [
      [0.022, 0.18, 0.012],
      [0.082, 0.146, 0.012],
      [0.102, 0.068, -0.014],
      [0.116, -0.018, -0.032],
      [0.106, -0.112, -0.044],
      [0.132, -0.205, -0.042],
    ],
    baseR: 0.0155,
    tipR: 0.0032,
    seed: 0.28,
  },
  {
    pts: [
      [0.028, 0.179, -0.014],
      [0.086, 0.138, -0.018],
      [0.108, 0.056, -0.038],
      [0.124, -0.034, -0.054],
      [0.146, -0.124, -0.062],
      [0.168, -0.218, -0.056],
    ],
    baseR: 0.0145,
    tipR: 0.003,
    seed: 0.37,
  },
  {
    pts: [
      [0.036, 0.172, -0.034],
      [0.092, 0.124, -0.042],
      [0.118, 0.042, -0.056],
      [0.138, -0.048, -0.068],
      [0.162, -0.142, -0.072],
      [0.188, -0.228, -0.066],
    ],
    baseR: 0.011,
    tipR: 0.0022,
    seed: 0.45,
  },
  {
    pts: [
      [0.042, 0.168, -0.056],
      [0.088, 0.112, -0.068],
      [0.104, 0.024, -0.082],
      [0.118, -0.068, -0.092],
      [0.136, -0.168, -0.096],
      [0.152, -0.248, -0.092],
    ],
    baseR: 0.016,
    tipR: 0.0038,
    seed: 0.56,
  },
  {
    pts: [
      [0.026, 0.172, -0.068],
      [0.068, 0.118, -0.084],
      [0.084, 0.028, -0.094],
      [0.094, -0.074, -0.102],
      [0.112, -0.184, -0.104],
    ],
    baseR: 0.0155,
    tipR: 0.0038,
    seed: 0.67,
  },
  {
    pts: [
      [0.004, 0.173, 0.044],
      [0.042, 0.166, 0.064],
      [0.076, 0.128, 0.058],
      [0.088, 0.056, 0.036],
      [0.096, -0.022, 0.018],
    ],
    baseR: 0.012,
    tipR: 0.0024,
    seed: 0.78,
  },
];

function createSideLocks(): LockSpec[] {
  const locks: LockSpec[] = [];
  for (const side of [-1, 1]) {
    const seedOffset = side > 0 ? 0.5 : 0;
    for (const s of FRONT_SIDE_STRANDS) {
      locks.push({
        pts: s.pts.map(([x, y, z]) => new THREE.Vector3(side * x, y, z)),
        baseRadius: s.baseR,
        tipRadius: s.tipR,
        seed: s.seed + seedOffset,
      });
    }
  }
  return locks;
}

function createRearLocks(): LockSpec[] {
  const locks: LockSpec[] = [];
  const rearCount = 16;
  for (let i = 0; i < rearCount; i++) {
    const frac = i / (rearCount - 1) - 0.5;
    const xBase = frac * 0.082;
    const xMid = frac * 0.148;
    const xTip = frac * 0.22;
    const zBack = -0.082 - (1.0 - Math.abs(frac) * 1.45) * 0.018;
    const waveA = Math.sin(i * 2.1) * 0.014;
    const waveB = Math.cos(i * 1.6) * 0.012;
    const dropLen = -0.215 - (1.0 - Math.abs(frac) * 1.2) * 0.045;
    locks.push({
      pts: [
        new THREE.Vector3(
          xBase * 0.5,
          0.178 - Math.abs(frac) * 0.014,
          0.012 - Math.abs(frac) * 0.035,
        ),
        new THREE.Vector3(xBase, 0.162 - Math.abs(frac) * 0.014, zBack * 0.58),
        new THREE.Vector3(xMid * 0.92 + waveA, 0.086, zBack * 0.96),
        new THREE.Vector3(xMid * 1.06 - waveA, -0.022, zBack * 1.12),
        new THREE.Vector3(xTip * 0.95 + waveB, -0.135, zBack * 1.16),
        new THREE.Vector3(xTip * 1.06 - waveB * 0.5, dropLen, zBack * 1.12),
      ],
      baseRadius: 0.0155,
      tipRadius: 0.0032,
      seed: 0.07 + i * 0.059,
    });
  }
  return locks;
}

/**
 * Lofts 32 wavy cosmic-hippy hair locks into a single merged BufferGeometry.
 */
export function buildMergedHairGeometry(): THREE.BufferGeometry {
  const locks = [...createSideLocks(), ...createRearLocks()];
  const positions: number[] = [];
  const normals: number[] = [];
  const strandTs: number[] = [];
  const strandSeeds: number[] = [];
  const strandThetas: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;

  const segs = 20;
  const radial = 8;
  const pt = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (const lock of locks) {
    const curve = new THREE.CatmullRomCurve3(lock.pts);
    const frames = curve.computeFrenetFrames(segs, false);

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      curve.getPointAt(t, pt);
      const nVec = frames.normals[i];
      const bVec = frames.binormals[i];
      const swell = 1.0 + Math.sin(t * Math.PI) * 0.18;
      const r =
        THREE.MathUtils.lerp(
          lock.baseRadius,
          lock.tipRadius,
          Math.pow(t, 0.8),
        ) * swell;
      const rA = r * 1.3;
      const rB = r * 0.72;

      for (let j = 0; j <= radial; j++) {
        const theta = (j / radial) * Math.PI * 2;
        const c = Math.cos(theta);
        const s = Math.sin(theta);

        norm
          .set(0, 0, 0)
          .addScaledVector(nVec, c / rA)
          .addScaledVector(bVec, s / rB)
          .normalize();

        positions.push(
          pt.x + c * rA * nVec.x + s * rB * bVec.x,
          pt.y + c * rA * nVec.y + s * rB * bVec.y,
          pt.z + c * rA * nVec.z + s * rB * bVec.z,
        );
        normals.push(norm.x, norm.y, norm.z);
        strandTs.push(t);
        strandSeeds.push(lock.seed);
        strandThetas.push(theta);
      }
    }

    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radial; j++) {
        const a = vertexOffset + i * (radial + 1) + j;
        const b = vertexOffset + (i + 1) * (radial + 1) + j;
        const c = vertexOffset + (i + 1) * (radial + 1) + (j + 1);
        const d = vertexOffset + i * (radial + 1) + (j + 1);
        indices.push(a, d, b, b, d, c);
      }
    }
    vertexOffset += (segs + 1) * (radial + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("aStrandT", new THREE.Float32BufferAttribute(strandTs, 1));
  geo.setAttribute(
    "aStrandSeed",
    new THREE.Float32BufferAttribute(strandSeeds, 1),
  );
  geo.setAttribute(
    "aStrandTheta",
    new THREE.Float32BufferAttribute(strandThetas, 1),
  );
  geo.setIndex(indices);
  return geo;
}

