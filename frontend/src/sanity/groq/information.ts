import { queryOptions } from "@tanstack/react-query";
import { defineQuery } from "groq";

import { sanityClient } from "../client";
import { translated, type Language } from "../languages";
import type { InformationQueryResult } from "../sanity.types";

export type Information = NonNullable<InformationQueryResult>;

// The singleton's fixed ID (see studio/structure.ts). null when it doesn't exist or is
// switched off; isActive != false also lets through a document from before the switch.
// The image is only returned once its upload has finished (defined(asset)).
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
