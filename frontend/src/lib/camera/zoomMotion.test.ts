import { describe, expect, it } from "vitest";

import type { ZoomMotion } from "../../types/zoom";
import {
  pressZoom,
  releaseZoom,
  resetZoomAltitude,
  stepZoomMotion,
  ZOOM_BUTTON_SPEED,
  ZOOM_RESET_SECONDS,
  ZOOM_TAP_SECONDS,
} from "./zoomMotion";

const FRAME = 1 / 60;

/**
 * Runs the movement frame by frame, releasing it after `holdFrames`, until it stops.
 * Returns the steps moved and the frames taken.
 */
function run(motion: ZoomMotion, holdFrames: number, instant = false) {
  let m: ZoomMotion | null = motion;
  let total = 0;
  let frames = 0;
  while (m && frames < 10_000) {
    if (frames === holdFrames && m.held) m = releaseZoom(m);
    const next = stepZoomMotion(m, FRAME, instant);
    total += next.steps;
    m = next.motion;
    frames++;
  }
  return { total, frames };
}

describe("zoom button motion", () => {
  it("starts moving on the very first frame", () => {
    const { steps } = stepZoomMotion(pressZoom(null, "in"), FRAME);
    expect(steps).toBeGreaterThan(0);
  });

  it("zooms exactly one step for a tap", () => {
    expect(run(pressZoom(null, "in"), 3).total).toBeCloseTo(1, 6);
  });

  it("zooms one step even when released on the first frame", () => {
    expect(run(pressZoom(null, "out"), 0).total).toBeCloseTo(1, 6);
  });

  it("takes well under a second for a tap", () => {
    expect(run(pressZoom(null, "in"), 3).frames * FRAME).toBeLessThan(0.9);
  });

  it("keeps going at full speed while held", () => {
    let m = pressZoom(null, "in");
    for (let i = 0; i < 60; i++) m = stepZoomMotion(m, FRAME).motion!;
    expect(m.speed).toBe(ZOOM_BUTTON_SPEED);
  });

  it("stops about where a hold is let go, not at the next step", () => {
    // Held for 0.5 s: well short of a step, and long enough not to be a tap.
    let m = pressZoom(null, "in");
    for (let i = 0; i < 30; i++) m = stepZoomMotion(m, FRAME).motion!;
    const atRelease = m.travelled;
    expect(atRelease).toBeLessThan(0.9);
    const { total, frames } = run(releaseZoom(m), 0);
    expect(total).toBeLessThan(0.05);
    expect(frames * FRAME).toBeLessThan(0.1);
  });

  it("finishes the step when let go within the tap time", () => {
    let m = pressZoom(null, "in");
    const tapFrames = Math.floor(ZOOM_TAP_SECONDS * 60) - 1;
    let moved = 0;
    for (let i = 0; i < tapFrames; i++) {
      const next = stepZoomMotion(m, FRAME);
      moved += next.steps;
      m = next.motion!;
    }
    expect(moved + run(releaseZoom(m), 0).total).toBeCloseTo(1, 6);
  });

  it("adds a step for each quick tap the same way", () => {
    let m = releaseZoom(pressZoom(null, "in"));
    m = stepZoomMotion(m, FRAME).motion!;
    m = releaseZoom(pressZoom(m, "in"));
    m = stepZoomMotion(m, FRAME).motion!;
    m = releaseZoom(pressZoom(m, "in"));
    expect(m.stopAt).toBe(3);
  });

  it("starts afresh when pressed the other way", () => {
    const m = stepZoomMotion(pressZoom(null, "in"), FRAME).motion!;
    const other = pressZoom(m, "out");
    expect(other).toMatchObject({
      direction: "out",
      travelled: 0,
      speed: 0,
      stopAt: 1,
      heldFor: 0,
    });
  });

  it("with reduced motion, goes at full speed while held and stops dead when let go", () => {
    const m = pressZoom(null, "in");
    expect(stepZoomMotion(m, FRAME, true).steps).toBeCloseTo(ZOOM_BUTTON_SPEED * FRAME);
    expect(stepZoomMotion(releaseZoom(m), FRAME, true)).toEqual({ steps: 0, motion: null });
  });
});

describe("resetZoomAltitude", () => {
  it("starts where it was and ends at the default", () => {
    expect(resetZoomAltitude(1, 4, 0)).toBe(1);
    expect(resetZoomAltitude(1, 4, ZOOM_RESET_SECONDS)).toBe(4);
    expect(resetZoomAltitude(1, 4, ZOOM_RESET_SECONDS * 2)).toBe(4);
  });

  it("is halfway in zoom steps halfway through", () => {
    expect(resetZoomAltitude(1, 4, ZOOM_RESET_SECONDS / 2)).toBeCloseTo(2);
    expect(resetZoomAltitude(4, 1, ZOOM_RESET_SECONDS / 2)).toBeCloseTo(2);
  });
});
