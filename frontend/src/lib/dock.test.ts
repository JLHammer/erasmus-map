import { describe, expect, it } from "vitest";

import {
  DOCK_FILL_FADE_MS,
  DOCK_FILL_SOLID_AT,
  DOCK_GAP_PX,
  DOCK_ICON_PX,
  DOCK_MAX_SCALE,
  DOCK_PADDING_PX,
  DOCK_REACH,
  dockFillFor,
  dockIndexAt,
  dockRestCenter,
  dockRestWidth,
  dockScale,
  stepDockFill,
} from "./dock";

const STEP = DOCK_ICON_PX + DOCK_GAP_PX;

describe("dockScale", () => {
  it("grows the icon under the finger the most", () => {
    expect(dockScale(0)).toBe(DOCK_MAX_SCALE);
  });

  it("grows the neighbours less, and the icons further out not at all", () => {
    const neighbour = dockScale(STEP);
    expect(neighbour).toBeGreaterThan(1);
    expect(neighbour).toBeLessThan(DOCK_MAX_SCALE);
    expect(neighbour).toBeCloseTo((1 + DOCK_MAX_SCALE) / 2);
    expect(dockScale(DOCK_REACH * STEP)).toBe(1);
    expect(dockScale(10 * STEP)).toBe(1);
  });

  it("is the same on both sides and falls off smoothly", () => {
    expect(dockScale(-20)).toBe(dockScale(20));
    expect(dockScale(10)).toBeLessThan(dockScale(5));
  });

  it("leaves every icon at rest without a finger", () => {
    expect(dockScale(Infinity)).toBe(1);
    expect(dockScale(Number.NaN)).toBe(1);
  });
});

describe("the dock at rest", () => {
  it("is as wide as its icons, gaps and padding", () => {
    expect(dockRestWidth(6)).toBe(2 * DOCK_PADDING_PX + 6 * DOCK_ICON_PX + 5 * DOCK_GAP_PX);
    expect(dockRestWidth(0)).toBe(2 * DOCK_PADDING_PX);
  });

  it("finds the icon nearest the finger", () => {
    expect(dockIndexAt(dockRestCenter(0), 6)).toBe(0);
    expect(dockIndexAt(dockRestCenter(3) + DOCK_ICON_PX / 2, 6)).toBe(3);
    expect(dockIndexAt(0, 6)).toBe(0);
    expect(dockIndexAt(dockRestWidth(6), 6)).toBe(5);
  });

  it("finds none beyond its ends", () => {
    expect(dockIndexAt(-1, 6)).toBeNull();
    expect(dockIndexAt(dockRestWidth(6) + 1, 6)).toBeNull();
    expect(dockIndexAt(Infinity, 6)).toBeNull();
  });
});

describe("the fill behind a magnified tile", () => {
  it("is clear at rest and solid once the tile stands past the edge", () => {
    expect(dockFillFor(DOCK_ICON_PX)).toBe(0);
    expect(dockFillFor(DOCK_ICON_PX * DOCK_FILL_SOLID_AT)).toBe(1);
    expect(dockFillFor(DOCK_ICON_PX * DOCK_MAX_SCALE)).toBe(1);
    // The neighbours of the finger's tile are solid too, so the edge never shows through them.
    expect(dockFillFor(DOCK_ICON_PX * dockScale(STEP))).toBe(1);
  });
});

describe("the fill over time", () => {
  it("comes in straight away", () => {
    expect(stepDockFill(0, 1, 16)).toBe(1);
    expect(stepDockFill(0.3, 0.6, 16)).toBe(0.6);
  });

  it("fades out gently, not at once", () => {
    const afterAFrame = stepDockFill(1, 0, 16);
    expect(afterAFrame).toBeGreaterThan(0.8);
    expect(stepDockFill(1, 0, DOCK_FILL_FADE_MS)).toBeCloseTo(Math.exp(-1));
    let fill = 1;
    for (let t = 0; t < 1000; t += 16) fill = stepDockFill(fill, 0, 16);
    expect(fill).toBe(0);
  });
});
