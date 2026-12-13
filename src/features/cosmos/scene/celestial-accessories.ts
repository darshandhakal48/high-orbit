import * as THREE from "three";

import {
  ASTRAL_HAIR_FRAGMENT,
  ASTRAL_HAIR_VERTEX,
  buildMergedHairGeometry,
} from "./celestial-hair-geometry";

export interface CelestialAccessoriesController {
  glassesGroup: THREE.Group;
  hairMesh: THREE.Mesh;
  beadsGroup: THREE.Group;
  updateReveal: (reveal: number) => void;
  dispose: () => void;
}

const TINTED_LENS_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vUv = uv;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const TINTED_LENS_FRAGMENT = /* glsl */ `
uniform float uReveal;
uniform float uTime;
uniform float uIgnition;

varying vec2 vUv;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  float alphaReveal = smoothstep(0.55, 0.88, uReveal);
  if (alphaReveal < 0.01) discard;

  vec2 c = vUv - 0.5;
  float r = length(c) * 2.0;
  if (r > 1.0) discard;

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float fresnel = pow(1.0 - abs(dot(N, V)), 2.4);

  vec3 topTint = vec3(0.42, 0.16, 0.54);
  vec3 midTint = vec3(0.84, 0.46, 0.22);
  vec3 botTint = vec3(0.95, 0.72, 0.34);
  vec3 col = mix(botTint, midTint, smoothstep(0.15, 0.58, vUv.y));
  col = mix(col, topTint, smoothstep(0.52, 0.92, vUv.y));

  float streak = smoothstep(0.16, 0.0, abs((vUv.x - 0.36) * 0.85 - (vUv.y - 0.62) * 0.55)) * 0.44;
  float rimSheen = smoothstep(0.74, 1.0, r) * 0.32 + fresnel * 0.48;
  col += vec3(1.0, 0.94, 0.84) * (streak + rimSheen * 0.5);
  col += vec3(1.0, 0.22, 0.14) * uIgnition * (0.28 + 0.18 * sin(uTime * 18.0));

  float alpha = clamp((0.24 + rimSheen * 0.26 + streak * 0.24) * alphaReveal, 0.0, 0.50);
  gl_FragColor = vec4(col, alpha);
}
`;

const BEAD_PALETTE = [
  { color: "#f5c76e", emissive: "#945d10" },
  { color: "#38e2d0", emissive: "#126e65" },
  { color: "#a575ff", emissive: "#4b2494" },
  { color: "#eb8d52", emissive: "#783612" },
  { color: "#4768b8", emissive: "#1b2f66" },
] as const;

function createGlassesGroup(params: {
  goldFrameMat: THREE.MeshStandardMaterial;
  sharedTime: { value: number };
  sharedReveal: { value: number };
  sharedIgnition: { value: number };
  disposables: Array<{ dispose: () => void }>;
}): THREE.Group {
  const { goldFrameMat, sharedTime, sharedReveal, sharedIgnition, disposables } =
    params;
  const glassesGroup = new THREE.Group();
  glassesGroup.name = "hippy-round-glasses";

  const eyeX = 0.0345;
  const eyeY = 0.0856;
  const lensZ = 0.1165;
  const lensRadius = 0.0235;

  const rimGeo = new THREE.TorusGeometry(lensRadius, 0.0019, 12, 36);
  const lensGeo = new THREE.CircleGeometry(lensRadius - 0.0012, 32);
  const lensMat = new THREE.ShaderMaterial({
    uniforms: {
      uReveal: sharedReveal,
      uTime: sharedTime,
      uIgnition: sharedIgnition,
    },
    vertexShader: TINTED_LENS_VERTEX,
    fragmentShader: TINTED_LENS_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(rimGeo, lensGeo, lensMat);

  for (const side of [-1, 1]) {
    const rimMesh = new THREE.Mesh(rimGeo, goldFrameMat);
    rimMesh.position.set(side * eyeX, eyeY, lensZ);
    rimMesh.rotation.y = side * -0.06;
    rimMesh.renderOrder = 6;
    glassesGroup.add(rimMesh);

    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.position.set(side * eyeX, eyeY, lensZ);
    lensMesh.rotation.y = side * -0.06;
    lensMesh.renderOrder = 7;
    glassesGroup.add(lensMesh);

    const templeGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(
          side * (eyeX + lensRadius),
          eyeY + 0.002,
          lensZ - 0.002,
        ),
        new THREE.Vector3(side * 0.075, eyeY + 0.004, 0.072),
        new THREE.Vector3(side * 0.081, eyeY + 0.001, 0.018),
        new THREE.Vector3(side * 0.079, eyeY - 0.016, -0.008),
      ]),
      16,
      0.0014,
      8,
      false,
    );
    disposables.push(templeGeo);
    const templeMesh = new THREE.Mesh(templeGeo, goldFrameMat);
    templeMesh.renderOrder = 6;
    glassesGroup.add(templeMesh);
  }

  const bridgeGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.0115, eyeY + 0.003, lensZ + 0.001),
      new THREE.Vector3(0, eyeY + 0.0085, lensZ + 0.0045),
      new THREE.Vector3(0.0115, eyeY + 0.003, lensZ + 0.001),
    ]),
    12,
    0.0015,
    8,
    false,
  );
  disposables.push(bridgeGeo);
  const bridgeMesh = new THREE.Mesh(bridgeGeo, goldFrameMat);
  bridgeMesh.renderOrder = 6;
  glassesGroup.add(bridgeMesh);

  return glassesGroup;
}

function createBeadsGroup(params: {
  spine2Bone: THREE.Bone;
  modelRoot: THREE.Object3D;
  goldFrameMat: THREE.MeshStandardMaterial;
  beadMaterials: THREE.MeshStandardMaterial[];
  disposables: Array<{ dispose: () => void }>;
}): THREE.Group {
  const { spine2Bone, modelRoot, goldFrameMat, beadMaterials, disposables } =
    params;
  const beadsGroup = new THREE.Group();
  beadsGroup.name = "cosmic-prayer-beads";

  modelRoot.updateMatrixWorld(true);
  const bindCurvePts = [
    new THREE.Vector3(0.0, 1.548, -0.072),
    new THREE.Vector3(-0.074, 1.532, -0.014),
    new THREE.Vector3(-0.096, 1.494, 0.062),
    new THREE.Vector3(-0.064, 1.448, 0.128),
    new THREE.Vector3(0.0, 1.416, 0.146),
    new THREE.Vector3(0.064, 1.448, 0.128),
    new THREE.Vector3(0.096, 1.494, 0.062),
    new THREE.Vector3(0.074, 1.532, -0.014),
  ];

  const localPts = bindCurvePts.map((p) => {
    const worldP = p.clone();
    modelRoot.localToWorld(worldP);
    spine2Bone.worldToLocal(worldP);
    return worldP;
  });

  const beadCurve = new THREE.CatmullRomCurve3(localPts, true);
  const cordGeo = new THREE.TubeGeometry(beadCurve, 44, 0.0022, 6, true);
  disposables.push(cordGeo);
  const cordMesh = new THREE.Mesh(cordGeo, goldFrameMat);
  cordMesh.renderOrder = 6;
  beadsGroup.add(cordMesh);

  const beadMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#ffffff"),
    emissive: new THREE.Color("#2a1608"),
    emissiveIntensity: 0.45,
    metalness: 0.32,
    roughness: 0.2,
    transparent: true,
    opacity: 0,
  });
  beadMaterials.push(beadMat);
  disposables.push(beadMat);

  const beadGeo = new THREE.SphereGeometry(0.0094, 10, 10);
  disposables.push(beadGeo);

  const beadCount = 24;
  const beadInstanced = new THREE.InstancedMesh(beadGeo, beadMat, beadCount);
  beadInstanced.renderOrder = 7;
  const samplePt = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  const beadColor = new THREE.Color();
  for (let i = 0; i < beadCount; i++) {
    const t = i / beadCount;
    beadCurve.getPointAt(t, samplePt);
    const spec = BEAD_PALETTE[i % BEAD_PALETTE.length];
    const frontDist = Math.abs(t - 0.5);
    const scale = 0.85 + Math.max(0, 1.0 - frontDist * 3.2) * 0.34;
    dummy.position.copy(samplePt);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    beadInstanced.setMatrixAt(i, dummy.matrix);
    beadInstanced.setColorAt(i, beadColor.set(spec.color));
  }
  beadInstanced.instanceMatrix.needsUpdate = true;
  if (beadInstanced.instanceColor) {
    beadInstanced.instanceColor.needsUpdate = true;
  }
  beadsGroup.add(beadInstanced);

  const apexPt = beadCurve.getPointAt(0.5);
  const pendantGeo = new THREE.TorusGeometry(0.0155, 0.003, 10, 24);
  const pendantCoreGeo = new THREE.OctahedronGeometry(0.0095, 0);
  disposables.push(pendantGeo, pendantCoreGeo);

  const pendantRing = new THREE.Mesh(pendantGeo, goldFrameMat);
  pendantRing.position.set(apexPt.x, apexPt.y - 0.022, apexPt.z + 0.006);
  pendantRing.renderOrder = 7;

  const pendantGem = new THREE.Mesh(pendantCoreGeo, beadMat);
  pendantGem.position.set(apexPt.x, apexPt.y - 0.022, apexPt.z + 0.008);
  pendantGem.renderOrder = 7;

  beadsGroup.add(pendantRing, pendantGem);
  return beadsGroup;
}

/**
 * Builds cosmic-hippy accessories mounted onto the moving rigged GLB skeleton.
 */
export function createCelestialAccessories(params: {
  headBone: THREE.Bone | null;
  spine2Bone: THREE.Bone | null;
  modelRoot: THREE.Object3D;
  sharedTime: { value: number };
  sharedReveal: { value: number };
  sharedIgnition: { value: number };
  sharedEmission: { value: number };
  hairSegments?: number;
  hairRadialSegments?: number;
}): CelestialAccessoriesController {
  const {
    headBone,
    spine2Bone,
    modelRoot,
    sharedTime,
    sharedReveal,
    sharedIgnition,
    sharedEmission,
    hairSegments = 18,
    hairRadialSegments = 7,
  } = params;

  const disposables: Array<{ dispose: () => void }> = [];
  const goldFrameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#f0c67a"),
    emissive: new THREE.Color("#6b420b"),
    emissiveIntensity: 0.38,
    metalness: 0.88,
    roughness: 0.2,
    transparent: true,
    opacity: 0,
  });
  disposables.push(goldFrameMat);

  const glassesGroup = createGlassesGroup({
    goldFrameMat,
    sharedTime,
    sharedReveal,
    sharedIgnition,
    disposables,
  });
  if (headBone) {
    headBone.add(glassesGroup);
  }

  const hairGeo = buildMergedHairGeometry(hairSegments, hairRadialSegments);
  const hairMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
      uReveal: sharedReveal,
      uLightEmission: sharedEmission,
    },
    vertexShader: ASTRAL_HAIR_VERTEX,
    fragmentShader: ASTRAL_HAIR_FRAGMENT,
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  disposables.push(hairGeo, hairMat);

  const hairMesh = new THREE.Mesh(hairGeo, hairMat);
  hairMesh.name = "flowing-astral-hair";
  hairMesh.frustumCulled = false;
  hairMesh.renderOrder = 5;
  if (headBone) {
    headBone.add(hairMesh);
  }

  const beadMaterials: THREE.MeshStandardMaterial[] = [];
  const beadsGroup = spine2Bone
    ? createBeadsGroup({
        spine2Bone,
        modelRoot,
        goldFrameMat,
        beadMaterials,
        disposables,
      })
    : new THREE.Group();
  if (spine2Bone) {
    spine2Bone.add(beadsGroup);
  }

  return {
    glassesGroup,
    hairMesh,
    beadsGroup,
    updateReveal(reveal: number): void {
      const glassesAlpha = THREE.MathUtils.smoothstep(reveal, 0.56, 0.88);
      const beadsAlpha = THREE.MathUtils.smoothstep(reveal, 0.28, 0.62);
      goldFrameMat.opacity = glassesAlpha;
      glassesGroup.visible = glassesAlpha > 0.01;
      hairMesh.visible = reveal > 0.12;
      beadsGroup.visible = beadsAlpha > 0.01;
      for (const mat of beadMaterials) {
        mat.opacity = beadsAlpha * 0.96;
      }
    },
    dispose(): void {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

