import { describe, expect, it } from "vitest";

import type { CameraSpot, Flight, MapView, SwitchState } from "../types/map";
import { clampCenter } from "./controls";
import { easeInOutCubic, targetProgress } from "./morph";
import {
  flightDuration,
  flightSpot,
  FRONT,
  globeOverviewAltitude,
  isSwitching,
  overviewAltitude,
  stepViewSwitch,
} from "./viewSwitch";
import { CAMERA_FOV, clampAltitude, flatMaxAltitude, GLOBE_ALTITUDE } from "./zoom";

const LANDSCAPE = 16 / 9;
const PORTRAIT = 9 / 16;
const AALBORG: CameraSpot = { center: { lat: 57.05, lng: 9.92 }, altitude: 0.6 };

describe("overviewAltitude", () => {
  it.each([LANDSCAPE, PORTRAIT])("fits the whole globe on screen at aspect %d", (aspect) => {
    const distance = 1 + globeOverviewAltitude(aspect);
    const globeHalfAngle = Math.asin(1 / distance);
    const halfV = ((CAMERA_FOV / 2) * Math.PI) / 180;
    const halfH = Math.atan(Math.tan(halfV) * aspect);
    expect(globeHalfAngle).toBeLessThan(Math.min(halfV, halfH));
    expect(globeOverviewAltitude(aspect)).toBeLessThanOrEqual(GLOBE_ALTITUDE.max);
  });

  it("is the flat map's widest view when flat", () => {
    expect(overviewAltitude(1, LANDSCAPE)).toBeCloseTo(flatMaxAltitude(LANDSCAPE));
  });
});

describe("flightSpot", () => {
  const to: CameraSpot = { center: FRONT, altitude: 2 };

  it("starts at the start and ends exactly at the goal", () => {
    expect(flightSpot(AALBORG, to, 0)).toEqual(AALBORG);
    expect(flightSpot(AALBORG, to, 1)).toEqual(to);
  });

  it("zooms on a log scale", () => {
    const mid = flightSpot({ ...AALBORG, altitude: 0.5 }, to, 0.5);
    expect(mid.altitude).toBeCloseTo(1); // the geometric mean of 0.5 and 2
  });
});

describe("flightDuration", () => {
  it("is zero when already there", () => {
    expect(flightDuration(AALBORG, AALBORG)).toBe(0);
  });

  it("is longer for longer trips, within bounds", () => {
    const short = flightDuration(AALBORG, { ...AALBORG, center: { lat: 50, lng: 9 } });
    const long = flightDuration(AALBORG, { center: { lat: -30, lng: 170 }, altitude: 0.6 });
    expect(short).toBeGreaterThan(0);
    expect(long).toBeGreaterThan(short);
    expect(long).toBeLessThanOrEqual(1);
  });
});

/** Runs the camera rig's switch logic frame by frame, recording what happens. */
function simulate(start: SwitchState, events: Record<number, MapView> = {}, aspect = LANDSCAPE) {
  let s = { ...start };
  let flight: Flight | null = null;
  const frames: SwitchState[] = [];
  for (let i = 0; i < 1000; i++) {
    if (events[i]) {
      const view = events[i];
      s = { ...s, view, returnTo: s.returnTo ?? { center: s.center, altitude: s.altitude } };
    }
    const step = stepViewSwitch(s, flight, 1 / 60, aspect);
    if (!step) return frames;
    flight = step.flight;
    // The rig applies the limits after each step, so the simulation does too.
    const morph = easeInOutCubic(step.morphProgress);
    const altitude = clampAltitude(step.altitude, morph, aspect);
    const center = clampCenter(step.center, altitude, morph, aspect);
    s = { ...s, center, altitude, morphProgress: step.morphProgress, returnTo: step.returnTo };
    frames.push(s);
  }
  throw new Error("the switch never finished");
}

const globeAt = (spot: CameraSpot): SwitchState => ({
  ...spot,
  view: "flat",
  morphProgress: 0,
  returnTo: spot,
});

describe("stepViewSwitch", () => {
  it("does nothing when no switch is running", () => {
    const idle: SwitchState = { ...AALBORG, view: "globe", morphProgress: 0, returnTo: null };
    expect(isSwitching(idle)).toBe(false);
    expect(stepViewSwitch(idle, null, 1 / 60, LANDSCAPE)).toBeNull();
  });

  it("flies out to the overview before unfolding, then back to the same spot", () => {
    const frames = simulate(globeAt(AALBORG));
    const firstUnfold = frames.findIndex((f) => f.morphProgress > 0);
    const beforeUnfold = frames[firstUnfold - 1];

    expect(firstUnfold).toBeGreaterThan(0);
    expect(beforeUnfold.center).toEqual(FRONT);
    expect(beforeUnfold.altitude).toBeCloseTo(overviewAltitude(0, LANDSCAPE));

    // During the unfold the camera stays over FRONT, framing the whole earth.
    for (const f of frames.filter((f) => f.morphProgress > 0 && f.morphProgress < 1)) {
      expect(f.center).toEqual(FRONT);
      expect(f.altitude).toBeCloseTo(overviewAltitude(easeInOutCubic(f.morphProgress), LANDSCAPE));
    }

    // Ends in the flat view, back at Aalborg's longitude and zoom (latitude within the flat map's limit).
    const end = frames[frames.length - 1];
    expect(end.morphProgress).toBe(1);
    expect(end.returnTo).toBeNull();
    expect(end.altitude).toBeCloseTo(AALBORG.altitude);
    expect(end.center.lng).toBeCloseTo(AALBORG.center.lng);
    expect(end.center).toEqual(clampCenter(AALBORG.center, end.altitude, 1, LANDSCAPE));
  });

  it("takes roughly flight + unfold + flight", () => {
    const seconds = simulate(globeAt(AALBORG)).length / 60;
    expect(seconds).toBeGreaterThan(2.5);
    expect(seconds).toBeLessThan(3.5);
  });

  it("works the other way, from flat back to the globe", () => {
    const flat: SwitchState = {
      center: { lat: 20, lng: -60 },
      altitude: 1,
      view: "globe",
      morphProgress: 1,
      returnTo: { center: { lat: 20, lng: -60 }, altitude: 1 },
    };
    const end = simulate(flat).at(-1)!;
    expect(end.morphProgress).toBe(0);
    expect(end.center.lat).toBeCloseTo(20);
    expect(end.center.lng).toBeCloseTo(-60);
    expect(end.altitude).toBeCloseTo(1);
  });

  it.each([
    ["flying out", 10],
    ["unfolding", 80],
    ["flying back in", 170],
  ])("turns round when toggled again while %s, ending where it started", (_, frame) => {
    const frames = simulate(globeAt(AALBORG), { [frame]: "globe" });
    const end = frames.at(-1)!;
    expect(end.morphProgress).toBe(targetProgress("globe"));
    expect(end.center.lat).toBeCloseTo(AALBORG.center.lat);
    expect(end.center.lng).toBeCloseTo(AALBORG.center.lng);
    expect(end.altitude).toBeCloseTo(AALBORG.altitude);
  });

  it("starts unfolding at once when already at the overview", () => {
    const atOverview: CameraSpot = {
      center: { ...FRONT },
      altitude: overviewAltitude(0, LANDSCAPE),
    };
    const frames = simulate(globeAt(atOverview));
    expect(frames[0].morphProgress).toBeGreaterThan(0);
  });
});
