/*
 * Graticule: the latitude and longitude lines, switched on and tuned in the settings
 * panel (lib/overlay/settings.ts).
 *
 * While the climate zones are on (the `heatmap` setting), the tropics and the polar
 * circles are drawn faintly as well, to show where the zones meet, unless the named
 * lines already are.
 */

import { useMemo } from "react";

import { useSettingsStore } from "../hooks/store/settingsStore";
import { geoLineSegments } from "../lib/map/geoLines";
import { graticuleLines, specialLines, zoneBorderLines } from "../lib/map/graticule";
import { theme } from "../styles/theme";
import { GeoLineLayer } from "./GeoLines";

/** How much stronger the named lines are than the grid. */
const SPECIAL_EXTRA_OPACITY = 0.25;
/** The climate zones' borders: faint, as the colours already show the zones. */
const ZONE_BORDER_OPACITY = 0.3;

export function Graticule() {
  const on = useSettingsStore((s) => s.graticule);
  const step = useSettingsStore((s) => s.graticuleStep);
  const opacity = useSettingsStore((s) => s.graticuleOpacity);
  const highlight = useSettingsStore((s) => s.graticuleSpecial);
  const zones = useSettingsStore((s) => s.heatmap);

  const grid = useMemo(
    () => geoLineSegments(graticuleLines(step, { skipZero: highlight })),
    [step, highlight],
  );
  const special = useMemo(() => geoLineSegments(specialLines()), []);
  const zoneBorders = useMemo(() => geoLineSegments(zoneBorderLines()), []);

  return (
    <>
      <GeoLineLayer
        segments={grid}
        color={theme.colors.graticule}
        opacity={opacity}
        lineWidth={1}
        visible={on}
      />
      <GeoLineLayer
        segments={special}
        color={theme.colors.graticule}
        opacity={Math.min(1, opacity + SPECIAL_EXTRA_OPACITY)}
        lineWidth={1.5}
        visible={on && highlight}
      />
      <GeoLineLayer
        segments={zoneBorders}
        color={theme.colors.heatZoneLine}
        opacity={ZONE_BORDER_OPACITY}
        lineWidth={1}
        visible={zones && !(on && highlight)}
      />
    </>
  );
}
