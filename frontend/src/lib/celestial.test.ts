import { describe, expect, it } from "vitest";

import { DISC_RADIUS_DEG, moonVisibility } from "./celestial";

describe("moonVisibility", () => {
  it("hides the new moon before its disc can touch the sun's", () => {
    expect(moonVisibility(0)).toBe(0);
    expect(moonVisibility(2 * DISC_RADIUS_DEG)).toBe(0);
  });

  it("shows the crescent and everything after it", () => {
    expect(moonVisibility(20)).toBe(1);
    expect(moonVisibility(180)).toBe(1);
  });
});
