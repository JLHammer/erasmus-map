/*
 * content.ts: types for what the map says about its content (lib/contentStatus.ts,
 * ui/MapStatus.tsx).
 */

import type { FetchStatus } from "@tanstack/react-query";

/**
 * Why the map has no pins: the activities couldn't be loaded (`error`), or they loaded
 * and there are none right now (`empty`).
 */
export type ContentStatus = "error" | "empty";

/** The parts of the activities query's state (React Query's useQuery result) it reads. */
export interface ContentQueryState {
  data: readonly unknown[] | undefined;
  /** Failed tries in the fetch going on now. A new fetch starts it at 0 again. */
  failureCount: number;
  /** Fetches that ended in an error, retries and all. Never goes back to 0. */
  errorUpdateCount: number;
  fetchStatus: FetchStatus;
}
