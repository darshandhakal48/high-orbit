import { describe, expect, it } from "vitest";

import {
  resolveRenderProfile,
  shouldRecommendLowQuality,
} from "./render-profile";

describe("resolveRenderProfile", () => {
  it("defaults to High Quality with bloom, transmission, and full shader/particle density", () => {
    const profile = resolveRenderProfile();
    expect(profile.tier).toBe("high");
    expect(profile.maxDpr).toBe(1.5);
    expect(profile.usePostProcessing).toBe(true);
    expect(profile.useTransmission).toBe(true);
    expect(profile.particleScale).toBe(1);
    expect(profile.starCount).toBe(4200);
  });

  it("selects Low Quality with DPR 1 and no transmission/post-processing when toggled", () => {
    const profile = resolveRenderProfile({ qualityMode: "low" });
    expect(profile.tier).toBe("low");
    expect(profile.maxDpr).toBe(1);
    expect(profile.usePostProcessing).toBe(false);
    expect(profile.useTransmission).toBe(false);
    expect(profile.particleScale).toBe(0.5);
  });

  it("selects software tier when software WebGL is detected", () => {
    const profile = resolveRenderProfile({
      qualityMode: "high",
      isSoftwareGl: true,
    });
    expect(profile.tier).toBe("software");
    expect(profile.usePostProcessing).toBe(false);
    expect(profile.useTransmission).toBe(false);
  });

  it("recommends Low Quality on mobile/coarse-pointer or narrow viewports", () => {
    expect(
      shouldRecommendLowQuality({
        isCoarsePointer: true,
        viewportWidth: 390,
        hardwareConcurrency: 6,
      }),
    ).toBe(true);
    expect(
      shouldRecommendLowQuality({
        isCoarsePointer: false,
        viewportWidth: 1440,
        hardwareConcurrency: 8,
      }),
    ).toBe(false);
  });
});
