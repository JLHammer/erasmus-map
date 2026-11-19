import { describe, expect, it } from "vitest";

import { activityDurationInWeeks, daysInclusive, weeksFromDates } from "./duration";

describe("daysInclusive", () => {
  it("counts both the start and the stop date", () => {
    expect(daysInclusive("2027-03-01", "2027-03-01")).toBe(1);
    expect(daysInclusive("2027-03-01", "2027-03-26")).toBe(26);
  });

  it("isn't shifted by daylight saving time", () => {
    // Denmark moves its clocks forward on 28 March 2027.
    expect(daysInclusive("2027-03-22", "2027-04-04")).toBe(14);
  });
});

describe("weeksFromDates", () => {
  it("rounds to whole weeks", () => {
    expect(weeksFromDates("2027-03-01", "2027-03-26")).toBe(4); // 26 days
    expect(weeksFromDates("2027-03-01", "2027-03-10")).toBe(1); // 10 days
    expect(weeksFromDates("2027-03-01", "2027-03-11")).toBe(2); // 11 days
  });

  it("is at least one week", () => {
    expect(weeksFromDates("2027-03-01", "2027-03-02")).toBe(1);
  });

  it("is null for reversed or invalid dates", () => {
    expect(weeksFromDates("2027-03-26", "2027-03-01")).toBeNull();
    expect(weeksFromDates("not a date", "2027-03-01")).toBeNull();
  });
});

describe("activityDurationInWeeks", () => {
  const dates = { startDate: "2027-03-01", stopDate: "2027-04-04" }; // 35 days

  it("uses the entered duration when there is one", () => {
    expect(activityDurationInWeeks({ ...dates, durationInWeeks: 4 })).toBe(4);
  });

  it("calculates from the dates when the duration is empty", () => {
    expect(activityDurationInWeeks(dates)).toBe(5);
    expect(activityDurationInWeeks({ ...dates, durationInWeeks: null })).toBe(5);
  });
});
