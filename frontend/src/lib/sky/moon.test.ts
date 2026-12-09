import { MathUtils, type Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { latLngToDirection, PLAIN_FRAME } from "../map/geo";
import { moonDirectionInFrame, moonNorthInFrame, sublunarPoint } from "./moon";
import { sunDirectionInFrame } from "./sun";

const degreesApart = (a: Vector3, b: Vector3) => a.angleTo(b) * MathUtils.RAD2DEG;

// From the Astronomy Engine library (accurate to about an arcminute).
const REFERENCE = [
  { time: "2026-11-25T12:00:00Z", lat: 27.3, lng: -170.63 },
  { time: "2027-03-05T06:00:00Z", lat: -18.96, lng: 59.11 },
  { time: "2027-08-02T10:00:00Z", lat: 17.92, lng: 31.57 },
  { time: "2028-12-31T17:00:00Z", lat: 23.31, lng: 105.97 },
  { time: "2030-05-20T22:00:00Z", lat: -19.46, lng: 80.57 },
];

describe("sublunarPoint", () => {
  it.each(REFERENCE)("is within 0.4° of the real one at $time", ({ time, lat, lng }) => {
    const moon = sublunarPoint(new Date(time));
    const off = degreesApart(latLngToDirection(moon.lat, moon.lng), latLngToDirection(lat, lng));
    expect(off).toBeLessThan(0.4);
  });
});

describe("moonDirectionInFrame", () => {
  const fromSun = (time: string, frame = PLAIN_FRAME) => {
    const date = new Date(time);
    return degreesApart(moonDirectionInFrame(date, frame), sunDirectionInFrame(date, frame));
  };

  it("is at the sun in a solar eclipse and opposite it in a lunar one", () => {
    expect(fromSun("2027-08-02T10:07:00Z")).toBeLessThan(0.7);
    expect(fromSun("2028-12-31T16:52:00Z")).toBeGreaterThan(179);
  });

  it("turns with the frame like the sun does", () => {
    const time = "2027-03-05T06:00:00Z";
    const turned = fromSun(time, { centralMeridian: 40, originLat: 30 });
    expect(turned).toBeCloseTo(fromSun(time), 4);
  });
});

describe("moonNorthInFrame", () => {
  it.each(["2026-03-20T12:00:00Z", "2026-06-21T12:00:00Z", "2026-11-25T12:00:00Z"])(
    "is square to the sun's path at %s",
    (time) => {
      const date = new Date(time);
      const north = moonNorthInFrame(date, PLAIN_FRAME);
      expect(degreesApart(north, sunDirectionInFrame(date, PLAIN_FRAME))).toBeCloseTo(90, 1);
    },
  );
});
