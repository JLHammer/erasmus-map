import { QueryClient } from "@tanstack/react-query";

/** How often the screen fetches new content from Sanity. */
export const REFRESH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * How often content that never loaded is tried again once the retries below have run
 * out (useBackgroundRefresh), so the map fills within about this long of Sanity
 * answering again, instead of at the next refresh.
 */
export const RETRY_WITHOUT_DATA_MS = 30 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Fresh until the next timed refresh, so a component mounting later reuses the data.
      staleTime: REFRESH_INTERVAL_MS,
      refetchOnWindowFocus: false,
      // Keep trying if the network is down at startup (and every RETRY_WITHOUT_DATA_MS
      // after that, until it loads). Later failures keep the last data. The only
      // retries: the Sanity client's own are off (client.ts).
      retry: 5,
    },
  },
});
