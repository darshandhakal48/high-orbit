export type RenderTier = "mobile" | "desktop" | "software";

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

function detectIsMobile(options?: {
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
 * Resolves an adaptive GPU/CPU budget based on device capabilities and software GL detection.
 */
export function resolveRenderProfile(options?: {
  isSoftwareGl?: boolean;
  isCoarsePointer?: boolean;
  viewportWidth?: number;
  hardwareConcurrency?: number;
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

  if (detectIsMobile(options)) {
    return {
      tier: "mobile",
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
    tier: "desktop",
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
    hairSegments: 18,
    hairRadialSegments: 7,
  };
}

