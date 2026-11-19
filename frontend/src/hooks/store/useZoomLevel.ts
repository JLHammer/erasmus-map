import { zoomFromAltitude } from "../../lib/zoom";
import { useMapStore } from "./mapStore";

/**
 * The whole web-map zoom level for clustering. Re-renders only when it crosses a
 * whole level, not on every frame of a pinch. viewportHeight is in CSS pixels.
 */
export function useZoomLevel(viewportHeight: number) {
  return useMapStore((s) => Math.floor(zoomFromAltitude(s.altitude, viewportHeight)));
}
