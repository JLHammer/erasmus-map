import { queryOptions } from "@tanstack/react-query";
import { defineQuery } from "groq";

import { sanityClient } from "../client";
import { translated, type Language } from "../languages";
import type { InformationQueryResult } from "../sanity.types";

export type Information = NonNullable<InformationQueryResult>;

/**
 * Query for fetching all active information items.
 */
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

export function informationQueryOptions(lang: Language) {
  return queryOptions({
    queryKey: ["information", lang],
    queryFn: ({ signal }) => sanityClient.fetch(informationQuery, { lang }, { signal }),
  });
}
