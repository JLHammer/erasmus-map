import { describe, expect, it } from "vitest";

import { formatClockDate, formatClockDateLong, formatClockTime, msToNextMinute } from "./clock";

describe("msToNextMinute", () => {
  it("waits for the start of the next minute", () => {
    expect(msToNextMinute(Date.UTC(2026, 11, 3, 14, 32, 15))).toBe(45_000);
    expect(msToNextMinute(Date.UTC(2026, 11, 3, 14, 32, 59, 999))).toBe(1);
  });

  it("waits a whole minute when set on the very turn", () => {
    expect(msToNextMinute(Date.UTC(2026, 11, 3, 14, 32))).toBe(60_000);
  });
});

describe("formatClockTime", () => {
  // Local time, so the test reads the same in any time zone.
  const afternoon = new Date(2026, 11, 3, 14, 32);
  const earlyMorning = new Date(2026, 11, 3, 7, 5);

  it("writes 24-hour time in the language's style", () => {
    expect(formatClockTime(afternoon, "da-DK")).toBe("14.32");
    expect(formatClockTime(afternoon, "en-GB")).toBe("14:32");
  });

  it("keeps the leading zero, so the clock doesn't change width", () => {
    expect(formatClockTime(earlyMorning, "da-DK")).toBe("07.05");
  });
});

describe("formatClockDate", () => {
  const thursday = new Date(2026, 11, 3, 14, 32);

  it("writes a short weekday, day and month, with d. before the day in Danish", () => {
    expect(formatClockDate(thursday, "da-DK")).toBe("tors. d. 3. dec.");
    expect(formatClockDate(thursday, "en-GB")).toBe("Thu 3 Dec");
  });

  it("writes d. in the long date too, only in Danish", () => {
    expect(formatClockDateLong(thursday, "da-DK")).toBe("torsdag d. 3. december");
    expect(formatClockDateLong(thursday, "en-GB")).toBe("Thursday 3 December");
  });
});
