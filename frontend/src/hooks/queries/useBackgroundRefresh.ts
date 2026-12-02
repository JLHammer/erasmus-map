import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { REFRESH_INTERVAL_MS, RETRY_WITHOUT_DATA_MS } from "../../sanity/queryClient";
import { useMapStore } from "../store/mapStore";

/**
 * Refetches all the shown Sanity data every `intervalMs` (5 minutes by default). A
 * refresh that falls due while a finger is on the screen waits until it lifts, so
 * nothing changes under the visitor's hand.
 *
 * Content that never loaded is tried again every RETRY_WITHOUT_DATA_MS once React
 * Query's own retries have run out (status "error" with no data), so a failed start
 * fills the map soon after Sanity answers again. That doesn't wait for a lifted
 * finger: there's nothing on the screen yet for it to change.
 */
export function useBackgroundRefresh(intervalMs = REFRESH_INTERVAL_MS) {
  const queryClient = useQueryClient();

  useEffect(() => {
    let due = false;
    const refresh = () => {
      due = false;
      void queryClient.refetchQueries({ type: "active" });
    };

    const timer = setInterval(() => {
      if (useMapStore.getState().isTouching) due = true;
      else refresh();
    }, intervalMs);

    // Only queries that have given up: one still retrying is left to finish.
    const retryTimer = setInterval(() => {
      void queryClient.refetchQueries({
        type: "active",
        predicate: (query) => query.state.status === "error" && query.state.data === undefined,
      });
    }, RETRY_WITHOUT_DATA_MS);

    // The store also changes on every camera frame, so check `due` first: it's almost always false.
    const unsubscribe = useMapStore.subscribe((state) => {
      if (due && !state.isTouching) refresh();
    });

    return () => {
      clearInterval(timer);
      clearInterval(retryTimer);
      unsubscribe();
    };
  }, [queryClient, intervalMs]);
}
