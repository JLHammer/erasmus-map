/*
 * labelTexture.ts: what a name on the map looks like (see labels.ts).
 *
 * - Country names: small capitals with wide letter spacing, in a soft white, as on
 *   printed maps. A bit bigger for the most important countries. Long names wrap
 *   onto two lines.
 * - City names: bold white, under the location's pin.
 * - The sun-time lines' hours: semibold, in the lines' pale yellow.
 * - The climate zones' names: italic spaced-out capitals, each in a pale tint of its
 *   zone's hue, so they don't read as countries.
 * - The debug overlay's line names: bold, in their line's colour.
 *
 * All have a dark halo, so they read over the bright day side of the globe, the
 * night side and the coastlines alike.
 *
 * Like the pins (pinMarker.ts), each name is drawn once on a 2D canvas in the system
 * font and shared as a texture, so it needs no font download and nothing suspends.
 * The scene scales its quad by world units per pixel, so it keeps its size on
 * screen at every zoom.
 */

import { theme } from "../../styles/theme";
import type { LabelImage } from "../../types/labels";
import { drawTexture } from "../map/canvasTexture";
import type { HeatZoneName } from "../map/heatmap";
import { wrapLabel } from "./labels";

/** Which kind of name a label is: they're drawn in different sizes and colours. */
export type LabelKind = "country" | "city" | "sunTimeHour";

/** Drawn at 3x: sharp on high-DPI screens, and still small enough for a couple of hundred names. */
const RESOLUTION = 3;
/** Width of the halo around the letters. */
const HALO_PX = 3;
/** Country names wider than this wrap onto two lines. */
const COUNTRY_MAX_WIDTH_PX = 120;

interface LabelStyle {
  font: string;
  /** Extra space between letters, in CSS pixels. */
  letterSpacing: number;
  lineHeight: number;
  color: string;
}

function styleFor(kind: LabelKind, rank: number): LabelStyle {
  const { colors, fonts, fontWeight, mapTextPx } = theme;
  if (kind === "city") {
    const font = `${fontWeight.semibold} ${mapTextPx.city}px ${fonts.body}`;
    return { font, letterSpacing: 0, lineHeight: 16, color: colors.text };
  }
  if (kind === "sunTimeHour") {
    const font = `${fontWeight.semibold} ${mapTextPx.sunTimeHour}px ${fonts.body}`;
    return { font, letterSpacing: 0, lineHeight: 16, color: colors.sunTime };
  }
  const size =
    rank <= 2
      ? mapTextPx.countryLarge
      : rank <= 4
        ? mapTextPx.countryMedium
        : mapTextPx.countrySmall;
  return {
    font: `${fontWeight.semibold} ${size}px ${fonts.body}`,
    letterSpacing: size * 0.12,
    lineHeight: Math.round(size * 1.25),
    color: colors.countryLabel,
  };
}

/** Shared between textures, only for measuring. */
let measureContext: CanvasRenderingContext2D | null = null;

function setUp(ctx: CanvasRenderingContext2D, style: LabelStyle) {
  ctx.font = style.font;
  ctx.letterSpacing = `${style.letterSpacing}px`;
}

/** Images by style and text. Shared by every label that looks the same. */
const images = new Map<string, LabelImage>();

/**
 * The image for a label's text. `rank` only matters for country names (see
 * CountryLabel). Shared, so never dispose its texture.
 */
export function labelImage(text: string, kind: LabelKind, rank = 1): LabelImage {
  return drawImage(
    text,
    styleFor(kind, rank),
    kind === "country" ? COUNTRY_MAX_WIDTH_PX : Infinity,
  );
}

/** The image for a climate zone's name (Labels.tsx). Shared, like labelImage's. */
export function heatZoneLabelImage(text: string, zone: HeatZoneName): LabelImage {
  const { colors, fonts, fontWeight, mapTextPx } = theme;
  const size = mapTextPx.heatZone;
  const style = {
    font: `italic ${fontWeight.semibold} ${size}px ${fonts.body}`,
    letterSpacing: size * 0.2,
    lineHeight: Math.round(size * 1.25),
    color: colors.heatZoneLabel[zone],
  };
  return drawImage(text, style, Infinity);
}

/**
 * The image for a line's name in the debug overlay (scene/debug/MapSeams.tsx). Shared,
 * like labelImage's.
 */
export function lineLabelImage(text: string, color: string): LabelImage {
  const { fonts, fontWeight, mapTextPx } = theme;
  const font = `${fontWeight.bold} ${mapTextPx.debugLine}px ${fonts.body}`;
  const style = { font, letterSpacing: 0, lineHeight: 18, color };
  return drawImage(text, style, Infinity);
}

/** Draws a text in a style, on two lines when it's wider than `maxWidth`. */
function drawImage(text: string, style: LabelStyle, maxWidth: number): LabelImage {
  const key = `${style.font}:${style.color}:${maxWidth}:${text}`;
  let image = images.get(key);
  if (image) return image;

  measureContext ??= document.createElement("canvas").getContext("2d")!;
  setUp(measureContext, style);
  // Letter spacing is also added after the last letter, which would push the text off centre.
  const measure = (line: string) =>
    measureContext!.measureText(line).width - (line ? style.letterSpacing : 0);
  const lines = wrapLabel(text, maxWidth, measure);

  const width = Math.ceil(Math.max(...lines.map(measure)) + 2 * HALO_PX);
  const height = Math.ceil(lines.length * style.lineHeight + 2 * HALO_PX);
  const texture = drawTexture(width, height, RESOLUTION, (ctx) => {
    setUp(ctx, style);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2 * HALO_PX;
    ctx.strokeStyle = theme.colors.labelHalo;
    ctx.fillStyle = style.color;
    lines.forEach((line, i) => {
      // Centred, with the trailing letter spacing (see measure) taken back off.
      const x = width / 2 + style.letterSpacing / 2;
      const y = HALO_PX + (i + 0.5) * style.lineHeight;
      // The halo is the outer half of a doubled stroke: the fill covers the inner half.
      ctx.strokeText(line, x, y);
      ctx.fillText(line, x, y);
    });
  });
  image = { texture, width, height };
  images.set(key, image);
  return image;
}
