import { clusterLevel } from "../../lib/clusters";
import { zoomFromAltitude } from "../../lib/zoom";
import { useMapStore } from "./mapStore";

/**
 * The whole web-map zoom level for clustering (clusterLevel). Re-renders only when that
 * changes, not on every frame of a pinch. viewportHeight is in CSS pixels.
 */
export function useZoomLevel(viewportHeight: number) {
  return useMapStore((s) => clusterLevel(zoomFromAltitude(s.altitude, viewportHeight)));
}
