import { useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";

import { isMorphing } from "../lib/map/morph";
import { clusterCenter } from "../lib/markers/clusterProjection";
import { buildClusterIndex, markersAt } from "../lib/markers/clusters";
import type { MapMarkerItem } from "../types/clusters";
import type { LocatedActivity, MapLocation } from "../types/locations";
import { useMapStore } from "./store/mapStore";
import { useClusterFrame } from "./store/useClusterFrame";
import { useZoomLevel } from "./store/useZoomLevel";

/**
 * The markers on the map right now: the pins and clusters for the current whole
 * zoom level and view, plus the expanded locations, which are left out of
 * clustering so their pins stay visible (see scene/Pins.tsx). Pins draws them and
 * Labels keeps names clear of them. Only for use inside the Canvas.
 *
 * The clusters only depend on the zoom and the view, not on where the globe is turned.
 *
 * During a 2D/3D switch the markers stay as they were when it started, and catch up
 * once it lands.
 */
export function useMapMarkers<A extends LocatedActivity>(locations: readonly MapLocation<A>[]) {
  const viewportHeight = useThree((s) => s.size.height);
  const zoom = useZoomLevel(viewportHeight);
  // Of all the places, expanded or not, so expanding one doesn't change the other clusters' layout.
  const middle = useMemo(() => clusterCenter(locations.map((l) => l.position)), [locations]);
  const frame = useClusterFrame(middle);
  const expandedIds = useMapStore((s) => s.expandedLocationIds);
  const morphing = useMapStore(isMorphing);

  const index = useMemo(
    () =>
      buildClusterIndex(
        locations
          .filter((l) => !expandedIds.includes(l.id))
          .map((l) => ({ locationId: l.id, position: l.position })),
        frame,
      ),
    [locations, expandedIds, frame],
  );
  const live = useMemo(() => markersAt(index, zoom), [index, zoom]);
  // The markers from before the switch, held while it runs (React's pattern for
  // keeping a value from earlier renders: update it during render, not in an effect).
  const [held, setHeld] = useState(live);
  if (!morphing && held !== live) setHeld(live);
  // A location expanded mid-switch is drawn with the expanded pins, not twice.
  const markers: MapMarkerItem[] = morphing
    ? held.filter((m) => m.kind === "cluster" || !expandedIds.includes(m.locationId))
    : live;

  return {
    markers,
    /** The expanded locations, which always get their own pin. */
    expanded: locations.filter((l) => expandedIds.includes(l.id)),
    byId: new Map(locations.map((l) => [l.id, l])),
  };
}
