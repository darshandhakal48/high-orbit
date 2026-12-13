import { describe, expect, it } from "vitest";

import {
  CELESTIAL_EYE_LIPS_DELTA_Y,
  CELESTIAL_MONUMENTAL_MULT,
  CELESTIAL_SCALE,
} from "../scene/celestial-being";

import {
  computeEarthFlightPosition,
  computeEarthFollowCamera,
  computeEyeTrackAngles,
} from "./head-tracking";

describe("head-tracking and Earth flight", () => {
  it("preserves scaled eye-to-lips elevation on monumental 1.55x model", () => {
    expect(CELESTIAL_MONUMENTAL_MULT).toBe(1.55);
    expect(CELESTIAL_SCALE).toBeGreaterThan(26);
    expect(CELESTIAL_SCALE).toBeLessThan(28);
    expect(
      Math.abs(CELESTIAL_EYE_LIPS_DELTA_Y - 1.32 * 1.55),
    ).toBeLessThan(1e-3);
  });

  it("tracks target within safe anatomical ocular clamps", () => {
    const eyes = { x: 0, y: 6.5, z: -9.1 };

    const straight = computeEyeTrackAngles(eyes, { x: 0, y: 6.5, z: 0 }, 1.0);
    expect(Math.abs(straight.eyeYaw)).toBeLessThan(1e-4);
    expect(Math.abs(straight.eyePitch)).toBeLessThan(1e-4);
    expect(Math.abs(straight.headYaw)).toBeLessThan(1e-4);

    const leftDown = computeEyeTrackAngles(
      eyes,
      { x: -10.5, y: 0.0, z: -4.2 },
      1.0,
    );
    expect(leftDown.eyeYaw).toBeLessThan(-0.15);
    expect(leftDown.eyeYaw).toBeGreaterThanOrEqual(-0.46);
    expect(leftDown.eyePitch).toBeGreaterThan(0.15);
    expect(leftDown.eyePitch).toBeLessThanOrEqual(0.36);
    expect(leftDown.headYaw).toBeLessThan(-0.08);
    expect(leftDown.headYaw).toBeGreaterThanOrEqual(-0.26);

    const eyesOnly = computeEyeTrackAngles(
      eyes,
      { x: -8.0, y: 2.0, z: -2.0 },
      1.0,
      0,
    );
    expect(eyesOnly.headYaw).toBe(0);
    expect(eyesOnly.headPitch).toBe(0);
    expect(eyesOnly.eyeYaw).toBeLessThan(-0.2);

    const extreme = computeEyeTrackAngles(
      eyes,
      { x: -40, y: -30, z: -6.0 },
      1.0,
    );
    expect(Math.abs(extreme.eyeYaw)).toBeLessThanOrEqual(0.46);
    expect(Math.abs(extreme.eyePitch)).toBeLessThanOrEqual(0.36);
  });

  it("traces a smooth elevated Bezier cradling arc from orbit to center bowl", () => {
    const orbit = { x: -10.58, y: 0.0, z: -4.23 };
    const bowl = { x: 0.0, y: 4.44, z: 2.35 };

    const start = computeEarthFlightPosition(orbit, bowl, 0);
    expect(
      Math.hypot(start.x - orbit.x, start.y - orbit.y, start.z - orbit.z),
    ).toBeLessThan(1e-5);

    const mid = computeEarthFlightPosition(orbit, bowl, 0.5);
    expect(mid.y).toBeGreaterThan(Math.max(orbit.y, bowl.y));
    expect(mid.x).toBeGreaterThan(orbit.x);
    expect(mid.x).toBeLessThan(bowl.x);

    const end = computeEarthFlightPosition(orbit, bowl, 1);
    expect(
      Math.hypot(end.x - bowl.x, end.y - bowl.y, end.z - bowl.z),
    ).toBeLessThan(1e-5);
  });

  it("follows Earth with generous pulled-back cinematic breathing room", () => {
    const basePose = {
      position: [10.6, 5.8, 26.8] as [number, number, number],
      target: [0, 3.4, -4.8] as [number, number, number],
      fov: 45,
    };
    const earth = { x: -6.2, y: 3.2, z: -1.4 };
    const bowl = { x: 0, y: 4.44, z: 2.35 };

    expect(
      computeEarthFollowCamera({
        basePose,
        earthPos: earth,
        bowlPos: bowl,
        followWeight: 0,
        viewportWidth: 1440,
      }),
    ).toEqual(basePose);

    const locked = computeEarthFollowCamera({
      basePose,
      earthPos: earth,
      bowlPos: bowl,
      followWeight: 1,
      viewportWidth: 1440,
    });
    const camDistToEarth = Math.hypot(
      locked.position[0] - earth.x,
      locked.position[1] - earth.y,
      locked.position[2] - earth.z,
    );
    expect(camDistToEarth).toBeGreaterThanOrEqual(15.0);
    expect(locked.fov).toBeGreaterThanOrEqual(42);
    expect(locked.target[0]).toBeLessThan(-2.5);
    expect(locked.target[0]).toBeGreaterThan(earth.x);

    const mobileLocked = computeEarthFollowCamera({
      basePose,
      earthPos: earth,
      bowlPos: bowl,
      followWeight: 1,
      viewportWidth: 390,
    });
    expect(mobileLocked.fov).toBeGreaterThan(locked.fov);
  });
});

