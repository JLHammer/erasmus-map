import { describe, expect, it } from "vitest";

import type { MapMarkerItem } from "../../types/clusters";
import {
  boxAt,
  captionMaxZoom,
  CITY_MIN_ZOOM,
  countryCaptions,
  isOnScreen,
  LABEL_FADE_IN_SECONDS,
  LABEL_FADE_OUT_SECONDS,
  LabelPlacer,
  parseCountryLabels,
  stepLabelFade,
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
    expect(labels[1]!.position).toEqual({ lat: 55.97, lng: 9.02 });
  });

  it("shows a country earlier the lower its Natural Earth zoom", () => {
    const [big, small] = parseCountryLabels([
      ["DE", 50.96, 9.68, 1.7, 2],
      ["MT", 35.9, 14.4, 4, 2],
    ]);
    expect(big!.minZoom).toBeLessThan(small!.minZoom);
    // Natural Earth's levels are for 256 px tiles: ours (512 px) are about one lower.
    expect(small!.minZoom).toBeLessThan(4);
  });

  it("skips broken rows instead of crashing", () => {
    expect(parseCountryLabels(null)).toEqual([]);
    expect(
      parseCountryLabels([["DK", 56, 9, 3], [42, 56, 9, 3, 4], ["DK", "56", 9, 3, 4], "DK"]),
    ).toEqual([]);
  });
});

const position = { lat: 0, lng: 0 };
const pin = (locationId: string): MapMarkerItem => ({ kind: "location", locationId, position });
const cluster = (...locationIds: string[]): MapMarkerItem => ({
  kind: "cluster",
  key: `cluster:${locationIds.join(",")}`,
  position,
  locationIds,
  expansionZoom: 4,
});

describe("countryCaptions", () => {
  /** "es1" is in ES. "none" has no country. */
  const countryOf = (id: string) => (id === "none" ? null : id.slice(0, 2).toUpperCase());
  const captions = (...markers: MapMarkerItem[]) => countryCaptions(markers, countryOf);

  it("captions a pin and a cluster within one country", () => {
    const iceland = pin("is1");
    const spain = cluster("es1", "es2");
    expect(captions(iceland, spain)).toEqual([
      { code: "IS", marker: iceland },
      { code: "ES", marker: spain },
    ]);
  });

  it("leaves out a cluster over several countries, and places without one", () => {
    expect(captions(cluster("es1", "es2", "pt1"), pin("none"), cluster("es1", "none"))).toEqual([]);
  });

  it("captions a country once, under its biggest marker", () => {
    const big = cluster("es2", "es3", "es4");
    expect(captions(pin("es1"), big, cluster("es5", "es6"))).toEqual([{ code: "ES", marker: big }]);
  });

  it("picks the same marker on a tie, whatever the order", () => {
    const [a, b] = [pin("fr1"), pin("fr2")];
    expect(captions(a, b)).toEqual([{ code: "FR", marker: a }]);
    expect(captions(b, a)).toEqual([{ code: "FR", marker: a }]);
  });
});

describe("captionMaxZoom", () => {
  it("lets a pin's caption give way to its city name, but not a cluster's", () => {
    expect(captionMaxZoom(pin("is1"))).toBe(CITY_MIN_ZOOM);
    expect(captionMaxZoom(cluster("es1", "es2"))).toBe(Infinity);
  });
});

describe("stepLabelFade", () => {
  it("fades in and out over their own times", () => {
    expect(stepLabelFade(0, true, LABEL_FADE_IN_SECONDS / 2, false)).toBeCloseTo(0.5);
    expect(stepLabelFade(1, false, LABEL_FADE_OUT_SECONDS / 2, false)).toBeCloseTo(0.5);
  });

  it("stops at the ends", () => {
    expect(stepLabelFade(0.9, true, 10, false)).toBe(1);
    expect(stepLabelFade(0.1, false, 10, false)).toBe(0);
  });

  it("puts a placed label straight in when its layer is switched on, but not one left out", () => {
    expect(stepLabelFade(0, true, 0.01, true)).toBe(1);
    expect(stepLabelFade(0, false, 0.01, true)).toBe(0);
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
