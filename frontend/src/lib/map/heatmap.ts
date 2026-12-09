/*
 * heatmap.ts: the look of the climate-zone layer (scene/Globe.tsx, scene/shaders/globe.ts).
 * Its setting is still called `heatmap`; on screen it's "climate zones".
 *
 * A colouring by latitude, hot at the equator and cold at the poles, so the tropics, the
 * temperate belts and the polar regions show at a glance. It's the sun's share of the
 * year, not measured temperatures: no ocean currents or mountains. Like the clouds it's
 * painted into the map's surface, so the pins, names and lines stay on top, and it comes
 * along onto the flat map.
 *
 * It colours the map rather than painting over it: each pixel keeps its brightness and
 * takes the zone's hue, so the land and sea stay readable and the night side stays dark.
 *
 * The zones meet at the tropics and the polar circles, which follow the Earth's tilt, in
 * a narrow blend (HEAT_BLEND_DEG), so the borders show; scene/Graticule.tsx draws those
 * four lines faintly while the layer is on. Inside each zone the colour runs from its
 * warm side to its cold side.
 *
 * The seasons: that run inside each zone is measured from the latitude under the sun,
 * not from the equator, so in June the hottest red sits on the Tropic of Cancer, the
 * northern belts warm up and the southern ones cool down; in December the other way
 * round. It follows the sky calendar's time. The borders stay put: the zones are where
 * they are all year.
 *
 * Each region is named in the middle of its band (HEAT_ZONES, placed by scene/Labels.tsx).
 */

import { theme } from "../../styles/theme";
import { AXIAL_TILT_DEG } from "./geo";

export interface HeatBand {
  /** Degrees from the equator, north or south, where the band starts and ends. */
  from: number;
  to: number;
  /** Its colour on the warm side (towards the sun) and on the cold side. */
  warm: string;
  cold: string;
}

const { heatmap } = theme.colors;

/** From the equator to the pole, in order, each starting where the last one ends. */
export const HEAT_BANDS: readonly HeatBand[] = [
  { from: 0, to: AXIAL_TILT_DEG, ...heatmap.tropics },
  { from: AXIAL_TILT_DEG, to: 90 - AXIAL_TILT_DEG, ...heatmap.temperate },
  { from: 90 - AXIAL_TILT_DEG, to: 90, ...heatmap.polar },
];

/** Half the width of the blend where two bands meet, in degrees of latitude. */
export const HEAT_BLEND_DEG = 2.5;

/**
 * How strongly the zone's hue replaces the map's (0–1). Kept light, so the map keeps
 * most of its own colours and the zones read as a gentle wash.
 */
export const HEAT_OPACITY = 0.3;
/** How much of it is left on the night side, so the city lights keep their colour. */
export const NIGHT_HEAT = 0.5;

/** The regions the layer shows, each named once (i18n/strings.ts). */
export type HeatZoneName = "tropics" | "temperate" | "arctic" | "antarctic";

export interface HeatZone {
  key: string;
  name: HeatZoneName;
  /** Where its name goes: the middle of its band, in degrees north (negative south). */
  lat: number;
}

const TEMPERATE_MIDDLE = 45;
const POLAR_MIDDLE = (90 - AXIAL_TILT_DEG + 90) / 2;

/** The five bands, from north to south. The temperate name shows in both belts. */
export const HEAT_ZONES: readonly HeatZone[] = [
  { key: "arctic", name: "arctic", lat: POLAR_MIDDLE },
  { key: "northTemperate", name: "temperate", lat: TEMPERATE_MIDDLE },
  { key: "tropics", name: "tropics", lat: 0 },
  { key: "southTemperate", name: "temperate", lat: -TEMPERATE_MIDDLE },
  { key: "antarctic", name: "antarctic", lat: -POLAR_MIDDLE },
];

/**
 * Where along its band a region's name is tried, in degrees east of the middle of the
 * view, in order: the middle first, then further out on either side, so a name that
 * would cover a pin, a panel or a button moves sideways instead of going.
 */
export const HEAT_ZONE_SHIFTS_DEG = [0, 12, -12, 24, -24, 36, -36, 48, -48];

/**
 * Where a latitude sits inside its band, 0 on the warm side to 1 on the cold side, with
 * the sun overhead at `sunLat` (both in degrees north). Mirrors heatColor in
 * scene/shaders/globe.ts, for the tests.
 */
export function bandPosition(lat: number, sunLat: number) {
  const band = bandAt(Math.abs(lat));
  const fromSun = Math.abs(lat - sunLat);
  return Math.min(1, Math.max(0, (fromSun - band.from) / (band.to - band.from)));
}

/** The band a distance from the equator falls in. */
export function bandAt(absLat: number): HeatBand {
  return HEAT_BANDS.find((b) => absLat < b.to) ?? HEAT_BANDS[HEAT_BANDS.length - 1]!;
}
