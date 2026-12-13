import type { TuningFrequency } from "../timeline/hud-telemetry";

export type AudioCueId =
  | "bong_materialize"
  | "celestial_arrival"
  | "earth_load"
  | "eye_laser_onset"
  | "exhale_climax";

export interface CueThresholdSpec {
  id: AudioCueId;
  threshold: number;
}

export const AUDIO_CUE_THRESHOLDS: ReadonlyArray<CueThresholdSpec> = [
  { id: "bong_materialize", threshold: 0.08 },
  { id: "celestial_arrival", threshold: 0.26 },
  { id: "earth_load", threshold: 0.45 },
  { id: "eye_laser_onset", threshold: 0.58 },
  { id: "exhale_climax", threshold: 0.76 },
];

export const CUE_COOLDOWN_MS = 600;
export const MASTER_DEFAULT_GAIN = 0.55;

export interface AmbientScaleFrequencies {
  tuningHz: TuningFrequency;
  ratio: number;
  padRoot: number;
  padFifth: number;
  bellScale: ReadonlyArray<number>;
  bongArpeggio: ReadonlyArray<number>;
  presenceSubStart: number;
  presenceSubEnd: number;
  laserBeamRoot: number;
  laserBeamOctave: number;
  laserZapStart: number;
  laserZapEnd: number;
  auroraChord: ReadonlyArray<number>;
}

/**
 * Computes all warm ambient pad, bell scale, and foley harmonic frequencies
 * anchored to either 432 Hz (ratio 1.0) or 528 Hz (ratio 528/432).
 */
export function getAmbientFrequencies(
  tuningHz: TuningFrequency,
): AmbientScaleFrequencies {
  const ratio = tuningHz / 432;
  const scale = (hz: number): number => Number((hz * ratio).toFixed(3));

  return {
    tuningHz,
    ratio,
    padRoot: scale(108),
    padFifth: scale(162),
    bellScale: [216, 272, 324, 432, 486, 648].map(scale),
    bongArpeggio: [432, 540, 648, 864].map(scale),
    presenceSubStart: scale(54),
    presenceSubEnd: scale(108),
    laserBeamRoot: scale(216),
    laserBeamOctave: scale(432),
    laserZapStart: scale(980),
    laserZapEnd: scale(216),
    auroraChord: [216, 270, 324, 405, 486].map(scale),
  };
}

/**
 * Generates true Paul Kellet Pink Noise (-3dB/octave warm analog velvet tilt)
 * normalized safely inside [-1, 1].
 */
export function generatePaulKelletPinkNoise(
  length: number,
  rng: () => number = Math.random,
): Float32Array {
  const output = new Float32Array(Math.max(1, length));
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < output.length; i++) {
    const white = rng() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
    output[i] = Math.max(-1, Math.min(1, sample));
  }

  return output;
}

export interface CueEvaluationResult {
  triggeredCues: AudioCueId[];
  scrollVelocity: number;
  laserActive: boolean;
  laserIntensity: number;
  bubbleIntensity: number;
  exhaleBedIntensity: number;
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Directional edge-crossing & debounce cooldown state machine for scroll-synced audio foley.
 */
export class AudioCueTracker {
  private prevProgress: number | null = null;
  private prevTimestampMs: number | null = null;
  private lastFiredMs: Record<AudioCueId, number> = {
    bong_materialize: -Infinity,
    celestial_arrival: -Infinity,
    earth_load: -Infinity,
    eye_laser_onset: -Infinity,
    exhale_climax: -Infinity,
  };

  constructor(private readonly cooldownMs = CUE_COOLDOWN_MS) {}

  public reset(initialProgress = 0): void {
    this.prevProgress = clamp01(initialProgress);
    this.prevTimestampMs = null;
    for (const spec of AUDIO_CUE_THRESHOLDS) {
      this.lastFiredMs[spec.id] = -Infinity;
    }
  }

  public canFireCue(cue: AudioCueId, nowMs: number): boolean {
    return nowMs - this.lastFiredMs[cue] >= this.cooldownMs;
  }

  public markCueFired(cue: AudioCueId, nowMs: number): void {
    this.lastFiredMs[cue] = nowMs;
  }

  public step(
    nextProgressRaw: number,
    nowMs: number,
    isPuffHolding = false,
  ): CueEvaluationResult {
    const nextProgress = clamp01(nextProgressRaw);
    const triggeredCues: AudioCueId[] = [];
    let scrollVelocity = 0;

    if (this.prevProgress === null) {
      this.prevProgress = nextProgress;
      this.prevTimestampMs = nowMs;
    } else {
      const dtSec = Math.max(
        0.016,
        this.prevTimestampMs === null
          ? 0.05
          : (nowMs - this.prevTimestampMs) / 1000,
      );
      const delta = nextProgress - this.prevProgress;
      scrollVelocity = Math.min(4, Math.abs(delta) / dtSec);

      if (delta > 0) {
        for (const spec of AUDIO_CUE_THRESHOLDS) {
          if (
            this.prevProgress < spec.threshold &&
            nextProgress >= spec.threshold &&
            this.canFireCue(spec.id, nowMs)
          ) {
            triggeredCues.push(spec.id);
            this.markCueFired(spec.id, nowMs);
          }
        }
      }

      this.prevProgress = nextProgress;
      this.prevTimestampMs = nowMs;
    }

    const inLaserBand = nextProgress >= 0.58 && nextProgress <= 0.74;
    const laserActive = inLaserBand || isPuffHolding;
    const bandEnvelope =
      smoothstep(0.575, 0.615, nextProgress) *
      (1 - smoothstep(0.715, 0.755, nextProgress));
    const velocityLift = Math.min(0.22, scrollVelocity * 0.14);

    let laserIntensity = 0;
    if (isPuffHolding) {
      laserIntensity = 1.0;
    } else if (inLaserBand) {
      laserIntensity = clamp01(bandEnvelope * 0.92 + velocityLift * 0.5);
    }

    const bubbleBand =
      smoothstep(0.58, 0.62, nextProgress) *
      (1 - smoothstep(0.735, 0.77, nextProgress));
    const bubbleIntensity = isPuffHolding
      ? 0.95
      : clamp01(bubbleBand * (0.85 + velocityLift));

    const exhaleTail = smoothstep(0.76, 0.85, nextProgress);
    const exhaleBedIntensity = clamp01(
      exhaleTail * (0.62 + velocityLift * 1.1),
    );

    return {
      triggeredCues,
      scrollVelocity,
      laserActive,
      laserIntensity,
      bubbleIntensity,
      exhaleBedIntensity,
    };
  }
}

