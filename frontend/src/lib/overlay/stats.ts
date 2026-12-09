/*
 * stats.ts: the numbers at the top of the settings panel (ui/SettingsStats.tsx), counted
 * from what the map has loaded: the activities and the news showing now.
 */

import type { LocatedActivity } from "../../types/locations";
import { isUpcoming, localDate } from "../content/dates";
import { groupByLocation } from "../markers/locations";

/** The fields the counts need from an activity. The real one has more. */
export interface CountedActivity extends LocatedActivity {
  startDate: string;
  location: (NonNullable<LocatedActivity["location"]> & { country?: string | null }) | null;
}

export interface ContentStats {
  activities: number;
  /** Started and not yet ended (the query only loads those that haven't ended). */
  ongoing: number;
  upcoming: number;
  /** Places with a pin on the map. */
  places: number;
  countries: number;
  news: number;
}

export type StatKey = keyof ContentStats;

/** The order the numbers are shown in. */
export const STAT_KEYS: readonly StatKey[] = [
  "activities",
  "ongoing",
  "upcoming",
  "places",
  "countries",
  "news",
];

export function contentStats(
  activities: readonly CountedActivity[],
  newsCount: number,
  today = localDate(),
): ContentStats {
  const upcoming = activities.filter((a) => isUpcoming(a.startDate, today)).length;
  const places = groupByLocation(activities);
  const countries = new Set(places.map((p) => p.location.country).filter(Boolean));
  return {
    activities: activities.length,
    ongoing: activities.length - upcoming,
    upcoming,
    places: places.length,
    countries: countries.size,
    news: newsCount,
  };
}
