import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { groupByLocation } from "../../lib/markers/locations";
import { activitiesQueryOptions, type Activity } from "../../sanity/groq/activities";
import { useLanguageStore } from "../store/languageStore";

/**
 * The current and upcoming activities in the chosen language, soonest start first.
 * Background refreshes come from useBackgroundRefresh. If a refresh fails, `data`
 * keeps the last activities that loaded, so the map never empties because of a
 * network blip. Switching language keeps the old language's activities on screen
 * until the new ones arrive (usually instant: App prefetches the other language).
 */
export function useActivities() {
  const language = useLanguageStore((s) => s.language);
  return useQuery({ ...activitiesQueryOptions(language), placeholderData: keepPreviousData });
}

/** The places to put pins: the activities grouped by location, with valid coordinates only. */
export function useMapLocations() {
  const language = useLanguageStore((s) => s.language);
  return useQuery({
    ...activitiesQueryOptions(language),
    placeholderData: keepPreviousData,
    // A stable function, so React Query only regroups when the data changes.
    select: groupByLocation<Activity>,
  });
}
