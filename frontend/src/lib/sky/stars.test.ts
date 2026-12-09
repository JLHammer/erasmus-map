import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { latLngToDirection, PLAIN_FRAME } from "../map/geo";
import {
  buildStars,
  skyDirectionInFrame,
  skyRotation,
  starBrightness,
  starColor,
  starSize,
} from "./stars";
import { siderealTime, subsolarPoint, sunDirection } from "./sun";

const date = new Date(Date.UTC(2026, 2, 20, 23));

describe("skyDirectionInFrame", () => {
  it("puts the star on the meridian above longitude 0 over longitude 0", () => {
    const ra = siderealTime(date) % 360;
    const at = skyDirectionInFrame(ra, 0, date, PLAIN_FRAME);
    expect(at.distanceTo(new Vector3(0, 0, 1))).toBeCloseTo(0, 6);
  });

  it("keeps the celestial pole above the north pole", () => {
    const at = skyDirectionInFrame(123, 90, date, PLAIN_FRAME);
    expect(at.distanceTo(new Vector3(0, 1, 0))).toBeCloseTo(0, 6);
  });
});

describe("skyRotation", () => {
  const frames = [PLAIN_FRAME, { centralMeridian: 40, originLat: 30 }];

  it.each(frames)("turns every star like skyDirectionInFrame (frame %o)", (frame) => {
    const rotation = skyRotation(date, frame);
    for (const [ra, dec] of [
      [101.29, -16.72],
      [279.23, 38.78],
      [10, 80],
      [200, -60],
    ] as const) {
      const turned = latLngToDirection(dec, ra).applyMatrix3(rotation);
      expect(turned.distanceTo(skyDirectionInFrame(ra, dec, date, frame))).toBeCloseTo(0, 5);
    }
  });

  it("uses the same Earth rotation as the sun", () => {
    // The sun's sky position, recovered from the subsolar point, lands where the sun is.
    const sun = subsolarPoint(date);
    const ra = sun.lng + siderealTime(date);
    const at = skyDirectionInFrame(ra, sun.lat, date, PLAIN_FRAME);
    expect(at.distanceTo(sunDirection(date))).toBeCloseTo(0, 6);
  });
});

describe("star look", () => {
  it("makes brighter stars (lower magnitude) brighter and bigger", () => {
    expect(starBrightness(-1.46)).toBeGreaterThan(starBrightness(2));
    expect(starBrightness(2)).toBeGreaterThan(starBrightness(5.5));
    expect(starSize(-1.46)).toBeGreaterThan(starSize(5.5));
  });

  it("keeps the faintest stars visible and the brightest at full strength", () => {
    expect(starBrightness(5.5)).toBeGreaterThan(0);
    expect(starBrightness(-1.5)).toBeCloseTo(1);
  });

  it("tints hot stars blue and cool stars warm, only slightly", () => {
    const hot = starColor(-0.3);
    const cool = starColor(1.6);
    expect(hot.b).toBeGreaterThan(hot.r);
    expect(cool.r).toBeGreaterThan(cool.b);
    expect(Math.min(hot.r, hot.g, cool.g, cool.b)).toBeGreaterThan(0.5);
  });
});

describe("buildStars", () => {
  it("turns the flat list into GPU arrays", () => {
    const stars = buildStars([101.29, -16.72, -1.46, 0, 279.23, 38.78, 0.03, 0]);
    expect(stars.count).toBe(2);
    expect(stars.directions).toHaveLength(6);
    expect(stars.sizes[0]).toBeGreaterThan(stars.sizes[1]!);
  });
});
