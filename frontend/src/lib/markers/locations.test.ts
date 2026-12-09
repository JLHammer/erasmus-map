import { describe, expect, it } from "vitest";

import { groupByLocation } from "./locations";

const valencia = { _id: "loc-valencia", position: { lat: 39.47, lng: -0.38 } };
const dublin = { _id: "loc-dublin", position: { lat: 53.35, lng: -6.26 } };

const activity = (id: string, location: typeof valencia | null) => ({ id, location });

describe("groupByLocation", () => {
  it("puts activities at the same location under one pin, in order", () => {
    const result = groupByLocation([
      activity("a", valencia),
      activity("b", dublin),
      activity("c", valencia),
    ]);
    expect(result.map((l) => l.id)).toEqual(["loc-valencia", "loc-dublin"]);
    expect(result[0]!.activities.map((a) => a.id)).toEqual(["a", "c"]);
    expect(result[0]!.position).toEqual({ lat: 39.47, lng: -0.38 });
  });

  it("skips activities without a location", () => {
    expect(groupByLocation([activity("a", null)])).toEqual([]);
  });

  it("skips locations with missing or invalid coordinates", () => {
    const broken = [
      { _id: "none" },
      { _id: "null", position: null },
      { _id: "half", position: { lat: 10, lng: null } },
      { _id: "zero", position: { lat: 0, lng: 0 } },
      { _id: "range", position: { lat: 95, lng: 10 } },
    ];
    expect(groupByLocation(broken.map((location) => ({ location })))).toEqual([]);
  });

  it("returns nothing for no activities", () => {
    expect(groupByLocation([])).toEqual([]);
  });
});
