import { describe, expect, it } from "vitest";

import { LabelPlacer } from "./labels";
import { crossingsAt, heightsToTry, placeLineLabel } from "./lineLabels";

const screen = { width: 1000, height: 800 };
const label = { width: 100, height: 20 };

/** A straight line down the screen at `x`, in two pieces. */
const vertical = (x: number) => [
  { from: { x, y: 0 }, to: { x, y: 400 } },
  { from: { x, y: 400 }, to: { x, y: 800 } },
];

describe("crossingsAt", () => {
  it("finds where a slanted line crosses a height", () => {
    expect(crossingsAt([{ from: { x: 0, y: 0 }, to: { x: 100, y: 200 } }], 50)).toEqual([25]);
  });

  it("counts a crossing right between two pieces once", () => {
    expect(crossingsAt(vertical(300), 400)).toEqual([300]);
  });

  it("finds nothing beyond the line's ends", () => {
    expect(crossingsAt(vertical(300), 900)).toEqual([]);
  });
});

describe("heightsToTry", () => {
  it("starts at the preferred height and stays within the limits", () => {
    const heights = heightsToTry(100, 80, 200);
    expect(heights[0]).toBe(100);
    expect(heights.every((y) => y >= 80 && y <= 200)).toBe(true);
  });

  it("works with the preferred height outside the limits", () => {
    const heights = heightsToTry(0, 80, 200);
    expect(heights.length).toBeGreaterThan(0);
    expect(heights[0]).toBeGreaterThanOrEqual(80);
  });
});

describe("placeLineLabel", () => {
  const place = (x: number, placer = new LabelPlacer(), side: "left" | "right" = "right") =>
    placeLineLabel({ line: vertical(x), label, side, preferredHeight: 0.5 }, screen, placer);

  it("puts the name beside the line at its preferred height", () => {
    expect(place(500)).toEqual({ left: 506, right: 606, top: 390, bottom: 410 });
    expect(place(500, undefined, "left")).toMatchObject({ left: 394, right: 494 });
  });

  it("uses the other side at the screen's edge", () => {
    expect(place(1000)).toMatchObject({ left: 894, right: 994 });
  });

  it("moves along the line to stay clear of what's already placed", () => {
    const placer = new LabelPlacer();
    placer.block({ left: 0, right: 1000, top: 380, bottom: 420 });
    const box = place(500, placer);
    expect(box).not.toBeNull();
    expect(box!.bottom <= 380 || box!.top >= 420).toBe(true);
  });

  it("leaves the name out when the line is off screen", () => {
    expect(place(1500)).toBeNull();
  });
});
