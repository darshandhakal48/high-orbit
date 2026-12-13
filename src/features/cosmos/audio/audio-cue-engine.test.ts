import { describe, expect, it } from "vitest";

import {
  AUDIO_CUE_THRESHOLDS,
  AudioCueTracker,
  CUE_COOLDOWN_MS,
  MASTER_DEFAULT_GAIN,
  generatePaulKelletPinkNoise,
  getAmbientFrequencies,
} from "./audio-cue-engine";

describe("audio-cue-engine", () => {
  it("matches exact 432Hz chill-space tuning and scales cleanly to 528Hz", () => {
    const f432 = getAmbientFrequencies(432);
    expect(f432.padRoot).toBe(108);
    expect(f432.padFifth).toBe(162);
    expect(f432.bellScale).toEqual([216, 272, 324, 432, 486, 648]);
    expect(f432.bongArpeggio).toEqual([432, 540, 648, 864]);
    expect(f432.auroraChord).toEqual([216, 270, 324, 405, 486]);
    expect(f432.presenceSubStart).toBe(54);
    expect(f432.presenceSubEnd).toBe(108);
    expect(f432.laserBeamRoot).toBe(216);
    expect(f432.laserBeamOctave).toBe(432);

    const f528 = getAmbientFrequencies(528);
    const ratio = 528 / 432;
    expect(Math.abs(f528.padRoot - 108 * ratio)).toBeLessThan(0.01);
    expect(Math.abs(f528.padFifth - 162 * ratio)).toBeLessThan(0.01);
    expect(f528.bellScale.length).toBe(6);
    expect(f528.bellScale[3]).toBe(528);
    expect(MASTER_DEFAULT_GAIN).toBe(0.55);
  });

  it("generates bounded finite pink-tilted noise samples", () => {
    let seed = 4201337;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    const samples = generatePaulKelletPinkNoise(8192, rng);
    expect(samples.length).toBe(8192);

    let sumSq = 0;
    let diffSq = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      expect(Number.isFinite(s) && s >= -1 && s <= 1).toBe(true);
      sumSq += s * s;
      if (i > 0) {
        const d = s - samples[i - 1];
        diffSq += d * d;
      }
    }
    expect(sumSq).toBeGreaterThan(10);
    expect(diffSq).toBeLessThan(sumSq);
  });

  it("triggers all 5 choreography cues on exact forward threshold crossings", () => {
    const tracker = new AudioCueTracker(CUE_COOLDOWN_MS);
    tracker.reset(0);

    const fired: string[] = [];
    let now = 1000;
    for (let i = 1; i <= 100; i++) {
      now += 80;
      const p = i / 100;
      const res = tracker.step(p, now, false);
      for (const cue of res.triggeredCues) {
        fired.push(`${cue}@${p.toFixed(2)}`);
      }
    }

    expect(fired).toEqual([
      "bong_materialize@0.08",
      "celestial_arrival@0.26",
      "earth_load@0.45",
      "eye_laser_onset@0.58",
      "exhale_climax@0.76",
    ]);
  });

  it("ignores backward scrubbing and enforces 600ms per-cue cooldown", () => {
    const tracker = new AudioCueTracker(600);
    tracker.reset(0.05);

    const first = tracker.step(0.09, 1000, false);
    expect(first.triggeredCues).toEqual(["bong_materialize"]);

    const back = tracker.step(0.06, 1150, false);
    expect(back.triggeredCues).toEqual([]);

    const tooSoon = tracker.step(0.09, 1400, false);
    expect(tooSoon.triggeredCues).toEqual([]);

    tracker.step(0.06, 1550, false);
    const afterCooldown = tracker.step(0.09, 1700, false);
    expect(afterCooldown.triggeredCues).toEqual(["bong_materialize"]);
  });

  it("modulates continuous laser & water bubbles between 0.58-0.74 and during HOLD TO PUFF", () => {
    const tracker = new AudioCueTracker();
    tracker.reset(0);

    const quiet = tracker.step(0.3, 1000, false);
    expect(quiet.laserActive).toBe(false);
    expect(quiet.laserIntensity).toBe(0);
    expect(quiet.bubbleIntensity).toBe(0);

    const activeBand = tracker.step(0.66, 2000, false);
    expect(activeBand.laserActive).toBe(true);
    expect(activeBand.laserIntensity).toBeGreaterThan(0.5);
    expect(activeBand.bubbleIntensity).toBeGreaterThan(0.5);

    const puffHeldAtStart = tracker.step(0.1, 3000, true);
    expect(puffHeldAtStart.laserActive).toBe(true);
    expect(puffHeldAtStart.laserIntensity).toBe(1.0);
    expect(puffHeldAtStart.bubbleIntensity).toBe(0.95);
    expect(AUDIO_CUE_THRESHOLDS.length).toBe(5);
  });
});

