import { describe, expect, it } from "vitest";

import {
  altitudeFromZoom,
  atDefaultZoom,
  atZoomLimit,
  clampAltitude,
  defaultAltitude,
  flatMaxAltitude,
  GLOBE_ALTITUDE,
  pinchAltitude,
  steppedAltitude,
  trackpadPinchAltitude,
  unitsPerPixel,
  visibleHalfHeight,
  ZOOM_STEP,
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
  it.each([16 / 9, 9 / 16, 21 / 9])(
    "fits the map's full width on screen at aspect %d",
    (aspect) => {
      const h = visibleHalfHeight(flatMaxAltitude(aspect));
      expect(h * aspect).toBeCloseTo(Math.PI);
    },
  );

  it("shows the whole map on a 16:9 screen, and trims the poles on a wider one", () => {
    expect(visibleHalfHeight(flatMaxAltitude(16 / 9))).toBeGreaterThan(Math.PI / 2);
    expect(visibleHalfHeight(flatMaxAltitude(21 / 9))).toBeLessThan(Math.PI / 2);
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

describe("trackpadPinchAltitude", () => {
  it("zooms in when the fingers spread and out when they close", () => {
    expect(trackpadPinchAltitude(2, -5)).toBeLessThan(2);
    expect(trackpadPinchAltitude(2, 5)).toBeGreaterThan(2);
  });
  it("returns to the same altitude after equal steps in and out", () => {
    expect(trackpadPinchAltitude(trackpadPinchAltitude(2, -5), 5)).toBeCloseTo(2);
  });
  it("caps the jump from ctrl + a mouse-wheel notch", () => {
    expect(trackpadPinchAltitude(2, -120)).toBe(trackpadPinchAltitude(2, -25));
    expect(trackpadPinchAltitude(2, 120)).toBe(trackpadPinchAltitude(2, 25));
  });
});

describe("steppedAltitude", () => {
  const aspect = 16 / 9;
  it("halves the altitude to zoom in and doubles it to zoom out", () => {
    expect(steppedAltitude(2, "in", 0, aspect)).toBe(2 / ZOOM_STEP);
    expect(steppedAltitude(2, "out", 0, aspect)).toBe(2 * ZOOM_STEP);
  });
  it("stops at the limits", () => {
    expect(steppedAltitude(GLOBE_ALTITUDE.min * 1.2, "in", 0, aspect)).toBe(GLOBE_ALTITUDE.min);
    expect(steppedAltitude(GLOBE_ALTITUDE.max / 1.2, "out", 0, aspect)).toBe(GLOBE_ALTITUDE.max);
    expect(steppedAltitude(100, "out", 1, aspect)).toBe(flatMaxAltitude(aspect));
  });
});

describe("atZoomLimit", () => {
  const aspect = 16 / 9;
  it("is true only for the button whose limit the camera is at", () => {
    expect(atZoomLimit(GLOBE_ALTITUDE.min, "in", 0, aspect)).toBe(true);
    expect(atZoomLimit(GLOBE_ALTITUDE.min, "out", 0, aspect)).toBe(false);
    expect(atZoomLimit(GLOBE_ALTITUDE.max, "out", 0, aspect)).toBe(true);
    expect(atZoomLimit(GLOBE_ALTITUDE.default, "in", 0, aspect)).toBe(false);
    expect(atZoomLimit(GLOBE_ALTITUDE.default, "out", 0, aspect)).toBe(false);
  });
  it("allows for rounding just short of the limit", () => {
    expect(atZoomLimit(GLOBE_ALTITUDE.min * 1.0001, "in", 0, aspect)).toBe(true);
  });
});

describe("defaultAltitude", () => {
  it("is the globe's default zoom, on the flat map too while it fits", () => {
    expect(defaultAltitude(0, 16 / 9)).toBe(GLOBE_ALTITUDE.default);
    expect(defaultAltitude(1, 16 / 9)).toBe(GLOBE_ALTITUDE.default);
  });

  it("stays inside a flat map that can't zoom out that far", () => {
    expect(defaultAltitude(1, 8)).toBe(flatMaxAltitude(8));
  });
});

describe("atDefaultZoom", () => {
  it("is true at the default zoom, give or take rounding", () => {
    expect(atDefaultZoom(GLOBE_ALTITUDE.default, 0, 16 / 9)).toBe(true);
    expect(atDefaultZoom(GLOBE_ALTITUDE.default * 1.0001, 0, 16 / 9)).toBe(true);
  });

  it("is false zoomed in or out", () => {
    expect(atDefaultZoom(GLOBE_ALTITUDE.default / 2, 0, 16 / 9)).toBe(false);
    expect(atDefaultZoom(GLOBE_ALTITUDE.max, 0, 16 / 9)).toBe(false);
  });
});
