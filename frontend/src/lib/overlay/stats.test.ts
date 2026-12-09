import { describe, expect, it } from "vitest";

import { contentStats, type CountedActivity } from "./stats";

const valencia = { _id: "loc-valencia", country: "ES", position: { lat: 39.47, lng: -0.38 } };
const madrid = { _id: "loc-madrid", country: "ES", position: { lat: 40.42, lng: -3.7 } };
const lyon = { _id: "loc-lyon", country: "FR", position: { lat: 45.76, lng: 4.84 } };
const nowhere = { _id: "loc-nowhere", country: "DE", position: null };

const activity = (startDate: string, location: CountedActivity["location"]): CountedActivity => ({
  startDate,
  location,
});

describe("contentStats", () => {
  it("counts nothing when nothing has loaded", () => {
    expect(contentStats([], 0, "2026-12-04")).toEqual({
      activities: 0,
      ongoing: 0,
      upcoming: 0,
      places: 0,
      countries: 0,
      news: 0,
    });
  });

  it("splits ongoing from upcoming, and counts places and countries with pins", () => {
    const stats = contentStats(
      [
        activity("2026-11-01", valencia),
        activity("2026-12-04", valencia),
        activity("2027-01-10", madrid),
        activity("2027-02-01", lyon),
        activity("2027-03-01", nowhere),
        activity("2027-03-01", null),
      ],
      3,
      "2026-12-04",
    );
    expect(stats).toEqual({
      activities: 6,
      ongoing: 2,
      upcoming: 4,
      places: 3,
      countries: 2,
      news: 3,
    });
  });
});
