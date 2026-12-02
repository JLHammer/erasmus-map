import { createClient } from "@sanity/client";

/**
 * Read-only and without a token: the datasets are public, and only published
 * documents can be read. Drafts never reach the map.
 */
export const sanityClient = createClient({
  projectId: import.meta.env.VITE_SANITY_PROJECT_ID,
  dataset: import.meta.env.VITE_SANITY_DATASET,
  apiVersion: "2026-11-17",
  useCdn: true,
  perspective: "published",
  // React Query does the retrying (queryClient.ts). The client's own retries (5 by
  // default) came on top of each of its tries, so a failure took about 6 s to show.
  maxRetries: 0,
});
