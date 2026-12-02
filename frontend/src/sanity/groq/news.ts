import { queryOptions } from "@tanstack/react-query";
import { defineQuery } from "groq";

import { sanityClient } from "../client";
import { translated, type Language } from "../languages";
import type { NewsQueryResult } from "../sanity.types";

export type NewsItem = NewsQueryResult[number];

/** The news items showing now: active, started and not yet stopped, newest first. */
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

/**
 * The query's key and fetch, shared by useNews and the prefetch of the other language
 * (useLanguageSync).
 */
export function newsQueryOptions(language: Language) {
  return queryOptions({
    queryKey: ["news", language],
    // The time is read on every fetch, so news appears and drops off by itself.
    queryFn: ({ signal }) =>
      sanityClient.fetch<NewsQueryResult>(
        newsQuery,
        { now: new Date().toISOString(), lang: language },
        { signal },
      ),
  });
}
