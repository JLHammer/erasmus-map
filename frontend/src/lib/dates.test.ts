import { describe, expect, it } from "vitest";

import { isUpcoming, localDate } from "./dates";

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
