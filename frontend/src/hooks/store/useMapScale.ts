import { kmPerPixel, latAtScreenY, roundScale } from "../../lib/map/mapScale";
import { easedMorph } from "../../lib/map/morph";
import { useMapStore } from "./mapStore";

/**
 * Km per CSS pixel along the scale bar (ui/ScaleBar.tsx): upright or lying flat, and on
 * the flat map at `screenY`, its height on screen in CSS pixels (lib/map/mapScale.ts).
 * Rounded (roundScale), so it re-renders only when the scale changes, not on every
 * frame of a pinch or a drag.
 */
export function useMapScale(vertical: boolean, screenY: number) {
  return useMapStore((s) => {
    const height = window.innerHeight;
    const lat = latAtScreenY(s.center.lat, s.altitude, height, screenY);
    return roundScale(kmPerPixel(s.altitude, height, lat, easedMorph(s), vertical));
  });
}
