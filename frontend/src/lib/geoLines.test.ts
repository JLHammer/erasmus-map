import type { LineString, Position } from "geojson";
import { describe, expect, it } from "vitest";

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
