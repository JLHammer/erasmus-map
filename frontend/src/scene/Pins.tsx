/*
 * Pins: one Pin for each location that has current or upcoming activities.
 *
 * The locations come from Sanity (useMapLocations), already grouped and with their
 * coordinates validated. MapScene fetches them outside the Canvas and passes them
 * in. Later they'll be grouped into clusters by zoom level.
 */

import type { Activity } from "../sanity/groq/activities";
import type { MapLocation } from "../types/locations";
import { Pin } from "./Pin";

interface PinsProps {
  locations: readonly MapLocation<Activity>[];
}

export function Pins({ locations }: PinsProps) {
  return (
    <>
      {locations.map(({ id, position }) => (
        <Pin key={id} locationId={id} lat={position.lat} lng={position.lng} />
      ))}
    </>
  );
}
