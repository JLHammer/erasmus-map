import { QueryClient } from "@tanstack/react-query";

/** How often the screen fetches new content from Sanity. A starting point; adjust freely. */
export const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Fresh until the next timed refresh, so a component mounting later reuses the data.
      staleTime: REFRESH_INTERVAL_MS,
      refetchOnWindowFocus: false,
      // Keep trying if the network is down at startup. Later failures keep the last data.
      retry: 5,
    },
  },
});
