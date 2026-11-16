import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { REFRESH_INTERVAL_MS } from "../../sanity/queryClient";
import { useMapStore } from "../store/mapStore";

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

    // The store also changes on every camera frame, so check `due` first: it's almost always false.
    const unsubscribe = useMapStore.subscribe((state) => {
      if (due && !state.isTouching) refresh();
    });

    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, [queryClient, intervalMs]);
}
