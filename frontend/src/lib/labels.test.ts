import { describe, expect, it } from "vitest";

import {
  boxAt,
  fadeToward,
  isOnScreen,
  LabelPlacer,
  parseCountryLabels,
  wrapLabel,
} from "./labels";

describe("parseCountryLabels", () => {
  it("reads the rows, most important first", () => {
    const labels = parseCountryLabels([
      ["MT", 35.9, 14.4, 4, 5],
      ["DK", 55.97, 9.02, 3, 4],
      ["DE", 50.96, 9.68, 1.7, 2],
    ]);
    expect(labels.map((l) => l.code)).toEqual(["DE", "DK", "MT"]);
    expect(labels[1].position).toEqual({ lat: 55.97, lng: 9.02 });
  });

  it("shows a country earlier the lower its Natural Earth zoom", () => {
    const [big, small] = parseCountryLabels([
      ["DE", 50.96, 9.68, 1.7, 2],
      ["MT", 35.9, 14.4, 4, 2],
    ]);
    expect(big.minZoom).toBeLessThan(small.minZoom);
    // Natural Earth's levels are for 256 px tiles: ours (512 px) are about one lower.
    expect(small.minZoom).toBeLessThan(4);
  });

  it("skips broken rows instead of crashing", () => {
    expect(parseCountryLabels(null)).toEqual([]);
    expect(
      parseCountryLabels([["DK", 56, 9, 3], [42, 56, 9, 3, 4], ["DK", "56", 9, 3, 4], "DK"]),
    ).toEqual([]);
  });
});

describe("LabelPlacer", () => {
  const box = (left: number, top: number, size = 10) =>
    boxAt({ x: left, y: top }, { x: 0, y: 0 }, size, size);

  it("places boxes that don't overlap", () => {
    const placer = new LabelPlacer();
    expect(placer.tryPlace(box(0, 0), 0)).toBe(true);
    expect(placer.tryPlace(box(20, 0), 0)).toBe(true);
  });

  it("leaves out a box that overlaps one placed before it", () => {
    const placer = new LabelPlacer();
    expect(placer.tryPlace(box(0, 0), 0)).toBe(true);
    expect(placer.tryPlace(box(5, 5), 0)).toBe(false);
  });

  it("keeps the padding free around a label", () => {
    const placer = new LabelPlacer();
    placer.tryPlace(box(0, 0), 0);
    expect(placer.tryPlace(box(12, 0), 4)).toBe(false);
    expect(placer.tryPlace(box(15, 0), 4)).toBe(true);
  });

  it("keeps labels off blocked space, e.g. a marker", () => {
    const placer = new LabelPlacer();
    placer.block(box(0, 0, 40));
    expect(placer.tryPlace(box(10, 10), 0)).toBe(false);
  });

  it("starts empty again after a reset", () => {
    const placer = new LabelPlacer();
    placer.tryPlace(box(0, 0), 0);
    placer.reset();
    expect(placer.tryPlace(box(0, 0), 0)).toBe(true);
  });
});

describe("isOnScreen", () => {
  it("is true for a box partly on screen and false for one wholly off it", () => {
    expect(isOnScreen({ left: -5, top: 10, right: 5, bottom: 20 }, 100, 100)).toBe(true);
    expect(isOnScreen({ left: 101, top: 10, right: 120, bottom: 20 }, 100, 100)).toBe(false);
    expect(isOnScreen({ left: 10, top: -30, right: 20, bottom: 0 }, 100, 100)).toBe(false);
  });
});

describe("fadeToward", () => {
  it("moves towards the target without overshooting it", () => {
    expect(fadeToward(0, 1, 0.1)).toBeGreaterThan(0);
    expect(fadeToward(0, 1, 10)).toBe(1);
    expect(fadeToward(1, 0, 10)).toBe(0);
    expect(fadeToward(0.5, 0, 0.05)).toBeLessThan(0.5);
  });
});

describe("wrapLabel", () => {
  // Every character is 10 px wide.
  const measure = (text: string) => text.length * 10;

  it("keeps a name that fits on one line", () => {
    expect(wrapLabel("DANMARK", 120, measure)).toEqual(["DANMARK"]);
  });

  it("splits a long name where the lines come out most even", () => {
    expect(wrapLabel("BOSNIA AND HERZEGOVINA", 120, measure)).toEqual([
      "BOSNIA AND",
      "HERZEGOVINA",
    ]);
  });

  it("keeps a long single word whole", () => {
    expect(wrapLabel("BOSNIEN-HERCEGOVINA", 120, measure)).toEqual(["BOSNIEN-HERCEGOVINA"]);
  });
});
