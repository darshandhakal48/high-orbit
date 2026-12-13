import { describe, expect, it } from "vitest";

import {
  PLANETS,
  computeOrbitPosition,
  generateOrbitRingPoints,
} from "../config/solar-data";

import { sampleBongMaterialization } from "./bong-timeline";
import { sampleCelestialChoreography } from "./celestial-timeline";
import {
  SCENE_CHAPTERS,
  clampProgress,
  getActiveChapter,
  sampleCameraPose,
} from "./scroll-timeline";

describe("solar-system orbits and chapters", () => {
  it("defines all 8 planets in strictly increasing orbital order", () => {
    expect(PLANETS.length).toBe(8);
    expect(PLANETS.map((p) => p.id)).toEqual([
      "mercury",
      "venus",
      "earth",
      "mars",
      "jupiter",
      "saturn",
      "uranus",
      "neptune",
    ]);

    for (let i = 1; i < PLANETS.length; i++) {
      expect(PLANETS[i].orbitRadius).toBeGreaterThan(
        PLANETS[i - 1].orbitRadius,
      );
    }
  });

  it("preserves orbital radius across time and inclination", () => {
    const earth = PLANETS.find((p) => p.id === "earth")!;
    const saturn = PLANETS.find((p) => p.id === "saturn")!;

    for (const t of [0, 3.5, 12.75, 42]) {
      const pos = computeOrbitPosition(saturn, t, 1, 1);
      const radialDist = Math.hypot(pos.x, pos.y, pos.z);
      expect(Math.abs(radialDist - saturn.orbitRadius)).toBeLessThan(1e-6);
    }

    const scaledPos = computeOrbitPosition(earth, 2, 1.5, 1);
    const scaledDist = Math.hypot(scaledPos.x, scaledPos.y, scaledPos.z);
    expect(Math.abs(scaledDist - earth.orbitRadius * 1.5)).toBeLessThan(1e-6);
  });

  it("generates evenly spaced points on the inclined orbit", () => {
    const pts = generateOrbitRingPoints(20, 0.1, 64);
    expect(pts.length).toBe(64);
    for (const pt of pts) {
      expect(Math.abs(Math.hypot(pt.x, pt.y, pt.z) - 20)).toBeLessThan(1e-6);
    }
  });

  it("clamps scroll progress and resolves chapters 01 / 06 through 06 / 06", () => {
    expect(clampProgress(-0.5)).toBe(0);
    expect(clampProgress(1.8)).toBe(1);
    expect(clampProgress(Number.NaN)).toBe(0);

    expect(getActiveChapter(0).code).toBe("01 / 06");
    expect(getActiveChapter(0.18).code).toBe("02 / 06");
    expect(getActiveChapter(0.32).code).toBe("03 / 06");
    expect(getActiveChapter(0.48).code).toBe("04 / 06");
    expect(getActiveChapter(0.65).code).toBe("05 / 06");
    expect(getActiveChapter(0.9).code).toBe("06 / 06");
    expect(SCENE_CHAPTERS.length).toBe(6);
  });

  it("returns finite camera poses and widens framing for mobile viewports", () => {
    const desktopStart = sampleCameraPose(0, 1440);
    const mobileStart = sampleCameraPose(0, 390);

    expect(mobileStart.fov).toBeGreaterThan(desktopStart.fov);
    expect(Math.hypot(...mobileStart.position)).toBeGreaterThan(
      Math.hypot(...desktopStart.position),
    );

    for (const progress of [0, 0.12, 0.25, 0.4, 0.53, 0.68, 0.86, 1]) {
      const pose = sampleCameraPose(progress, 1440);
      expect(pose.position.every(Number.isFinite)).toBe(true);
      expect(pose.target.every(Number.isFinite)).toBe(true);
      expect(Number.isFinite(pose.fov) && pose.fov >= 38 && pose.fov <= 70).toBe(
        true,
      );
    }
  });

});

describe("solar-system choreography timelines", () => {
  it("transitions bong materialization cleanly from 0% dormant to 25% materialized", () => {
    const start = sampleBongMaterialization(0);
    expect(start.visible).toBe(false);
    expect(start.dissolveProgress).toBe(0);
    expect(start.vortexIntensity).toBe(0);
    expect(start.sunBacklightFactor).toBe(0);

    const mid = sampleBongMaterialization(0.14);
    expect(mid.visible).toBe(true);
    expect(mid.dissolveProgress).toBeGreaterThan(0.2);
    expect(mid.dissolveProgress).toBeLessThan(0.8);
    expect(mid.vortexIntensity).toBeGreaterThan(0.85);
    expect(mid.sunBacklightFactor).toBeGreaterThan(0.4);
    expect(mid.sunBacklightFactor).toBeLessThan(0.95);

    const materialized = sampleBongMaterialization(0.25);
    expect(materialized.visible).toBe(true);
    expect(materialized.dissolveProgress).toBe(1);
    expect(materialized.scale).toBe(1);
    expect(materialized.emergeY).toBe(0);
    expect(materialized.spinAngle).toBe(0);
    expect(materialized.sunBacklightFactor).toBe(1);
    expect(materialized.innerGlow).toBe(1);
    expect(materialized.vortexIntensity).toBe(0);
  });

  it("sequences Earth cradling, bong lift, crimson ignition, and two-stage exhale", () => {
    const early = sampleCelestialChoreography(0.2);
    expect(early.beingVisible).toBe(false);
    expect(early.earthHarvested).toBe(false);
    expect(early.eyeIgnition).toBe(0);
    expect(early.earthFireIntensity).toBe(0);
    expect(early.exhaleIntensity).toBe(0);
    expect(early.psychedelicWaveRadius).toBe(0);

    const emerged = sampleCelestialChoreography(0.385);
    expect(emerged.beingVisible).toBe(true);
    expect(emerged.beingReveal).toBe(1);
    expect(emerged.earthOrbitLock).toBe(1);
    expect(emerged.earthHarvested).toBe(false);

    const hovering = sampleCelestialChoreography(0.425);
    expect(hovering.rightHandHoverLift).toBeGreaterThan(0.8);
    expect(hovering.rightHandSpread).toBeGreaterThan(0.5);

    const cradling = sampleCelestialChoreography(0.5);
    expect(cradling.earthHarvested).toBe(true);
    expect(cradling.rightHandReach).toBe(1);
    expect(cradling.rightHandHoverLift).toBe(0);
    expect(cradling.rightHandGrip).toBeGreaterThan(0.9);
    expect(cradling.leftHandHold).toBeGreaterThan(0.95);
    expect(cradling.earthCarryProgress).toBeGreaterThan(0.35);
    expect(cradling.earthCarryProgress).toBeLessThan(0.65);
    expect(cradling.earthCameraFocus).toBeGreaterThan(0.95);
    expect(cradling.eyeTrackWeight).toBeGreaterThan(0.95);
    expect(cradling.inhaleSmokeIntensity).toBe(0);

    const earlyInhale = sampleCelestialChoreography(0.655);
    const fullInhale = sampleCelestialChoreography(0.715);
    expect(earlyInhale.inhaleSmokeProgress).toBeGreaterThan(0.1);
    expect(earlyInhale.inhaleSmokeProgress).toBeLessThan(
      fullInhale.inhaleSmokeProgress,
    );
    expect(fullInhale.inhaleSmokeProgress).toBeGreaterThan(0.92);

    const ignition = sampleCelestialChoreography(0.68);
    expect(ignition.earthCarryProgress).toBe(1);
    expect(ignition.rightHandRelax).toBe(1);
    expect(ignition.earthCameraFocus).toBe(0);
    expect(ignition.bongToLips).toBeGreaterThan(0.95);
    expect(ignition.eyeIgnition).toBeGreaterThan(0.95);
    expect(ignition.earthFireIntensity).toBeGreaterThan(0.95);
    expect(ignition.bowlSmokeIntensity).toBeGreaterThan(0.95);
    expect(ignition.inhaleSmokeIntensity).toBeGreaterThan(0.95);
    expect(ignition.waterBubbleIntensity).toBeGreaterThan(0.95);
    expect(Math.abs(ignition.headTiltX)).toBeLessThan(0.01);
    expect(ignition.mouthPucker).toBeGreaterThan(0.9);

    const smokeFirst = sampleCelestialChoreography(0.8);
    expect(smokeFirst.exhaleIntensity).toBeGreaterThan(0.5);
    expect(smokeFirst.psychedelicWave).toBe(0);
    expect(smokeFirst.psychedelicWaveRadius).toBe(0);
    expect(smokeFirst.rightHandRelax).toBe(1);

    const radialClimax = sampleCelestialChoreography(0.98);
    expect(radialClimax.eyeIgnition).toBe(0);
    expect(radialClimax.inhaleSmokeIntensity).toBe(0);
    expect(radialClimax.exhaleIntensity).toBe(1);
    expect(radialClimax.psychedelicWave).toBeGreaterThan(0.95);
    expect(radialClimax.psychedelicWaveRadius).toBeGreaterThan(0.95);
    expect(radialClimax.harmonicSpeedBoost).toBeGreaterThan(2.2);
    expect(radialClimax.headTiltX).toBeLessThan(-0.2);
    expect(radialClimax.mouthOpen).toBeGreaterThan(0.8);
  });
});

