import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { computeEyeTrackAngles } from "../ik/head-tracking";
import {
  collectSkeletalArmRig,
  computeStonePinchWristTarget,
  solveSkeletalArmPose,
  type SkeletalArmRig,
} from "../ik/skeletal-ik";

import {
  createCelestialAccessories,
  type CelestialAccessoriesController,
} from "./celestial-accessories";
import {
  COSMIC_EYE_FRAGMENT,
  COSMIC_EYE_VERTEX,
  CRIMSON_LASER_FRAGMENT,
  CRIMSON_LASER_VERTEX,
  CRYSTAL_SKINNED_FRAGMENT,
  CRYSTAL_SKINNED_VERTEX,
} from "./celestial-being-shaders";

export const CELESTIAL_MONUMENTAL_MULT = 1.55;
export const CELESTIAL_SCALE =
  (1.32 / (1.7234 - 1.6475)) * CELESTIAL_MONUMENTAL_MULT;
export const CELESTIAL_BIND_LIPS = new THREE.Vector3(0, 1.6475, 0.1232);
export const CELESTIAL_EYE_LIPS_DELTA_Y = (1.7234 - 1.6475) * CELESTIAL_SCALE;
export const CELESTIAL_WORLD_ORIGIN = new THREE.Vector3(0, 4.45, -9.0);
export const CELESTIAL_LIPS_LOCAL = new THREE.Vector3(0, 0, 0);
export const CELESTIAL_EYE_Y_LOCAL = CELESTIAL_EYE_LIPS_DELTA_Y;

export interface CelestialUpdateParams {
  elapsed: number;
  dt: number;
  visible: boolean;
  reveal: number;
  headTiltX: number;
  mouthOpen?: number;
  mouthPucker?: number;
  eyeIgnition: number;
  eyeLookTarget: THREE.Vector3;
  eyeTrackWeight: number;
  headFollowScale?: number;
  bowlWorldPos: THREE.Vector3;
  earthWorldPos: THREE.Vector3;
  earthRadius: number;
  rightHandReach: number;
  rightHandHoverLift?: number;
  rightHandGrip: number;
  rightHandSpread: number;
  rightHandRelax: number;
  earthCarryProgress: number;
  bongGripWorldPos: THREE.Vector3;
  leftHandHold: number;
  bongToLips: number;
  lightEmission?: number;
}

export interface CelestialBeingController {
  root: THREE.Group;
  getLipsWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  getEyesCenterWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  update: (params: CelestialUpdateParams) => void;
  dispose: () => void;
}

const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _eyeWorldL = new THREE.Vector3();
const _eyeWorldR = new THREE.Vector3();
const _eyesCenterWorld = new THREE.Vector3();
const _localEyeL = new THREE.Vector3();
const _localEyeR = new THREE.Vector3();
const _localTarget = new THREE.Vector3();
const _headDeltaEuler = new THREE.Euler();
const _headDeltaQ = new THREE.Quaternion();
const _eyeDeltaEuler = new THREE.Euler();
const _eyeDeltaQ = new THREE.Quaternion();
const _spineDeltaEuler = new THREE.Euler();
const _spineDeltaQ = new THREE.Quaternion();

const _rightRestWorld = new THREE.Vector3();
const _rightRelaxWorld = new THREE.Vector3();
const _rightEarthWrist = new THREE.Vector3();
const _rightWristTarget = new THREE.Vector3();
const _rightPoleWorld = new THREE.Vector3();
const _rightPalmDownRest = new THREE.Vector3(0.94, 0.08, 0.32).normalize();
const _rightFingerDownRest = new THREE.Vector3(0.14, -0.96, 0.24).normalize();
const _rightPalmStone = new THREE.Vector3();
const _rightPalmDir = new THREE.Vector3();
const _rightFingerStone = new THREE.Vector3();
const _rightFingerDir = new THREE.Vector3();

const _leftRestWorld = new THREE.Vector3();
const _leftGripWrist = new THREE.Vector3();
const _leftWristTarget = new THREE.Vector3();
const _leftPoleWorld = new THREE.Vector3();
const _leftPalmRest = new THREE.Vector3(-0.55, 0.62, 0.56).normalize();
const _leftPalmHold = new THREE.Vector3(-0.92, 0.12, -0.36).normalize();
const _leftPalmDir = new THREE.Vector3();
const _leftFingerRest = new THREE.Vector3(-0.28, -0.32, 0.9).normalize();
const _leftFingerHold = new THREE.Vector3(-0.34, 0.22, 0.91).normalize();
const _leftFingerDir = new THREE.Vector3();

function setMorphInfluence(
  mesh: THREE.Mesh | null,
  name: string,
  value: number,
): void {
  if (!mesh?.morphTargetDictionary || !mesh.morphTargetInfluences) {
    return;
  }
  if (Object.hasOwn(mesh.morphTargetDictionary, name)) {
    const idx = mesh.morphTargetDictionary[name];
    mesh.morphTargetInfluences[idx] = value;
  }
}

function alignStraightBeam(params: {
  outerMesh: THREE.Mesh;
  innerMesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  elapsed: number;
}): void {
  const { outerMesh, innerMesh, start, end, elapsed } = params;
  _dir.subVectors(end, start);
  const dist = Math.max(0.1, _dir.length());
  _mid.addVectors(start, end).multiplyScalar(0.5);
  const dirNorm = _dir.normalize();
  const thicknessPulse = 0.92 + 0.12 * Math.sin(elapsed * 28.0);

  outerMesh.position.copy(_mid);
  outerMesh.scale.set(thicknessPulse, dist, thicknessPulse);
  outerMesh.quaternion.setFromUnitVectors(_up, dirNorm);

  innerMesh.position.copy(_mid);
  innerMesh.scale.set(thicknessPulse, dist, thicknessPulse);
  innerMesh.quaternion.setFromUnitVectors(_up, dirNorm);
}

interface RigState {
  headMeshRef: THREE.Mesh | null;
  spine2Bone: THREE.Bone | null;
  spine2RestQuat: THREE.Quaternion;
  headBone: THREE.Bone | null;
  headRestQuat: THREE.Quaternion;
  leftEyeBone: THREE.Bone | null;
  leftEyeRestQuat: THREE.Quaternion;
  rightEyeBone: THREE.Bone | null;
  rightEyeRestQuat: THREE.Quaternion;
  leftArmRig: SkeletalArmRig | null;
  rightArmRig: SkeletalArmRig | null;
  accessories: CelestialAccessoriesController | null;
  activeLipsAnchor: THREE.Object3D;
  activeEyesCenter: THREE.Object3D;
  smoothEyeYaw: number;
  smoothEyePitch: number;
  smoothHeadYaw: number;
  smoothHeadPitch: number;
}

function updateRightArm(params: {
  rig: SkeletalArmRig;
  rootPos: THREE.Vector3;
  elapsed: number;
  earthWorldPos: THREE.Vector3;
  earthRadius: number;
  rightHandReach: number;
  rightHandHoverLift: number;
  rightHandGrip: number;
  rightHandSpread: number;
  rightHandRelax: number;
  earthCarryProgress: number;
}): void {
  const {
    rig,
    rootPos,
    elapsed,
    earthWorldPos,
    earthRadius,
    rightHandReach,
    rightHandHoverLift,
    rightHandGrip,
    rightHandSpread,
    rightHandRelax,
    earthCarryProgress,
  } = params;
  const gentleSway = Math.sin(elapsed * 0.9) * 0.16;
  _rightRestWorld.set(
    rootPos.x - 7.8,
    rootPos.y - 15.8 + gentleSway,
    rootPos.z - 3.8,
  );
  _rightRelaxWorld.set(
    rootPos.x - 7.8,
    rootPos.y - 16.0 + gentleSway * 0.85,
    rootPos.z - 3.8,
  );

  _rightPalmStone
    .set(0.08 - earthCarryProgress * 0.04, -0.96, 0.27)
    .normalize();
  _rightFingerStone
    .set(
      THREE.MathUtils.lerp(-0.42, 0.3, earthCarryProgress),
      THREE.MathUtils.lerp(-0.32, -0.22, earthCarryProgress),
      THREE.MathUtils.lerp(0.85, 0.93, earthCarryProgress),
    )
    .normalize();

  const hoverY = rightHandHoverLift * 2.25;
  const radiusScale = Math.min(1.08, Math.max(0.86, earthRadius / 0.9));
  computeStonePinchWristTarget({
    earthWorldPos,
    palmNormalWorld: _rightPalmStone,
    fingerDirWorld: _rightFingerStone,
    side: -1,
    out: _rightEarthWrist,
    hoverOffsetY: hoverY,
    radiusScale,
  });

  _rightWristTarget.lerpVectors(
    _rightRestWorld,
    _rightEarthWrist,
    rightHandReach,
  );
  const liftSwing =
    Math.sin(rightHandReach * Math.PI) * (1.0 - rightHandRelax);
  _rightWristTarget.x -= liftSwing * 2.1;
  _rightWristTarget.y += liftSwing * 1.4;

  const relaxOutSwing = Math.sin(rightHandRelax * Math.PI);
  _rightWristTarget.lerp(_rightRelaxWorld, rightHandRelax);
  _rightWristTarget.x -= relaxOutSwing * 2.4;
  _rightWristTarget.z += relaxOutSwing;

  const activeRight = rightHandReach * (1.0 - rightHandRelax);
  _rightPalmDir
    .lerpVectors(_rightPalmDownRest, _rightPalmStone, activeRight)
    .normalize();
  _rightFingerDir
    .lerpVectors(_rightFingerDownRest, _rightFingerStone, activeRight)
    .normalize();

  _rightPoleWorld.set(
    THREE.MathUtils.lerp(rootPos.x - 8.4, rootPos.x - 14.8, activeRight),
    THREE.MathUtils.lerp(rootPos.y - 6.8, rootPos.y - 1.2, activeRight),
    THREE.MathUtils.lerp(rootPos.z - 6.4, rootPos.z - 5.2, activeRight),
  );

  const stoneCurl =
    rightHandGrip * (1.0 - rightHandRelax) + rightHandRelax * 0.22;
  solveSkeletalArmPose({
    rig,
    targetWristWorld: _rightWristTarget,
    poleHintWorld: _rightPoleWorld,
    palmNormalWorld: _rightPalmDir,
    fingerDirWorld: _rightFingerDir,
    gripCurl: stoneCurl,
    fingerSpread: rightHandSpread * (1.0 - rightHandRelax),
    graspStyle: activeRight > 0.2 ? "stonePinch" : "default",
    elapsed,
  });
}

function updateLeftArm(params: {
  rig: SkeletalArmRig;
  rootPos: THREE.Vector3;
  elapsed: number;
  bongGripWorldPos: THREE.Vector3;
  leftHandHold: number;
  bongToLips: number;
}): void {
  const { rig, rootPos, elapsed, bongGripWorldPos, leftHandHold, bongToLips } =
    params;
  _leftRestWorld.set(
    rootPos.x + 8.0,
    rootPos.y - 5.1 + Math.sin(elapsed * 0.95 + 1.4) * 0.22,
    rootPos.z + 3.6,
  );

  _leftGripWrist
    .copy(bongGripWorldPos)
    .addScaledVector(_leftFingerHold, -2.05)
    .addScaledVector(_leftPalmHold, -0.68);
  _leftGripWrist.y -= 0.16;

  _leftWristTarget.lerpVectors(_leftRestWorld, _leftGripWrist, leftHandHold);
  _leftPalmDir
    .lerpVectors(_leftPalmRest, _leftPalmHold, leftHandHold)
    .normalize();
  _leftFingerDir
    .lerpVectors(_leftFingerRest, _leftFingerHold, leftHandHold)
    .normalize();

  _leftPoleWorld.set(
    rootPos.x + 13.5,
    rootPos.y - 8.2 + bongToLips * 2.1,
    rootPos.z - 2.4,
  );

  const leftGripCurl = 0.14 + leftHandHold * (0.58 + bongToLips * 0.14);
  solveSkeletalArmPose({
    rig,
    targetWristWorld: _leftWristTarget,
    poleHintWorld: _leftPoleWorld,
    palmNormalWorld: _leftPalmDir,
    fingerDirWorld: _leftFingerDir,
    gripCurl: leftGripCurl,
    fingerSpread: leftHandHold * (1.0 - leftHandHold) * 2.2,
    elapsed,
  });
}

function bindLoadedRig(params: {
  modelRoot: THREE.Object3D;
  rigState: RigState;
  corneaOriginL: THREE.Object3D;
  corneaOriginR: THREE.Object3D;
  irisGlowL: THREE.Mesh;
  irisGlowR: THREE.Mesh;
  materials: {
    headCrystalMat: THREE.ShaderMaterial;
    torsoCrystalMat: THREE.ShaderMaterial;
    handCrystalMat: THREE.ShaderMaterial;
    cosmicEyeMat: THREE.ShaderMaterial;
  };
  shared: {
    sharedTime: { value: number };
    sharedReveal: { value: number };
    sharedIgnition: { value: number };
    sharedEmission: { value: number };
    hairSegments?: number;
    hairRadialSegments?: number;
  };
  disposables: Array<{ dispose: () => void }>;
}): void {
  const {
    modelRoot,
    rigState,
    corneaOriginL,
    corneaOriginR,
    irisGlowL,
    irisGlowR,
    materials,
    shared,
    disposables,
  } = params;

  modelRoot.name = "thanh-monumental-rig";
  modelRoot.scale.setScalar(CELESTIAL_SCALE);
  modelRoot.position.set(
    -CELESTIAL_BIND_LIPS.x * CELESTIAL_SCALE,
    -CELESTIAL_BIND_LIPS.y * CELESTIAL_SCALE,
    -CELESTIAL_BIND_LIPS.z * CELESTIAL_SCALE,
  );

  modelRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) {
      return;
    }
    obj.frustumCulled = false;
    if (obj.geometry instanceof THREE.BufferGeometry) {
      disposables.push(obj.geometry);
    }

    if (obj.name === "Wolf3D_Head") {
      obj.material = materials.headCrystalMat;
      obj.renderOrder = 4;
      rigState.headMeshRef = obj;
    } else if (obj.name === "Wolf3D_Outfit_Top") {
      obj.material = materials.torsoCrystalMat;
      obj.renderOrder = 3;
    } else if (obj.name === "Wolf3D_Body") {
      obj.material = materials.handCrystalMat;
      obj.renderOrder = 5;
    } else if (obj.name === "EyeLeft" || obj.name === "EyeRight") {
      obj.material = materials.cosmicEyeMat;
      obj.renderOrder = 5;
    }
  });

  modelRoot.updateMatrixWorld(true);

  const spine2 = modelRoot.getObjectByName("Spine2");
  if (spine2 instanceof THREE.Bone) {
    rigState.spine2Bone = spine2;
    rigState.spine2RestQuat.copy(spine2.quaternion);
  }

  const head = modelRoot.getObjectByName("Head");
  if (head instanceof THREE.Bone) {
    rigState.headBone = head;
    rigState.headRestQuat.copy(head.quaternion);

    const boneLips = new THREE.Object3D();
    boneLips.position.set(0, 0.0097, 0.1054);
    head.add(boneLips);
    rigState.activeLipsAnchor = boneLips;

    const boneEyesCenter = new THREE.Object3D();
    boneEyesCenter.position.set(0, 0.0856, 0.096);
    head.add(boneEyesCenter);
    rigState.activeEyesCenter = boneEyesCenter;
  }

  const leftEye = modelRoot.getObjectByName("LeftEye");
  if (leftEye instanceof THREE.Bone) {
    rigState.leftEyeBone = leftEye;
    rigState.leftEyeRestQuat.copy(leftEye.quaternion);
    leftEye.add(corneaOriginL, irisGlowL);
  }

  const rightEye = modelRoot.getObjectByName("RightEye");
  if (rightEye instanceof THREE.Bone) {
    rigState.rightEyeBone = rightEye;
    rigState.rightEyeRestQuat.copy(rightEye.quaternion);
    rightEye.add(corneaOriginR, irisGlowR);
  }

  rigState.leftArmRig = collectSkeletalArmRig(modelRoot, "Left");
  rigState.rightArmRig = collectSkeletalArmRig(modelRoot, "Right");

  rigState.accessories = createCelestialAccessories({
    headBone: rigState.headBone,
    spine2Bone: rigState.spine2Bone,
    modelRoot,
    sharedTime: shared.sharedTime,
    sharedReveal: shared.sharedReveal,
    sharedIgnition: shared.sharedIgnition,
    sharedEmission: shared.sharedEmission,
    hairSegments: shared.hairSegments,
    hairRadialSegments: shared.hairRadialSegments,
  });
  disposables.push(rigState.accessories);
}

function createEyeLaserBeams(
  root: THREE.Group,
  sharedTime: { value: number },
  disposables: Array<{ dispose: () => void }>,
): {
  beamGroup: THREE.Group;
  beamOuterL: THREE.Mesh;
  beamOuterR: THREE.Mesh;
  beamInnerL: THREE.Mesh;
  beamInnerR: THREE.Mesh;
  outerLaserMat: THREE.ShaderMaterial;
  innerLaserMat: THREE.ShaderMaterial;
} {
  const beamGroup = new THREE.Group();
  beamGroup.name = "crimson-eye-lasers";
  beamGroup.visible = false;
  root.add(beamGroup);

  const outerBeamGeo = new THREE.CylinderGeometry(
    0.105,
    0.08,
    1.0,
    16,
    1,
    true,
  );
  const innerBeamGeo = new THREE.CylinderGeometry(
    0.044,
    0.032,
    1.0,
    12,
    1,
    true,
  );
  const outerLaserMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
      uIntensity: { value: 0 },
      uCoreMode: { value: 0.0 },
    },
    vertexShader: CRIMSON_LASER_VERTEX,
    fragmentShader: CRIMSON_LASER_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });
  const innerLaserMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
      uIntensity: { value: 0 },
      uCoreMode: { value: 1.0 },
    },
    vertexShader: CRIMSON_LASER_VERTEX,
    fragmentShader: CRIMSON_LASER_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  disposables.push(outerBeamGeo, innerBeamGeo, outerLaserMat, innerLaserMat);

  const beamOuterL = new THREE.Mesh(outerBeamGeo, outerLaserMat);
  const beamOuterR = new THREE.Mesh(outerBeamGeo, outerLaserMat);
  const beamInnerL = new THREE.Mesh(innerBeamGeo, innerLaserMat);
  const beamInnerR = new THREE.Mesh(innerBeamGeo, innerLaserMat);
  beamOuterL.renderOrder = 10;
  beamOuterR.renderOrder = 10;
  beamInnerL.renderOrder = 11;
  beamInnerR.renderOrder = 11;
  beamGroup.add(beamOuterL, beamOuterR, beamInnerL, beamInnerR);

  return {
    beamGroup,
    beamOuterL,
    beamOuterR,
    beamInnerL,
    beamInnerR,
    outerLaserMat,
    innerLaserMat,
  };
}

function updateFaceAndEyes(
  rigState: RigState,
  params: CelestialUpdateParams,
): void {
  const {
    elapsed,
    dt,
    headTiltX,
    mouthOpen = 0,
    mouthPucker = 0,
    eyeIgnition,
    eyeLookTarget,
    eyeTrackWeight,
    headFollowScale = 1.0,
  } = params;

  rigState.activeEyesCenter.getWorldPosition(_eyesCenterWorld);
  const track = computeEyeTrackAngles(
    _eyesCenterWorld,
    eyeLookTarget,
    eyeTrackWeight,
    headFollowScale * (1.0 - eyeIgnition),
  );

  const dampRate = Math.min(1, dt * 8.0);
  rigState.smoothEyeYaw += (track.eyeYaw - rigState.smoothEyeYaw) * dampRate;
  rigState.smoothEyePitch +=
    (track.eyePitch - rigState.smoothEyePitch) * dampRate;
  rigState.smoothHeadYaw += (track.headYaw - rigState.smoothHeadYaw) * dampRate;
  rigState.smoothHeadPitch +=
    (track.headPitch - rigState.smoothHeadPitch) * dampRate;

  if (rigState.headBone) {
    _headDeltaEuler.set(
      headTiltX + rigState.smoothHeadPitch,
      rigState.smoothHeadYaw,
      0,
      "YXZ",
    );
    _headDeltaQ.setFromEuler(_headDeltaEuler);
    rigState.headBone.quaternion
      .copy(rigState.headRestQuat)
      .multiply(_headDeltaQ);
  }

  if (rigState.leftEyeBone && rigState.rightEyeBone) {
    _eyeDeltaEuler.set(
      rigState.smoothEyePitch,
      rigState.smoothEyeYaw,
      0,
      "YXZ",
    );
    _eyeDeltaQ.setFromEuler(_eyeDeltaEuler);
    rigState.leftEyeBone.quaternion
      .copy(rigState.leftEyeRestQuat)
      .multiply(_eyeDeltaQ);
    rigState.rightEyeBone.quaternion
      .copy(rigState.rightEyeRestQuat)
      .multiply(_eyeDeltaQ);
  }

  const blinkCycle = (elapsed * 0.24) % 1.0;
  const blinkPulse =
    blinkCycle > 0.955
      ? Math.sin(((blinkCycle - 0.955) / 0.045) * Math.PI)
      : 0;
  const blinkVal = blinkPulse * (1.0 - eyeIgnition);
  const clampedOpen = Math.min(1, Math.max(0, mouthOpen));
  const clampedPucker = Math.min(1, Math.max(0, mouthPucker));

  setMorphInfluence(rigState.headMeshRef, "eyeBlinkLeft", blinkVal);
  setMorphInfluence(rigState.headMeshRef, "eyeBlinkRight", blinkVal);
  setMorphInfluence(rigState.headMeshRef, "mouthPucker", clampedPucker * 0.72);
  setMorphInfluence(
    rigState.headMeshRef,
    "mouthFunnel",
    clampedPucker * 0.45 + clampedOpen * 0.35,
  );
  setMorphInfluence(rigState.headMeshRef, "mouthOpen", clampedOpen * 0.84);
  setMorphInfluence(rigState.headMeshRef, "jawOpen", clampedOpen * 0.64);
  setMorphInfluence(
    rigState.headMeshRef,
    "browInnerUp",
    eyeIgnition * 0.24 + clampedOpen * 0.16,
  );
}

function createCelestialMaterials(disposables: Array<{ dispose: () => void }>) {
  const sharedTime = { value: 0 };
  const sharedReveal = { value: 0 };
  const sharedIgnition = { value: 0 };
  const sharedEmission = { value: 1.0 };
  const sharedHandEnergy = { value: 0 };

  const makeCrystalMaterial = (
    isHead: number,
    isTorso: number,
    isHand: number,
  ): THREE.ShaderMaterial => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedTime,
        uReveal: sharedReveal,
        uIgnition: sharedIgnition,
        uLightEmission: sharedEmission,
        uIsHead: { value: isHead },
        uIsTorso: { value: isTorso },
        uIsHand: { value: isHand },
        uHandEnergy: sharedHandEnergy,
      },
      vertexShader: CRYSTAL_SKINNED_VERTEX,
      fragmentShader: CRYSTAL_SKINNED_FRAGMENT,
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide,
    });
    disposables.push(mat);
    return mat;
  };

  const headCrystalMat = makeCrystalMaterial(1.0, 0.0, 0.0);
  const torsoCrystalMat = makeCrystalMaterial(0.0, 1.0, 0.0);
  const handCrystalMat = makeCrystalMaterial(0.0, 0.0, 1.0);
  const cosmicEyeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedTime,
      uReveal: sharedReveal,
      uIgnition: sharedIgnition,
    },
    vertexShader: COSMIC_EYE_VERTEX,
    fragmentShader: COSMIC_EYE_FRAGMENT,
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  disposables.push(cosmicEyeMat);

  return {
    sharedTime,
    sharedReveal,
    sharedIgnition,
    sharedEmission,
    sharedHandEnergy,
    headCrystalMat,
    torsoCrystalMat,
    handCrystalMat,
    cosmicEyeMat,
  };
}

function createInitialRigState(
  fallbackLipsAnchor: THREE.Object3D,
  fallbackEyesCenter: THREE.Object3D,
): RigState {
  return {
    headMeshRef: null,
    spine2Bone: null,
    spine2RestQuat: new THREE.Quaternion(),
    headBone: null,
    headRestQuat: new THREE.Quaternion(),
    leftEyeBone: null,
    leftEyeRestQuat: new THREE.Quaternion(),
    rightEyeBone: null,
    rightEyeRestQuat: new THREE.Quaternion(),
    leftArmRig: null,
    rightArmRig: null,
    accessories: null,
    activeLipsAnchor: fallbackLipsAnchor,
    activeEyesCenter: fallbackEyesCenter,
    smoothEyeYaw: 0,
    smoothEyePitch: 0,
    smoothHeadYaw: 0,
    smoothHeadPitch: 0,
  };
}

function updateEyeLaserStep(params: {
  root: THREE.Group;
  corneaOriginL: THREE.Object3D;
  corneaOriginR: THREE.Object3D;
  bowlWorldPos: THREE.Vector3;
  eyeIgnition: number;
  elapsed: number;
  lasers: ReturnType<typeof createEyeLaserBeams>;
}): void {
  const {
    root,
    corneaOriginL,
    corneaOriginR,
    bowlWorldPos,
    eyeIgnition,
    elapsed,
    lasers,
  } = params;
  lasers.beamGroup.visible = eyeIgnition > 0.01;
  if (!lasers.beamGroup.visible) return;

  corneaOriginL.parent?.updateMatrixWorld(true);
  corneaOriginR.parent?.updateMatrixWorld(true);
  corneaOriginL.getWorldPosition(_eyeWorldL);
  corneaOriginR.getWorldPosition(_eyeWorldR);
  _localEyeL.copy(_eyeWorldL);
  _localEyeR.copy(_eyeWorldR);
  _localTarget.copy(bowlWorldPos);
  _localTarget.y += 0.16;
  root.worldToLocal(_localEyeL);
  root.worldToLocal(_localEyeR);
  root.worldToLocal(_localTarget);

  alignStraightBeam({
    outerMesh: lasers.beamOuterL,
    innerMesh: lasers.beamInnerL,
    start: _localEyeL,
    end: _localTarget,
    elapsed,
  });
  alignStraightBeam({
    outerMesh: lasers.beamOuterR,
    innerMesh: lasers.beamInnerR,
    start: _localEyeR,
    end: _localTarget,
    elapsed,
  });

  lasers.outerLaserMat.uniforms.uIntensity.value = eyeIgnition;
  lasers.innerLaserMat.uniforms.uIntensity.value = eyeIgnition;
}

function updateCelestialStep(params: {
  celestialParams: CelestialUpdateParams;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  rigState: RigState;
  shared: {
    sharedTime: { value: number };
    sharedReveal: { value: number };
    sharedIgnition: { value: number };
    sharedEmission: { value: number };
    sharedHandEnergy: { value: number };
  };
  irisGlowL: THREE.Mesh;
  irisGlowR: THREE.Mesh;
  irisGlowMat: THREE.MeshBasicMaterial;
  corneaOriginL: THREE.Object3D;
  corneaOriginR: THREE.Object3D;
  lasers: ReturnType<typeof createEyeLaserBeams>;
}): void {
  const {
    celestialParams,
    root,
    bodyGroup,
    rigState,
    shared,
    irisGlowL,
    irisGlowR,
    irisGlowMat,
    corneaOriginL,
    corneaOriginR,
    lasers,
  } = params;
  const {
    elapsed,
    visible,
    reveal,
    eyeIgnition,
    bowlWorldPos,
    earthWorldPos,
    earthRadius,
    rightHandReach,
    rightHandHoverLift = 0,
    rightHandGrip,
    rightHandSpread,
    rightHandRelax,
    earthCarryProgress,
    bongGripWorldPos,
    leftHandHold,
    bongToLips,
    lightEmission = 1.0,
  } = celestialParams;

  root.visible = visible;
  if (!visible) return;

  shared.sharedTime.value = elapsed;
  shared.sharedReveal.value = reveal;
  shared.sharedIgnition.value = eyeIgnition;
  shared.sharedEmission.value = lightEmission;
  rigState.accessories?.updateReveal(reveal);
  shared.sharedHandEnergy.value = Math.min(
    1,
    Math.max(
      rightHandReach * (1 - rightHandRelax * 0.7),
      leftHandHold * 0.85,
      eyeIgnition * 0.6,
    ),
  );

  const breathAmp = Math.max(0.08, 1.0 - eyeIgnition * 0.9);
  bodyGroup.position.y = Math.sin(elapsed * 0.8) * 0.14 * breathAmp;

  if (rigState.spine2Bone) {
    _spineDeltaEuler.set(
      Math.sin(elapsed * 0.8 + 0.5) * 0.016 * breathAmp,
      0,
      0,
    );
    _spineDeltaQ.setFromEuler(_spineDeltaEuler);
    rigState.spine2Bone.quaternion
      .copy(rigState.spine2RestQuat)
      .multiply(_spineDeltaQ);
  }

  root.updateMatrixWorld(true);
  updateFaceAndEyes(rigState, celestialParams);

  if (rigState.rightArmRig) {
    updateRightArm({
      rig: rigState.rightArmRig, rootPos: root.position, elapsed, earthWorldPos,
      earthRadius, rightHandReach, rightHandHoverLift, rightHandGrip,
      rightHandSpread, rightHandRelax, earthCarryProgress,
    });
  }
  if (rigState.leftArmRig) {
    updateLeftArm({
      rig: rigState.leftArmRig, rootPos: root.position, elapsed,
      bongGripWorldPos, leftHandHold, bongToLips,
    });
  }

  const flareScale =
    0.75 + eyeIgnition * 0.55 + Math.sin(elapsed * 26.0) * 0.08 * eyeIgnition;
  irisGlowL.scale.setScalar(flareScale);
  irisGlowR.scale.setScalar(flareScale);
  irisGlowMat.opacity = eyeIgnition * 0.7;

  updateEyeLaserStep({
    root,
    corneaOriginL,
    corneaOriginR,
    bowlWorldPos,
    eyeIgnition,
    elapsed,
    lasers,
  });
}

function createIrisGlowPair(disposables: Array<{ dispose: () => void }>) {
  const corneaOriginL = new THREE.Object3D();
  corneaOriginL.position.set(0, 0, 0.0145);
  const corneaOriginR = new THREE.Object3D();
  corneaOriginR.position.set(0, 0, 0.0145);

  const irisGlowGeo = new THREE.SphereGeometry(0.0056, 14, 14);
  const irisGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ff140c"),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(irisGlowGeo, irisGlowMat);

  const irisGlowL = new THREE.Mesh(irisGlowGeo, irisGlowMat);
  irisGlowL.position.set(0, 0, 0.0155);
  irisGlowL.renderOrder = 10;
  const irisGlowR = new THREE.Mesh(irisGlowGeo, irisGlowMat);
  irisGlowR.position.set(0, 0, 0.0155);
  irisGlowR.renderOrder = 10;

  return { corneaOriginL, corneaOriginR, irisGlowMat, irisGlowL, irisGlowR };
}

/**
 * Creates the monumental 1.55x rigged Celestial Being with 10-finger IK and eye lasers.
 */
export function createCelestialBeing(
  _pixelRatio: number,
  options?: {
    hairSegments?: number;
    hairRadialSegments?: number;
    onModelLoaded?: () => void;
  },
): CelestialBeingController {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = "cosmic-celestial-being-monumental";
  root.position.copy(CELESTIAL_WORLD_ORIGIN);
  root.visible = false;

  const bodyGroup = new THREE.Group();
  bodyGroup.name = "celestial-body-group";
  root.add(bodyGroup);

  const {
    sharedTime,
    sharedReveal,
    sharedIgnition,
    sharedEmission,
    sharedHandEnergy,
    headCrystalMat,
    torsoCrystalMat,
    handCrystalMat,
    cosmicEyeMat,
  } = createCelestialMaterials(disposables);

  const fallbackLipsAnchor = new THREE.Object3D();
  const fallbackEyesCenter = new THREE.Object3D();
  fallbackEyesCenter.position.set(0, CELESTIAL_EYE_LIPS_DELTA_Y, -0.1);
  bodyGroup.add(fallbackLipsAnchor, fallbackEyesCenter);

  const { corneaOriginL, corneaOriginR, irisGlowMat, irisGlowL, irisGlowR } =
    createIrisGlowPair(disposables);

  const rigState = createInitialRigState(fallbackLipsAnchor, fallbackEyesCenter);

  let disposed = false;
  const loader = new GLTFLoader();
  loader.load(
    "/models/celestial-being.glb",
    (gltf) => {
      if (disposed) {
        gltf.scene.traverse((obj) => {
          if (
            obj instanceof THREE.Mesh &&
            obj.geometry instanceof THREE.BufferGeometry
          ) {
            obj.geometry.dispose();
          }
        });
        return;
      }
      bodyGroup.add(gltf.scene);
      bindLoadedRig({
        modelRoot: gltf.scene,
        rigState,
        corneaOriginL,
        corneaOriginR,
        irisGlowL,
        irisGlowR,
        materials: {
          headCrystalMat,
          torsoCrystalMat,
          handCrystalMat,
          cosmicEyeMat,
        },
        shared: {
          sharedTime,
          sharedReveal,
          sharedIgnition,
          sharedEmission,
          hairSegments: options?.hairSegments,
          hairRadialSegments: options?.hairRadialSegments,
        },
        disposables,
      });
      options?.onModelLoaded?.();
    },
    undefined,
    (err) => {
      console.warn("[SOL-420] Failed to load /models/celestial-being.glb:", err);
    },
  );

  const lasers = createEyeLaserBeams(root, sharedTime, disposables);

  return {
    root,
    getLipsWorldPosition(out: THREE.Vector3): THREE.Vector3 {
      return rigState.activeLipsAnchor.getWorldPosition(out);
    },
    getEyesCenterWorldPosition(out: THREE.Vector3): THREE.Vector3 {
      return rigState.activeEyesCenter.getWorldPosition(out);
    },
    update(params: CelestialUpdateParams): void {
      updateCelestialStep({
        celestialParams: params,
        root,
        bodyGroup,
        rigState,
        shared: {
          sharedTime,
          sharedReveal,
          sharedIgnition,
          sharedEmission,
          sharedHandEnergy,
        },
        irisGlowL,
        irisGlowR,
        irisGlowMat,
        corneaOriginL,
        corneaOriginR,
        lasers,
      });
    },
    dispose(): void {
      disposed = true;
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
