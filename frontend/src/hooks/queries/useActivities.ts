import { useQuery } from "@tanstack/react-query";

import { groupByLocation } from "../../lib/locations";
import { activitiesQueryOptions, type Activity } from "../../sanity/groq/activities";
import { DEFAULT_LANGUAGE, type Language } from "../../sanity/languages";

/**
 * The current and upcoming activities, soonest start first. Background refreshes
 * come from useBackgroundRefresh. If a refresh fails, `data` keeps the last
 * activities that loaded, so the map never empties because of a network blip.
 */
export function useActivities(lang: Language = DEFAULT_LANGUAGE) {
  return useQuery(activitiesQueryOptions(lang));
}

/** The places to put pins: the activities grouped by location, with valid coordinates only. */
export function useMapLocations(lang: Language = DEFAULT_LANGUAGE) {
  return useQuery({
    ...activitiesQueryOptions(lang),
    // A stable function, so React Query only regroups when the data changes.
    select: groupByLocation<Activity>,
  });
}
