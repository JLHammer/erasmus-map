import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";

import { latLngToPosition } from "./geo";
import {
  advanceMorphProgress,
  easedMorph,
  easeInOutCubic,
  easeOutCubic,
  MORPH_DURATION,
  placeCamera,
} from "./morph";

describe("advanceMorphProgress", () => {
  it("reaches the target view after MORPH_DURATION and stays there", () => {
    let p = 0;
    for (let i = 0; i < 200; i++) p = advanceMorphProgress(p, "flat", MORPH_DURATION / 100);
    expect(p).toBe(1);
  });

  it("reverses from where it is", () => {
    expect(advanceMorphProgress(0.5, "globe", MORPH_DURATION / 10)).toBeCloseTo(0.4);
  });
});

describe("easeInOutCubic", () => {
  it("starts at 0, ends at 1 and is halfway at the middle", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });
});

describe("easeOutCubic", () => {
  it("starts at 0, ends at 1 and is well past halfway at the middle", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
    expect(easeOutCubic(1)).toBe(1);
  });
});

describe("placeCamera", () => {
  const camera = new PerspectiveCamera();

  it("orbits the globe", () => {
    placeCamera(camera, { lat: 0, lng: 0 }, 2, 0);
    expect(camera.position.toArray().map((n) => +n.toFixed(6))).toEqual([0, 0, 3]);
  });

  it("hovers over the flat map", () => {
    placeCamera(camera, { lat: 30, lng: 60 }, 1.5, 1);
    expect(camera.position.x).toBeCloseTo(Math.PI / 3);
    expect(camera.position.y).toBeCloseTo(Math.PI / 6);
    expect(camera.position.z).toBeCloseTo(1.5);
  });

  it("keeps the altitude mid-morph, even near the antimeridian", () => {
    placeCamera(camera, { lat: 40, lng: 170 }, 2, 0.5);
    const target = latLngToPosition(40, 170, 0.5);
    expect(camera.position.distanceTo(target)).toBeCloseTo(2);
    expect(camera.position.toArray().every(Number.isFinite)).toBe(true);
  });
});

describe("easedMorph", () => {
  it("eases the linear progress", () => {
    expect(easedMorph({ morphProgress: 0 })).toBe(0);
    expect(easedMorph({ morphProgress: 0.5 })).toBeCloseTo(0.5);
    expect(easedMorph({ morphProgress: 0.25 })).toBeLessThan(0.25);
    expect(easedMorph({ morphProgress: 1 })).toBe(1);
  });
});
