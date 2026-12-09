import { describe, expect, it } from "vitest";

import { FLAT_MIN_ALTITUDE, GLOBE_ALTITUDE } from "../camera/zoom";
import { CLOUD_ZOOM_FADE, cloudStrength, cloudZoomFade, FLAT_CLOUDS } from "./clouds";

describe("cloudZoomFade", () => {
  it("shows the clouds whole at the default zoom and further out", () => {
    expect(cloudZoomFade(GLOBE_ALTITUDE.default)).toBe(1);
    expect(cloudZoomFade(GLOBE_ALTITUDE.max)).toBe(1);
    expect(cloudZoomFade(CLOUD_ZOOM_FADE.start)).toBe(1);
  });

  it("hides them at the closest zooms", () => {
    expect(cloudZoomFade(GLOBE_ALTITUDE.min)).toBe(0);
    expect(cloudZoomFade(FLAT_MIN_ALTITUDE)).toBe(0);
    expect(cloudZoomFade(CLOUD_ZOOM_FADE.end)).toBe(0);
  });

  it("fades them steadily in between", () => {
    const steps = 10;
    const { start, end } = CLOUD_ZOOM_FADE;
    let previous = 0;
    for (let i = 1; i <= steps; i++) {
      const fade = cloudZoomFade(end + ((start - end) * i) / steps);
      expect(fade).toBeGreaterThan(previous);
      previous = fade;
    }
  });
});

describe("cloudStrength", () => {
  it("is whole on the globe and lighter on the flat map", () => {
    expect(cloudStrength(0, GLOBE_ALTITUDE.default)).toBe(1);
    expect(cloudStrength(1, GLOBE_ALTITUDE.default)).toBeCloseTo(FLAT_CLOUDS);
    expect(cloudStrength(0.5, GLOBE_ALTITUDE.default)).toBeCloseTo((1 + FLAT_CLOUDS) / 2);
  });

  it("is gone close up in either view", () => {
    expect(cloudStrength(0, GLOBE_ALTITUDE.min)).toBe(0);
    expect(cloudStrength(1, FLAT_MIN_ALTITUDE)).toBe(0);
  });
});
