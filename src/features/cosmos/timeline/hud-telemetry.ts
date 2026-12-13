import { PLANETS, type PlanetId } from "../config/solar-data";

export type TuningFrequency = 432 | 528;

export interface HudTelemetryState {
  orbitalScale: number;
  smokeTurbulence: number;
  gravitySpeed: number;
  celestialHarmonics: number;
  lightEmission: number;
  tuningHz: TuningFrequency;
  focusedPlanet: PlanetId | null;
}

export const DEFAULT_HUD_STATE: HudTelemetryState = {
  orbitalScale: 1.0,
  smokeTurbulence: 1.0,
  gravitySpeed: 1.0,
  celestialHarmonics: 0.42,
  lightEmission: 0.5,
  tuningHz: 432,
  focusedPlanet: null,
};

export interface AstrologicalPhase {
  angleDeg: number;
  constellation: string;
  phaseLabel: string;
}

const ZODIAC_ARCS = [
  "Aries Arc",
  "Taurus Gate",
  "Gemini Drift",
  "Cancer Tide",
  "Leo Corona",
  "Virgo Loom",
  "Libra Balance",
  "Scorpio Rift",
  "Sagittarius Bow",
  "Capricorn Apex",
  "Aquarius Wave",
  "Pisces Dream",
] as const;

function resolvePhaseLabel(progress: number): string {
  if (progress < 0.25) {
    return "Waxing Vortex";
  }
  if (progress < 0.55) {
    return "Lunar Harvest";
  }
  if (progress < 0.75) {
    return "Solar Ignition";
  }
  return "Astral Bloom";
}

/**
 * Cycles through Free Orbit (null) and all 8 planets cleanly in either direction.
 */
export function cyclePlanetSelection(
  current: PlanetId | null,
  direction: 1 | -1,
): PlanetId | null {
  const sequence: Array<PlanetId | null> = [null, ...PLANETS.map((p) => p.id)];
  const idx = sequence.indexOf(current);
  const safeIdx = idx === -1 ? 0 : idx;
  const nextIdx = (safeIdx + direction + sequence.length) % sequence.length;
  return sequence[nextIdx];
}

/**
 * Computes the harmonic voice stack frequencies anchored to 432Hz or 528Hz.
 */
export function computeHarmonicFrequencies(baseHz: TuningFrequency): {
  subOctave: number;
  octaveDown: number;
  perfectFifth: number;
  fundamental: number;
  shimmerOver: number;
  beamPrimary: number;
  beamSecondary: number;
} {
  const ratio = baseHz / 432;
  return {
    subOctave: 108 * ratio,
    octaveDown: 216 * ratio,
    perfectFifth: 324 * ratio,
    fundamental: baseHz,
    shimmerOver: baseHz === 432 ? 528 : 648,
    beamPrimary: baseHz * 2,
    beamSecondary: baseHz * 3,
  };
}

/**
 * Maps scroll progress + celestial harmonics into an astrological dial angle & arc label.
 */
export function getAstrologicalPhase(
  scrollProgress: number,
  harmonics: number,
): AstrologicalPhase {
  const p = Math.min(
    1,
    Math.max(0, Number.isFinite(scrollProgress) ? scrollProgress : 0),
  );
  const h = Math.min(
    1,
    Math.max(0, Number.isFinite(harmonics) ? harmonics : 0),
  );
  const angleDeg = (p * 360 + h * 45) % 360;
  const arcIdx =
    Math.floor((angleDeg / 360) * ZODIAC_ARCS.length) % ZODIAC_ARCS.length;
  return {
    angleDeg,
    constellation: ZODIAC_ARCS[arcIdx],
    phaseLabel: resolvePhaseLabel(p),
  };
}

export interface OscilloscopePathParams {
  width: number;
  height: number;
  phase: number;
  harmonics: number;
  activity: number;
  samples?: number;
}

/**
 * Generates a deterministic smooth SVG path string for the Cosmic-Hippy Oscilloscope.
 */
export function buildOscilloscopePath({
  width,
  height,
  phase,
  harmonics,
  activity,
  samples = 44,
}: OscilloscopePathParams): string {
  const midY = height * 0.5;
  const amp = height * (0.16 + Math.min(1, Math.max(0, activity)) * 0.28);
  const overtone = 1.5 + Math.min(1, Math.max(0, harmonics)) * 3.5;

  let d = "";
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1);
    const x = t * width;
    const envelope = Math.sin(t * Math.PI);
    const carrier = Math.sin(t * Math.PI * 4 + phase);
    const harmonic =
      Math.sin(t * Math.PI * 4 * overtone - phase * 1.45) *
      (0.28 + harmonics * 0.42);
    const y = midY - (carrier * 0.72 + harmonic * 0.55) * amp * envelope;
    d +=
      i === 0
        ? `M ${x.toFixed(1)} ${y.toFixed(1)}`
        : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

/**
 * Smooth envelope step for the interactive HOLD TO PUFF / RE-IGNITE boost (0..1).
 */
export function stepPuffBoost(
  current: number,
  holding: boolean,
  dtSeconds: number,
): number {
  const clampedDt = Math.min(0.1, Math.max(0, dtSeconds));
  if (holding) {
    return Math.min(1, current + clampedDt * 2.4);
  }
  return Math.max(0, current - clampedDt * 0.95);
}

export interface IdleSpectrumParams {
  barCount: number;
  elapsed: number;
  harmonics: number;
  tuningHz: TuningFrequency;
  activity: number;
}

/**
 * Deterministic fallback spectrum bars when audio is muted.
 */
export function sampleIdleSpectrum({
  barCount,
  elapsed,
  harmonics,
  tuningHz,
  activity,
}: IdleSpectrumParams): number[] {
  const bars: number[] = [];
  const freqFactor = tuningHz === 528 ? 1.22 : 1.0;
  for (let i = 0; i < barCount; i++) {
    const u = i / Math.max(1, barCount - 1);
    const bell = Math.sin(u * Math.PI);
    const wave =
      0.5 +
      0.5 *
        Math.sin(elapsed * 2.2 * freqFactor + i * (0.55 + harmonics * 0.45)) *
        Math.cos(elapsed * 1.15 - i * 0.31);
    const level = 0.08 + bell * (0.14 + wave * (0.26 + activity * 0.38));
    bars.push(Math.min(0.95, Math.max(0.06, level)));
  }
  return bars;
}

