import { describe, expect, it } from "vitest";

import {
  CINEMATIC_EXPORT_DURATION_SEC,
  pickSupportedVideoMimeType,
  sampleCinematicExportProgress,
} from "../scene/cinematic-export";

import {
  DEFAULT_HUD_STATE,
  buildOscilloscopePath,
  computeHarmonicFrequencies,
  cyclePlanetSelection,
  getAstrologicalPhase,
  sampleIdleSpectrum,
  stepPuffBoost,
} from "./hud-telemetry";
import { SCENE_CHAPTERS } from "./scroll-timeline";

describe("hud-telemetry", () => {
  it("cycles forward and backward cleanly across Free Orbit and all 8 planets", () => {
    expect(cyclePlanetSelection(null, 1)).toBe("mercury");
    expect(cyclePlanetSelection("mercury", 1)).toBe("venus");
    expect(cyclePlanetSelection("neptune", 1)).toBeNull();
    expect(cyclePlanetSelection(null, -1)).toBe("neptune");
    expect(cyclePlanetSelection("mercury", -1)).toBeNull();
  });

  it("anchors harmonic stacks accurately to 432Hz and 528Hz", () => {
    const f432 = computeHarmonicFrequencies(432);
    expect(f432.fundamental).toBe(432);
    expect(f432.subOctave).toBe(108);
    expect(f432.perfectFifth).toBe(324);
    expect(f432.shimmerOver).toBe(528);

    const f528 = computeHarmonicFrequencies(528);
    expect(f528.fundamental).toBe(528);
    expect(f528.subOctave).toBeGreaterThan(f432.subOctave);
    expect(f528.beamPrimary).toBe(1056);
  });

  it("maps scroll and harmonics into bounded angles and phase labels", () => {
    const start = getAstrologicalPhase(0, 0);
    expect(start.angleDeg).toBe(0);
    expect(start.phaseLabel).toBe("Waxing Vortex");

    const harvest = getAstrologicalPhase(0.45, 0.5);
    expect(harvest.angleDeg).toBeGreaterThan(160);
    expect(harvest.angleDeg).toBeLessThan(210);
    expect(harvest.phaseLabel).toBe("Lunar Harvest");

    const ignition = getAstrologicalPhase(0.68, 0.4);
    expect(ignition.phaseLabel).toBe("Solar Ignition");

    const bloom = getAstrologicalPhase(0.92, 1.0);
    expect(bloom.angleDeg).toBeGreaterThanOrEqual(0);
    expect(bloom.angleDeg).toBeLessThan(360);
    expect(bloom.phaseLabel).toBe("Astral Bloom");
  });

  it("outputs valid SVG path coordinates bounded inside viewport", () => {
    const path = buildOscilloscopePath({
      width: 136,
      height: 54,
      phase: 1.2,
      harmonics: 0.6,
      activity: 0.8,
      samples: 24,
    });
    expect(path.startsWith("M 0.0 ")).toBe(true);
    const segments = path.split(" L ");
    expect(segments.length).toBe(24);
    expect(segments[segments.length - 1].startsWith("136.0 ")).toBe(true);
  });

  it("ramps puff boost toward 1 when held and decays toward 0 on release", () => {
    let boost = 0;
    for (let i = 0; i < 10; i++) {
      boost = stepPuffBoost(boost, true, 0.05);
    }
    expect(boost).toBe(1);

    for (let i = 0; i < 30; i++) {
      boost = stepPuffBoost(boost, false, 0.05);
    }
    expect(boost).toBe(0);
  });

  it("returns normalized idle spectrum levels within [0.06, 0.95]", () => {
    const bars = sampleIdleSpectrum({
      barCount: 18,
      elapsed: 2.5,
      harmonics: 0.5,
      tuningHz: 432,
      activity: 0.6,
    });
    expect(bars.length).toBe(18);
    for (const b of bars) {
      expect(Number.isFinite(b) && b >= 0.06 && b <= 0.95).toBe(true);
    }
  });

  it("defaults lightEmission to 50% and defines 6 scene chapters", () => {
    expect(DEFAULT_HUD_STATE.lightEmission).toBe(0.5);
    expect(SCENE_CHAPTERS.map((c) => c.title)).toEqual([
      "Easy Orbit",
      "Glass & Sunshine",
      "Stargazer Rises",
      "Pack the Earth",
      "Spark & Pull",
      "Good Vibes Out",
    ]);
    for (const chapter of SCENE_CHAPTERS) {
      expect(chapter.caption.length).toBeGreaterThan(20);
    }
  });
});

describe("cinematic export telemetry", () => {

  it("glides cinematic export progress monotonically from 0 to 1", () => {
    const start = sampleCinematicExportProgress(0);
    expect(start).toEqual({ progress: 0, percent: 0, done: false });

    const intro = sampleCinematicExportProgress(0.5);
    expect(intro.progress).toBe(0);
    expect(intro.done).toBe(false);

    let prev = 0;
    for (let t = 1; t < CINEMATIC_EXPORT_DURATION_SEC; t += 1) {
      const sample = sampleCinematicExportProgress(t);
      expect(sample.progress).toBeGreaterThanOrEqual(prev);
      expect(sample.progress).toBeLessThanOrEqual(1);
      expect(sample.done).toBe(false);
      prev = sample.progress;
    }

    const end = sampleCinematicExportProgress(CINEMATIC_EXPORT_DURATION_SEC);
    expect(end).toEqual({ progress: 1, percent: 100, done: true });
  });

  it("selects vp9+opus with audio and skips opus when muted", () => {
    const withAudio = pickSupportedVideoMimeType(
      (mime) =>
        mime === "video/webm;codecs=vp9,opus" ||
        mime === "video/webm;codecs=vp9",
      true,
    );
    expect(withAudio).toEqual({
      mimeType: "video/webm;codecs=vp9,opus",
      extension: "webm",
    });

    const withoutAudio = pickSupportedVideoMimeType(
      (mime) =>
        mime === "video/webm;codecs=vp9,opus" ||
        mime === "video/webm;codecs=vp9",
      false,
    );
    expect(withoutAudio).toEqual({
      mimeType: "video/webm;codecs=vp9",
      extension: "webm",
    });

    expect(pickSupportedVideoMimeType(() => false, false)).toEqual({
      mimeType: "",
      extension: "webm",
    });
  });
});

