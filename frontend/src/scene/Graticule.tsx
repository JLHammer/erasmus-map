/*
 * Graticule: the latitude and longitude lines, switched on and tuned in the settings
 * panel (lib/settings.ts).
 */

import { useMemo } from "react";

import { useSettingsStore } from "../hooks/store/settingsStore";
import { geoLineSegments } from "../lib/geoLines";
import { graticuleLines, specialLines } from "../lib/graticule";
import { theme } from "../styles/theme";
import { GeoLineLayer } from "./GeoLines";

/** How much stronger the named lines are than the grid. */
const SPECIAL_EXTRA_OPACITY = 0.25;

export function Graticule() {
  const on = useSettingsStore((s) => s.graticule);
  const step = useSettingsStore((s) => s.graticuleStep);
  const opacity = useSettingsStore((s) => s.graticuleOpacity);
  const highlight = useSettingsStore((s) => s.graticuleSpecial);

  const grid = useMemo(
    () => geoLineSegments(graticuleLines(step, { skipZero: highlight })),
    [step, highlight],
  );
  const special = useMemo(() => geoLineSegments(specialLines()), []);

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
    </>
  );
}
