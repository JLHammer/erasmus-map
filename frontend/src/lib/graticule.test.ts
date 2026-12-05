import { describe, expect, it } from "vitest";

import { AXIAL_TILT_DEG } from "./geo";
import { graticuleLines, specialLines, zoneBorderLines, type GeoLineCollection } from "./graticule";

const lines = (c: GeoLineCollection) => c.features.map((f) => f.geometry.coordinates);
/** The latitude of each line of latitude: the ones whose points all share it. */
const lats = (c: GeoLineCollection) =>
  lines(c)
    .filter((line) => line[0]![1] === line[1]![1])
    .map((line) => line[0]![1]!);
/** The longitude of each line of longitude. */
const lngs = (c: GeoLineCollection) =>
  lines(c)
    .filter((line) => line[0]![0] === line[1]![0])
    .map((line) => line[0]![0]!);

describe("graticuleLines", () => {
  it("has lines of latitude between the poles, leaving the poles out", () => {
    expect(lats(graticuleLines(30))).toEqual([-60, -30, 0, 30, 60]);
  });

  it("has lines of longitude all the way round, with 180° only once (as -180°)", () => {
    expect(lngs(graticuleLines(90))).toEqual([-180, -90, 0, 90]);
    expect(lngs(graticuleLines(15))).toHaveLength(24);
  });

  it("runs lines of latitude all the way round, in steps short enough to go the right way", () => {
    const line = lines(graticuleLines(30))[0]!;
    expect(line[0]![0]).toBe(-180);
    expect(line.at(-1)![0]).toBe(180);
    for (let i = 1; i < line.length; i++) expect(line[i]![0]! - line[i - 1]![0]!).toBeLessThan(180);
  });

  it("runs lines of longitude from pole to pole", () => {
    expect(lines(graticuleLines(30)).at(-1)).toEqual([
      [150, -90],
      [150, 90],
    ]);
  });

  it("leaves out the equator and prime meridian when asked", () => {
    const c = graticuleLines(30, { skipZero: true });
    expect(lats(c)).toEqual([-60, -30, 30, 60]);
    expect(lngs(c)).not.toContain(0);
  });

  it("refuses a step that would never end", () => {
    expect(() => graticuleLines(0)).toThrow();
    expect(() => graticuleLines(-10)).toThrow();
  });
});

describe("specialLines", () => {
  it("has the equator, the tropics, the polar circles and the prime meridian", () => {
    const c = specialLines();
    expect(lats(c).sort((a, b) => a - b)).toEqual([
      -(90 - AXIAL_TILT_DEG),
      -AXIAL_TILT_DEG,
      0,
      AXIAL_TILT_DEG,
      90 - AXIAL_TILT_DEG,
    ]);
    expect(lngs(c)).toEqual([0]);
  });
});

describe("zoneBorderLines", () => {
  it("has the tropics and the polar circles, and nothing else", () => {
    const c = zoneBorderLines();
    expect(lats(c).sort((a, b) => a - b)).toEqual([
      -(90 - AXIAL_TILT_DEG),
      -AXIAL_TILT_DEG,
      AXIAL_TILT_DEG,
      90 - AXIAL_TILT_DEG,
    ]);
    expect(lngs(c)).toEqual([]);
  });
});
