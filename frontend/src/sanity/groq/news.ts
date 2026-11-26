import { queryOptions } from "@tanstack/react-query";
import { defineQuery } from "groq";

import { sanityClient } from "../client";
import { translated, type Language } from "../languages";
import type { NewsQueryResult } from "../sanity.types";

export type NewsItem = NewsQueryResult[number];

/**
 * Query for fetching all active news items.
 */
export const newsQuery = defineQuery(`
  *[_type == "news" && isActive != false && startDate <= $now
    && (!defined(stopDate) || stopDate > $now)]
  | order(startDate desc) {
    _id,
    "title": ${translated("title")},
    "content": ${translated("content")},
    author,
    startDate,
    "images": images[defined(asset)]{
      _key,
      asset,
      hotspot,
      crop,
      "title": ${translated("title")},
      author
    }
  }
`);

export function newsQueryOptions(lang: Language) {
  return queryOptions({
    queryKey: ["news", lang],
    // The time is read on every fetch, so news appears and drops off by itself.
    queryFn: ({ signal }) =>
      sanityClient.fetch<NewsQueryResult>(
        newsQuery,
        { now: new Date().toISOString(), lang },
        { signal },
      ),
  });
}
