import { describe, expect, it } from "vitest";

import type { SpinState } from "../types/map";
import { STILL } from "./controls";
import {
  IDLE_SPIN_DEG_PER_SECOND,
  IDLE_SPIN_DELAY_MS,
  idleSpinSpeed,
  maySpin,
  spinCenter,
  spinLatitude,
  spinStartsAt,
} from "./idleSpin";

const resting: SpinState = {
  view: "globe",
  morphProgress: 0,
  isTouching: false,
  closingTouch: false,
  expandedLocationIds: [],
  returnTo: null,
  flickVelocity: STILL,
};

describe("spinStartsAt", () => {
  it("starts once the screen has been left alone long enough", () => {
    expect(spinStartsAt(1000, null)).toBe(1000 + IDLE_SPIN_DELAY_MS);
  });

  it("starts straight away when switched on", () => {
    expect(spinStartsAt(1000, 1200)).toBe(1200);
    // The tap that switched it on can share its time.
    expect(spinStartsAt(1200, 1200)).toBe(1200);
  });

  it("waits again after a touch that follows switching it on", () => {
    expect(spinStartsAt(5000, 1200)).toBe(5000 + IDLE_SPIN_DELAY_MS);
  });
});

describe("idleSpinSpeed", () => {
  it("stands still until it starts", () => {
    expect(idleSpinSpeed(-IDLE_SPIN_DELAY_MS)).toBe(0);
    expect(idleSpinSpeed(-1)).toBe(0);
  });

  it("turns at full speed from the start", () => {
    expect(idleSpinSpeed(0)).toBe(IDLE_SPIN_DEG_PER_SECOND);
    expect(idleSpinSpeed(10 * 60_000)).toBe(IDLE_SPIN_DEG_PER_SECOND);
  });
});

describe("maySpin", () => {
  it("spins a globe at rest", () => {
    expect(maySpin(resting)).toBe(true);
  });

  it("waits while anything is going on", () => {
    expect(maySpin({ ...resting, view: "flat" })).toBe(false);
    expect(maySpin({ ...resting, morphProgress: 0.01 })).toBe(false);
    expect(maySpin({ ...resting, isTouching: true })).toBe(false);
    // Unless that finger only folded the docks away.
    expect(maySpin({ ...resting, isTouching: true, closingTouch: true })).toBe(true);
    expect(maySpin({ ...resting, expandedLocationIds: ["a"] })).toBe(false);
    expect(maySpin({ ...resting, returnTo: { center: { lat: 0, lng: 0 }, altitude: 2 } })).toBe(
      false,
    );
    expect(maySpin({ ...resting, flickVelocity: { x: 1, y: 0 } })).toBe(false);
  });
});

describe("spinCenter", () => {
  it("turns west to east like the Earth: the centre moves west", () => {
    expect(spinCenter({ lat: 57, lng: 10 }, 3, 1, 57, 60)).toEqual({ lat: 57, lng: 7 });
  });

  it("eases the latitude over, gently at first, and gets there within about 10 s", () => {
    const dt = 1 / 60;
    let center = { lat: 57, lng: 10 };
    const speeds: number[] = [];
    for (let t = 0; t < 12; t += dt) {
      const next = spinCenter(center, 3, dt, 20, t);
      speeds.push((center.lat - next.lat) / dt);
      center = next;
    }
    expect(speeds[0]).toBe(0);
    expect(Math.min(...speeds)).toBeGreaterThanOrEqual(0); // never back
    expect(Math.abs(center.lat - 20)).toBeLessThan(1.5);
  });

  it("wraps round the antimeridian", () => {
    expect(spinCenter({ lat: 0, lng: -179 }, 3, 1, 0, 0).lng).toBeCloseTo(178);
  });
});

describe("spinLatitude", () => {
  it("follows the season, so the sun passes just above the globe", () => {
    expect(spinLatitude(new Date("2026-12-21T12:00:00Z"))).toBeCloseTo(43.4, 0);
    expect(spinLatitude(new Date("2027-03-20T20:00:00Z"))).toBeCloseTo(20, 0);
    expect(spinLatitude(new Date("2027-06-21T12:00:00Z"))).toBeCloseTo(-3.4, 0);
  });
});
