/*
 * clusters.ts: types for grouping nearby locations into clusters.
 *
 * lib/clusterProjection.ts and lib/clusters.ts work with these.
 */

import type { LatLng } from "./geo";

/**
 * How positions are laid out for clustering, matching how the map is drawn now, so
 * distances come out as they look on screen:
 * - globe: true distances along the surface, measured around the camera's centre.
 * - flat: the flat map's own layout, which is centred on the central meridian.
 */
export type ClusterFrame =
  { view: "globe"; center: LatLng } | { view: "flat"; centralMeridian: number };

/** A place to cluster. */
export interface ClusterInput {
  locationId: string;
  position: LatLng;
}

/** One marker to draw: a single location's pin, or a cluster of nearby locations. */
export type MapMarkerItem =
  | { kind: "location"; locationId: string; position: LatLng }
  | {
      kind: "cluster";
      /** Stable while the cluster holds the same places, so React keeps its marker. */
      key: string;
      /** The middle of its places. */
      position: LatLng;
      locationIds: string[];
      /** The (whole) zoom level at which it splits up. */
      expansionZoom: number;
    };
