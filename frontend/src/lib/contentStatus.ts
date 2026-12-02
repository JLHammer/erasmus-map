/*
 * contentStatus.ts: when the map says why it has no pins (ui/MapStatus.tsx).
 *
 * A bare globe looks like a working map with nothing on it, so visitors would take it
 * that there are no activities, and staff walking past wouldn't see that anything is
 * wrong. The map says so instead:
 * - `error` while there are no activities because they couldn't be loaded. It comes
 *   at the first failed try, while React Query still retries (sanity/queryClient.ts),
 *   and stays until they load: through the 5-minute refetches (useBackgroundRefresh),
 *   which start the failure count at 0 again, and while the browser is offline, when
 *   React Query pauses the fetch instead of failing it.
 * - `empty` when they loaded and there are none right now.
 *
 * Once activities have loaded, a failed refresh keeps them on the map
 * (hooks/queries/useActivities.ts), so it says nothing: the map still works.
 */

import type { ContentQueryState, ContentStatus } from "../types/content";

/** What the map should say about the activities, or null when there's nothing to say. */
export function contentStatus({
  data,
  failureCount,
  errorUpdateCount,
  fetchStatus,
}: ContentQueryState): ContentStatus | null {
  if (data) return data.length ? null : "empty";
  if (failureCount > 0 || errorUpdateCount > 0 || fetchStatus === "paused") return "error";
  return null;
}
