import { describe, expect, it } from "vitest";

import {
  clampCenter,
  clampSpot,
  degreesPerPixel,
  FLICK_TIME_CONSTANT_SECONDS,
  GLOBE_MAX_LAT,
  panCenter,
  releaseVelocity,
  stepFlick,
} from "./controls";
import { clampAltitude, flatMaxAltitude, GLOBE_ALTITUDE } from "./zoom";

describe("panCenter", () => {
  const H = 1000;

  it("moves the centre against the drag", () => {
    const step = degreesPerPixel(2, H);
    const next = panCenter({ lat: 0, lng: 0 }, 10, 10, 2, 1, H);
    expect(next.lng).toBeCloseTo(-10 * step);
    expect(next.lat).toBeCloseTo(10 * step);
  });

  it("moves slower when zoomed in", () => {
    const far = panCenter({ lat: 0, lng: 0 }, 100, 0, 2, 0, H);
    const near = panCenter({ lat: 0, lng: 0 }, 100, 0, 0.5, 0, H);
    expect(Math.abs(near.lng)).toBeCloseTo(Math.abs(far.lng) / 4);
  });

  it("stretches longitude on the globe at high latitudes, not on the flat map", () => {
    const globe = panCenter({ lat: 60, lng: 0 }, 100, 0, 1, 0, H);
    const flat = panCenter({ lat: 60, lng: 0 }, 100, 0, 1, 1, H);
    expect(globe.lng).toBeCloseTo(flat.lng * 2);
  });
});

describe("clampCenter", () => {
  it("wraps longitude and stops short of the pole on the globe", () => {
    expect(clampCenter({ lat: 89, lng: 190 }, 2, 0, 16 / 9)).toEqual({
      lat: GLOBE_MAX_LAT,
      lng: -170,
    });
  });

  it("keeps the flat map's edges off screen", () => {
    const c = clampCenter({ lat: 89, lng: 179 }, 1, 1, 16 / 9);
    expect(c.lat).toBeLessThan(89);
    expect(c.lng).toBeLessThan(179);
  });

  it("puts the flat map's edges 180° either side of the central meridian", () => {
    // Unfolded around Aalborg (10°E): 179°E is near the right edge, so it gets pulled back west.
    const nearEdge = clampCenter({ lat: 0, lng: 179 }, 1, 1, 16 / 9, 10);
    expect(nearEdge.lng).toBeLessThan(179);
    expect(nearEdge.lng).toBeGreaterThan(10);
    // ...and the old edge at ±180 is now in the middle of the map, so it's left alone.
    expect(clampCenter({ lat: 0, lng: -170 }, 1, 1, 16 / 9, 170).lng).toBeCloseTo(-170);
  });

  it("keeps the whole flat map centred when fully zoomed out", () => {
    const c = clampCenter({ lat: 40, lng: 100 }, flatMaxAltitude(16 / 9), 1, 16 / 9, 10);
    expect(c.lat).toBeCloseTo(0);
    expect(c.lng).toBeCloseTo(10);
  });
});

describe("clampSpot", () => {
  it("clamps the altitude first, then the centre for that altitude", () => {
    const spot = { center: { lat: 89, lng: 179 }, altitude: 99 };
    const altitude = clampAltitude(99, 1, 16 / 9);
    expect(clampSpot(spot, 1, 16 / 9)).toEqual({
      center: clampCenter(spot.center, altitude, 1, 16 / 9),
      altitude,
    });
  });

  it("leaves a spot inside the limits alone", () => {
    const spot = { center: { lat: 57, lng: 10 }, altitude: GLOBE_ALTITUDE.default };
    expect(clampSpot(spot, 0, 16 / 9)).toEqual(spot);
  });
});

describe("releaseVelocity", () => {
  it("turns use-gesture's unsigned px/ms into signed px/s", () => {
    expect(releaseVelocity([1, 0.5], [-1, 1])).toEqual({ x: -1000, y: 500 });
  });

  it("caps very fast flicks, keeping the direction", () => {
    const v = releaseVelocity([30, 40], [1, -1]);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(5000);
    expect(v.x / v.y).toBeCloseTo(-30 / 40);
  });
});

describe("stepFlick", () => {
  it("covers the same total distance at any frame rate", () => {
    const glide = (dt: number) => {
      let v = { x: 1000, y: 0 };
      let total = 0;
      for (let i = 0; i < 3 / dt; i++) {
        const step = stepFlick(v, dt);
        total += step.dx;
        v = step.velocity;
      }
      return total;
    };
    expect(glide(1 / 60)).toBeCloseTo(glide(1 / 144), 3);
    expect(glide(1 / 60)).toBeCloseTo(1000 * FLICK_TIME_CONSTANT_SECONDS, 0);
  });

  it("stops once slow", () => {
    expect(stepFlick({ x: 5, y: 0 }, 1 / 60).stopped).toBe(true);
  });
});
