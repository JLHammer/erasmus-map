import { describe, expect, it } from "vitest";

import { clampSpot, panCenter } from "../camera/controls";
import { flatMaxAltitude } from "../camera/zoom";
import { endlessMeridian } from "./endlessMap";
import { wrapLng } from "./geo";

const ASPECT = 16 / 9;
const flat = { view: "flat" as const, morphProgress: 1, center: { lng: 150 }, centralMeridian: 10 };

describe("endlessMeridian", () => {
  it("follows the camera on the flat map", () => {
    expect(endlessMeridian(flat, true)).toBe(150);
  });

  it("stays put while the setting is off", () => {
    expect(endlessMeridian(flat, false)).toBe(10);
  });

  it("stays put on the globe and during a view switch, both ways", () => {
    expect(endlessMeridian({ ...flat, view: "globe", morphProgress: 0 }, true)).toBe(10);
    expect(endlessMeridian({ ...flat, morphProgress: 0.9 }, true)).toBe(10);
    // The toggle was just pressed: the map hasn't started to fold up yet.
    expect(endlessMeridian({ ...flat, view: "globe" }, true)).toBe(10);
  });

  /** Drags the flat map sideways, frame by frame as CameraRig does, and returns how far it went. */
  function dragAround(endless: boolean, altitude: number) {
    let center = { lat: 0, lng: 10 };
    let centralMeridian = 10;
    let travelled = 0;
    for (let i = 0; i < 400; i++) {
      const dragged = panCenter(center, -40, 0, altitude, 1, 1080);
      centralMeridian = endlessMeridian({ ...flat, center: dragged, centralMeridian }, endless);
      const next = clampSpot({ center: dragged, altitude }, 1, ASPECT, centralMeridian).center;
      travelled += wrapLng(next.lng - center.lng);
      center = next;
    }
    return travelled;
  }

  it("goes all the way round, zoomed in and out", () => {
    expect(dragAround(true, 0.8)).toBeGreaterThan(360);
    expect(dragAround(true, flatMaxAltitude(ASPECT))).toBeGreaterThan(360);
  });

  it("stops at the map's edge while the setting is off", () => {
    expect(dragAround(false, 0.8)).toBeLessThan(180);
    expect(dragAround(false, flatMaxAltitude(ASPECT))).toBeCloseTo(0);
  });
});
