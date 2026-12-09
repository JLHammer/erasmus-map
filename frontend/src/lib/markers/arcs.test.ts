import { describe, expect, it } from "vitest";

import { angularDistance, arcHeight, arcPoints, greatCircle } from "./arcs";

const aalborg = { lat: 57.05, lng: 9.92 };
const lisbon = { lat: 38.72, lng: -9.14 };

describe("greatCircle", () => {
  it("starts and ends at the endpoints", () => {
    const path = greatCircle(aalborg, lisbon, 32);
    expect(path).toHaveLength(33);
    expect(path[0]!.lat).toBeCloseTo(aalborg.lat);
    expect(path[0]!.lng).toBeCloseTo(aalborg.lng);
    expect(path[32]!.lat).toBeCloseTo(lisbon.lat);
    expect(path[32]!.lng).toBeCloseTo(lisbon.lng);
  });

  it("follows the equator between two equator points", () => {
    const mid = greatCircle({ lat: 0, lng: 0 }, { lat: 0, lng: 90 }, 2)[1]!;
    expect(mid.lat).toBeCloseTo(0);
    expect(mid.lng).toBeCloseTo(45);
  });

  it("never jumps 360° across the antimeridian", () => {
    const path = greatCircle({ lat: 0, lng: 170 }, { lat: 0, lng: -170 }, 8);
    for (let i = 1; i < path.length; i++) {
      expect(Math.abs(path[i]!.lng - path[i - 1]!.lng)).toBeLessThan(10);
    }
    expect(path[8]!.lng).toBeCloseTo(190);
  });
});

describe("arcPoints", () => {
  it("is grounded at both ends and highest in the middle", () => {
    const pts = arcPoints(aalborg, lisbon, 10);
    expect(pts[2]).toBeCloseTo(0);
    expect(pts[10 * 3 + 2]).toBeCloseTo(0);
    expect(pts[5 * 3 + 2]).toBeCloseTo(arcHeight(aalborg, lisbon));
  });

  it("rises higher for longer trips", () => {
    expect(arcHeight(aalborg, { lat: -33.9, lng: 18.4 })).toBeGreaterThan(
      arcHeight(aalborg, lisbon),
    );
  });
});

describe("angularDistance", () => {
  it("is a quarter turn from the equator to the pole", () => {
    expect(angularDistance({ lat: 0, lng: 0 }, { lat: 90, lng: 0 })).toBeCloseTo(Math.PI / 2);
  });
});
