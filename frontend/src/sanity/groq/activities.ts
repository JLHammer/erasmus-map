import { queryOptions } from "@tanstack/react-query";
import { defineQuery } from "groq";

import { localDate } from "../../lib/content/dates";
import { sanityClient } from "../client";
import { translated, type Language } from "../languages";
import type { ActivitiesQueryResult } from "../sanity.types";

export type Activity = ActivitiesQueryResult[number];

/**
 * Query for fetching all active activities.
 */
export const activitiesQuery = defineQuery(`
  *[_type == "activity" && isActive != false && stopDate >= $today]
  | order(startDate asc) {
    _id,
    "title": ${translated("title")},
    "description": ${translated("description")},
    startDate,
    stopDate,
    durationInWeeks,
    "education": education->{
      _id,
      "name": ${translated("name")}
    },
    "location": location->{
      _id,
      name,
      "city": ${translated("city")},
      country,
      position
    },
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
 * The query's key and fetch, shared by the hooks in hooks/queries/useActivities.ts so
 * they read one cache entry.
 */
export function activitiesQueryOptions(language: Language) {
  return queryOptions({
    queryKey: ["activities", language],
    // Today is read on every fetch, so an activity drops off the day after it ends.
    queryFn: ({ signal }) =>
      sanityClient.fetch<ActivitiesQueryResult>(
        activitiesQuery,
        { today: localDate(), lang: language },
        { signal },
      ),
  });
}
