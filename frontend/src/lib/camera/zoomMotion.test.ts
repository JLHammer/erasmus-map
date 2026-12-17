import { describe, expect, it } from "vitest";

import type { ZoomMotion } from "../../types/zoom";
import { GLOBE_ALTITUDE } from "./zoom";
import {
  pressZoom,
  releaseZoom,
  resetZoomAltitude,
  stepZoomButtons,
  stepZoomMotion,
  ZOOM_BUTTON_SPEED,
  ZOOM_HOLD_DELAY_SECONDS,
  ZOOM_RESET_SECONDS,
  ZOOM_TAP_SECONDS,
  type ZoomButtonsState,
} from "./zoomMotion";

const FRAME = 1 / 60;

/**
 * Runs the movement frame by frame, releasing it after `holdFrames`, until it stops.
 * Returns the steps moved and the frames taken.
 */
function run(motion: ZoomMotion, holdFrames: number) {
  let m: ZoomMotion | null = motion;
  let total = 0;
  let frames = 0;
  while (m && frames < 10_000) {
    if (frames === holdFrames && m.held) m = releaseZoom(m);
    const next = stepZoomMotion(m, FRAME);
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
});

describe("stepZoomMotion with reduced motion", () => {
  const instantly = (m: ZoomMotion) => stepZoomMotion(m, FRAME, { instant: true });

  it("jumps a whole step on its first frame, even when let go before it", () => {
    expect(instantly(pressZoom(null, "in")).steps).toBe(1);
    expect(instantly(releaseZoom(pressZoom(null, "in")))).toEqual({ steps: 1, motion: null });
  });

  it("held, waits after the jump, then zooms on at full speed", () => {
    let m = instantly(pressZoom(null, "in")).motion!;
    let waited = 0;
    let next = instantly(m);
    while (next.steps === 0) {
      waited += FRAME;
      m = next.motion!;
      next = instantly(m);
    }
    expect(waited).toBeCloseTo(ZOOM_HOLD_DELAY_SECONDS, 1);
    expect(next.steps).toBeCloseTo(ZOOM_BUTTON_SPEED * FRAME);
  });

  it("stops dead when let go after the jump", () => {
    const m = instantly(pressZoom(null, "in")).motion!;
    expect(instantly(releaseZoom(m))).toEqual({ steps: 0, motion: null });
  });

  it("jumps another step when pressed again", () => {
    const m = instantly(pressZoom(null, "in")).motion!;
    expect(instantly(pressZoom(m, "in")).steps).toBe(1);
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

describe("stepZoomButtons", () => {
  const GLOBE = 0;
  const ASPECT = 16 / 9;
  const still: ZoomButtonsState = {
    altitude: GLOBE_ALTITUDE.default,
    zoomMotion: null,
    zoomGlide: null,
  };

  /** Steps frame by frame until both the movement and the glide have stopped. */
  const VIEW = { morph: GLOBE, aspect: ASPECT };

  function settle(s: ZoomButtonsState) {
    for (let i = 0; i < 600 && (s.zoomMotion || s.zoomGlide); i++) {
      s = stepZoomButtons(s, FRAME, VIEW);
    }
    return s;
  }

  it("leaves the camera alone with nothing pressed", () => {
    expect(stepZoomButtons(still, FRAME, VIEW)).toEqual(still);
  });

  it("zooms one step in for a tap", () => {
    const pressed = { ...still, zoomMotion: releaseZoom(pressZoom(null, "in")) };
    const after = settle(pressed);
    expect(after.altitude).toBeCloseTo(GLOBE_ALTITUDE.default / 2);
    expect(after.zoomMotion).toBeNull();
  });

  it("stops a hold at the zoom limit", () => {
    const held = { ...still, zoomMotion: pressZoom(null, "in") };
    const after = settle(held);
    expect(after.altitude).toBe(GLOBE_ALTITUDE.min);
    expect(after.zoomMotion).toBeNull();
  });

  it("glides back to the default zoom over ZOOM_RESET_SECONDS, from where it starts", () => {
    let s: ZoomButtonsState = {
      ...still,
      altitude: GLOBE_ALTITUDE.min,
      zoomGlide: { from: null, elapsed: 0 },
    };
    s = stepZoomButtons(s, FRAME, VIEW);
    expect(s.zoomGlide?.from).toBe(GLOBE_ALTITUDE.min);
    expect(s.altitude).toBeGreaterThan(GLOBE_ALTITUDE.min);
    expect(s.altitude).toBeLessThan(GLOBE_ALTITUDE.default);
    let frames = 1;
    while (s.zoomGlide) {
      s = stepZoomButtons(s, FRAME, VIEW);
      frames++;
    }
    expect(frames).toBeCloseTo(ZOOM_RESET_SECONDS / FRAME, -1);
    expect(s.altitude).toBeCloseTo(GLOBE_ALTITUDE.default);
  });

  it("jumps back at once with reduced motion", () => {
    const gliding = {
      ...still,
      altitude: GLOBE_ALTITUDE.min,
      zoomGlide: { from: null, elapsed: 0 },
    };
    const after = stepZoomButtons(gliding, FRAME, { ...VIEW, instant: true });
    expect(after.zoomGlide).toBeNull();
    expect(after.altitude).toBeCloseTo(GLOBE_ALTITUDE.default);
  });
});
