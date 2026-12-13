import { clampProgress } from "./scroll-timeline";

export interface BongMaterializationState {
  visible: boolean;
  dissolveProgress: number;
  vortexIntensity: number;
  scale: number;
  emergeY: number;
  spinAngle: number;
  sunBacklightFactor: number;
  sunMorphProgress: number;
  sunVisible: boolean;
  sunScaleXZ: number;
  sunScaleY: number;
  sunOpacity: number;
  innerGlow: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(
    1,
    Math.max(0, (x - edge0) / Math.max(0.0001, edge1 - edge0)),
  );
  return t * t * (3 - 2 * t);
}

/**
 * Pure scroll-driven state machine for Phase 2 (Scroll 0% -> 25%).
 * Metamorphoses the central Sun directly into the iridescent cosmic glass bong.
 */
export function sampleBongMaterialization(
  scrollProgress: number,
): BongMaterializationState {
  const p = clampProgress(scrollProgress);

  if (p <= 0.004) {
    return {
      visible: false,
      dissolveProgress: 0,
      vortexIntensity: 0,
      scale: 0.56,
      emergeY: -1.4,
      spinAngle: Math.PI * 0.7,
      sunBacklightFactor: 0,
      sunMorphProgress: 0,
      sunVisible: true,
      sunScaleXZ: 1,
      sunScaleY: 1,
      sunOpacity: 1,
      innerGlow: 0,
    };
  }

  const sunMorphProgress = smoothstep(0.015, 0.21, p);
  const sunBacklightFactor = sunMorphProgress;

  const sunUniformScale = 1.0 - 0.44 * sunMorphProgress;
  const sunScaleXZ = sunUniformScale;
  const sunScaleY = sunUniformScale;
  const sunOpacity = 1.0 - smoothstep(0.08, 0.215, p);
  const sunVisible = sunOpacity > 0.008;

  const vortexRampUp = smoothstep(0.005, 0.085, p);
  const vortexSettle = 1 - smoothstep(0.16, 0.245, p);
  const vortexIntensity = vortexRampUp * vortexSettle;

  const dissolveProgress = smoothstep(0.04, 0.24, p);

  const emergeT = smoothstep(0.025, 0.25, p);
  const scale = 0.56 + 0.44 * emergeT;
  const emergeY = emergeT >= 1 ? 0 : -1.4 * (1 - emergeT);
  const spinAngle = Math.PI * 0.7 * (1 - emergeT);

  const innerGlow = smoothstep(0.09, 0.24, p);

  return {
    visible: true,
    dissolveProgress,
    vortexIntensity,
    scale,
    emergeY,
    spinAngle,
    sunBacklightFactor,
    sunMorphProgress,
    sunVisible,
    sunScaleXZ,
    sunScaleY,
    sunOpacity,
    innerGlow,
  };
}

