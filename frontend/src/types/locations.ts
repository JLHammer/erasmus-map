import type { LatLng } from "./geo";

/**
 * The fields grouping needs from an activity. The real one (sanity/groq/activities.ts)
 * has more.
 */
export interface LocatedActivity {
  location: {
    _id: string;
    position?: { lat?: number | null; lng?: number | null } | null;
  } | null;
}

/** One place on the map, holding every activity at that location. */
export interface MapLocation<A extends LocatedActivity> {
  /** The Sanity location's _id, also the pin's ID in the store. */
  id: string;
  location: NonNullable<A["location"]>;
  position: LatLng;
  /** In the order they came in, which the query sorts by start date. */
  activities: A[];
}

/**
 * One line in the sky calendar's day list (ui/DayActivities.tsx): an activity on the
 * picked day, with the place on the map it belongs to.
 */
export interface DayEntry<A extends LocatedActivity> {
  activity: A;
  location: MapLocation<A>;
}
