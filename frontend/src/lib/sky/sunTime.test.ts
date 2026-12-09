import { describe, expect, it } from "vitest";

import { subsolarPoint } from "./sun";
import {
  formatSunHour,
  hourLines,
  noonLine,
  noonLongitude,
  SUN_TIME_OFFSETS,
  sunTimeHour,
} from "./sunTime";

const lngsOf = (c: ReturnType<typeof hourLines>) =>
  c.features.map((f) => f.geometry.coordinates[0]![0]);

describe("SUN_TIME_OFFSETS", () => {
  it("has one line every 15° all the way round, 180° only once", () => {
    expect(SUN_TIME_OFFSETS).toHaveLength(24);
    expect(SUN_TIME_OFFSETS[0]).toBe(-165);
    expect(SUN_TIME_OFFSETS.at(-1)).toBe(180);
    expect(SUN_TIME_OFFSETS).toContain(0);
  });
});

describe("sunTimeHour", () => {
  it("is noon on the line under the sun, and an hour later every 15° east", () => {
    expect(sunTimeHour(0)).toBe(12);
    expect(sunTimeHour(15)).toBe(13);
    expect(sunTimeHour(-15)).toBe(11);
  });

  it("wraps round midnight", () => {
    expect(sunTimeHour(180)).toBe(0);
    expect(sunTimeHour(-165)).toBe(1);
    expect(sunTimeHour(165)).toBe(23);
  });

  it("gives every hour once", () => {
    expect(new Set(SUN_TIME_OFFSETS.map(sunTimeHour)).size).toBe(24);
  });
});

describe("hourLines and noonLine", () => {
  it("draws the noon line apart from the other 23", () => {
    expect(lngsOf(hourLines())).toHaveLength(23);
    expect(lngsOf(hourLines())).not.toContain(0);
    expect(lngsOf(noonLine())).toEqual([0]);
  });

  it("runs every line from pole to pole", () => {
    for (const { geometry } of [...hourLines().features, ...noonLine().features]) {
      expect(geometry.coordinates.map(([, lat]) => lat)).toEqual([-90, 90]);
    }
  });
});

describe("noonLongitude", () => {
  it("is the longitude the sun is straight above", () => {
    const date = new Date("2026-06-21T12:00:00Z");
    expect(noonLongitude(date)).toBe(subsolarPoint(date).lng);
  });

  it("is near Greenwich at noon UTC, give or take the equation of time", () => {
    // Early November the sun runs about 16 minutes fast: by 12:00 UTC it has passed
    // Greenwich and is about 4° west of it.
    expect(noonLongitude(new Date("2026-11-03T12:00:00Z"))).toBeCloseTo(-4.1, 0);
    // Mid-February it's about 14 minutes slow: it hasn't reached Greenwich yet.
    expect(noonLongitude(new Date("2026-02-11T12:00:00Z"))).toBeCloseTo(3.6, 0);
  });
});

describe("formatSunHour", () => {
  it("writes the hour as the sky calendar writes a time", () => {
    expect(formatSunHour(13, "da-DK")).toBe("13.00");
    expect(formatSunHour(0, "en-GB")).toBe("00:00");
  });
});
