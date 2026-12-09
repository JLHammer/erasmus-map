/*
 * ClusterMarker: one marker for several nearby places (see lib/markers/clusters.ts).
 *
 * A round blue disc with the number of places in it, sized by that number (see
 * lib/markers/pinMarker.ts), centred on the middle of its places. MapMarker places it, keeps
 * it upright and fades it at the horizon. Bigger clusters draw on top of smaller
 * ones and of pins. What a tap does (zoom in, or expand) is up to the parent.
 */

import { CircleGeometry, PlaneGeometry } from "three";

import { RENDER_ORDER } from "../lib/map/renderOrder";
import { clusterSizePx, clusterTexture } from "../lib/markers/pinMarker";
import type { MapMarkerItem } from "../types/clusters";
import { MapMarker } from "./MapMarker";

/** At least a 48px finger target, also for the smallest disc. */
const MIN_HIT_RADIUS_PX = 24;

/** Geometries by disc size, shared by every cluster of that size. */
const geometries = new Map<number, { disc: PlaneGeometry; hit: CircleGeometry }>();

function geometriesFor(size: number) {
  let g = geometries.get(size);
  if (!g) {
    g = {
      disc: new PlaneGeometry(size, size),
      hit: new CircleGeometry(Math.max(MIN_HIT_RADIUS_PX, size / 2 + 4), 24),
    };
    geometries.set(size, g);
  }
  return g;
}

interface ClusterMarkerProps {
  cluster: Extract<MapMarkerItem, { kind: "cluster" }>;
  onTap: () => void;
}

export function ClusterMarker({ cluster, onTap }: ClusterMarkerProps) {
  const count = cluster.locationIds.length;
  const { disc, hit } = geometriesFor(clusterSizePx(count));
  return (
    <MapMarker
      lat={cluster.position.lat}
      lng={cluster.position.lng}
      geometry={disc}
      hitGeometry={hit}
      texture={clusterTexture(count)}
      renderOrder={RENDER_ORDER.pin + count}
      onTap={onTap}
    />
  );
}
