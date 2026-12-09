/*
 * GeoLines: one layer of lines on the map, such as coastlines or country borders.
 *
 * GeoLineLayer draws lines it's given, as (lat, lng, height) points from
 * geoLineSegments, as wide line segments (useLineSegments), which have real line widths. The
 * points stay as (lat, lng, height): the patched line shader (shaders/geoLine.ts)
 * places them, so the lines unfold together with the globe without any per-frame
 * work in JavaScript. GeoLines loads a layer from public/geo/ and draws it with
 * GeoLineLayer. The latitude and longitude lines are made in code instead
 * (Graticule.tsx), and use GeoLineLayer directly.
 *
 * A GeoLines layer has two files: a simplified one for most zooms and the full one
 * for close zooms (lib/map/lineDetail.ts). Both stay built, and they cross-fade, one
 * fading out as the other fades in, so the switch can't be seen. The shader's work
 * grows with the number of points, so zoomed out it does about half as much. Both are
 * drawn on the first frame, the hidden one unseen, so the first close zoom doesn't
 * have to send the full level to the graphics card.
 *
 * The lines sit GEO_LINE_HEIGHT above the surface and use the depth buffer, so the
 * globe hides the ones on its far side.
 */

import { useMemo, useRef, useState } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import type { FeatureCollection } from "geojson";
import { FileLoader, MathUtils } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useFade } from "../hooks/useFade";
import { useLineSegments } from "../hooks/useLineSegments";
import { zoomFromAltitude } from "../lib/camera/zoom";
import { stepFade } from "../lib/map/fade";
import { geoLineSegments } from "../lib/map/geoLines";
import { wantsDetail } from "../lib/map/lineDetail";
import type { GeoBuffer } from "../types/geo";
import { writeFrameUniforms } from "./shaders/geo";
import { makeGeoLineMaterial } from "./shaders/geoLine";

interface LineStyle {
  color: string;
  opacity: number;
  /** In CSS pixels. */
  lineWidth: number;
  /** False fades the layer out (see useFade). It stays built, so showing it again is cheap. */
  visible?: boolean;
}

interface GeoLinesProps extends LineStyle {
  /** A GeoJSON FeatureCollection in public/, simplified, e.g. "/geo/coastlines-low.json". */
  url: string;
  /** The same lines in full detail, for close zooms, e.g. "/geo/coastlines.json". */
  detailUrl: string;
}

/** Parses one of our GeoJSON files into line segments. */
function useSegments(text: string) {
  return useMemo(() => {
    // An unchecked cast: the files are our own, prepared from Natural Earth (see README),
    // so they're trusted to be valid GeoJSON rather than validated at runtime.
    const collection = JSON.parse(text) as FeatureCollection;
    return geoLineSegments(collection);
  }, [text]);
}

export function GeoLines({ url, detailUrl, ...style }: GeoLinesProps) {
  // FileLoader returns text unless it's given another responseType: one per URL.
  const [lowText, detailText] = useLoader(FileLoader, [url, detailUrl]) as [string, string];
  const low = useSegments(lowText);
  const detail = useSegments(detailText);

  // How far the full level has faded in (0–1). The simplified one shows the rest.
  const detailShare = useRef(0);
  const showingDetail = useRef(false);
  useFrame(({ size }, delta) => {
    const zoom = zoomFromAltitude(useMapStore.getState().altitude, size.height);
    showingDetail.current = wantsDetail(zoom, showingDetail.current);
    const { reduceMotion } = useSettingsStore.getState();
    detailShare.current = stepFade(detailShare.current, showingDetail.current, delta, reduceMotion);
  });

  return (
    <>
      <GeoLineLayer segments={low} share={() => 1 - detailShare.current} {...style} />
      <GeoLineLayer segments={detail} share={() => detailShare.current} {...style} />
    </>
  );
}

interface GeoLineLayerProps extends LineStyle {
  /** From geoLineSegments. Memoise it: a new buffer rebuilds the lines. */
  segments: GeoBuffer;
  /**
   * This layer's part of the opacity (0–1), read every frame: GeoLines cross-fades its
   * two levels with it. At 0 the lines aren't drawn at all.
   */
  share?: () => number;
  /**
   * Degrees to turn the whole layer east about the poles, read every frame: the
   * sun-time lines follow the sun with it (SunTime.tsx). None leaves the layer put.
   */
  lngShift?: () => number;
}

export function GeoLineLayer({
  segments,
  color,
  opacity,
  lineWidth,
  visible = true,
  share,
  lngShift,
}: GeoLineLayerProps) {
  const line = useLineSegments(segments, {
    color,
    linewidth: lineWidth,
    transparent: true,
    opacity,
    // Overlapping lines blend instead of hiding each other.
    depthWrite: false,
  });
  // Made once with the line, so it's patched before the first frame draws it.
  const [uniforms] = useState(() => makeGeoLineMaterial(line.material));

  const fade = useFade(visible);
  // Whether the lines have been drawn once, and so are on the graphics card.
  const uploaded = useRef(false);

  useFrame(() => {
    const shown = fade.current * (share ? share() : 1);
    // three sends a line's points to the graphics card the first time it's drawn. The
    // full-detail level is hidden until the first close zoom, and sending it then held
    // up that frame by about 0.1 s. So every layer is drawn on its first frame, unseen
    // at opacity 0 if it's hidden, while the map is loading anyway.
    line.visible = shown > 0 || !uploaded.current;
    uploaded.current = true;
    line.material.opacity = opacity * shown;
    writeFrameUniforms(uniforms, useMapStore.getState());
    uniforms.uLngShift.value = (lngShift?.() ?? 0) * MathUtils.DEG2RAD;
  });

  return (
    // three computes the bounds from the raw (lat, lng, height) numbers, which would cull
    // wrongly.
    <primitive object={line} frustumCulled={false} />
  );
}

/** Starts downloading a layer's files before it first renders, like useTexture.preload. */
GeoLines.preload = (...urls: string[]) => urls.forEach((url) => useLoader.preload(FileLoader, url));
