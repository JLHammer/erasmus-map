import { describe, expect, it } from "vitest";

import { easeInOutCubic, easeInOutSine, easeOutCubic } from "./easing";

describe("easeInOutCubic", () => {
  it("starts at 0, ends at 1 and is halfway at the middle", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });
});

describe("easeOutCubic", () => {
  it("starts at 0, ends at 1 and is well past halfway at the middle", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
    expect(easeOutCubic(1)).toBe(1);
  });
});

describe("easeInOutSine", () => {
  it("starts at 0, ends at 1 and is halfway at the middle", () => {
    expect(easeInOutSine(0)).toBe(0);
    expect(easeInOutSine(0.5)).toBeCloseTo(0.5);
    expect(easeInOutSine(1)).toBe(1);
  });
});
