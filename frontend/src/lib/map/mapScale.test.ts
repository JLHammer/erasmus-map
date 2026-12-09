import { describe, expect, it } from "vitest";

import { GLOBE_ALTITUDE } from "../camera/zoom";
import { kmPerPixel, latAtScreenY, roundScale, scaleBarLength } from "./mapScale";

describe("kmPerPixel", () => {
  it("measures the globe at the default zoom on a 1080p screen", () => {
    // 2 × 2 × tan(22.5°) / 1080 units per pixel, × 6371 km per unit.
    expect(kmPerPixel(GLOBE_ALTITUDE.default, 1080, 57, 0)).toBeCloseTo(9.77, 2);
  });

  it("doesn't change with latitude on the globe", () => {
    expect(kmPerPixel(2, 1080, 0, 0)).toBeCloseTo(kmPerPixel(2, 1080, 70, 0), 10);
  });

  it("halves at 60° on the flat map, where longitude is stretched, and blends during the morph", () => {
    const globe = kmPerPixel(2, 1080, 60, 0);
    expect(kmPerPixel(2, 1080, 60, 1)).toBeCloseTo(globe / 2, 10);
    expect(kmPerPixel(2, 1080, 60, 0.5)).toBeCloseTo(globe * 0.75, 10);
    expect(kmPerPixel(2, 1080, -60, 1)).toBeCloseTo(globe / 2, 10);
    expect(kmPerPixel(2, 1080, 0, 1)).toBeCloseTo(globe, 10);
  });

  it("matches a real distance on the flat map: 14° of longitude at 56° N is about 870 km", () => {
    // 14° of the flat map's width, in pixels, at altitude 0.5 on a 720 px tall screen.
    const unitsPerPx = (2 * 0.5 * Math.tan(Math.PI / 8)) / 720;
    const px = (14 * Math.PI) / 180 / unitsPerPx;
    expect(px * kmPerPixel(0.5, 720, 56, 1)).toBeCloseTo(870, -1);
  });

  it("keeps a finite scale at the poles", () => {
    expect(kmPerPixel(2, 1080, 90, 1)).toBeCloseTo(kmPerPixel(2, 1080, 85, 1), 10);
  });

  it("halves when zooming in twice as close", () => {
    expect(kmPerPixel(1, 1080, 0, 0)).toBeCloseTo(kmPerPixel(2, 1080, 0, 0) / 2, 10);
  });
});

describe("upright, and where it lies", () => {
  it("measures north–south the same at every latitude on the flat map", () => {
    const equator = kmPerPixel(0.5, 720, 0, 1, true);
    expect(kmPerPixel(0.5, 720, 60, 1, true)).toBeCloseTo(equator, 10);
    expect(kmPerPixel(0.5, 720, 60, 0, true)).toBeCloseTo(equator, 10);
  });

  it("finds the flat map's latitude at a height on screen", () => {
    expect(latAtScreenY(50, 0.5, 720, 360)).toBeCloseTo(50, 10);
    // Half the screen up is half the visible height: altitude × tan(22.5°) units north.
    const halfUp = (0.5 * Math.tan(Math.PI / 8) * 180) / Math.PI;
    expect(latAtScreenY(50, 0.5, 720, 0)).toBeCloseTo(50 + halfUp, 10);
    expect(latAtScreenY(50, 0.5, 720, 720)).toBeCloseTo(50 - halfUp, 10);
  });
});

describe("scaleBarLength", () => {
  it("picks the longest 1, 2 or 5 × 10ⁿ km that fits", () => {
    expect(scaleBarLength(10, 160).km).toBe(1000);
    expect(scaleBarLength(3, 160).km).toBe(200);
    expect(scaleBarLength(4, 160).km).toBe(500);
    expect(scaleBarLength(0.7, 160).km).toBe(100);
  });

  it("draws it as wide as its length in pixels, never wider than allowed", () => {
    const { km, widthPx } = scaleBarLength(3, 160);
    expect(widthPx).toBeCloseTo(km / 3, 10);
    for (const kmPerPx of [0.5, 1.3, 7, 19.9, 42]) {
      const bar = scaleBarLength(kmPerPx, 160);
      expect(bar.widthPx).toBeLessThanOrEqual(160);
      // The next round length up wouldn't have fitted, so it's at least 2/5 of the room.
      expect(bar.widthPx).toBeGreaterThanOrEqual(160 * 0.4);
    }
  });
});

describe("roundScale", () => {
  it("keeps 3 significant digits", () => {
    expect(roundScale(9.76543)).toBe(9.77);
    expect(roundScale(0.123456)).toBe(0.123);
  });
});
