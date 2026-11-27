import { describe, expect, it } from "vitest";

import { STILL } from "./controls";
import { HOME } from "./geo";
import { idleResetAction, nextNightlyReload, type ResetState } from "./idleReset";
import { GLOBE_ALTITUDE } from "./zoom";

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
  center: { ...HOME },
  altitude: GLOBE_ALTITUDE.default,
  returnTo: null,
  switchPath: null,
  flickVelocity: STILL,
};

describe("idleResetAction", () => {
  it("leaves a screen that looks as it starts alone", () => {
    expect(idleResetAction(start, false)).toBe("none");
    expect(idleResetAction(start, true)).toBe("none");
  });

  it.each<[string, Partial<ResetState>]>([
    ["the flat map", { view: "flat", morphProgress: 1 }],
    ["an expanded location", { expandedLocationIds: ["a"] }],
    ["an open info box", { selectedActivityId: "a" }],
    ["the information panel", { infoOpen: true }],
    ["the news list closed", { newsOpen: false }],
    ["a news item open", { newsItemId: "n" }],
    ["the settings", { settingsOpen: true }],
    ["the accessibility panel", { accessibilityOpen: true }],
    ["the credits", { creditsOpen: true }],
    ["a zoom", { altitude: GLOBE_ALTITUDE.default * 0.6 }],
  ])("resets %s", (_, change) => {
    expect(idleResetAction({ ...start, ...change }, true)).toBe("reset");
  });

  it("flies home from elsewhere unless the spin turns the globe anyway", () => {
    const turned = { ...start, center: { lat: 20, lng: -40 } };
    expect(idleResetAction(turned, false)).toBe("reset");
    expect(idleResetAction(turned, true)).toBe("none");
  });

  it.each<[string, Partial<ResetState>]>([
    ["a flight", { returnTo: { center: HOME, altitude: 1 } }],
    ["a view switch", { view: "flat", morphProgress: 0.4, switchPath: {} }],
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
