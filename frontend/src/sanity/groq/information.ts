import { queryOptions } from "@tanstack/react-query";
import { defineQuery } from "groq";

import { sanityClient } from "../client";
import { translated, type Language } from "../languages";
import type { InformationQueryResult } from "../sanity.types";

/** The information text and image, as the panel shows them. */
export type InformationContent = NonNullable<InformationQueryResult>;

/** The information document (one singleton), if it's active: its text and image. */
export const informationQuery = defineQuery(`
  *[_id == "information" && isActive != false][0]{
    "content": ${translated("content")},
    "image": select(defined(image.asset) => image{
      asset,
      hotspot,
      crop,
      "title": ${translated("title")},
      author
    })
  }
`);

/**
 * The query's key and fetch, shared by useInformation and the prefetch of the other
 * language (useLanguageSync).
 */
export function informationQueryOptions(language: Language) {
  return queryOptions({
    queryKey: ["information", language],
    queryFn: ({ signal }) =>
      sanityClient.fetch<InformationQueryResult>(informationQuery, { lang: language }, { signal }),
  });
}
