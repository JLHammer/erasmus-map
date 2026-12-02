import { describe, expect, it } from "vitest";

import type { ContentQueryState } from "../types/content";
import { contentStatus } from "./contentStatus";

/** The first fetch, before anything has come back. */
const loading: ContentQueryState = {
  data: undefined,
  failureCount: 0,
  errorUpdateCount: 0,
  fetchStatus: "fetching",
};

describe("contentStatus", () => {
  it("says nothing while the first fetch is on its way", () => {
    expect(contentStatus(loading)).toBeNull();
  });

  it("says nothing when there are activities", () => {
    expect(contentStatus({ ...loading, data: [{}], fetchStatus: "idle" })).toBeNull();
  });

  it("says there are none when the list is empty", () => {
    expect(contentStatus({ ...loading, data: [], fetchStatus: "idle" })).toBe("empty");
  });

  it.each<[string, Partial<ContentQueryState>]>([
    ["at the first failed try, while it retries", { failureCount: 1 }],
    [
      "once the retries have run out",
      { failureCount: 5, errorUpdateCount: 1, fetchStatus: "idle" },
    ],
    // A new fetch starts the failure count at 0 again, so it mustn't flicker off.
    ["while a refetch after an error is on its way", { errorUpdateCount: 1 }],
    ["while the browser is offline", { fetchStatus: "paused" }],
  ])("says it couldn't load them %s", (_, state) => {
    expect(contentStatus({ ...loading, ...state })).toBe("error");
  });

  it("says nothing when a refresh fails after they loaded", () => {
    expect(
      contentStatus({ data: [{}], failureCount: 2, errorUpdateCount: 3, fetchStatus: "paused" }),
    ).toBeNull();
  });
});
