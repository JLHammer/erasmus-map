/*
 * pinMarker.ts: what a location's pin looks like.
 *
 * The pin is an upright teardrop, like the markers in Apple Maps or Cesium's
 * PinBuilder: a round head with a white dot in it and a point whose tip touches the
 * location, with a small shadow under the tip. A location with several activities
 * gets a red count badge on the head. The pin of the expanded location turns red-
 * orange, grows (EXPANDED_SCALE) and gets a soft white halo, so it stands out by
 * more than its colour.
 *
 * Each look is drawn once on a 2D canvas and shared as a texture: one quad per pin
 * then shows the whole marker, badge included. The canvas uses the system font, so
 * the count needs no font download (drei's <Text> fetches its default font from a
 * CDN, which the kiosk shouldn't depend on) and nothing has to suspend.
 *
 * Clusters (several nearby places) get a different shape on purpose, so the two
 * read differently at a glance: a round blue disc with the number of places inside
 * and a white ring. It grows in three steps with that number (Mapbox-style size
 * steps, one colour), rather than changing colour, which wouldn't mean anything to
 * a passer-by.
 *
 * All sizes are CSS pixels. scene/Pin.tsx scales the quad by world units per pixel,
 * so the pin keeps the same size on screen at every zoom.
 */

import { CanvasTexture, SRGBColorSpace } from "three";

import { theme } from "../styles/theme";
import type { MapMarkerItem } from "../types/clusters";
import type { ScreenPoint, ScreenSize } from "../types/screen";
import type { ScreenBox } from "./labels";

/** The quad the pin is drawn on. Room for the halo and the badge around the head. */
export const PIN_SIZE_PX: ScreenSize = { width: 44, height: 48 };
/** The tip, which touches the location, measured from the quad's top-left corner. */
export const PIN_TIP_PX: ScreenPoint = { x: 22, y: 45 };
/** How far the head's centre is above the tip. The chips line up with it. */
export const PIN_HEAD_HEIGHT_PX = 23;
/** The expanded location's pin is drawn this much bigger. */
export const EXPANDED_SCALE = 1.3;

const HEAD_RADIUS_PX = 11;
const OUTLINE_PX = 2.5;
/** The white dot in the head. */
const GLYPH_RADIUS_PX = 3.5;
/** Width of the halo around the expanded pin's head, outside the outline. */
const HALO_PX = 5;
const BADGE_RADIUS_PX = 8;
/** The ground shadow under the tip, an ellipse. */
const SHADOW_RADII_PX = { x: 5, y: 2 };

/** Drawn at 4x, so the pin stays sharp on high-DPI screens and when it grows. */
const RESOLUTION = 4;

const head: ScreenPoint = { x: PIN_TIP_PX.x, y: PIN_TIP_PX.y - PIN_HEAD_HEIGHT_PX };

/**
 * Traces the teardrop: straight sides from the tip that meet the head's circle at a
 * tangent, so the outline has no corners except the tip.
 */
function traceTeardrop(ctx: CanvasRenderingContext2D) {
  // The angle between "straight down" from the head's centre and each tangent point.
  const tangent = Math.acos(HEAD_RADIUS_PX / PIN_HEAD_HEIGHT_PX);
  const down = Math.PI / 2; // canvas y points down
  ctx.beginPath();
  ctx.moveTo(PIN_TIP_PX.x, PIN_TIP_PX.y);
  // From the right tangent point, the long way over the top to the left one.
  ctx.arc(head.x, head.y, HEAD_RADIUS_PX, down - tangent, down + tangent - 2 * Math.PI, true);
  ctx.closePath();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: string) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawPin(ctx: CanvasRenderingContext2D, count: number, expanded: boolean) {
  const { colors, fonts } = theme;

  // Ground shadow, so the upright pin looks like it stands on the map.
  ctx.beginPath();
  ctx.ellipse(PIN_TIP_PX.x, PIN_TIP_PX.y, SHADOW_RADII_PX.x, SHADOW_RADII_PX.y, 0, 0, 2 * Math.PI);
  ctx.fillStyle = colors.shadow;
  ctx.fill();

  if (expanded) circle(ctx, head.x, head.y, HEAD_RADIUS_PX + OUTLINE_PX + HALO_PX, colors.pinHalo);

  // The outline is the outer half of a doubled stroke: the fill covers the inner half.
  traceTeardrop(ctx);
  ctx.lineJoin = "round";
  ctx.lineWidth = 2 * OUTLINE_PX;
  ctx.strokeStyle = colors.pinOutline;
  ctx.stroke();
  ctx.fillStyle = expanded ? colors.pinExpanded : colors.pin;
  ctx.fill();

  circle(ctx, head.x, head.y, GLYPH_RADIUS_PX, colors.pinOutline);

  if (count > 1) {
    const offset = 0.8 * HEAD_RADIUS_PX; // up and to the right, overlapping the head's edge
    const badge = { x: head.x + offset, y: head.y - offset };
    circle(ctx, badge.x, badge.y, BADGE_RADIUS_PX, colors.badge);
    const label = count > 99 ? "99+" : String(count);
    ctx.fillStyle = colors.badgeText;
    ctx.font = `700 ${label.length > 1 ? 8.5 : 10.5}px ${fonts.body}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Middle-baseline text sits a little high in most fonts, so nudge it down.
    ctx.fillText(label, badge.x, badge.y + 0.75);
  }
}

/** Textures by look, drawn once each and shared by every pin that looks the same. */
const textures = new Map<string, CanvasTexture>();

/**
 * The texture for a pin with `count` activities (a badge from 2 up), expanded or not.
 * Shared, so never dispose it.
 */
export function pinTexture(count: number, expanded: boolean) {
  const badge = count > 1 ? count : 1;
  const key = `${badge}:${expanded}`;
  let texture = textures.get(key);
  if (texture) return texture;

  const canvas = document.createElement("canvas");
  canvas.width = PIN_SIZE_PX.width * RESOLUTION;
  canvas.height = PIN_SIZE_PX.height * RESOLUTION;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(RESOLUTION, RESOLUTION);
  drawPin(ctx, badge, expanded);

  texture = new CanvasTexture(canvas);
  // The Canvas is `flat`, so with the sRGB colour space the theme colours come out exact.
  texture.colorSpace = SRGBColorSpace;
  // Premultiplied, so the transparent edges don't blend into dark fringes when shrunk.
  texture.premultiplyAlpha = true;
  textures.set(key, texture);
  return texture;
}

/** A cluster disc's diameter: three size steps by how many places it holds. */
export function clusterSizePx(count: number) {
  if (count >= 10) return 52;
  if (count >= 5) return 44;
  return 36;
}

/**
 * The space a pin takes up around its tip: its head and the count badge up and to
 * the right. It ends at the tip, so a city name under the
 * pin doesn't count as overlapping its own pin.
 */
const PIN_BOX = { left: -14, right: 17, top: -40, bottom: 0 };

/** The space a marker takes up on screen around the point it marks: a cluster's disc, or a pin `scale` times its size. */
export function markerBox(marker: MapMarkerItem | null, point: ScreenPoint, scale = 1): ScreenBox {
  if (marker?.kind === "cluster") {
    const half = clusterSizePx(marker.locationIds.length) / 2;
    return {
      left: point.x - half,
      top: point.y - half,
      right: point.x + half,
      bottom: point.y + half,
    };
  }
  return {
    left: point.x + PIN_BOX.left * scale,
    top: point.y + PIN_BOX.top * scale,
    right: point.x + PIN_BOX.right * scale,
    bottom: point.y + PIN_BOX.bottom * scale,
  };
}

const CLUSTER_RING_PX = 2.5;

/** The texture for a cluster of `count` places: a disc of clusterSizePx(count). Shared, so never dispose it. */
export function clusterTexture(count: number) {
  const key = `cluster:${count}`;
  let texture = textures.get(key);
  if (texture) return texture;

  const size = clusterSizePx(count);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * RESOLUTION;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(RESOLUTION, RESOLUTION);
  const { colors, fonts } = theme;
  const middle = size / 2;
  circle(ctx, middle, middle, middle, colors.pinOutline);
  circle(ctx, middle, middle, middle - CLUSTER_RING_PX, colors.cluster);
  const label = count > 99 ? "99+" : String(count);
  ctx.fillStyle = colors.clusterText;
  ctx.font = `700 ${Math.round(size * (label.length > 2 ? 0.3 : 0.4))}px ${fonts.body}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, middle, middle + size * 0.03);

  texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.premultiplyAlpha = true;
  textures.set(key, texture);
  return texture;
}
