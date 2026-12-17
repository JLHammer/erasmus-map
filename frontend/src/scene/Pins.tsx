/*
 * Pins: the markers for every location with current or upcoming activities.
 *
 * The locations come from Sanity (useMapLocations), already grouped and with their
 * coordinates validated. MapScene fetches them outside the Canvas and passes them
 * in. Places that would overlap on screen are grouped into clusters (lib/markers/clusters.ts)
 * for the current whole zoom level, laid out for the current view (useMapMarkers).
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
 *
 * The dock's pin switch (the `pins` setting) fades out everything that belongs to the
 * pins: the markers (MapMarker), the city names (Labels), and the chips and the activity
 * panel (HtmlOverlay). They stay built, and can't be tapped from the moment it's off. An
 * expanded location collapses once they have faded, not before: collapsing puts its
 * pin back among the clusters, which would replace markers in the middle of the fade.
 */

import { useFrame, useThree } from "@react-three/fiber";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useFade } from "../hooks/useFade";
import { useMapMarkers } from "../hooks/useMapMarkers";
import { altitudeFromZoom, altitudeLimits, zoomFromAltitude } from "../lib/camera/zoom";
import { easedMorph } from "../lib/map/morph";
import { clusterSplitZoom } from "../lib/markers/clusters";
import type { Activity } from "../sanity/groq/activities";
import type { MapMarkerItem } from "../types/clusters";
import type { MapLocation } from "../types/locations";
import { ClusterMarker } from "./ClusterMarker";
import { Pin } from "./Pin";

/**
 * How far past the zoom level where a cluster splits to fly, so it has clearly split when
 * the camera lands, not right on the edge where floating-point could still round down.
 */
const SPLIT_MARGIN = 0.2;

interface PinsProps {
  locations: readonly MapLocation<Activity>[];
}

export function Pins({ locations }: PinsProps) {
  const viewportHeight = useThree((s) => s.size.height);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const { markers, expanded, byId } = useMapMarkers(locations);

  const shown = useSettingsStore((s) => s.pins);
  const fade = useFade(shown);
  useFrame(() => {
    if (shown || fade.current > 0) return;
    const s = useMapStore.getState();
    if (s.expandedLocationIds.length > 0) s.expandLocation(null);
  });

  const openCluster = (cluster: Extract<MapMarkerItem, { kind: "cluster" }>) => {
    const s = useMapStore.getState();
    const closestZoom = zoomFromAltitude(altitudeLimits(easedMorph(s), aspect).min, viewportHeight);
    const splitZoom = clusterSplitZoom(cluster.expansionZoom) + SPLIT_MARGIN;
    if (splitZoom <= closestZoom) {
      s.flyTo({ center: cluster.position, altitude: altitudeFromZoom(splitZoom, viewportHeight) });
    } else {
      s.expandLocations(cluster.locationIds, { flyTo: cluster.position });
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
