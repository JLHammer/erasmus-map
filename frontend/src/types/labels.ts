/*
 * labels.ts: types for the names on the map: countries and cities (lib/labels.ts,
 * lib/labelTexture.ts, scene/Labels.tsx) and the debug overlay's line names
 * (lib/lineLabels.ts).
 */

import type { CanvasTexture } from "three";

import type { MapMarkerItem } from "./clusters";
import type { LatLng } from "./geo";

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

/** Which kind of name a label is: they're drawn in different sizes and colours. */
export type LabelKind = "country" | "city";

/** A label's texture and its size on screen in CSS pixels. */
export interface LabelImage {
  texture: CanvasTexture;
  width: number;
  height: number;
}

/** Which side of its line a name in the debug overlay sits on. */
export type LabelSide = "left" | "right";
