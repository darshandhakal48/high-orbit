export type PlanetId =
  | "mercury"
  | "venus"
  | "earth"
  | "mars"
  | "jupiter"
  | "saturn"
  | "uranus"
  | "neptune";

export type PlanetShaderType =
  | "rocky"
  | "venusian"
  | "earth"
  | "martian"
  | "jovian"
  | "saturnian"
  | "ice";

export interface PlanetSpec {
  id: PlanetId;
  name: string;
  subtitle: string;
  shaderType: PlanetShaderType;
  radius: number;
  orbitRadius: number;
  orbitSpeed: number;
  rotationSpeed: number;
  axialTilt: number;
  orbitInclination: number;
  initialPhase: number;
  colorPrimary: string;
  colorSecondary: string;
  colorAccent: string;
  atmosphereColor: string;
  atmosphereIntensity: number;
  hasRings?: boolean;
  ringInner?: number;
  ringOuter?: number;
  ringTint?: string;
  hasMoon?: boolean;
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export const SUN_RADIUS = 3.2;

export const PLANETS: readonly PlanetSpec[] = [
  {
    id: "mercury",
    name: "Mercury",
    subtitle: "Sun-Baked Silicate Messenger",
    shaderType: "rocky",
    radius: 0.42,
    orbitRadius: 6.2,
    orbitSpeed: 0.34,
    rotationSpeed: 0.14,
    axialTilt: 0.03,
    orbitInclination: 0.06,
    initialPhase: 0.85,
    colorPrimary: "#9c8f83",
    colorSecondary: "#5b524b",
    colorAccent: "#c9b7a2",
    atmosphereColor: "#e8c49a",
    atmosphereIntensity: 0.12,
  },
  {
    id: "venus",
    name: "Venus",
    subtitle: "Golden Sulfuric Veil",
    shaderType: "venusian",
    radius: 0.72,
    orbitRadius: 8.8,
    orbitSpeed: 0.24,
    rotationSpeed: -0.09,
    axialTilt: 3.09,
    orbitInclination: 0.035,
    initialPhase: 2.35,
    colorPrimary: "#e3b268",
    colorSecondary: "#b67432",
    colorAccent: "#f8dca6",
    atmosphereColor: "#ffcb77",
    atmosphereIntensity: 0.42,
  },
  {
    id: "earth",
    name: "Earth",
    subtitle: "Blue Oasis · Target Specimen",
    shaderType: "earth",
    radius: 0.92,
    orbitRadius: 12.2,
    orbitSpeed: 0.18,
    rotationSpeed: 0.36,
    axialTilt: 0.41,
    orbitInclination: 0.0,
    initialPhase: 0.72,
    colorPrimary: "#1a5a96",
    colorSecondary: "#2d7a4f",
    colorAccent: "#f7d58b",
    atmosphereColor: "#5ecbff",
    atmosphereIntensity: 0.65,
    hasMoon: true,
  },
  {
    id: "mars",
    name: "Mars",
    subtitle: "Ochre Canyon Frontier",
    shaderType: "martian",
    radius: 0.64,
    orbitRadius: 15.6,
    orbitSpeed: 0.14,
    rotationSpeed: 0.31,
    axialTilt: 0.44,
    orbitInclination: 0.028,
    initialPhase: 2.55,
    colorPrimary: "#c75b39",
    colorSecondary: "#7a2f1d",
    colorAccent: "#e6a06e",
    atmosphereColor: "#ff9666",
    atmosphereIntensity: 0.32,
  },
  {
    id: "jupiter",
    name: "Jupiter",
    subtitle: "Great Storm Leviathan",
    shaderType: "jovian",
    radius: 2.05,
    orbitRadius: 21.8,
    orbitSpeed: 0.088,
    rotationSpeed: 0.52,
    axialTilt: 0.055,
    orbitInclination: 0.02,
    initialPhase: 0.38,
    colorPrimary: "#d8b48c",
    colorSecondary: "#9c5a37",
    colorAccent: "#d94d2f",
    atmosphereColor: "#f3c68f",
    atmosphereIntensity: 0.28,
  },
  {
    id: "saturn",
    name: "Saturn",
    subtitle: "Ringed Astral Crown",
    shaderType: "saturnian",
    radius: 1.72,
    orbitRadius: 28.5,
    orbitSpeed: 0.062,
    rotationSpeed: 0.45,
    axialTilt: 0.466,
    orbitInclination: 0.04,
    initialPhase: 2.86,
    colorPrimary: "#e8d09b",
    colorSecondary: "#b28e54",
    colorAccent: "#fff0c7",
    atmosphereColor: "#f5d694",
    atmosphereIntensity: 0.3,
    hasRings: true,
    ringInner: 2.25,
    ringOuter: 4.35,
    ringTint: "#ebd3a7",
  },
  {
    id: "uranus",
    name: "Uranus",
    subtitle: "Tilted Aquamarine Prism",
    shaderType: "ice",
    radius: 1.18,
    orbitRadius: 35.5,
    orbitSpeed: 0.044,
    rotationSpeed: -0.34,
    axialTilt: 1.71,
    orbitInclination: 0.015,
    initialPhase: 4.92,
    colorPrimary: "#7be0e8",
    colorSecondary: "#419fb3",
    colorAccent: "#cbf7fa",
    atmosphereColor: "#8ef0f7",
    atmosphereIntensity: 0.45,
    hasRings: true,
    ringInner: 1.58,
    ringOuter: 2.02,
    ringTint: "#9be7ee",
  },
  {
    id: "neptune",
    name: "Neptune",
    subtitle: "Deep Cobalt Horizon",
    shaderType: "ice",
    radius: 1.14,
    orbitRadius: 42.0,
    orbitSpeed: 0.032,
    rotationSpeed: 0.36,
    axialTilt: 0.49,
    orbitInclination: 0.03,
    initialPhase: 3.78,
    colorPrimary: "#2a5bd7",
    colorSecondary: "#162d7a",
    colorAccent: "#6ea6ff",
    atmosphereColor: "#4c88ff",
    atmosphereIntensity: 0.52,
  },
] as const;

/**
 * Computes a planet's heliocentric 3D position on its inclined orbital plane.
 */
export function computeOrbitPosition(
  spec: Pick<
    PlanetSpec,
    "orbitRadius" | "orbitSpeed" | "orbitInclination" | "initialPhase"
  >,
  elapsedSeconds: number,
  orbitalScale = 1,
  speedMultiplier = 1,
): Vec3Tuple {
  const angle =
    spec.initialPhase + elapsedSeconds * spec.orbitSpeed * speedMultiplier;
  const r = spec.orbitRadius * orbitalScale;
  const x = Math.cos(angle) * r;
  const zFlat = Math.sin(angle) * r;
  const y = zFlat * Math.sin(spec.orbitInclination);
  const z = zFlat * Math.cos(spec.orbitInclination);
  return { x, y, z };
}

/**
 * Generates closed orbital loop points on a planet's inclined plane.
 */
export function generateOrbitRingPoints(
  orbitRadius: number,
  orbitInclination: number,
  segments = 160,
): Vec3Tuple[] {
  const pts: Vec3Tuple[] = [];
  const sinInc = Math.sin(orbitInclination);
  const cosInc = Math.cos(orbitInclination);
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const x = Math.cos(theta) * orbitRadius;
    const zFlat = Math.sin(theta) * orbitRadius;
    pts.push({
      x,
      y: zFlat * sinInc,
      z: zFlat * cosInc,
    });
  }
  return pts;
}

