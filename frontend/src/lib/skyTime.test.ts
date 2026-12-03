import { describe, expect, it } from "vitest";

import { isSameDay, minutesOfDay, monthGrid, offsetFor, skyDate, withMinutes } from "./skyTime";

describe("skyDate and offsetFor", () => {
  it("round-trip a picked moment", () => {
    const now = Date.UTC(2026, 11, 3, 10);
    const picked = new Date(Date.UTC(2027, 5, 21, 12));
    const offset = offsetFor(picked, now);
    expect(skyDate(offset, now).getTime()).toBe(picked.getTime());
    // And it runs on from there.
    expect(skyDate(offset, now + 60_000).getTime()).toBe(picked.getTime() + 60_000);
  });

  it("count a moment less than a minute from now as now", () => {
    // 10:00:42: picking another day and then today again gives 10:00:00.
    const now = Date.UTC(2026, 11, 3, 10, 0, 42);
    expect(offsetFor(new Date(Date.UTC(2026, 11, 3, 10)), now)).toBe(0);
    expect(offsetFor(new Date(Date.UTC(2026, 11, 3, 9, 59)), now)).toBe(-102_000);
  });

  it("show now with no offset", () => {
    const now = Date.UTC(2026, 11, 3, 10);
    expect(skyDate(0, now).getTime()).toBe(now);
  });
});

describe("withMinutes and minutesOfDay", () => {
  it("set the time of day and keep the day", () => {
    const date = withMinutes(new Date(2027, 0, 15, 8, 20), 14 * 60 + 30);
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2027, 0, 15]);
    expect([date.getHours(), date.getMinutes()]).toEqual([14, 30]);
  });

  it("keep the hour on a summer-time change (Denmark: 28 March 2027)", () => {
    const date = withMinutes(new Date(2027, 2, 28), 12 * 60);
    expect(date.getHours()).toBe(12);
    expect(minutesOfDay(date)).toBe(12 * 60);
  });

  it("rounds down to the slider's step", () => {
    expect(minutesOfDay(new Date(2027, 0, 1, 9, 44))).toBe(9 * 60 + 30);
    expect(minutesOfDay(new Date(2027, 0, 1, 23, 59))).toBe(23 * 60 + 45);
  });
});

describe("monthGrid", () => {
  it("gives six weeks, Monday first, holding the whole month", () => {
    // 1 December 2026 is a Tuesday.
    const grid = monthGrid(2026, 11);
    expect(grid).toHaveLength(6);
    for (const week of grid) {
      expect(week).toHaveLength(7);
      expect(week[0]!.getDay()).toBe(1);
    }
    expect(isSameDay(grid[0]![0]!, new Date(2026, 10, 30))).toBe(true);
    expect(isSameDay(grid[0]![1]!, new Date(2026, 11, 1))).toBe(true);
    const days = grid.flat().filter((d) => d.getMonth() === 11);
    expect(days).toHaveLength(31);
  });

  it("starts on the 1st when that is a Monday", () => {
    // 1 February 2027 is a Monday.
    expect(isSameDay(monthGrid(2027, 1)[0]![0]!, new Date(2027, 1, 1))).toBe(true);
  });
});
