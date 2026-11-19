/*
 * Pins: the markers for every location with current or upcoming activities.
 *
 * The locations come from Sanity (useMapLocations), already grouped and with their
 * coordinates validated. MapScene fetches them outside the Canvas and passes them
 * in. Places that would overlap on screen are grouped into clusters (lib/clusters.ts)
 * for the current whole zoom level, laid out for the current view (useClusterFrame).
 *
 * Tapping a cluster zooms in until it splits, like Mapbox and Leaflet do. Some
 * clusters never split within our zoom limits, because their places are almost on
 * top of each other (e.g. three in Barcelona, about 2 km apart, which is a pixel at
 * the closest zoom). Those expand instead: all their activities in one stack of
 * chips. Expanded locations are left out of clustering, so their pins stay visible
 * while the user zooms out (as Apple Maps keeps a selected marker out of clusters).
 *
 * During a 2D/3D switch the markers stay as they were when it started: the zoom
 * swings out and back and the layout changes view halfway, which would otherwise
 * split and merge clusters while everyone is watching the unfold. They catch up
 * once it lands.
 */

import { useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";

import { useMapStore } from "../hooks/store/mapStore";
import { useClusterFrame } from "../hooks/store/useClusterFrame";
import { useZoomLevel } from "../hooks/store/useZoomLevel";
import { buildClusterIndex, markersAt } from "../lib/clusters";
import { easedMorph, isMorphing } from "../lib/morph";
import { altitudeFromZoom, altitudeLimits, zoomFromAltitude } from "../lib/zoom";
import type { Activity } from "../sanity/groq/activities";
import type { MapMarkerItem } from "../types/clusters";
import type { MapLocation } from "../types/locations";
import { ClusterMarker } from "./ClusterMarker";
import { Pin } from "./Pin";

/**
 * How far past a cluster's expansion zoom to fly, so it has clearly split when the
 * camera lands, not right on the edge where floating-point could still round down.
 */
const SPLIT_MARGIN = 0.3;

interface PinsProps {
  locations: readonly MapLocation<Activity>[];
}

export function Pins({ locations }: PinsProps) {
  const viewportHeight = useThree((s) => s.size.height);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const zoom = useZoomLevel(viewportHeight);
  const frame = useClusterFrame();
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
  // A location expanded mid-switch is drawn below with the expanded pins, not twice.
  const markers = morphing
    ? held.filter((m) => m.kind === "cluster" || !expandedIds.includes(m.locationId))
    : live;
  const expanded = locations.filter((l) => expandedIds.includes(l.id));
  const byId = new Map(locations.map((l) => [l.id, l]));

  const openCluster = (cluster: Extract<MapMarkerItem, { kind: "cluster" }>) => {
    const s = useMapStore.getState();
    const closestZoom = zoomFromAltitude(altitudeLimits(easedMorph(s), aspect).min, viewportHeight);
    const splitZoom = cluster.expansionZoom + SPLIT_MARGIN;
    if (splitZoom <= closestZoom) {
      s.flyTo({ center: cluster.position, altitude: altitudeFromZoom(splitZoom, viewportHeight) });
    } else {
      s.expandLocations(cluster.locationIds, cluster.position);
    }
  };

  return (
    <>
      {markers.map((marker) => {
        if (marker.kind === "cluster") {
          return (
            <ClusterMarker key={marker.key} cluster={marker} onTap={() => openCluster(marker)} />
          );
        }
        const location = byId.get(marker.locationId);
        // Held markers may name a place a refresh just dropped.
        if (!location) return null;
        return (
          <Pin
            key={location.id}
            locationId={location.id}
            lat={location.position.lat}
            lng={location.position.lng}
            activityCount={location.activities.length}
          />
        );
      })}
      {expanded.map((location) => (
        <Pin
          key={location.id}
          locationId={location.id}
          lat={location.position.lat}
          lng={location.position.lng}
          activityCount={location.activities.length}
        />
      ))}
    </>
  );
}
