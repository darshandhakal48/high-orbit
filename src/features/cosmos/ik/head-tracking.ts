import type { CameraPose } from "../timeline/scroll-timeline";

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface EyeTrackSolution {
  eyeYaw: number;
  eyePitch: number;
  headYaw: number;
  headPitch: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Computes anatomically clamped 3D eyeball look-at rotations and gentle head micro-turn.
 */
export function computeEyeTrackAngles(
  eyesWorldPos: Vec3Like,
  targetWorldPos: Vec3Like,
  trackWeight: number,
  headFollowScale = 1.0,
): EyeTrackSolution {
  const w = clamp(trackWeight, 0, 1);
  if (w <= 0.0001) {
    return { eyeYaw: 0, eyePitch: 0, headYaw: 0, headPitch: 0 };
  }

  const dx = targetWorldPos.x - eyesWorldPos.x;
  const dy = targetWorldPos.y - eyesWorldPos.y;
  const dz = Math.max(0.25, targetWorldPos.z - eyesWorldPos.z);

  const horizDist = Math.hypot(dx, dz);
  const rawYaw = Math.atan2(dx, dz);
  const rawPitch = -Math.atan2(dy, horizDist);

  const hScale = clamp(headFollowScale, 0, 1);
  const headYaw = clamp(rawYaw * 0.36, -0.26, 0.26) * w * hScale || 0;
  const headPitch = clamp(rawPitch * 0.32, -0.18, 0.2) * w * hScale || 0;

  const remainYaw = rawYaw * w - headYaw;
  const remainPitch = rawPitch * w - headPitch;

  return {
    eyeYaw: clamp(remainYaw, -0.46, 0.46),
    eyePitch: clamp(remainPitch, -0.32, 0.36),
    headYaw,
    headPitch,
  };
}

/**
 * Smooth 3D cradling arc carrying Earth from its harvest position into the bong bowl.
 */
export function computeEarthFlightPosition(
  orbitPos: Vec3Like,
  bowlPos: Vec3Like,
  flightT: number,
): Vec3Like {
  const u = clamp(flightT, 0, 1);
  const t = smoothstep(0, 1, u);
  const inv = 1 - t;

  const c1x = orbitPos.x * 0.78 + bowlPos.x * 0.22;
  const c1y = orbitPos.y + 3.8;
  const c1z = orbitPos.z + 1.05;

  const c2x = bowlPos.x + (orbitPos.x - bowlPos.x) * 0.26;
  const c2y = Math.max(orbitPos.y, bowlPos.y) + 2.65;
  const c2z = bowlPos.z + 0.35;

  const b0 = inv * inv * inv;
  const b1 = 3 * inv * inv * t;
  const b2 = 3 * inv * t * t;
  const b3 = t * t * t;

  return {
    x: b0 * orbitPos.x + b1 * c1x + b2 * c2x + b3 * bowlPos.x,
    y: b0 * orbitPos.y + b1 * c1y + b2 * c2y + b3 * bowlPos.y,
    z: b0 * orbitPos.z + b1 * c1z + b2 * c2z + b3 * bowlPos.z,
  };
}

export interface EarthFollowCameraParams {
  basePose: CameraPose;
  earthPos: Vec3Like;
  bowlPos: Vec3Like;
  followWeight: number;
  viewportWidth: number;
}

/**
 * Blends the master scroll camera into a balanced Earth-following tracking shot.
 */
export function computeEarthFollowCamera({
  basePose,
  earthPos,
  bowlPos,
  followWeight,
  viewportWidth,
}: EarthFollowCameraParams): CameraPose {
  const w = clamp(followWeight, 0, 1);
  if (w <= 0.0001) {
    return basePose;
  }

  const isMobile = viewportWidth > 0 && viewportWidth < 768;
  const distMult = isMobile ? 1.32 : 1.0;

  const desiredPosX = earthPos.x * 0.55 - 3.6 * distMult;
  const desiredPosY = earthPos.y * 0.45 + 4.4 * distMult;
  const desiredPosZ = earthPos.z * 0.45 + 18.8 * distMult;

  const desiredTargetX = earthPos.x * 0.62 + bowlPos.x * 0.38;
  const desiredTargetY = earthPos.y * 0.52 + (bowlPos.y + 0.6) * 0.48;
  const desiredTargetZ = earthPos.z * 0.58 + (bowlPos.z - 2.0) * 0.42;

  const desiredFov = isMobile ? 51 : 43;

  return {
    position: [
      basePose.position[0] + (desiredPosX - basePose.position[0]) * w,
      basePose.position[1] + (desiredPosY - basePose.position[1]) * w,
      basePose.position[2] + (desiredPosZ - basePose.position[2]) * w,
    ],
    target: [
      basePose.target[0] + (desiredTargetX - basePose.target[0]) * w,
      basePose.target[1] + (desiredTargetY - basePose.target[1]) * w,
      basePose.target[2] + (desiredTargetZ - basePose.target[2]) * w,
    ],
    fov: basePose.fov + (desiredFov - basePose.fov) * w,
  };
}
