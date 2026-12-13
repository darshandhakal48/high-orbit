import { clampProgress } from "./scroll-timeline";

export interface CelestialChoreographyState {
  beingReveal: number;
  beingVisible: boolean;
  earthOrbitLock: number;
  rightHandReach: number;
  rightHandHoverLift: number;
  rightHandGrip: number;
  rightHandSpread: number;
  rightHandRelax: number;
  earthCarryProgress: number;
  earthHarvested: boolean;
  earthCameraFocus: number;
  eyeTrackWeight: number;
  leftHandHold: number;
  bongToLips: number;
  eyeIgnition: number;
  earthFireIntensity: number;
  bowlSmokeIntensity: number;
  inhaleSmokeIntensity: number;
  inhaleSmokeProgress: number;
  waterBubbleIntensity: number;
  headTiltX: number;
  mouthPucker: number;
  mouthOpen: number;
  exhaleIntensity: number;
  psychedelicWave: number;
  psychedelicWaveRadius: number;
  harmonicSpeedBoost: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(
    1,
    Math.max(0, (x - edge0) / Math.max(0.0001, edge1 - edge0)),
  );
  return t * t * (3 - 2 * t);
}

/**
 * Pure scroll choreography solver for the Monumental 1.55x Rigged Celestial Being (24.5% -> 100%).
 */
export function sampleCelestialChoreography(
  scrollProgress: number,
  extraPuffBoost = 0,
): CelestialChoreographyState {
  const p = clampProgress(scrollProgress);
  const boost = Math.min(1, Math.max(0, extraPuffBoost));

  const beingReveal = smoothstep(0.245, 0.385, p);
  const beingVisible = p > 0.245;

  const earthOrbitLock = smoothstep(0.31, 0.385, p);
  const leftHandHold = smoothstep(0.34, 0.44, p);
  const rightHandReach = smoothstep(0.385, 0.45, p);

  const approachHover =
    smoothstep(0.385, 0.422, p) * (1 - smoothstep(0.432, 0.452, p));
  const releaseClearance =
    smoothstep(0.552, 0.576, p) * (1 - smoothstep(0.584, 0.628, p));
  const rightHandHoverLift = Math.min(
    1,
    approachHover + releaseClearance * 0.58,
  );

  const earthCarryProgress = smoothstep(0.45, 0.565, p);
  const earthHarvested = p >= 0.45;
  const rightHandRelax = smoothstep(0.568, 0.648, p);

  const openApproach =
    smoothstep(0.39, 0.442, p) * (1 - smoothstep(0.445, 0.464, p));
  const openRelease =
    smoothstep(0.55, 0.576, p) * (1 - smoothstep(0.585, 0.625, p));
  const rightHandSpread = Math.min(
    1,
    openApproach * 0.92 + openRelease * 0.85,
  );

  const stonePinch =
    smoothstep(0.44, 0.462, p) * (1 - smoothstep(0.548, 0.572, p));
  const rightHandGrip = Math.min(
    1,
    0.16 * (1 - openApproach) * (1 - openRelease) + stonePinch * 0.92,
  );

  const camFocusIn = smoothstep(0.38, 0.435, p);
  const camFocusOut = 1 - smoothstep(0.54, 0.61, p);
  const earthCameraFocus = camFocusIn * camFocusOut;

  const eyeTrackIn = smoothstep(0.34, 0.4, p);
  const eyeTrackOut = 1 - smoothstep(0.755, 0.84, p);
  const eyeTrackWeight = eyeTrackIn * eyeTrackOut;

  const liftIn = smoothstep(0.51, 0.63, p);
  const lowerForExhale = 1 - smoothstep(0.755, 0.845, p) * 0.58;
  const bongToLips = liftIn * lowerForExhale;

  const igniteIn = smoothstep(0.625, 0.658, p);
  const igniteOut = 1 - smoothstep(0.735, 0.775, p);
  const eyeIgnition = Math.min(1, igniteIn * igniteOut + boost * 0.85);

  const fireIn = smoothstep(0.63, 0.662, p);
  const fireOut = 1 - smoothstep(0.755, 0.855, p);
  const earthFireIntensity = Math.min(1, fireIn * fireOut + boost * 0.9);

  const smokeIn = smoothstep(0.635, 0.675, p);
  const smokeOut = 1 - smoothstep(0.84, 0.97, p);
  const bowlSmokeIntensity = Math.min(1, smokeIn * smokeOut + boost * 0.75);

  const inhaleIn = smoothstep(0.628, 0.654, p);
  const inhaleOut = 1 - smoothstep(0.752, 0.805, p);
  const inhaleSmokeIntensity = Math.min(1, inhaleIn * inhaleOut + boost * 0.95);
  const inhaleSmokeProgress = Math.min(
    1,
    smoothstep(0.626, 0.695, p) * (1 - smoothstep(0.785, 0.825, p) * 0.35) +
      boost * 0.95,
  );

  const waterBubbleIntensity = Math.min(
    1,
    eyeIgnition * 1.15 + smoothstep(0.74, 0.82, p) * 0.35,
  );

  const exhaleBase = smoothstep(0.75, 0.845, p);
  const exhaleIntensity = Math.min(1, exhaleBase + boost * 0.9);

  const psychedelicWaveRadius = Math.min(
    1,
    smoothstep(0.825, 0.995, p) + boost * 0.35,
  );
  const psychedelicWave = Math.min(
    1,
    smoothstep(0.835, 0.985, p) + boost * 0.35,
  );
  const harmonicSpeedBoost = 1.0 + psychedelicWave * 1.35;

  const tiltBack = smoothstep(0.76, 0.88, p) * 0.24;
  const headTiltX = -tiltBack;

  const mouthPucker = Math.min(1, bongToLips * (1.0 - exhaleIntensity * 0.85));
  const mouthOpen = Math.min(1, bongToLips * 0.14 + exhaleIntensity * 0.88);

  return {
    beingReveal,
    beingVisible,
    earthOrbitLock,
    rightHandReach,
    rightHandHoverLift,
    rightHandGrip,
    rightHandSpread,
    rightHandRelax,
    earthCarryProgress,
    earthHarvested,
    earthCameraFocus,
    eyeTrackWeight,
    leftHandHold,
    bongToLips,
    eyeIgnition,
    earthFireIntensity,
    bowlSmokeIntensity,
    inhaleSmokeIntensity,
    inhaleSmokeProgress,
    waterBubbleIntensity,
    headTiltX,
    mouthPucker,
    mouthOpen,
    exhaleIntensity,
    psychedelicWave,
    psychedelicWaveRadius,
    harmonicSpeedBoost,
  };
}

