import { describe, expect, it } from "vitest";

import {
  DOCK_GAP_PX,
  DOCK_ICON_PX,
  DOCK_MAX_SCALE,
  DOCK_PADDING_PX,
  DOCK_REACH,
  dockIndexAt,
  dockRestCenter,
  dockRestLength,
  dockScale,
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
  it("is as long as its icons, gaps and padding", () => {
    expect(dockRestLength(6)).toBe(2 * DOCK_PADDING_PX + 6 * DOCK_ICON_PX + 5 * DOCK_GAP_PX);
    expect(dockRestLength(0)).toBe(2 * DOCK_PADDING_PX);
  });

  it("finds the icon nearest the finger", () => {
    expect(dockIndexAt(dockRestCenter(0), 6)).toBe(0);
    expect(dockIndexAt(dockRestCenter(3) + DOCK_ICON_PX / 2, 6)).toBe(3);
    expect(dockIndexAt(0, 6)).toBe(0);
    expect(dockIndexAt(dockRestLength(6), 6)).toBe(5);
  });

  it("finds none beyond its ends", () => {
    expect(dockIndexAt(-1, 6)).toBeNull();
    expect(dockIndexAt(dockRestLength(6) + 1, 6)).toBeNull();
    expect(dockIndexAt(Infinity, 6)).toBeNull();
  });
});
