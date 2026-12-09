import { describe, expect, it } from "vitest";

import { STILL } from "../camera/controls";
import { GLOBE_ALTITUDE } from "../camera/zoom";
import { idleResetAction, nextNightlyReload, type ResetState } from "./idleReset";
import { SCALE_BAR_HOME } from "./scaleBarPlace";

/** How the screen starts. */
const start: ResetState = {
  view: "globe",
  morphProgress: 0,
  expandedLocationIds: [],
  selectedActivityId: null,
  infoOpen: false,
  newsOpen: true,
  newsItemId: null,
  settingsOpen: false,
  accessibilityOpen: false,
  creditsOpen: false,
  docksOpen: { left: false, right: false },
  calendarOpen: false,
  skyTimeOffsetMs: 0,
  scaleBar: SCALE_BAR_HOME,
  altitude: GLOBE_ALTITUDE.default,
  returnTo: null,
  switchPath: null,
  flickVelocity: STILL,
};

describe("idleResetAction", () => {
  it("leaves a screen whose panels are as it starts alone", () => {
    expect(idleResetAction(start, true)).toBe("none");
  });

  it.each<[string, Partial<ResetState>]>([
    ["the flat map", { view: "flat", morphProgress: 1 }],
    ["an expanded location", { expandedLocationIds: ["a"] }],
    ["an open activity panel", { selectedActivityId: "a" }],
    ["the information panel", { infoOpen: true }],
    ["the news list closed", { newsOpen: false }],
    ["a news item open", { newsItemId: "n" }],
    ["the settings", { settingsOpen: true }],
    ["the accessibility panel", { accessibilityOpen: true }],
    ["the credits", { creditsOpen: true }],
    ["the sky calendar", { calendarOpen: true }],
    ["a picked sky time", { skyTimeOffsetMs: -3_600_000 }],
    ["a zoom", { altitude: GLOBE_ALTITUDE.default * 0.6 }],
    ["a moved scale bar", { scaleBar: { offset: { x: 200, y: -100 }, vertical: false } }],
    ["an upright scale bar", { scaleBar: { offset: { x: 0, y: 0 }, vertical: true } }],
  ])("resets %s", (_, change) => {
    expect(idleResetAction({ ...start, ...change }, true)).toBe("reset");
  });

  it("resets the spin switched off, to switch it back on", () => {
    expect(idleResetAction(start, false)).toBe("reset");
  });

  it.each<[string, Partial<ResetState>]>([
    ["a flight", { returnTo: { center: { lat: 0, lng: 0 }, altitude: 1 } }],
    [
      "a view switch",
      {
        view: "flat",
        morphProgress: 0.4,
        switchPath: {
          globe: { center: { lat: 0, lng: 0 }, altitude: 2 },
          flat: { center: { lat: 0, lng: 0 }, altitude: 2 },
        },
      },
    ],
    ["a glide", { flickVelocity: { x: 10, y: 0 } }],
    ["an open dock", { docksOpen: { left: false, right: true }, settingsOpen: true }],
  ])("waits for %s", (_, change) => {
    expect(idleResetAction({ ...start, ...change }, false)).toBe("wait");
  });
});

describe("nextNightlyReload", () => {
  it("is tonight at 04:00 before then", () => {
    const next = nextNightlyReload(new Date(2026, 10, 27, 1, 30));
    expect(next).toEqual(new Date(2026, 10, 27, 4, 0));
  });

  it("is tomorrow at 04:00 from 04:00 on, so a reload at 04:00 doesn't repeat", () => {
    expect(nextNightlyReload(new Date(2026, 10, 27, 4, 0))).toEqual(new Date(2026, 10, 28, 4, 0));
    expect(nextNightlyReload(new Date(2026, 10, 27, 15, 0))).toEqual(new Date(2026, 10, 28, 4, 0));
  });

  it("crosses the end of a month", () => {
    expect(nextNightlyReload(new Date(2026, 10, 30, 22, 0))).toEqual(new Date(2026, 11, 1, 4, 0));
  });
});
