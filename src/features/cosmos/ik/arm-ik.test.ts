import * as THREE from "three";
import { describe, expect, it } from "vitest";

import {
  CELESTIAL_EYE_LIPS_DELTA_Y,
  CELESTIAL_MONUMENTAL_MULT,
} from "../scene/celestial-being";
import { createCosmicBong } from "../scene/cosmic-bong";
import { sampleBongMaterialization } from "../timeline/bong-timeline";
import { sampleCelestialChoreography } from "../timeline/celestial-timeline";

import {
  blendEarthHarvestAngle,
  shortestAngleDelta,
  solveTwoBoneIK,
} from "./arm-ik";
import { computeStonePinchWristTarget } from "./skeletal-ik";

describe("arm-ik and monumental geometry", () => {
  it("maintains exact upper arm and forearm bone lengths for reachable targets", () => {
    const shoulder = new THREE.Vector3(-4.45, -0.07, -12.2);
    const target = new THREE.Vector3(-9.2, 1.4, -3.5);
    const pole = new THREE.Vector3(-13.5, -4.0, -11.8);
    const upperLen = 7.69;
    const lowerLen = 6.79;

    const { elbow, hand } = solveTwoBoneIK({
      shoulder,
      target,
      upperLen,
      lowerLen,
      poleHint: pole,
    });

    expect(Math.abs(shoulder.distanceTo(elbow) - upperLen)).toBeLessThan(1e-4);
    expect(Math.abs(elbow.distanceTo(hand) - lowerLen)).toBeLessThan(1e-4);
    expect(hand.distanceTo(target)).toBeLessThan(1e-4);
  });

  it("clamps over-extended targets cleanly without detaching from shoulder", () => {
    const shoulder = new THREE.Vector3(-4.45, -0.07, -12.2);
    const farTarget = new THREE.Vector3(-30, 5, 25);
    const pole = new THREE.Vector3(-13.5, -4.0, -11.8);
    const upperLen = 7.69;
    const lowerLen = 6.79;

    const { elbow, hand } = solveTwoBoneIK({
      shoulder,
      target: farTarget,
      upperLen,
      lowerLen,
      poleHint: pole,
    });

    expect(Math.abs(shoulder.distanceTo(elbow) - upperLen)).toBeLessThan(1e-4);
    expect(Math.abs(elbow.distanceTo(hand) - lowerLen)).toBeLessThan(1e-4);
    expect(shoulder.distanceTo(hand)).toBeLessThanOrEqual(upperLen + lowerLen);
  });

  it("smoothly arrests Earth onto harvest anchor via shortest arc", () => {
    expect(Math.abs(shortestAngleDelta(0.1, -0.32) - -0.42)).toBeLessThan(
      1e-6,
    );
    expect(blendEarthHarvestAngle(1.2, Math.PI + 0.38, 0)).toBe(1.2);
    expect(blendEarthHarvestAngle(1.2, Math.PI + 0.38, 1)).toBe(
      Math.PI + 0.38,
    );
  });

  it("keeps Sun strictly spherical until it disappears by 25% scroll", () => {
    const start = sampleBongMaterialization(0);
    expect(start.sunVisible).toBe(true);
    expect(start.sunOpacity).toBe(1);
    expect(start.sunMorphProgress).toBe(0);
    expect(start.sunScaleXZ).toBe(start.sunScaleY);

    for (const p of [0.04, 0.08, 0.12, 0.16, 0.2, 0.23]) {
      const morphing = sampleBongMaterialization(p);
      expect(morphing.sunScaleXZ).toBe(morphing.sunScaleY);
      expect(morphing.sunScaleXZ).toBeGreaterThan(0.5);
      expect(morphing.sunScaleXZ).toBeLessThanOrEqual(1.0);
    }

    const done = sampleBongMaterialization(0.25);
    expect(done.sunVisible).toBe(false);
    expect(done.sunOpacity).toBe(0);
    expect(done.dissolveProgress).toBe(1);
  });

  it("freezes Earth orbit before right hand begins reaching out", () => {
    const beforeReach = sampleCelestialChoreography(0.385);
    expect(beforeReach.earthOrbitLock).toBe(1);
    expect(beforeReach.rightHandReach).toBe(0);
    expect(beforeReach.earthCarryProgress).toBe(0);
    expect(beforeReach.earthHarvested).toBe(false);
  });

  it("keeps top-down stone-pick wrist target above Earth and within reach", () => {
    const shoulder = new THREE.Vector3(-4.47, 0.55, -13.36);
    const maxReach = 14.48;
    const wristOut = new THREE.Vector3();

    const cases = [
      {
        pos: new THREE.Vector3(-12.04, -0.06, -1.94),
        palm: new THREE.Vector3(0.08, -0.96, 0.27),
        finger: new THREE.Vector3(-0.42, -0.32, 0.85),
      },
      {
        pos: new THREE.Vector3(-6.1, 4.2, -1.1),
        palm: new THREE.Vector3(0.06, -0.96, 0.27),
        finger: new THREE.Vector3(-0.06, -0.27, 0.91),
      },
      {
        pos: new THREE.Vector3(0.0, 5.0, -0.64),
        palm: new THREE.Vector3(0.04, -0.96, 0.27),
        finger: new THREE.Vector3(0.3, -0.22, 0.93),
      },
    ];

    for (const c of cases) {
      computeStonePinchWristTarget({
        earthWorldPos: c.pos,
        palmNormalWorld: c.palm,
        fingerDirWorld: c.finger,
        side: -1,
        out: wristOut,
        hoverOffsetY: 0,
        radiusScale: 1,
      });
      expect(wristOut.y).toBeGreaterThan(c.pos.y + 2.4);
      expect(shoulder.distanceTo(wristOut)).toBeLessThan(maxReach * 0.97);
    }
  });

  it("gives monumental 1.55x celestial eyes clear open-air sightline over the bong neck", () => {
    const bong = createCosmicBong(true, 1);
    const mouth = bong.getMouthpieceLocalOffset(new THREE.Vector3());
    const bowl = bong.getBowlLocalOffset(new THREE.Vector3());
    const grip = bong.getGripWorldPosition(new THREE.Vector3());
    bong.dispose();

    const bongDeltaY = bowl.y - mouth.y;
    const bongDeltaZ = bowl.z - mouth.z;
    expect(CELESTIAL_MONUMENTAL_MULT).toBe(1.55);
    expect(CELESTIAL_EYE_LIPS_DELTA_Y).toBeGreaterThan(bongDeltaY + 0.5);
    expect(Math.abs(bowl.x - mouth.x)).toBeLessThan(1e-4);
    expect(bongDeltaZ).toBeGreaterThan(3.5);
    expect(grip.x).toBeGreaterThan(0.4);
  });
});

