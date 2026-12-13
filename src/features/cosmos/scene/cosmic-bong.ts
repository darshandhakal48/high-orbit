import * as THREE from "three";

import type { BongMaterializationState } from "../timeline/bong-timeline";

import { createPsychedelicBongTexture } from "./bong-art-texture";
import {
  BUBBLE_FRAGMENT_SHADER,
  BUBBLE_VERTEX_SHADER,
  DICHROIC_SHELL_FRAGMENT,
  DICHROIC_SHELL_VERTEX,
  HERB_FRAGMENT_SHADER,
  HERB_VERTEX_SHADER,
  VORTEX_FRAGMENT_SHADER,
  VORTEX_VERTEX_SHADER,
  WATER_FRAGMENT_SHADER,
  WATER_VERTEX_SHADER,
  injectDissolveIntoMaterial,
} from "./cosmic-bong-shaders";
import { createPipeSmokeSystem } from "./cosmic-bong-smoke";

export interface CosmicBongController {
  root: THREE.Group;
  vortexPoints: THREE.Points;
  update: (params: {
    elapsed: number;
    dt: number;
    matState: BongMaterializationState;
    ignition: number;
    bubbleIntensity: number;
    inhaleSmokeIntensity?: number;
    inhaleSmokeProgress?: number;
    sloshX: number;
    sloshZ: number;
    lightEmission?: number;
  }) => void;
  getMouthpieceWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  getMouthpieceLocalOffset: (out: THREE.Vector3) => THREE.Vector3;
  getBowlWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  getBowlLocalOffset: (out: THREE.Vector3) => THREE.Vector3;
  getGripWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

interface BongMaterials {
  glassMaterial: THREE.MeshPhysicalMaterial;
  dichroicMat: THREE.ShaderMaterial;
  accentRingMat: THREE.MeshPhysicalMaterial;
}

function buildNeckGeometry(
  neckCurve: THREE.CatmullRomCurve3,
): THREE.BufferGeometry {
  const neckSegs = 44;
  const neckRadial = 28;
  const neckFrames = neckCurve.computeFrenetFrames(neckSegs, false);
  const positions: number[] = [];
  const indices: number[] = [];
  const pt = new THREE.Vector3();

  for (let i = 0; i <= neckSegs; i++) {
    const t = i / neckSegs;
    neckCurve.getPointAt(t, pt);
    const nVec = neckFrames.normals[i];
    const bVec = neckFrames.binormals[i];
    const baseR = THREE.MathUtils.lerp(0.64, 0.39, Math.pow(t, 0.78));
    const lipFlare = t > 0.88 ? Math.pow((t - 0.88) / 0.12, 2.0) * 0.055 : 0;
    const rad = baseR + lipFlare;

    for (let j = 0; j <= neckRadial; j++) {
      const theta = (j / neckRadial) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      positions.push(
        pt.x + rad * (cosT * nVec.x + sinT * bVec.x),
        pt.y + rad * (cosT * nVec.y + sinT * bVec.y),
        pt.z + rad * (cosT * nVec.z + sinT * bVec.z),
      );
    }
  }
  for (let i = 0; i < neckSegs; i++) {
    for (let j = 0; j < neckRadial; j++) {
      const a = i * (neckRadial + 1) + j;
      const b = (i + 1) * (neckRadial + 1) + j;
      const c = (i + 1) * (neckRadial + 1) + (j + 1);
      const d = i * (neckRadial + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createVortexPoints(
  sharedUniforms: { uTime: { value: number }; uDissolve: { value: number } },
  pixelRatio: number,
  disposables: Array<{ dispose: () => void }>,
): { vortexPoints: THREE.Points; vortexMat: THREE.ShaderMaterial } {
  const count = 1800;
  const vPos = new Float32Array(count * 3);
  const vAngle = new Float32Array(count);
  const vRadius = new Float32Array(count);
  const vHeight = new Float32Array(count);
  const vSpeed = new Float32Array(count);
  const vSize = new Float32Array(count);
  const vColor = new Float32Array(count * 3);

  const palette = [
    new THREE.Color("#ffd36e"),
    new THREE.Color("#a46bff"),
    new THREE.Color("#ff8c42"),
    new THREE.Color("#47f0db"),
    new THREE.Color("#ff66d9"),
  ];

  let vSeed = 42077;
  const nextV = (): number => {
    vSeed = (vSeed * 1664525 + 1013904223) >>> 0;
    return vSeed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    vAngle[i] = nextV() * Math.PI * 2;
    vHeight[i] = (nextV() - 0.45) * 9.5;
    const heightFactor = vHeight[i] < -0.5 ? 1.4 : 0.85;
    vRadius[i] = (1.0 + Math.pow(nextV(), 1.5) * 3.6) * heightFactor;
    vSpeed[i] = 0.65 + nextV() * 1.15;
    vSize[i] = 1.4 + Math.pow(nextV(), 2.2) * 4.4;

    const cPick = nextV();
    let cIdx = 4;
    if (cPick < 0.36) {
      cIdx = 0;
    } else if (cPick < 0.68) {
      cIdx = 1;
    } else if (cPick < 0.84) {
      cIdx = 2;
    } else if (cPick < 0.94) {
      cIdx = 3;
    }
    const c = palette[cIdx];
    vColor[i * 3] = c.r;
    vColor[i * 3 + 1] = c.g;
    vColor[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(vPos, 3));
  geo.setAttribute("aAngle", new THREE.BufferAttribute(vAngle, 1));
  geo.setAttribute("aRadius", new THREE.BufferAttribute(vRadius, 1));
  geo.setAttribute("aHeight", new THREE.BufferAttribute(vHeight, 1));
  geo.setAttribute("aSpeed", new THREE.BufferAttribute(vSpeed, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(vSize, 1));
  geo.setAttribute("aColor", new THREE.BufferAttribute(vColor, 3));

  const vortexMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uVortex: { value: 0 },
      uDissolve: sharedUniforms.uDissolve,
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: VORTEX_VERTEX_SHADER,
    fragmentShader: VORTEX_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(geo, vortexMat);

  const vortexPoints = new THREE.Points(geo, vortexMat);
  vortexPoints.frustumCulled = false;
  vortexPoints.renderOrder = 9;
  return { vortexPoints, vortexMat };
}

function createWaterAndBubbles(
  root: THREE.Group,
  uTime: { value: number },
  pixelRatio: number,
  disposables: Array<{ dispose: () => void }>,
): {
  waterMat: THREE.ShaderMaterial;
  meniscusMat: THREE.MeshBasicMaterial;
  bubbleMat: THREE.ShaderMaterial;
} {
  const waterGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, -3.62),
      new THREE.Vector2(2.08, -3.62),
      new THREE.Vector2(2.3, -2.75),
      new THREE.Vector2(2.2, -2.05),
      new THREE.Vector2(1.98, -1.55),
      new THREE.Vector2(0.01, -1.55),
    ],
    56,
  );
  waterGeo.computeVertexNormals();
  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uGlow: { value: 0 },
      uBubble: { value: 0 },
      uSloshX: { value: 0 },
      uSloshZ: { value: 0 },
    },
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(waterGeo, waterMat);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.renderOrder = 4;
  root.add(waterMesh);

  const meniscusGeo = new THREE.TorusGeometry(1.96, 0.032, 10, 56);
  const meniscusMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#7ffcf2"),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(meniscusGeo, meniscusMat);
  const meniscusMesh = new THREE.Mesh(meniscusGeo, meniscusMat);
  meniscusMesh.rotation.x = Math.PI / 2;
  meniscusMesh.position.y = -1.55;
  meniscusMesh.renderOrder = 5;
  root.add(meniscusMesh);

  const bubbleCount = 110;
  const bPos = new Float32Array(bubbleCount * 3);
  const bSeed = new Float32Array(bubbleCount);
  const bRad = new Float32Array(bubbleCount);
  const bSpd = new Float32Array(bubbleCount);
  let bRng = 90420;
  const nextB = (): number => {
    bRng = (bRng * 1664525 + 1013904223) >>> 0;
    return bRng / 4294967296;
  };
  for (let i = 0; i < bubbleCount; i++) {
    bSeed[i] = nextB();
    bRad[i] = 0.46 + nextB() * 1.42;
    bSpd[i] = 0.34 + nextB() * 0.64;
  }
  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
  bubbleGeo.setAttribute("aSeed", new THREE.BufferAttribute(bSeed, 1));
  bubbleGeo.setAttribute("aRadius", new THREE.BufferAttribute(bRad, 1));
  bubbleGeo.setAttribute("aSpeed", new THREE.BufferAttribute(bSpd, 1));
  const bubbleMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uIntensity: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: BUBBLE_VERTEX_SHADER,
    fragmentShader: BUBBLE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  disposables.push(bubbleGeo, bubbleMat);
  const bubblePoints = new THREE.Points(bubbleGeo, bubbleMat);
  bubblePoints.renderOrder = 5;
  root.add(bubblePoints);

  return { waterMat, meniscusMat, bubbleMat };
}

function createBowlAssembly(params: {
  root: THREE.Group;
  materials: BongMaterials;
  uTime: { value: number };
  disposables: Array<{ dispose: () => void }>;
}): {
  bowlGroup: THREE.Group;
  bowlAnchor: THREE.Object3D;
  herbMat: THREE.ShaderMaterial;
} {
  const { root, materials, uTime, disposables } = params;
  const { glassMaterial, dichroicMat, accentRingMat } = materials;

  const bowlGroup = new THREE.Group();
  bowlGroup.name = "bong-bowl-group";
  bowlGroup.position.set(0.0, 3.62, 2.35);
  root.add(bowlGroup);

  const bowlGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.24, -0.38),
      new THREE.Vector2(0.3, 0.0),
      new THREE.Vector2(0.84, 0.28),
      new THREE.Vector2(1.06, 0.68),
      new THREE.Vector2(1.12, 0.82),
      new THREE.Vector2(0.98, 0.85),
      new THREE.Vector2(0.86, 0.58),
    ],
    42,
  );
  bowlGeo.computeVertexNormals();
  disposables.push(bowlGeo);

  const bowlGlass = new THREE.Mesh(bowlGeo, glassMaterial);
  bowlGlass.renderOrder = 7;
  const bowlRim = new THREE.Mesh(bowlGeo, dichroicMat);
  bowlRim.scale.setScalar(1.012);
  bowlRim.renderOrder = 8;

  const bowlLipGeo = new THREE.TorusGeometry(1.06, 0.06, 14, 42);
  disposables.push(bowlLipGeo);
  const bowlLip = new THREE.Mesh(bowlLipGeo, accentRingMat);
  bowlLip.rotation.x = Math.PI / 2;
  bowlLip.position.y = 0.82;
  bowlLip.renderOrder = 9;

  const hornGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.92, 0.45, 0.0),
      new THREE.Vector3(1.42, 0.55, 0.12),
      new THREE.Vector3(1.62, 0.22, 0.16),
    ]),
    16,
    0.11,
    10,
    false,
  );
  disposables.push(hornGeo);
  const hornMesh = new THREE.Mesh(hornGeo, accentRingMat);
  hornMesh.renderOrder = 8;

  const herbGeo = new THREE.SphereGeometry(
    0.78,
    24,
    16,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.58,
  );
  const herbMat = new THREE.ShaderMaterial({
    uniforms: { uTime, uGlow: { value: 0 }, uIgnite: { value: 0 } },
    vertexShader: HERB_VERTEX_SHADER,
    fragmentShader: HERB_FRAGMENT_SHADER,
    transparent: true,
  });
  disposables.push(herbGeo, herbMat);
  const herbMesh = new THREE.Mesh(herbGeo, herbMat);
  herbMesh.scale.set(1.0, 0.56, 1.0);
  herbMesh.position.y = 0.28;
  herbMesh.renderOrder = 6;

  const bowlAnchor = new THREE.Object3D();
  bowlAnchor.position.set(0.0, 0.82, 0.0);

  bowlGroup.add(bowlGlass, bowlRim, bowlLip, hornMesh, herbMesh, bowlAnchor);
  return { bowlGroup, bowlAnchor, herbMat };
}

function createBongMaterials(
  useTransmission: boolean,
  sharedUniforms: { uTime: { value: number }; uDissolve: { value: number } },
  disposables: Array<{ dispose: () => void }>,
): BongMaterials {
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#f4fbff"),
    metalness: 0.02,
    roughness: 0.04,
    ior: 1.48,
    thickness: useTransmission ? 0.75 : 0,
    transmission: useTransmission ? 0.94 : 0,
    transparent: true,
    opacity: useTransmission ? 1.0 : 0.22,
    iridescence: useTransmission ? 0.72 : 0.55,
    iridescenceIOR: 1.36,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    specularIntensity: 1.0,
    envMapIntensity: useTransmission ? 1.5 : 1.1,
    attenuationColor: new THREE.Color("#d2f6ff"),
    attenuationDistance: 6.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  injectDissolveIntoMaterial(glassMaterial, sharedUniforms);

  const dichroicMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uDissolve: sharedUniforms.uDissolve,
      uLightEmission: { value: 1.0 },
    },
    vertexShader: DICHROIC_SHELL_VERTEX,
    fragmentShader: DICHROIC_SHELL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });

  const accentRingMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#f7c56b"),
    emissive: new THREE.Color("#9c4dff"),
    emissiveIntensity: 0.24,
    metalness: 0.52,
    roughness: 0.14,
    iridescence: 0.95,
    iridescenceIOR: 1.44,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.92,
  });
  injectDissolveIntoMaterial(accentRingMat, sharedUniforms);
  disposables.push(glassMaterial, dichroicMat, accentRingMat);

  return { glassMaterial, dichroicMat, accentRingMat };
}

function createBeakerAndDecal(
  root: THREE.Group,
  materials: BongMaterials,
  sharedUniforms: { uTime: { value: number }; uDissolve: { value: number } },
  disposables: Array<{ dispose: () => void }>,
): void {
  const { glassMaterial, dichroicMat, accentRingMat } = materials;
  const beakerGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, -3.85),
      new THREE.Vector2(2.05, -3.85),
      new THREE.Vector2(2.38, -3.7),
      new THREE.Vector2(2.26, -3.4),
      new THREE.Vector2(2.44, -2.75),
      new THREE.Vector2(2.34, -2.02),
      new THREE.Vector2(1.88, -1.22),
      new THREE.Vector2(1.12, -0.62),
      new THREE.Vector2(0.68, -0.35),
    ],
    72,
  );
  beakerGeo.computeVertexNormals();
  disposables.push(beakerGeo);
  const beakerGlass = new THREE.Mesh(beakerGeo, glassMaterial);
  beakerGlass.renderOrder = 6;
  const beakerRim = new THREE.Mesh(beakerGeo, dichroicMat);
  beakerRim.scale.setScalar(1.005);
  beakerRim.renderOrder = 7;

  const footRingGeo = new THREE.TorusGeometry(2.32, 0.08, 14, 60);
  disposables.push(footRingGeo);
  const footRing = new THREE.Mesh(footRingGeo, accentRingMat);
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = -3.7;
  footRing.renderOrder = 8;
  root.add(beakerGlass, beakerRim, footRing);

  const artTexture = createPsychedelicBongTexture();
  if (artTexture) {
    const decalGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(2.31, -3.38),
        new THREE.Vector2(2.48, -2.75),
        new THREE.Vector2(2.38, -2.02),
        new THREE.Vector2(1.92, -1.24),
      ],
      72,
    );
    const decalMat = new THREE.MeshStandardMaterial({
      map: artTexture,
      emissiveMap: artTexture,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: 0.42,
      roughness: 0.16,
      metalness: 0.08,
      transparent: true,
      alphaTest: 0.05,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    injectDissolveIntoMaterial(decalMat, sharedUniforms);
    disposables.push(artTexture, decalGeo, decalMat);
    const decalMesh = new THREE.Mesh(decalGeo, decalMat);
    decalMesh.rotation.y = Math.PI * 0.28;
    decalMesh.renderOrder = 7;
    root.add(decalMesh);
  }
}

function createNeckAndDownstem(
  root: THREE.Group,
  materials: BongMaterials,
  disposables: Array<{ dispose: () => void }>,
): {
  neckCurve: THREE.CatmullRomCurve3;
  downstemCurve: THREE.CatmullRomCurve3;
  mouthTangent: THREE.Vector3;
} {
  const { glassMaterial, dichroicMat, accentRingMat } = materials;

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.42, 0.0),
    new THREE.Vector3(0, 0.72, -0.22),
    new THREE.Vector3(0, 1.88, -0.82),
    new THREE.Vector3(0, 2.74, -1.48),
    new THREE.Vector3(0, 3.12, -1.92),
  ]);
  const neckGeo = buildNeckGeometry(neckCurve);
  disposables.push(neckGeo);
  const neckGlass = new THREE.Mesh(neckGeo, glassMaterial);
  neckGlass.renderOrder = 6;
  const neckRim = new THREE.Mesh(neckGeo, dichroicMat);
  neckRim.renderOrder = 7;

  const mouthTangent = neckCurve.getTangentAt(1.0).normalize();
  const mouthRingGeo = new THREE.TorusGeometry(0.445, 0.048, 14, 36);
  const waistRingGeo = new THREE.TorusGeometry(0.7, 0.05, 12, 36);
  disposables.push(mouthRingGeo, waistRingGeo);
  const mouthRing = new THREE.Mesh(mouthRingGeo, accentRingMat);
  mouthRing.position.set(0, 3.12, -1.92);
  mouthRing.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    mouthTangent,
  );
  mouthRing.renderOrder = 8;
  const waistRing = new THREE.Mesh(waistRingGeo, accentRingMat);
  waistRing.rotation.x = Math.PI / 2;
  waistRing.position.set(0, -0.36, 0);
  waistRing.renderOrder = 8;

  const downstemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -3.28, -0.1),
    new THREE.Vector3(0.0, -1.85, 0.85),
    new THREE.Vector3(0.0, -0.25, 1.85),
    new THREE.Vector3(0.0, 1.85, 2.35),
    new THREE.Vector3(0.0, 3.45, 2.35),
  ]);
  const downstemGeo = new THREE.TubeGeometry(
    downstemCurve,
    40,
    0.24,
    18,
    false,
  );
  const diffGeo = new THREE.CylinderGeometry(0.26, 0.44, 0.42, 18, 1, true);
  const jointGeo = new THREE.CylinderGeometry(0.36, 0.32, 0.62, 24, 1, true);
  disposables.push(downstemGeo, diffGeo, jointGeo);

  const downstemGlass = new THREE.Mesh(downstemGeo, glassMaterial);
  downstemGlass.renderOrder = 6;
  const downstemRim = new THREE.Mesh(downstemGeo, dichroicMat);
  downstemRim.scale.setScalar(1.01);
  downstemRim.renderOrder = 7;
  const diffMesh = new THREE.Mesh(diffGeo, accentRingMat);
  diffMesh.position.set(0, -3.32, -0.12);
  diffMesh.renderOrder = 5;
  const jointSleeve = new THREE.Mesh(jointGeo, accentRingMat);
  jointSleeve.position.set(0.0, 3.35, 2.35);
  jointSleeve.renderOrder = 8;

  root.add(
    neckGlass,
    neckRim,
    mouthRing,
    waistRing,
    downstemGlass,
    downstemRim,
    diffMesh,
    jointSleeve,
  );

  return { neckCurve, downstemCurve, mouthTangent };
}

/**
 * Builds the True-Scale Transparent Bent-Neck Psychedelic Glass Bong.
 */
export function createCosmicBong(
  useTransmission: boolean,
  pixelRatio: number,
  particleScale = 1,
): CosmicBongController {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = "cosmic-glass-bong";

  const sharedUniforms = { uTime: { value: 0 }, uDissolve: { value: 0 } };
  const materials = createBongMaterials(
    useTransmission,
    sharedUniforms,
    disposables,
  );
  createBeakerAndDecal(root, materials, sharedUniforms, disposables);
  const { neckCurve, downstemCurve, mouthTangent } = createNeckAndDownstem(
    root,
    materials,
    disposables,
  );
  const { waterMat, meniscusMat, bubbleMat } = createWaterAndBubbles(
    root, sharedUniforms.uTime, pixelRatio, disposables,
  );
  const { bowlGroup, bowlAnchor, herbMat } = createBowlAssembly({
    root, materials, uTime: sharedUniforms.uTime, disposables,
  });

  const mouthpieceAnchor = new THREE.Object3D();
  mouthpieceAnchor.position.set(0.0, 3.12, -1.92);
  const gripAnchor = new THREE.Object3D();
  gripAnchor.position.set(0.56, 0.65, -0.24);
  root.add(mouthpieceAnchor, gripAnchor);

  const pipeSmoke = createPipeSmokeSystem({
    root, downstemCurve, neckCurve, mouthTangent,
    uTime: sharedUniforms.uTime, pixelRatio, particleScale, disposables,
  });
  const { vortexPoints, vortexMat } = createVortexPoints(
    sharedUniforms, pixelRatio, disposables,
  );
  root.add(vortexPoints);
  root.visible = false;

  return {
    root,
    vortexPoints,
    update({
      elapsed,
      matState,
      ignition,
      bubbleIntensity,
      inhaleSmokeIntensity = 0,
      inhaleSmokeProgress = 0,
      sloshX,
      sloshZ,
      lightEmission = 1.0,
    }): void {
      root.visible = matState.visible;
      if (!matState.visible) {
        return;
      }

      sharedUniforms.uTime.value = elapsed;
      sharedUniforms.uDissolve.value = matState.dissolveProgress;
      vortexMat.uniforms.uVortex.value = matState.vortexIntensity;
      vortexPoints.visible = matState.vortexIntensity > 0.005;
      materials.dichroicMat.uniforms.uLightEmission.value = lightEmission;
      waterMat.uniforms.uGlow.value = matState.innerGlow;
      waterMat.uniforms.uBubble.value = bubbleIntensity;
      waterMat.uniforms.uSloshX.value = sloshX;
      waterMat.uniforms.uSloshZ.value = sloshZ;
      meniscusMat.opacity =
        matState.innerGlow * (0.4 + bubbleIntensity * 0.24);
      herbMat.uniforms.uGlow.value = matState.innerGlow;
      herbMat.uniforms.uIgnite.value = ignition;
      bubbleMat.uniforms.uIntensity.value =
        matState.innerGlow * (0.24 + bubbleIntensity * 0.85);

      pipeSmoke.update(
        elapsed,
        inhaleSmokeIntensity * matState.innerGlow,
        inhaleSmokeProgress,
      );
    },
    getMouthpieceWorldPosition(out: THREE.Vector3): THREE.Vector3 {
      root.updateMatrixWorld(true);
      return mouthpieceAnchor.getWorldPosition(out);
    },
    getMouthpieceLocalOffset(out: THREE.Vector3): THREE.Vector3 {
      return out.copy(mouthpieceAnchor.position);
    },
    getBowlWorldPosition(out: THREE.Vector3): THREE.Vector3 {
      root.updateMatrixWorld(true);
      return bowlAnchor.getWorldPosition(out);
    },
    getBowlLocalOffset(out: THREE.Vector3): THREE.Vector3 {
      return out.set(
        bowlGroup.position.x + bowlAnchor.position.x,
        bowlGroup.position.y + bowlAnchor.position.y,
        bowlGroup.position.z + bowlAnchor.position.z,
      );
    },
    getGripWorldPosition(
      out: THREE.Vector3,
      updateMatrix = false,
    ): THREE.Vector3 {
      if (updateMatrix) {
        root.updateMatrixWorld(true);
      }
      return gripAnchor.getWorldPosition(out);
    },
    dispose(): void {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
