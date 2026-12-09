import { describe, expect, it } from "vitest";

import type { CameraSpot, Flight, MapView } from "../../types/map";
import { relativeLng, toFrame } from "../map/geo";
import { easedMorph, MORPH_SECONDS, targetProgress } from "../map/morph";
import { clampCenter } from "./controls";
import {
  FLAT_MAX_LAT,
  flightDuration,
  flightSpot,
  flightTarget,
  globeOverviewAltitude,
  isSwitching,
  MAX_SWITCH_ZOOM_OUT,
  overviewAltitude,
  stepViewSwitch,
  type SwitchState,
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
  const to: CameraSpot = { center: { lat: 0, lng: 0 }, altitude: 2 };

  it("starts at the start and ends exactly at the goal", () => {
    expect(flightSpot(AALBORG, to, 0)).toEqual(AALBORG);
    expect(flightSpot(AALBORG, to, 1)).toEqual(to);
  });

  it("zooms on a log scale", () => {
    const mid = flightSpot({ ...AALBORG, altitude: 0.5 }, to, 0.5);
    expect(mid.altitude).toBeCloseTo(1); // the geometric mean of 0.5 and 2
  });
});

describe("flightTarget", () => {
  const at = (lng: number): CameraSpot => ({ center: { lat: 0, lng }, altitude: 1 });

  it("goes the short way round on the globe, across the antimeridian", () => {
    const to = flightTarget(at(170), at(-170), 0, 0);
    expect(to.center.lng).toBe(190);
    expect(flightSpot(at(170), to, 0.5).center.lng).toBeCloseTo(-180);
  });

  it("stays on the flat map instead of crossing its edges", () => {
    // Unfolded around 0°: 170° and -170° are near opposite edges, so it flies across the middle.
    expect(flightTarget(at(170), at(-170), 1, 0).center.lng).toBe(-170);
    // Unfolded around 180°, the same two points are close together in the middle.
    expect(flightTarget(at(170), at(-170), 1, 180).center.lng).toBe(190);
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
function simulate(
  start: SwitchState,
  options: { events?: Record<number, MapView>; aspect?: number; reducedMotion?: boolean } = {},
) {
  const { events = {}, aspect = LANDSCAPE, reducedMotion = false } = options;
  let s = { ...start };
  let flight: Flight | null = null;
  const frames: SwitchState[] = [];
  for (let i = 0; i < 1000; i++) {
    const view = events[i];
    if (view)
      s = { ...s, view, returnTo: s.returnTo ?? { center: s.center, altitude: s.altitude } };
    const step = stepViewSwitch(s, flight, 1 / 60, aspect, reducedMotion);
    if (!step) return frames;
    flight = step.flight;
    // The rig applies the limits after each step (except on the switch's path), so the
    // simulation does too.
    const morph = easedMorph(step);
    const altitude = step.followsPath ? step.altitude : clampAltitude(step.altitude, morph, aspect);
    const center = step.followsPath
      ? step.center
      : clampCenter(step.center, altitude, morph, aspect, step.centralMeridian);
    s = {
      ...s,
      center,
      altitude,
      morphProgress: step.morphProgress,
      centralMeridian: step.centralMeridian,
      originLat: step.originLat,
      switchPath: step.switchPath,
      lastSwitchPath: step.lastSwitchPath,
      returnTo: step.returnTo,
    };
    frames.push(s);
  }
  throw new Error("the switch never finished");
}

/** The toggle pressed in state `s`: what the store's setView does. */
const press = (s: SwitchState): SwitchState => ({
  ...s,
  view: s.view === "globe" ? "flat" : "globe",
  returnTo: s.returnTo ?? { center: s.center, altitude: s.altitude },
});

/** On the globe at `spot`, last unfolded around 120°W (far away), with the toggle just pressed. */
const globeAt = (spot: CameraSpot): SwitchState =>
  press({
    ...spot,
    view: "globe",
    morphProgress: 0,
    centralMeridian: -120,
    originLat: 0,
    switchPath: null,
    lastSwitchPath: null,
    returnTo: null,
  });

/** Where a finished switch left things, ready for the next press. */
const rest = (frames: SwitchState[]): SwitchState => frames.at(-1)!;

const POLAR: CameraSpot = { center: { lat: 70, lng: 20 }, altitude: GLOBE_ALTITUDE.default };

describe("stepViewSwitch", () => {
  it("does nothing when no switch is running", () => {
    const idle: SwitchState = { ...globeAt(AALBORG), view: "globe", returnTo: null };
    expect(isSwitching(idle)).toBe(false);
    expect(stepViewSwitch(idle, null, 1 / 60, LANDSCAPE)).toBeNull();
  });

  it("starts unfolding at once, with the cut right behind the user", () => {
    const frames = simulate(globeAt(AALBORG));
    expect(frames[0]!.morphProgress).toBeGreaterThan(0);
    for (const f of frames) expect(f.centralMeridian).toBeCloseTo(AALBORG.center.lng);
  });

  it("unfolds around the user's spot, so the globe opens from behind them", () => {
    const frames = simulate(globeAt(AALBORG));
    expect(frames[0]!.originLat).toBeCloseTo(AALBORG.center.lat, 0);
    const first = toFrame(AALBORG.center.lat, AALBORG.center.lng, frames[0]!);
    expect(first.lat).toBeCloseTo(0, 0);
    expect(first.lng).toBeCloseTo(0);
    expect(rest(frames).originLat).toBe(0);
  });

  it("never moves the centre below FLAT_MAX_LAT: it only zooms out and back in", () => {
    const frames = simulate(globeAt(AALBORG));
    for (const f of frames) {
      expect(f.center.lat).toBeCloseTo(AALBORG.center.lat);
      expect(f.center.lng).toBeCloseTo(AALBORG.center.lng);
    }
    expect(Math.max(...frames.map((f) => f.altitude))).toBeGreaterThan(AALBORG.altitude * 1.5);
    const end = rest(frames);
    expect(end.morphProgress).toBe(1);
    expect(end.returnTo).toBeNull();
    expect(end.altitude).toBeCloseTo(AALBORG.altitude);
  });

  it("lands no further north than FLAT_MAX_LAT, sliding there only while zooming in", () => {
    const frames = simulate(globeAt(POLAR));
    for (const f of frames.filter((f) => f.morphProgress <= 0.5)) expect(f.center.lat).toBe(70);
    expect(rest(frames).center.lat).toBeCloseTo(FLAT_MAX_LAT);
  });

  it("zooms smoothly, without a jump, also near a pole", () => {
    for (const start of [AALBORG, POLAR]) {
      let previous = start.altitude;
      for (const f of simulate(globeAt(start))) {
        expect(Math.abs(Math.log(f.altitude / previous))).toBeLessThan(0.05);
        previous = f.altitude;
      }
    }
  });

  it("never zooms out so far that the flat map's edges leave empty space", () => {
    const equator: CameraSpot = { center: { lat: 0, lng: 30 }, altitude: 0.6 };
    for (const start of [AALBORG, equator, POLAR]) {
      // Only once it's (nearly) flat: a still-round globe has no edges to show.
      for (const f of simulate(globeAt(start)).filter((f) => easedMorph(f) >= 0.9)) {
        const limited = clampCenter(
          f.center,
          f.altitude,
          easedMorph(f),
          LANDSCAPE,
          f.centralMeridian,
        );
        expect(limited.lat).toBeCloseTo(f.center.lat, 6);
        expect(limited.lng).toBeCloseTo(f.center.lng, 6);
      }
    }
  });

  it("zooms out at most MAX_SWITCH_ZOOM_OUT from close in, so the user keeps their spot", () => {
    const equator: CameraSpot = { center: { lat: 0, lng: 30 }, altitude: GLOBE_ALTITUDE.min };
    const closeIn: CameraSpot = { ...AALBORG, altitude: GLOBE_ALTITUDE.min };
    for (const start of [closeIn, equator]) {
      for (const aspect of [LANDSCAPE, PORTRAIT]) {
        const frames = simulate(globeAt(start), { aspect });
        const furthest = Math.max(...frames.map((f) => f.altitude)) / start.altitude;
        expect(furthest).toBeLessThanOrEqual(MAX_SWITCH_ZOOM_OUT + 1e-9);
        expect(furthest).toBeGreaterThan(MAX_SWITCH_ZOOM_OUT * 0.95); // still a clear zoom-out
        expect(rest(frames).altitude).toBeCloseTo(start.altitude);
      }
    }
  });

  // Landscape only: on a portrait screen the whole flat world is so far out that a
  // switch at the equator reaches the cap, which is fine.
  it("leaves a switch from the default zoom to the flat map's limits, below the cap", () => {
    for (const lat of [-45, 0, 30, 57, 70]) {
      for (const aspect of [LANDSCAPE]) {
        const start: CameraSpot = { center: { lat, lng: 10 }, altitude: GLOBE_ALTITUDE.default };
        const frames = simulate(globeAt(start), { aspect });
        const furthest = Math.max(...frames.map((f) => f.altitude)) / start.altitude;
        expect(furthest).toBeLessThan(MAX_SWITCH_ZOOM_OUT * 0.98);
      }
    }
  });

  it("takes MORPH_SECONDS", () => {
    expect(simulate(globeAt(AALBORG)).length / 60).toBeCloseTo(MORPH_SECONDS, 1);
  });

  it("cuts to the same place in one frame with reduced motion, both ways", () => {
    for (const start of [AALBORG, POLAR]) {
      const landed = rest(simulate(globeAt(start)));
      const cut = simulate(globeAt(start), { reducedMotion: true });
      expect(cut).toHaveLength(1);
      expect(rest(cut).morphProgress).toBe(1);
      expect(rest(cut).originLat).toBe(0);
      expect(rest(cut).center.lat).toBeCloseTo(landed.center.lat);
      expect(rest(cut).center.lng).toBeCloseTo(landed.center.lng);
      expect(rest(cut).altitude).toBeCloseTo(landed.altitude);

      const back = simulate(press(rest(cut)), { reducedMotion: true });
      expect(back).toHaveLength(1);
      expect(rest(back).morphProgress).toBe(0);
      expect(rest(back).center.lat).toBeCloseTo(start.center.lat);
      expect(rest(back).center.lng).toBeCloseTo(start.center.lng);
      expect(rest(back).altitude).toBeCloseTo(start.altitude);
    }
  });

  it("lands a flight in one frame with reduced motion", () => {
    const returnTo: CameraSpot = { center: { lat: 10, lng: 60 }, altitude: AALBORG.altitude / 2 };
    const still = { ...rest(simulate(press(rest(simulate(globeAt(AALBORG)))))), returnTo };
    expect(simulate(still).length).toBeGreaterThan(10);
    const jump = simulate(still, { reducedMotion: true });
    expect(jump).toHaveLength(1);
    expect(rest(jump).center.lat).toBeCloseTo(10);
    expect(rest(jump).center.lng).toBeCloseTo(60);
    expect(rest(jump).altitude).toBeCloseTo(returnTo.altitude);
    expect(rest(jump).returnTo).toBeNull();
  });

  it("comes back exactly to where it started when the flat map was left alone", () => {
    for (const start of [AALBORG, POLAR]) {
      const back = rest(simulate(press(rest(simulate(globeAt(start))))));
      expect(back.morphProgress).toBe(0);
      expect(back.center.lat).toBeCloseTo(start.center.lat);
      expect(back.center.lng).toBeCloseTo(start.center.lng);
      expect(back.altitude).toBeCloseTo(start.altitude);
    }
  });

  it("keeps the globe zoom after only panning on the flat map, but not after zooming", () => {
    const start: CameraSpot = { center: { lat: 50, lng: 10 }, altitude: GLOBE_ALTITUDE.default };
    const landed = rest(simulate(globeAt(start)));
    const afterPan = rest(simulate(press({ ...landed, center: { lat: 45, lng: 20 } })));
    expect(afterPan.center.lat).toBeCloseTo(45);
    expect(afterPan.altitude).toBeCloseTo(start.altitude);

    const afterZoom = rest(simulate(press({ ...landed, altitude: landed.altitude / 2 })));
    expect(afterZoom.altitude).toBeCloseTo(landed.altitude / 2);
  });

  it("folds back up around a user who panned on the flat map, closing behind them", () => {
    const landed = rest(simulate(globeAt(AALBORG)));
    const frames = simulate(press({ ...landed, center: { lat: 20, lng: 60 } }));
    for (const f of frames) {
      expect(f.center.lat).toBeCloseTo(20);
      expect(f.center.lng).toBeCloseTo(60);
    }
    const end = rest(frames);
    expect(end.morphProgress).toBe(0);
    expect(relativeLng(end.center.lng, end.centralMeridian)).toBeCloseTo(0);
  });

  it.each([
    ["early on", 10],
    ["halfway", 60],
    ["near the end", 100],
  ])("turns round when toggled again %s, ending where it started", (_, frame) => {
    const end = rest(simulate(globeAt(AALBORG), { events: { [frame]: "globe" } }));
    expect(end.morphProgress).toBe(targetProgress("globe"));
    expect(end.center.lat).toBeCloseTo(AALBORG.center.lat);
    expect(end.center.lng).toBeCloseTo(AALBORG.center.lng);
    expect(end.altitude).toBeCloseTo(AALBORG.altitude);
  });

  it("unfolds at once along a path set from where the camera is (the idle reset)", () => {
    // On the flat map over Lisbon, zoomed in; back to the globe at the default zoom.
    const lisbon = { center: { lat: 38.7, lng: -9.1 }, altitude: 0.3 };
    const home = { center: lisbon.center, altitude: GLOBE_ALTITUDE.default };
    const frames = simulate({
      ...globeAt(lisbon),
      view: "globe",
      morphProgress: 1,
      centralMeridian: -9.1,
      returnTo: home,
      switchPath: { flat: lisbon, globe: home },
    });
    expect(frames[0]!.morphProgress).toBeLessThan(1); // no flight first
    const end = rest(frames);
    expect(end.morphProgress).toBe(0);
    expect(end.center.lat).toBeCloseTo(lisbon.center.lat);
    expect(end.center.lng).toBeCloseTo(lisbon.center.lng);
    expect(end.altitude).toBeCloseTo(GLOBE_ALTITUDE.default);
  });

  it("flies onto the path first when the camera is elsewhere (toggled mid-flight)", () => {
    // On the flat map over Lisbon, heading for Aalborg, then switched to the globe.
    const frames = simulate({
      ...globeAt(AALBORG),
      center: { lat: 38.7, lng: -9.1 },
      view: "globe",
      morphProgress: 1,
      centralMeridian: 0,
      returnTo: AALBORG,
    });
    expect(frames[0]!.morphProgress).toBe(1); // flying first
    const end = rest(frames);
    expect(end.morphProgress).toBe(0);
    expect(end.center.lat).toBeCloseTo(AALBORG.center.lat);
    expect(end.center.lng).toBeCloseTo(AALBORG.center.lng);
    expect(end.altitude).toBeCloseTo(AALBORG.altitude);
  });

  it("flies over the edge of the endless flat map to its goal, the short way", () => {
    const altitude = flatMaxAltitude(LANDSCAPE) / 2;
    const start: SwitchState = {
      ...globeAt(AALBORG),
      center: { lat: 20, lng: 160 },
      altitude,
      view: "flat",
      morphProgress: 1,
      centralMeridian: 160,
      returnTo: { center: { lat: 20, lng: -170 }, altitude },
    };
    const partWay = stepViewSwitch(start, null, 0.1, LANDSCAPE, false, true)!;
    expect(partWay.flight!.to.center.lng).toBeCloseTo(190);
    const landed = stepViewSwitch(start, null, 10, LANDSCAPE, false, true)!;
    expect(landed.center.lng).toBeCloseTo(-170);
  });

  it("stops a flight at the edge of the flat map when it has edges", () => {
    const altitude = flatMaxAltitude(LANDSCAPE) / 2; // half the map's width fits the screen
    const start: SwitchState = {
      ...globeAt(AALBORG),
      center: { lat: 20, lng: 0 },
      altitude,
      view: "flat",
      morphProgress: 1,
      centralMeridian: 0,
      returnTo: { center: { lat: 20, lng: 170 }, altitude },
    };
    const landed = stepViewSwitch(start, null, 10, LANDSCAPE)!;
    expect(landed.center.lng).toBeCloseTo(90);
  });

  it("is a plain flight when there's no morph to run", () => {
    const frames = simulate({
      ...globeAt(AALBORG),
      view: "globe",
      returnTo: { center: { lat: 41.4, lng: 2.2 }, altitude: 0.6 },
    });
    expect(frames.every((f) => f.morphProgress === 0)).toBe(true);
    expect(rest(frames).center.lat).toBeCloseTo(41.4);
  });
});
