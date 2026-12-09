/*
 * clusters.ts: groups nearby locations into clusters with supercluster.
 *
 * When pins would overlap on screen, they're drawn as one cluster marker showing how
 * many places it holds; zooming in splits it up. Supercluster does the grouping for
 * every zoom level at once. Its input is laid out by clusterProjection.ts, so the
 * clusters match what the map shows in both views, also far north.
 *
 * Zoom levels are web-map levels (see zoomFromAltitude in zoom.ts). The cluster
 * radius is in screen pixels, because the index's extent is TILE_SIZE.
 */

import Supercluster from "supercluster";

import type { ClusterFrame, MapMarkerItem } from "../../types/clusters";
import type { LatLng, LngLat } from "../../types/geo";
import { TILE_SIZE } from "../camera/zoom";
import { fromClusterSpace, toClusterSpace } from "./clusterProjection";

/** A place to cluster. */
export interface ClusterInput {
  locationId: string;
  position: LatLng;
}

export interface ClusterPointProps {
  locationId: string;
}

/** A built index, with what's needed to turn its results back into places. */
export interface ClusterIndex {
  index: Supercluster<ClusterPointProps>;
  frame: ClusterFrame;
  positions: ReadonlyMap<string, LatLng>;
}

/** Pins closer than this on screen are grouped. About two pin heads side by side. */
export const CLUSTER_RADIUS_PX = 40;

/**
 * How far past a whole zoom level the clusters split up, in zoom levels. The default view
 * is at zoom 2.9999 on a 1080p screen, so without it the slightest zoom, or a screen one
 * pixel taller, would split them. At most 0.15: a 720p screen's closest zoom is 5.152 on
 * the globe, and level 5 has to be reached there for the last clusters to split.
 */
export const CLUSTER_SPLIT_DELAY = 0.1;

/** The (whole) level to cluster at for a zoom level. */
export function clusterLevel(zoom: number) {
  return Math.floor(zoom - CLUSTER_SPLIT_DELAY);
}

/**
 * The zoom level from which a cluster with this expansionZoom is split up. Inverse of
 * clusterLevel.
 */
export function clusterSplitZoom(expansionZoom: number) {
  return expansionZoom + CLUSTER_SPLIT_DELAY;
}

export function buildClusterIndex(
  points: readonly ClusterInput[],
  frame: ClusterFrame,
): ClusterIndex {
  const index = new Supercluster<ClusterPointProps>({
    radius: CLUSTER_RADIUS_PX,
    extent: TILE_SIZE,
  });
  index.load(
    points.map((p) => ({
      type: "Feature" as const,
      properties: { locationId: p.locationId },
      geometry: { type: "Point" as const, coordinates: toClusterSpace(p.position, frame) },
    })),
  );
  return { index, frame, positions: new Map(points.map((p) => [p.locationId, p.position])) };
}

/** The pins and clusters to draw at a zoom level (fractions are floored, as supercluster does). */
export function markersAt(
  { index, frame, positions }: ClusterIndex,
  zoom: number,
): MapMarkerItem[] {
  // The whole world: there are only dozens of places, and the globe shows half of them at once.
  return index.getClusters([-180, -90, 180, 90], Math.floor(zoom)).map((feature): MapMarkerItem => {
    const { properties } = feature;
    if (!("cluster" in properties)) {
      const { locationId } = properties;
      // The original position, not the round trip through cluster space.
      return { kind: "location", locationId, position: positions.get(locationId)! };
    }
    const clusterId = properties.cluster_id;
    const locationIds = index
      .getLeaves(clusterId, Infinity)
      .map((leaf) => leaf.properties.locationId)
      .sort();
    return {
      kind: "cluster",
      key: `cluster:${locationIds.join(",")}`,
      // A GeoJSON position, so it has at least two numbers (see LngLat).
      position: fromClusterSpace(feature.geometry.coordinates as LngLat, frame),
      locationIds,
      expansionZoom: index.getClusterExpansionZoom(clusterId),
    };
  });
}
