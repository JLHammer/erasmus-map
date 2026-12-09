/*
 * labels.ts: which place names show on the map, and where.
 *
 * Three kinds of label:
 * - Country names, at Natural Earth's label point for each country (see
 *   scripts/build-country-labels.mjs). Each shows from its own zoom level, so
 *   zoomed out only the big countries are named, and the small ones join in as
 *   the user zooms in.
 * - City names, under the pins of locations with activities. Only under a single
 *   location's pin, never under a cluster, so they also appear as the user zooms
 *   in and clusters split. Cities have no names of their own here: the location's
 *   city comes from Sanity.
 * - Captions: a country's name under one of its markers, when its own label point
 *   has no room for it. That's often covered by the country's own pins, and those
 *   are the countries this map is about. See countryCaptions.
 *
 * Labels never overlap each other, the markers, or the open panels and the controls
 * over the map. Every frame the scene places them in priority order (the panels and
 * controls, pins and clusters first, then city names, the names of the countries with
 * activities, their captions, and the other countries by importance), and a label
 * that would touch one already placed is left out. LabelPlacer does that.
 * Left-out labels fade out rather than vanish, so a label crossing another one
 * doesn't flicker.
 *
 * Names come from countryNames.ts in the screen's language, as in the activity panel.
 * All sizes are CSS pixels, measured from the top-left corner of the canvas.
 */

import type { MapMarkerItem } from "../../types/clusters";
import type { LatLng } from "../../types/geo";
import type { ScreenBox, ScreenPoint } from "../../types/screen";
import { fadeToward } from "../map/fade";

/** A country's label, as stored in public/geo/country-labels.json. */
export interface CountryLabel {
  /** ISO 3166-1 alpha-2, e.g. "DK". */
  code: string;
  position: LatLng;
  /** The web-map zoom level (see zoomFromAltitude) from which the name shows. */
  minZoom: number;
  /** Natural Earth's label rank: 1 for the most important countries, higher for smaller ones. */
  rank: number;
}

/** A country's name to write under one of its markers. */
export interface CountryCaption {
  /** ISO 3166-1 alpha-2, e.g. "ES". */
  code: string;
  marker: MapMarkerItem;
}

/**
 * Natural Earth's MIN_LABEL counts zoom levels for 256 px map tiles. Our zoom levels
 * use supercluster's 512 px (see TILE_SIZE in zoom.ts), which is one level less for
 * the same view. A small extra delay keeps the zoomed-out globe calm: the
 * collision test thins the labels out as well, but it doesn't know which countries
 * matter.
 */
const COUNTRY_ZOOM_OFFSET = -1 + 0.4;

/** City names show from this zoom level, about when a single country fills the screen. */
export const CITY_MIN_ZOOM = 3.5;

/**
 * Parses public/geo/country-labels.json. Our own file, so it's trusted to have the
 * right shape: entries that don't are skipped rather than crashing the map.
 */
export function parseCountryLabels(rows: unknown): CountryLabel[] {
  if (!Array.isArray(rows)) return [];
  const labels: CountryLabel[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 5) continue;
    const [code, lat, lng, minLabel, rank] = row;
    if (typeof code !== "string" || ![lat, lng, minLabel, rank].every(Number.isFinite)) continue;
    labels.push({ code, position: { lat, lng }, minZoom: minLabel + COUNTRY_ZOOM_OFFSET, rank });
  }
  // Most important first, which is the order they're placed in.
  return labels.sort((a, b) => a.rank - b.rank || a.minZoom - b.minZoom);
}

const markerLocationIds = (marker: MapMarkerItem) =>
  marker.kind === "cluster" ? marker.locationIds : [marker.locationId];

/**
 * The captions for these markers: at most one per country, under the marker that holds
 * the most of its places. A cluster with places in several countries gets none: two
 * names under one marker read as a mistake, e.g. "Germany, Sweden" over Denmark.
 * `countryOf` gives the country code of a location.
 */
export function countryCaptions(
  markers: readonly MapMarkerItem[],
  countryOf: (locationId: string) => string | null | undefined,
): CountryCaption[] {
  const best = new Map<string, { marker: MapMarkerItem; ids: readonly string[]; first: string }>();
  for (const marker of markers) {
    const ids = markerLocationIds(marker);
    const [first] = ids;
    if (first === undefined) continue;
    const code = countryOf(first);
    if (!code || ids.some((id) => countryOf(id) !== code)) continue;
    const current = best.get(code);
    // On a tie always the same one, so the caption stays put when the clusters are rebuilt.
    const better =
      !current ||
      ids.length > current.ids.length ||
      (ids.length === current.ids.length && first < current.first);
    if (better) best.set(code, { marker, ids, first });
  }
  return [...best].map(([code, { marker }]) => ({ code, marker }));
}

/** The zoom level a caption shows up to: a pin's gives way to its city name, a cluster has none. */
export function captionMaxZoom(marker: MapMarkerItem) {
  return marker.kind === "cluster" ? Infinity : CITY_MIN_ZOOM;
}

/** A box of `width` × `height` with its top-left corner `offset` away from `point`. */
export function boxAt(
  point: ScreenPoint,
  offset: ScreenPoint,
  width: number,
  height: number,
): ScreenBox {
  const left = point.x + offset.x;
  const top = point.y + offset.y;
  return { left, top, right: left + width, bottom: top + height };
}

/** Space kept free around each label, so neighbouring names don't run into each other. */
export const LABEL_PADDING_PX = 4;

const overlaps = (a: ScreenBox, b: ScreenBox) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Places boxes one by one, in priority order: a box is placed only when it overlaps
 * none of the boxes placed before it. Reset it at the start of every frame.
 */
export class LabelPlacer {
  private placed: ScreenBox[] = [];

  reset() {
    this.placed.length = 0;
  }

  /** Reserves a box without checking it, e.g. for a marker that is always drawn. */
  block(box: ScreenBox) {
    this.placed.push(box);
  }

  /**
   * Places the box if it overlaps nothing placed so far (with `padding` around it), and
   * says if it did.
   */
  tryPlace(box: ScreenBox, padding = LABEL_PADDING_PX) {
    const padded = {
      left: box.left - padding,
      top: box.top - padding,
      right: box.right + padding,
      bottom: box.bottom + padding,
    };
    if (this.placed.some((p) => overlaps(padded, p))) return false;
    this.placed.push(box);
    return true;
  }
}

/** True when any part of the box is on a screen of this size. */
export function isOnScreen(box: ScreenBox, width: number, height: number) {
  return box.right > 0 && box.left < width && box.bottom > 0 && box.top < height;
}

/**
 * Seconds a label takes to fade fully in when there's room for it. Slow enough that a
 * name turning up in the middle of the globe doesn't pop, quick enough that names can
 * be read in a fast drag (at 0.8, only half of them are ever fully in).
 */
export const LABEL_FADE_IN_SECONDS = 0.5;

/** Seconds a label takes to fade out when it's left out: quick, as another one takes its space. */
export const LABEL_FADE_OUT_SECONDS = 0.25;

/**
 * How far a label has faded in (0–1), `dt` seconds later. `instant` puts a placed label
 * straight in, for while its layer is being switched on: the layer's own fade
 * (lib/map/fade.ts) is quicker, and shows it.
 */
export function stepLabelFade(current: number, placed: boolean, dt: number, instant: boolean) {
  if (placed && instant) return 1;
  return placed
    ? fadeToward(current, 1, dt, LABEL_FADE_IN_SECONDS)
    : fadeToward(current, 0, dt, LABEL_FADE_OUT_SECONDS);
}

/**
 * Splits a name into at most two lines when it's wider than `maxWidth`, at the
 * space that makes the lines most even ("Bosnien-Hercegovina" stays whole,
 * "Den Centralafrikanske Republik" becomes two lines). `measure` gives a text's width.
 */
export function wrapLabel(text: string, maxWidth: number, measure: (text: string) => number) {
  if (measure(text) <= maxWidth) return [text];
  const words = text.split(" ");
  if (words.length < 2) return [text];
  let best: string[] = [text];
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const width = Math.max(...lines.map(measure));
    if (width < bestWidth) {
      best = lines;
      bestWidth = width;
    }
  }
  return best;
}
