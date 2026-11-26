import { describe, expect, it } from "vitest";

import { FADE_IN_SECONDS, FADE_OUT_SECONDS, fadeToward, stepFade } from "./fade";

describe("fadeToward", () => {
  it("moves towards the target without overshooting it", () => {
    expect(fadeToward(0, 1, 0.1, 0.25)).toBeCloseTo(0.4);
    expect(fadeToward(0, 1, 10, 0.25)).toBe(1);
    expect(fadeToward(1, 0, 10, 0.25)).toBe(0);
    expect(fadeToward(0.5, 0, 0.05, 0.25)).toBeCloseTo(0.3);
  });
});

describe("stepFade", () => {
  it("fades in and out over its durations", () => {
    expect(stepFade(0, true, FADE_IN_SECONDS / 4, false)).toBeCloseTo(0.25);
    expect(stepFade(1, false, FADE_OUT_SECONDS / 4, false)).toBeCloseTo(0.75);
  });

  it("stays at the ends", () => {
    expect(stepFade(1, true, 0.016, false)).toBe(1);
    expect(stepFade(0, false, 0.016, false)).toBe(0);
  });

  it("turns back from where it got to", () => {
    const partway = stepFade(1, false, FADE_OUT_SECONDS / 5, false);
    expect(partway).toBeCloseTo(0.8);
    expect(stepFade(partway, true, FADE_IN_SECONDS / 10, false)).toBeCloseTo(0.9);
  });

  it("doesn't skip the fade on a slow frame", () => {
    expect(stepFade(0, true, 2, false)).toBeLessThan(1);
    expect(stepFade(1, false, 2, false)).toBeGreaterThan(0);
  });

  it("goes straight to the end when instant", () => {
    expect(stepFade(0, true, 0.001, true)).toBe(1);
    expect(stepFade(1, false, 0.001, true)).toBe(0);
  });
});
