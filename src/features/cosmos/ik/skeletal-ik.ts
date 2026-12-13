import * as THREE from "three";

import { solveTwoBoneIK } from "./arm-ik";

export interface RestArmQuaternions {
  arm: THREE.Quaternion;
  foreArm: THREE.Quaternion;
  hand: THREE.Quaternion;
}

export interface FingerBoneChain {
  bones: THREE.Bone[];
  restQuats: THREE.Quaternion[];
  isThumb: boolean;
  curlFactor: number;
}

export interface SkeletalArmRig {
  side: -1 | 1;
  armBone: THREE.Bone;
  foreArmBone: THREE.Bone;
  handBone: THREE.Bone;
  restQuats: RestArmQuaternions;
  fingers: FingerBoneChain[];
}

const _sWorld = new THREE.Vector3();
const _eRest = new THREE.Vector3();
const _wRest = new THREE.Vector3();
const _eTarget = new THREE.Vector3();
const _wTarget = new THREE.Vector3();
const _curDir = new THREE.Vector3();
const _desDir = new THREE.Vector3();
const _deltaQ = new THREE.Quaternion();
const _parentQ = new THREE.Quaternion();
const _curWorldQ = new THREE.Quaternion();
const _newWorldQ = new THREE.Quaternion();
const _handAimX = new THREE.Vector3();
const _handAimY = new THREE.Vector3();
const _handAimZ = new THREE.Vector3();
const _handRotMat = new THREE.Matrix4();
const _handTargetWorldQ = new THREE.Quaternion();
const _curlAxisX = new THREE.Vector3(1, 0, 0);
const _curlAxisZ = new THREE.Vector3(0, 0, 1);
const _curlQ = new THREE.Quaternion();
const _opposeQ = new THREE.Quaternion();
const _pinchWorldOffset = new THREE.Vector3();
const _pinchQ = new THREE.Quaternion();

export const STONE_PINCH_LOCAL_OFFSET = new THREE.Vector3(0.93, 2.701, 2.551);

const STONE_PINCH_FINGERS: ReadonlyArray<
  readonly [number, number, number, number]
> = [
  [0.34, 0.72, 0.54, -0.05],
  [0.32, 0.7, 0.54, 0.02],
  [0.36, 0.72, 0.54, 0.08],
  [0.44, 0.74, 0.54, 0.14],
];

function asTypedBone(obj: THREE.Object3D | undefined): THREE.Bone | null {
  return obj instanceof THREE.Bone ? obj : null;
}

/**
 * Computes the world-space hand orientation quaternion for a ReadyPlayerMe / Thanh hand bone.
 */
export function computeHandTargetQuaternion(
  palmNormalWorld: THREE.Vector3,
  fingerDirWorld: THREE.Vector3,
  side: -1 | 1,
  out: THREE.Quaternion,
): THREE.Quaternion {
  _handAimY.copy(fingerDirWorld).normalize();
  _handAimZ.copy(palmNormalWorld).normalize();
  _handAimX.crossVectors(_handAimY, _handAimZ);
  if (_handAimX.lengthSq() < 1e-4) {
    _handAimX.set(side, 0, 0);
  } else {
    _handAimX.normalize();
  }
  _handAimZ.crossVectors(_handAimX, _handAimY).normalize();
  _handRotMat.makeBasis(_handAimX, _handAimY, _handAimZ);
  return out.setFromRotationMatrix(_handRotMat);
}

export interface StonePinchWristParams {
  earthWorldPos: THREE.Vector3;
  palmNormalWorld: THREE.Vector3;
  fingerDirWorld: THREE.Vector3;
  side: -1 | 1;
  out: THREE.Vector3;
  hoverOffsetY?: number;
  radiusScale?: number;
}

/**
 * Computes the exact world-space wrist position for the 3-point tripod stone-pinch pocket.
 */
export function computeStonePinchWristTarget({
  earthWorldPos,
  palmNormalWorld,
  fingerDirWorld,
  side,
  out,
  hoverOffsetY = 0,
  radiusScale = 1.0,
}: StonePinchWristParams): THREE.Vector3 {
  computeHandTargetQuaternion(palmNormalWorld, fingerDirWorld, side, _pinchQ);
  _pinchWorldOffset
    .set(
      STONE_PINCH_LOCAL_OFFSET.x * (side === -1 ? 1 : -1),
      STONE_PINCH_LOCAL_OFFSET.y,
      STONE_PINCH_LOCAL_OFFSET.z * radiusScale,
    )
    .applyQuaternion(_pinchQ);
  out.copy(earthWorldPos).sub(_pinchWorldOffset);
  out.y += hoverOffsetY;
  return out;
}

/**
 * Collects a complete upper-limb + 5-finger skeletal rig from a loaded skeleton.
 */
export function collectSkeletalArmRig(
  root: THREE.Object3D,
  prefix: "Left" | "Right",
): SkeletalArmRig | null {
  const armBone = asTypedBone(root.getObjectByName(`${prefix}Arm`));
  const foreArmBone = asTypedBone(root.getObjectByName(`${prefix}ForeArm`));
  const handBone = asTypedBone(root.getObjectByName(`${prefix}Hand`));
  if (!armBone || !foreArmBone || !handBone) {
    return null;
  }

  const restQuats: RestArmQuaternions = {
    arm: armBone.quaternion.clone(),
    foreArm: foreArmBone.quaternion.clone(),
    hand: handBone.quaternion.clone(),
  };

  const fingerSpecs = [
    { name: "Thumb", isThumb: true, curlFactor: 0.72 },
    { name: "Index", isThumb: false, curlFactor: 0.92 },
    { name: "Middle", isThumb: false, curlFactor: 1.0 },
    { name: "Ring", isThumb: false, curlFactor: 1.06 },
    { name: "Pinky", isThumb: false, curlFactor: 1.14 },
  ];

  const fingers: FingerBoneChain[] = [];
  for (const spec of fingerSpecs) {
    const bones: THREE.Bone[] = [];
    const rQuats: THREE.Quaternion[] = [];
    for (let seg = 1; seg <= 3; seg++) {
      const b = asTypedBone(root.getObjectByName(`${prefix}Hand${spec.name}${seg}`));
      if (b) {
        bones.push(b);
        rQuats.push(b.quaternion.clone());
      }
    }
    if (bones.length > 0) {
      fingers.push({
        bones,
        restQuats: rQuats,
        isThumb: spec.isThumb,
        curlFactor: spec.curlFactor,
      });
    }
  }

  return {
    side: prefix === "Left" ? 1 : -1,
    armBone,
    foreArmBone,
    handBone,
    restQuats,
    fingers,
  };
}

function rotateBoneWorldDelta(
  bone: THREE.Bone,
  deltaWorldQ: THREE.Quaternion,
): void {
  bone.getWorldQuaternion(_curWorldQ);
  if (bone.parent) {
    bone.parent.getWorldQuaternion(_parentQ);
    _newWorldQ.copy(deltaWorldQ).multiply(_curWorldQ);
    bone.quaternion.copy(_parentQ).invert().multiply(_newWorldQ);
  } else {
    bone.quaternion.copy(deltaWorldQ).multiply(_curWorldQ);
  }
}

interface PhalanxContext {
  bone: THREE.Bone;
  chain: FingerBoneChain;
  fi: number;
  si: number;
  side: -1 | 1;
  clampedCurl: number;
  clampedSpread: number;
  micro: number;
}

function getThumbPinchAngles(
  si: number,
  side: -1 | 1,
  pinch: number,
  clampedSpread: number,
): { tx: number; tz: number } {
  const xTable = [0.42, 0.36, 0.28];
  const tx = (xTable[si] ?? 0.28) * pinch;
  let zCoeff = 0;
  if (si === 0) {
    zCoeff = 0.46 * pinch - 0.16 * clampedSpread;
  } else if (si === 1) {
    zCoeff = 0.08 * pinch;
  }
  return { tx, tz: -side * zCoeff };
}

function applyStonePinchPhalanx(ctx: PhalanxContext): void {
  const { bone, chain, fi, si, side, clampedCurl, clampedSpread, micro } = ctx;
  const pinch = Math.max(0, clampedCurl);

  if (chain.isThumb) {
    const { tx, tz } = getThumbPinchAngles(si, side, pinch, clampedSpread);
    if (Math.abs(tz) > 1e-4) {
      _opposeQ.setFromAxisAngle(_curlAxisZ, tz);
      bone.quaternion.multiply(_opposeQ);
    }
    _curlQ.setFromAxisAngle(_curlAxisX, tx + micro);
    bone.quaternion.multiply(_curlQ);
    return;
  }

  const spec =
    STONE_PINCH_FINGERS[Math.min(STONE_PINCH_FINGERS.length - 1, fi - 1)];
  let openArch = 0;
  if (si === 0) {
    openArch = -0.14 * clampedSpread;
  } else if (si === 1) {
    openArch = 0.1 * clampedSpread;
  }
  const fx = spec[si] * pinch + openArch + micro;
  if (si === 0) {
    const splay =
      -side * (spec[3] * pinch + (fi - 2) * 0.12 * clampedSpread);
    if (Math.abs(splay) > 1e-4) {
      _opposeQ.setFromAxisAngle(_curlAxisZ, splay);
      bone.quaternion.multiply(_opposeQ);
    }
  }
  _curlQ.setFromAxisAngle(_curlAxisX, fx);
  bone.quaternion.multiply(_curlQ);
}

function applyDefaultPhalanx(ctx: PhalanxContext): void {
  const { bone, chain, fi, si, side, clampedCurl, clampedSpread, micro } = ctx;
  if (chain.isThumb) {
    const thumbTable = [0.28, 0.36, 0.42];
    const thumbAngle = (thumbTable[si] ?? 0.42) * clampedCurl + micro;
    const opposeZ = si === 0 ? 0.32 : 0.14;
    _curlQ.setFromAxisAngle(_curlAxisX, thumbAngle);
    _opposeQ.setFromAxisAngle(_curlAxisZ, -side * opposeZ * clampedCurl);
    bone.quaternion.multiply(_opposeQ).multiply(_curlQ);
    return;
  }

  const weightTable = [0.56, 0.72, 0.52];
  const segWeight = weightTable[si] ?? 0.52;
  _curlQ.setFromAxisAngle(_curlAxisX, segWeight * clampedCurl * chain.curlFactor + micro);
  bone.quaternion.multiply(_curlQ);

  if (si === 0 && clampedSpread > 0.001) {
    _opposeQ.setFromAxisAngle(_curlAxisZ, -side * (fi - 2) * 0.11 * clampedSpread);
    bone.quaternion.multiply(_opposeQ);
  }
}

export interface SolveSkeletalArmParams {
  rig: SkeletalArmRig;
  targetWristWorld: THREE.Vector3;
  poleHintWorld: THREE.Vector3;
  palmNormalWorld: THREE.Vector3;
  fingerDirWorld: THREE.Vector3;
  gripCurl: number;
  fingerSpread?: number;
  graspStyle?: "default" | "stonePinch";
  elapsed: number;
  outWristWorld?: THREE.Vector3;
}

/**
 * World-space 2-bone skeletal IK solver for ReadyPlayerMe / Thanh arms.
 */
export function solveSkeletalArmPose(params: SolveSkeletalArmParams): void {
  const {
    rig,
    targetWristWorld,
    poleHintWorld,
    palmNormalWorld,
    fingerDirWorld,
    gripCurl,
    fingerSpread = 0,
    graspStyle = "default",
    elapsed,
    outWristWorld,
  } = params;

  rig.armBone.quaternion.copy(rig.restQuats.arm);
  rig.foreArmBone.quaternion.copy(rig.restQuats.foreArm);
  rig.handBone.quaternion.copy(rig.restQuats.hand);
  rig.armBone.updateMatrixWorld(true);

  rig.armBone.getWorldPosition(_sWorld);
  rig.foreArmBone.getWorldPosition(_eRest);
  rig.handBone.getWorldPosition(_wRest);
  const upperLen = Math.max(0.01, _sWorld.distanceTo(_eRest));
  const lowerLen = Math.max(0.01, _eRest.distanceTo(_wRest));

  solveTwoBoneIK({
    shoulder: _sWorld,
    target: targetWristWorld,
    upperLen,
    lowerLen,
    poleHint: poleHintWorld,
    outElbow: _eTarget,
    outHand: _wTarget,
  });

  _curDir.subVectors(_eRest, _sWorld).normalize();
  _desDir.subVectors(_eTarget, _sWorld).normalize();
  _deltaQ.setFromUnitVectors(_curDir, _desDir);
  rotateBoneWorldDelta(rig.armBone, _deltaQ);
  rig.armBone.updateMatrixWorld(true);

  rig.foreArmBone.getWorldPosition(_eRest);
  rig.handBone.getWorldPosition(_wRest);
  _curDir.subVectors(_wRest, _eRest).normalize();
  _desDir.subVectors(_wTarget, _eRest).normalize();
  _deltaQ.setFromUnitVectors(_curDir, _desDir);
  rotateBoneWorldDelta(rig.foreArmBone, _deltaQ);
  rig.foreArmBone.updateMatrixWorld(true);

  computeHandTargetQuaternion(
    palmNormalWorld,
    fingerDirWorld,
    rig.side,
    _handTargetWorldQ,
  );

  if (rig.handBone.parent) {
    rig.handBone.parent.getWorldQuaternion(_parentQ);
    rig.handBone.quaternion.copy(_parentQ).invert().multiply(_handTargetWorldQ);
  } else {
    rig.handBone.quaternion.copy(_handTargetWorldQ);
  }

  const clampedCurl = Math.min(1, Math.max(-0.25, gripCurl));
  const clampedSpread = Math.min(1, Math.max(0, fingerSpread));

  for (let fi = 0; fi < rig.fingers.length; fi++) {
    const chain = rig.fingers[fi];
    const micro =
      Math.sin(elapsed * 1.55 + fi * 0.85 + rig.side) *
      0.02 *
      (1 - Math.max(0, clampedCurl) * 0.72);

    for (let si = 0; si < chain.bones.length; si++) {
      const bone = chain.bones[si];
      bone.quaternion.copy(chain.restQuats[si]);
      const ctx: PhalanxContext = {
        bone,
        chain,
        fi,
        si,
        side: rig.side,
        clampedCurl,
        clampedSpread,
        micro,
      };
      if (graspStyle === "stonePinch") {
        applyStonePinchPhalanx(ctx);
      } else {
        applyDefaultPhalanx(ctx);
      }
    }
  }

  rig.handBone.updateMatrixWorld(true);
  if (outWristWorld) {
    rig.handBone.getWorldPosition(outWristWorld);
  }
}
