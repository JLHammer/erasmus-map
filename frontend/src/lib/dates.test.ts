import { describe, expect, it } from "vitest";

import { formatDate, formatDateRange, isUpcoming, localDate } from "./dates";

describe("localDate", () => {
  it("formats the local date with zero padding", () => {
    expect(localDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("uses the local day, not UTC, just before midnight", () => {
    expect(localDate(new Date(2026, 10, 17, 23, 59))).toBe("2026-11-17");
  });
});

describe("isUpcoming", () => {
  it("is true only for a start date after today", () => {
    expect(isUpcoming("2026-11-18", "2026-11-17")).toBe(true);
    expect(isUpcoming("2026-11-17", "2026-11-17")).toBe(false);
    expect(isUpcoming("2026-11-01", "2026-11-17")).toBe(false);
  });
});

describe("formatDateRange", () => {
  it("shortens a range within one month", () => {
    expect(formatDateRange("2026-03-02", "2026-03-20", "da-DK")).toBe("2.–20. mar. 2026");
  });

  it("writes both years when the range crosses New Year", () => {
    expect(formatDateRange("2026-12-28", "2027-01-08", "da-DK")).toBe("28. dec. 2026–8. jan. 2027");
  });

  it("formats in UTC, so the dates don't shift a day", () => {
    expect(formatDateRange("2026-03-01", "2026-03-01", "en-GB")).toBe("1 Mar 2026");
  });
});

describe("formatDate", () => {
  it("writes the date in full in the locale's style", () => {
    const moment = new Date(2026, 10, 2, 9, 0).toISOString();
    expect(formatDate(moment, "da-DK")).toBe("2. november 2026");
    expect(formatDate(moment, "en-GB")).toBe("2 November 2026");
  });

  it("uses the local day, not UTC, just after midnight", () => {
    expect(formatDate(new Date(2026, 10, 2, 0, 30).toISOString(), "en-GB")).toBe("2 November 2026");
  });
});
