/*
 * locations.ts: turns the list of activities into the list of places on the map.
 *
 * Sanity returns activities, each with its location. The map draws one pin per
 * location, which can hold several activities, so this groups them by location ID.
 * An activity without a location, or whose location has no usable coordinates
 * (see parseLatLng), is left out instead of crashing the map or drawing a pin at 0,0.
 * A location with no current activities never appears, so it gets no pin.
 */

import type { LocatedActivity, MapLocation } from "../types/locations";
import { parseLatLng } from "./geo";

/** Groups activities by location, in the order each location first appears. */
export function groupByLocation<A extends LocatedActivity>(activities: readonly A[]) {
  const byId = new Map<string, MapLocation<A>>();
  for (const activity of activities) {
    const location = activity.location;
    if (!location) continue;
    const existing = byId.get(location._id);
    if (existing) {
      existing.activities.push(activity);
      continue;
    }
    const position = parseLatLng(location.position);
    if (!position) continue;
    byId.set(location._id, {
      id: location._id,
      location: location as NonNullable<A["location"]>,
      position,
      activities: [activity],
    });
  }
  return [...byId.values()];
}
