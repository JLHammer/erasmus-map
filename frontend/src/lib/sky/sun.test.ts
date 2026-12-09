import { describe, expect, it } from "vitest";

import { atmosphereFade } from "../map/atmosphere";
import { latLngToDirection, PLAIN_FRAME, toFrame } from "../map/geo";
import { subsolarPoint, sunDirection, sunDirectionInFrame } from "./sun";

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

describe("sunDirectionInFrame", () => {
  const date = new Date(Date.UTC(2024, 5, 20, 18));

  it("is the plain sun direction in the plain frame", () => {
    const inFrame = sunDirectionInFrame(date, PLAIN_FRAME);
    expect(inFrame.distanceTo(sunDirection(date))).toBeCloseTo(0, 6);
  });

  it("turns with the frame like any other point", () => {
    const frame = { centralMeridian: 40, originLat: 30 };
    const sun = subsolarPoint(date);
    const at = toFrame(sun.lat, sun.lng, frame);
    const expected = latLngToDirection(at.lat, at.lng);
    expect(sunDirectionInFrame(date, frame).distanceTo(expected)).toBeCloseTo(0, 6);
    expect(sunDirectionInFrame(date, frame).distanceTo(sunDirection(date))).toBeGreaterThan(0.1);
  });
});

describe("atmosphereFade", () => {
  it("is fully on for the globe and gone well before the map is flat", () => {
    expect(atmosphereFade(0)).toBe(1);
    expect(atmosphereFade(0.5)).toBe(0);
    expect(atmosphereFade(1)).toBe(0);
  });

  it("fades smoothly in between", () => {
    const mid = atmosphereFade(0.07);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});
