/*
 * clusters.ts: types for grouping nearby locations into clusters.
 *
 * lib/clusterProjection.ts and lib/clusters.ts work with these.
 */

import type Supercluster from "supercluster";

import type { LatLng } from "./geo";

/**
 * How positions are laid out for clustering:
 * - globe: true distances along the surface, measured around the middle of the places.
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
      /** The cluster level at which it splits up (see clusterSplitZoom). */
      expansionZoom: number;
    };

export interface ClusterPointProps {
  locationId: string;
}

/** A built index, with what's needed to turn its results back into places. */
export interface ClusterIndex {
  index: Supercluster<ClusterPointProps>;
  frame: ClusterFrame;
  positions: ReadonlyMap<string, LatLng>;
}
