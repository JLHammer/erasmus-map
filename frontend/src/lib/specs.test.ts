import { describe, expect, it } from "vitest";

import { average, formatUptime, SLOW_FRAME_MS, summarizeFrames, toMegabytes } from "./specs";

describe("summarizeFrames", () => {
  it("turns the times between frames into a frame rate", () => {
    const summary = summarizeFrames([16, 16, 18, 50]);
    expect(summary.fps).toBeCloseTo(40);
    expect(summary.frameMs).toBe(25);
    expect(summary.worstFrameMs).toBe(50);
  });

  it("counts the frames below 30 frames per second as slow", () => {
    expect(summarizeFrames([16, SLOW_FRAME_MS, SLOW_FRAME_MS + 1, 100]).slowFrames).toBe(2);
  });

  it("gives zeros for no frames", () => {
    expect(summarizeFrames([])).toEqual({ fps: 0, frameMs: 0, worstFrameMs: 0, slowFrames: 0 });
  });
});

describe("average", () => {
  it("is null for no values", () => {
    expect(average([])).toBeNull();
    expect(average([2, 4])).toBe(3);
  });
});

describe("toMegabytes", () => {
  it("rounds to whole MB", () => {
    expect(toMegabytes(52.4 * 1024 * 1024)).toBe(52);
  });
});

describe("formatUptime", () => {
  it("shows seconds, minutes, then hours and minutes", () => {
    expect(formatUptime(45_900)).toBe("45 s");
    expect(formatUptime(12 * 60_000 + 5_000)).toBe("12 min");
    expect(formatUptime(3 * 3_600_000 + 5 * 60_000)).toBe("3 h 05 min");
  });
});
