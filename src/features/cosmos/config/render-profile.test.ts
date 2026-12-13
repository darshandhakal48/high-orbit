import { describe, expect, it } from "vitest";

import { resolveRenderProfile } from "./render-profile";

describe("resolveRenderProfile", () => {
  it("selects mobile tier with DPR 1 and no transmission/post-processing on coarse pointers", () => {
    const profile = resolveRenderProfile({
      isSoftwareGl: false,
      isCoarsePointer: true,
      viewportWidth: 390,
      hardwareConcurrency: 6,
    });
    expect(profile.tier).toBe("mobile");
    expect(profile.maxDpr).toBe(1);
    expect(profile.usePostProcessing).toBe(false);
    expect(profile.useTransmission).toBe(false);
    expect(profile.particleScale).toBe(0.5);
  });

  it("selects desktop tier with bloom and transmission on capable viewports", () => {
    const profile = resolveRenderProfile({
      isSoftwareGl: false,
      isCoarsePointer: false,
      viewportWidth: 1440,
      hardwareConcurrency: 8,
    });
    expect(profile.tier).toBe("desktop");
    expect(profile.maxDpr).toBe(1.5);
    expect(profile.usePostProcessing).toBe(true);
    expect(profile.useTransmission).toBe(true);
    expect(profile.particleScale).toBe(1);
  });

  it("selects software tier when software WebGL is detected", () => {
    const profile = resolveRenderProfile({
      isSoftwareGl: true,
      isCoarsePointer: false,
      viewportWidth: 1440,
      hardwareConcurrency: 8,
    });
    expect(profile.tier).toBe("software");
    expect(profile.usePostProcessing).toBe(false);
    expect(profile.useTransmission).toBe(false);
  });
});

