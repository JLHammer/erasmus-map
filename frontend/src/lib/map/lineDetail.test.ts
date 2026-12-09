import { describe, expect, it } from "vitest";

import { DETAIL_EXIT_ZOOM, DETAIL_MIN_ZOOM, wantsDetail } from "./lineDetail";

describe("wantsDetail", () => {
  it("shows the simplified level when zoomed out", () => {
    expect(wantsDetail(3, false)).toBe(false);
    expect(wantsDetail(3, true)).toBe(false);
  });

  it("switches to full detail at DETAIL_MIN_ZOOM", () => {
    expect(wantsDetail(DETAIL_MIN_ZOOM - 0.01, false)).toBe(false);
    expect(wantsDetail(DETAIL_MIN_ZOOM, false)).toBe(true);
  });

  it("keeps full detail until below DETAIL_EXIT_ZOOM, so it doesn't flicker", () => {
    const between = (DETAIL_MIN_ZOOM + DETAIL_EXIT_ZOOM) / 2;
    expect(wantsDetail(between, true)).toBe(true);
    expect(wantsDetail(between, false)).toBe(false);
    expect(wantsDetail(DETAIL_EXIT_ZOOM - 0.01, true)).toBe(false);
  });
});
