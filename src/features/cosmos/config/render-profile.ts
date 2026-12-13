export type QualityMode = "high" | "low";
export type RenderTier = "high" | "low" | "software";

export interface RenderProfile {
  tier: RenderTier;
  maxDpr: number;
  antialias: boolean;
  usePostProcessing: boolean;
  useTransmission: boolean;
  particleScale: number;
  maxPointSizeScale: number;
  starCount: number;
  sphereSegments: number;
  atmoSegments: number;
  moonSegments: number;
  sunSegments: number;
  ringSegments: number;
  hairSegments: number;
  hairRadialSegments: number;
}

/**
 * Returns true on mobile/coarse-pointer or low-core devices where Lower Quality is recommended.
 */
export function shouldRecommendLowQuality(options?: {
  isCoarsePointer?: boolean;
  viewportWidth?: number;
  hardwareConcurrency?: number;
}): boolean {
  const isCoarsePointer =
    options?.isCoarsePointer ??
    (typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches);
  const viewportWidth =
    options?.viewportWidth ??
    (typeof window !== "undefined" ? window.innerWidth : 1280);
  const hardwareConcurrency =
    options?.hardwareConcurrency ??
    (typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 8);
  return isCoarsePointer || viewportWidth < 768 || hardwareConcurrency <= 4;
}

/**
 * Resolves the GPU/geometry budget for the active quality mode (defaulting to High Quality).
 */
export function resolveRenderProfile(options?: {
  qualityMode?: QualityMode;
  isSoftwareGl?: boolean;
}): RenderProfile {
  if (options?.isSoftwareGl) {
    return {
      tier: "software",
      maxDpr: 1,
      antialias: false,
      usePostProcessing: false,
      useTransmission: false,
      particleScale: 0.45,
      maxPointSizeScale: 0.65,
      starCount: 1600,
      sphereSegments: 24,
      atmoSegments: 18,
      moonSegments: 16,
      sunSegments: 28,
      ringSegments: 56,
      hairSegments: 12,
      hairRadialSegments: 6,
    };
  }

  if (options?.qualityMode === "low") {
    return {
      tier: "low",
      maxDpr: 1,
      antialias: true,
      usePostProcessing: false,
      useTransmission: false,
      particleScale: 0.5,
      maxPointSizeScale: 0.65,
      starCount: 1800,
      sphereSegments: 26,
      atmoSegments: 18,
      moonSegments: 16,
      sunSegments: 32,
      ringSegments: 64,
      hairSegments: 12,
      hairRadialSegments: 6,
    };
  }

  return {
    tier: "high",
    maxDpr: 1.5,
    antialias: false,
    usePostProcessing: true,
    useTransmission: true,
    particleScale: 1,
    maxPointSizeScale: 1,
    starCount: 4200,
    sphereSegments: 40,
    atmoSegments: 28,
    moonSegments: 24,
    sunSegments: 48,
    ringSegments: 96,
    hairSegments: 20,
    hairRadialSegments: 8,
  };
}
