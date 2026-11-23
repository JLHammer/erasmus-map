/*
 * Graticule: the latitude and longitude lines, switched on and tuned in the settings
 * panel (lib/settings.ts).
 *
 * Two layers of the same lines as the coastlines (GeoLineLayer), so they unfold with
 * the map in exactly the same way: the even grid, faint, and the lines with names
 * (equator, tropics, polar circles, prime meridian) a little stronger. While those
 * are highlighted, the grid leaves out its own equator and prime meridian, so they
 * aren't drawn twice.
 *
 * Made in code (lib/graticule.ts), so there's no file to load. Switched off, the
 * layers stay built and are only hidden, so switching them on again is instant.
 * Changing the step rebuilds the grid; the opacity is only a material value.
 *
 * Drawn before the coastlines in MapScene, so it sits under them.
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
