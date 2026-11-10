import { describe, expect, it } from "vitest";

import {
  altitudeFromZoom,
  clampAltitude,
  flatMaxAltitude,
  GLOBE_ALTITUDE,
  pinchAltitude,
  unitsPerPixel,
  visibleHalfHeight,
  zoomFromAltitude,
} from "./zoom";

describe("unitsPerPixel", () => {
  it("spreads the visible height over the viewport", () => {
    expect(unitsPerPixel(2, 1080) * 1080).toBeCloseTo(2 * visibleHalfHeight(2));
  });

  it("halves when the altitude halves", () => {
    expect(unitsPerPixel(1, 1080)).toBeCloseTo(unitsPerPixel(2, 1080) / 2);
  });
});

describe("zoomFromAltitude", () => {
  it("round-trips with altitudeFromZoom", () => {
    const zoom = zoomFromAltitude(1.7, 1080);
    expect(altitudeFromZoom(zoom, 1080)).toBeCloseTo(1.7);
  });

  it("goes up one level when the altitude halves", () => {
    expect(zoomFromAltitude(1, 1080) - zoomFromAltitude(2, 1080)).toBeCloseTo(1);
  });

  it("gives a low, whole-world zoom for the default globe view", () => {
    const zoom = zoomFromAltitude(GLOBE_ALTITUDE.default, 1080);
    expect(zoom).toBeGreaterThan(1);
    expect(zoom).toBeLessThan(5);
  });
});

describe("flatMaxAltitude", () => {
  it.each([16 / 9, 9 / 16])("keeps the map covering the screen at aspect %d", (aspect) => {
    const h = visibleHalfHeight(flatMaxAltitude(aspect));
    expect(h).toBeLessThanOrEqual(Math.PI / 2 + 1e-9);
    expect(h * aspect).toBeLessThanOrEqual(Math.PI + 1e-9);
  });
});

describe("clampAltitude", () => {
  it("uses the globe limits at morph 0", () => {
    expect(clampAltitude(100, 0, 16 / 9)).toBe(GLOBE_ALTITUDE.max);
    expect(clampAltitude(0, 0, 16 / 9)).toBe(GLOBE_ALTITUDE.min);
  });
});

describe("pinchAltitude", () => {
  it("halves the altitude when the fingers spread to double", () => {
    expect(pinchAltitude(2, 100, 200)).toBe(1);
  });
  it("ignores a zero spread", () => {
    expect(pinchAltitude(2, 0, 200)).toBe(2);
  });
});
