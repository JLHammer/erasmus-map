/*
 * SunTime: the sun-time lines (lib/sky/sunTime.ts), switched on in the right dock (the
 * `sunTime` setting). One line for every hour of local sun time, with the noon line,
 * under the sun, drawn stronger. Their hour labels are placed with the other names on
 * the map (Labels.tsx), so the two make room for each other.
 *
 * The lines are built once and turned to the sun every frame by the line shader
 * (lngShift on GeoLineLayer). They follow the sky's time, so a moment picked in the sky
 * calendar moves them with the sun and day and night. They move 15° an hour, too slowly
 * to see, so "Reduce motion" leaves them be.
 */

import { useMemo } from "react";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { geoLineSegments } from "../lib/map/geoLines";
import { skyDate } from "../lib/sky/skyTime";
import { hourLines, noonLine, noonLongitude } from "../lib/sky/sunTime";
import { theme } from "../styles/theme";
import { GeoLineLayer } from "./GeoLines";

/** Faint, so they don't cover the map. */
const HOUR_OPACITY = 0.35;
const NOON_OPACITY = 0.75;

/** Where the noon line is now, at the sky's time. */
const noonNow = () => noonLongitude(skyDate(useMapStore.getState().skyTimeOffsetMs));

export function SunTime() {
  const on = useSettingsStore((s) => s.sunTime);
  const hours = useMemo(() => geoLineSegments(hourLines()), []);
  const noon = useMemo(() => geoLineSegments(noonLine()), []);

  return (
    <>
      <GeoLineLayer
        segments={hours}
        color={theme.colors.sunTime}
        opacity={HOUR_OPACITY}
        lineWidth={1}
        visible={on}
        lngShift={noonNow}
      />
      <GeoLineLayer
        segments={noon}
        color={theme.colors.sunTime}
        opacity={NOON_OPACITY}
        lineWidth={2}
        visible={on}
        lngShift={noonNow}
      />
    </>
  );
}
