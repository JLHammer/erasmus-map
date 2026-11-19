import { describe, expect, it } from "vitest";

import { subsolarPoint, sunDirection } from "./sun";

describe("subsolarPoint", () => {
  it("is over the equator at the March equinox", () => {
    // 2024-03-20 03:06 UTC
    expect(subsolarPoint(new Date(Date.UTC(2024, 2, 20, 3, 6))).lat).toBeCloseTo(0, 0);
  });

  it("is over the Tropic of Cancer at the June solstice", () => {
    // 2024-06-20 20:51 UTC
    expect(subsolarPoint(new Date(Date.UTC(2024, 5, 20, 20, 51))).lat).toBeCloseTo(23.44, 1);
  });

  it("is near Greenwich at noon UTC (within the equation of time)", () => {
    const { lng } = subsolarPoint(new Date(Date.UTC(2024, 3, 15, 12)));
    expect(Math.abs(lng)).toBeLessThan(5);
  });

  it("moves west 15° per hour", () => {
    const a = subsolarPoint(new Date(Date.UTC(2024, 3, 15, 12)));
    const b = subsolarPoint(new Date(Date.UTC(2024, 3, 15, 13)));
    expect(a.lng - b.lng).toBeCloseTo(15, 0);
  });
});

describe("sunDirection", () => {
  it("is a unit vector", () => {
    expect(sunDirection(new Date()).length()).toBeCloseTo(1);
  });
});
