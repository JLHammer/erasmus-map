import { describe, expect, it } from "vitest";

import { RELOAD_DELAY_MS, reloadDelay } from "./reload";

describe("reloadDelay", () => {
  it("waits a moment the first time", () => {
    expect(reloadDelay(0)).toBe(RELOAD_DELAY_MS);
  });

  it("waits longer after each recent reload, up to 10 minutes", () => {
    expect([1, 2, 3, 10].map(reloadDelay)).toEqual([30_000, 180_000, 600_000, 600_000]);
  });
});
