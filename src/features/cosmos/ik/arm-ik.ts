import * as THREE from "three";

export interface TwoBoneIKResult {
  elbow: THREE.Vector3;
  hand: THREE.Vector3;
}

export interface SolveTwoBoneIKParams {
  shoulder: THREE.Vector3;
  target: THREE.Vector3;
  upperLen: number;
  lowerLen: number;
  poleHint: THREE.Vector3;
  outElbow?: THREE.Vector3;
  outHand?: THREE.Vector3;
}

const _toTarget = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _poleDir = new THREE.Vector3();
const _bendAxis = new THREE.Vector3();
const _perp = new THREE.Vector3();

/**
 * Analytical 3D 2-bone Inverse Kinematics solver (shoulder -> elbow -> hand).
 */
export function solveTwoBoneIK({
  shoulder,
  target,
  upperLen,
  lowerLen,
  poleHint,
  outElbow = new THREE.Vector3(),
  outHand = new THREE.Vector3(),
}: SolveTwoBoneIKParams): TwoBoneIKResult {
  _toTarget.subVectors(target, shoulder);
  const rawDist = _toTarget.length();
  const minReach = Math.abs(upperLen - lowerLen) + 0.08;
  const maxReach = (upperLen + lowerLen) * 0.992;

  if (rawDist < 1e-5) {
    _dir.set(0, -1, 0);
  } else {
    _dir.copy(_toTarget).divideScalar(rawDist);
  }

  const dist = Math.min(maxReach, Math.max(minReach, rawDist));
  outHand.copy(shoulder).addScaledVector(_dir, dist);

  const cosAngle =
    (upperLen * upperLen + dist * dist - lowerLen * lowerLen) /
    Math.max(1e-5, 2 * upperLen * dist);
  const clampedCos = Math.min(1, Math.max(-1, cosAngle));
  const along = clampedCos * upperLen;
  const outDist = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));

  _poleDir.subVectors(poleHint, shoulder);
  _bendAxis.crossVectors(_dir, _poleDir);
  if (_bendAxis.lengthSq() < 1e-6) {
    _bendAxis.set(0, 0, 1);
  } else {
    _bendAxis.normalize();
  }
  _perp.crossVectors(_bendAxis, _dir).normalize();
  if (_perp.dot(_poleDir) < 0) {
    _perp.negate();
  }

  outElbow
    .copy(shoulder)
    .addScaledVector(_dir, along)
    .addScaledVector(_perp, outDist);

  return {
    elbow: outElbow,
    hand: outHand,
  };
}

/**
 * Computes the shortest-path signed angular delta between two angles in radians.
 */
export function shortestAngleDelta(fromRad: number, toRad: number): number {
  return (
    ((((toRad - fromRad + Math.PI) % (Math.PI * 2)) + Math.PI * 2) %
      (Math.PI * 2)) -
    Math.PI
  );
}

/**
 * Smoothly arrests Earth's orbital angle toward a natural front-right harvest staging point.
 */
export function blendEarthHarvestAngle(
  freeOrbitAngle: number,
  harvestAnchorAngle: number,
  lockWeight: number,
): number {
  const t = Math.min(1, Math.max(0, lockWeight));
  if (t <= 0) {
    return freeOrbitAngle;
  }
  if (t >= 1) {
    return harvestAnchorAngle;
  }
  const delta = shortestAngleDelta(freeOrbitAngle, harvestAnchorAngle);
  return freeOrbitAngle + delta * t;
}
