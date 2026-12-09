import type { LineString, Position } from "geojson";
import { describe, expect, it } from "vitest";

import type { LngLat } from "../../types/geo";
import { GEO_LINE_HEIGHT, geoLineSegments } from "./geoLines";

const line = (coordinates: Position[]) => ({
  features: [{ geometry: { type: "LineString", coordinates } satisfies LineString }],
});

describe("geoLineSegments", () => {
  it("turns a short line into one segment, in (lat, lng, height) order", () => {
    expect(
      Array.from(
        geoLineSegments(
          line([
            [10, 50],
            [11, 51],
          ]),
        ),
      ),
    ).toEqual([50, 10, GEO_LINE_HEIGHT, 51, 11, GEO_LINE_HEIGHT].map(Math.fround));
  });

  it("splits long segments so they hug the globe", () => {
    const out = geoLineSegments(
      line([
        [0, 0],
        [10, 0],
      ]),
    );
    expect(out.length / 6).toBe(5); // 10° in 2° steps
  });

  it("takes the short way across the antimeridian", () => {
    const out = geoLineSegments(
      line([
        [179, 0],
        [-179, 0],
      ]),
    );
    expect(out.length / 6).toBe(1); // 2°, not 358°
    expect(out[1]).toBe(179);
    expect(out[4]).toBe(181);
  });

  describe("borders", () => {
    const border = (FEATURECLA: string, coordinates: Position[]) => {
      const feature = line(coordinates).features[0]!;
      const out = geoLineSegments({ features: [{ ...feature, properties: { FEATURECLA } }] });
      // As [lng, lat] pairs, one per segment.
      return Array.from({ length: out.length / 6 }, (_, i): [from: LngLat, to: LngLat] => [
        [out[i * 6 + 1]!, out[i * 6]!],
        [out[i * 6 + 4]!, out[i * 6 + 3]!],
      ]);
    };
    const equator = [
      [0, 0],
      [2, 0],
    ];

    it("keeps an international boundary whole", () => {
      expect(border("International boundary (verify)", equator)).toEqual([equator]);
    });

    it.each([
      "Disputed (please verify)",
      "Indefinite (please verify)",
      "Line of control (please verify)",
      "Indeterminant frontier",
    ])("dashes one classed as %s", (type) => {
      const out = border(type, equator);
      expect(out.length).toBe(8); // 2° in dashes 0.25° apart
      expect(out[0]![0]).toEqual([0, 0]);
      expect(out[7]![1][0]).toBeCloseTo(2);
      // Dashes and gaps are all as long as each other.
      for (const [[from], [to]] of out) expect(to - from).toBeCloseTo(2 / 15);
      for (let i = 1; i < 8; i++) expect(out[i]![0][0] - out[i - 1]![1][0]).toBeCloseTo(2 / 15);
    });

    it("gives a short border two dashes", () => {
      const out = border("Disputed (please verify)", [
        [0, 0],
        [0.3, 0],
      ]);
      expect(out.length).toBe(2);
      expect(out[1]![1][0]).toBeCloseTo(0.3);
    });

    it("follows the corners inside a dash", () => {
      const out = border("Disputed (please verify)", [
        [0, 0],
        [0.1, 0],
        [0.1, 0.5],
      ]);
      // Two dashes and a gap of 0.2° each: to the corner, then 0.1° up.
      expect(out[0]![1][0]).toBeCloseTo(0.1);
      expect(out[1]![0]).toEqual(out[0]![1]);
      expect(out[1]![1][1]).toBeCloseTo(0.1);
    });

    it("measures on the ground, so dashes are as long far north", () => {
      const out = border("Disputed (please verify)", [
        [0, 60],
        [4, 60],
      ]);
      expect(out.length).toBe(8); // 4° of longitude at 60° north is 2° of arc
    });

    it("takes the short way across the antimeridian", () => {
      const out = border("Disputed (please verify)", [
        [179, 0],
        [-179, 0],
      ]);
      expect(out.length).toBe(8);
      expect(out[7]![1][0]).toBeCloseTo(181);
    });
  });

  it("reads polygons and skips features without geometry", () => {
    const out = geoLineSegments({
      features: [
        {
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 0],
              ],
            ],
          },
        },
        { geometry: null },
        { geometry: { type: "Point", coordinates: [0, 0] } },
      ],
    });
    expect(out.length / 6).toBe(3);
  });
});
