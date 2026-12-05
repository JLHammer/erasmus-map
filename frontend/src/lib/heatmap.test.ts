import { describe, expect, it } from "vitest";

import { AXIAL_TILT_DEG } from "./geo";
import {
  bandAt,
  bandPosition,
  HEAT_BANDS,
  HEAT_BLEND_DEG,
  HEAT_OPACITY,
  HEAT_ZONE_SHIFTS_DEG,
  HEAT_ZONES,
  NIGHT_HEAT,
} from "./heatmap";

const tilt = AXIAL_TILT_DEG;

describe("the climate zones", () => {
  it("run from the equator to the pole without gaps", () => {
    expect(HEAT_BANDS[0]?.from).toBe(0);
    expect(HEAT_BANDS.at(-1)?.to).toBe(90);
    HEAT_BANDS.forEach((band, i) => {
      expect(band.to).toBeGreaterThan(band.from);
      if (i > 0) expect(band.from).toBe(HEAT_BANDS[i - 1]?.to);
    });
  });

  it("meet at the tropics and the polar circles", () => {
    expect(HEAT_BANDS.map((b) => b.from).slice(1)).toEqual([tilt, 90 - tilt]);
  });

  it("blend narrowly, so the borders show", () => {
    const narrowest = Math.min(...HEAT_BANDS.map((b) => b.to - b.from));
    expect(HEAT_BLEND_DEG).toBeGreaterThan(0);
    expect(HEAT_BLEND_DEG * 2).toBeLessThan(narrowest / 3);
  });

  it("leave the map showing through", () => {
    expect(HEAT_OPACITY).toBeGreaterThan(0);
    expect(HEAT_OPACITY).toBeLessThan(1);
    expect(NIGHT_HEAT).toBeGreaterThanOrEqual(0);
    expect(NIGHT_HEAT).toBeLessThanOrEqual(1);
  });

  it("find the band a latitude is in", () => {
    expect(bandAt(0)).toBe(HEAT_BANDS[0]);
    expect(bandAt(45)).toBe(HEAT_BANDS[1]);
    expect(bandAt(80)).toBe(HEAT_BANDS[2]);
    expect(bandAt(90)).toBe(HEAT_BANDS[2]);
  });
});

describe("the seasons", () => {
  it("are even at the equinox: warm at the equator, cold at the pole", () => {
    expect(bandPosition(0, 0)).toBe(0);
    expect(bandPosition(89.9, 0)).toBeCloseTo(1, 2);
    expect(bandPosition(45, 0)).toBeCloseTo(bandPosition(-45, 0), 10);
  });

  it("put the hottest red under the sun", () => {
    expect(bandPosition(tilt, tilt)).toBe(0);
    expect(bandPosition(0, tilt)).toBeGreaterThan(0);
  });

  it("warm the summer hemisphere and cool the winter one", () => {
    // June: the sun over the Tropic of Cancer.
    expect(bandPosition(50, tilt)).toBeLessThan(bandPosition(50, 0));
    expect(bandPosition(-50, tilt)).toBeGreaterThan(bandPosition(-50, 0));
    // December: the other way round.
    expect(bandPosition(-50, -tilt)).toBeLessThan(bandPosition(-50, 0));
  });
});

describe("the zone names", () => {
  it("sit in the middle of their band, north to south", () => {
    const lats = HEAT_ZONES.map((z) => z.lat);
    expect([...lats].sort((a, b) => b - a)).toEqual(lats);
    expect(new Set(HEAT_ZONES.map((z) => z.key)).size).toBe(HEAT_ZONES.length);
    for (const zone of HEAT_ZONES) {
      const band = Math.abs(zone.lat);
      if (zone.name === "tropics") expect(band).toBeLessThan(tilt);
      if (zone.name === "temperate") expect(band).toBeCloseTo(45, 0);
      if (zone.name === "arctic" || zone.name === "antarctic") {
        expect(band).toBeCloseTo((90 - tilt + 90) / 2, 5);
        expect(Math.sign(zone.lat)).toBe(zone.name === "arctic" ? 1 : -1);
      }
    }
  });

  it("are tried in the middle of the view first, then either side", () => {
    expect(HEAT_ZONE_SHIFTS_DEG[0]).toBe(0);
    expect(new Set(HEAT_ZONE_SHIFTS_DEG).size).toBe(HEAT_ZONE_SHIFTS_DEG.length);
  });
});
