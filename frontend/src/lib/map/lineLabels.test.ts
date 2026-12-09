import { describe, expect, it } from "vitest";

import { LabelPlacer } from "../markers/labels";
import { besideBox, besideLineBox, crossingsAt, heightsToTry, placeLineLabel } from "./lineLabels";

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

describe("besideBox", () => {
  it("puts the label upright beside the point, centred on it top to bottom", () => {
    expect(besideBox({ x: 100, y: 100 }, label, "right")).toEqual({
      left: 106,
      right: 206,
      top: 90,
      bottom: 110,
    });
    expect(besideBox({ x: 100, y: 100 }, label, "left")).toMatchObject({ left: -6, right: 94 });
  });
});

describe("besideLineBox", () => {
  const point = { x: 100, y: 100 };

  it("is besideBox's box beside a line running down the screen", () => {
    const box = besideLineBox(point, { x: 0, y: 1 }, { x: 200, y: 100 }, label);
    expect(box).toEqual(besideBox(point, label, "right"));
    const other = besideLineBox(point, { x: 0, y: 1 }, { x: 200, y: 100 }, label, true);
    expect(other).toEqual(besideBox(point, label, "left"));
  });

  it("goes above or below a line running sideways, not on it", () => {
    const below = besideLineBox(point, { x: 1, y: 0 }, { x: 100, y: 200 }, label);
    expect(below).toEqual({ left: 50, right: 150, top: 106, bottom: 126 });
    const above = besideLineBox(point, { x: 1, y: 0 }, { x: 100, y: 200 }, label, true);
    expect(above).toEqual({ left: 50, right: 150, top: 74, bottom: 94 });
  });

  it("keeps the gap from a slanted line", () => {
    const direction = { x: 1, y: 1 };
    const box = besideLineBox(point, direction, { x: 200, y: 0 }, label);
    // The box's nearest corner to the line (bottom left) is the gap away from it.
    const distance = (box.left - point.x - (box.bottom - point.y)) / Math.SQRT2;
    expect(Math.abs(distance)).toBeCloseTo(6);
  });
});
