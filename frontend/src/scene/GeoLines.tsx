/*
 * GeoLines: one layer of lines on the map, such as coastlines or country borders.
 *
 * GeoLineLayer draws lines it's given, as (lat, lng, height) points from
 * geoLineSegments, with drei's <Line segments>, which has real line widths. The
 * points stay as (lat, lng, height): the patched line shader (shaders/geoLine.ts)
 * places them, so the lines unfold together with the globe without any per-frame
 * work in JavaScript. GeoLines loads a layer from public/geo/ and draws it with
 * GeoLineLayer. The latitude and longitude lines are made in code instead
 * (Graticule.tsx), and use GeoLineLayer directly.
 *
 * A GeoLines layer has two files: a simplified one for most zooms and the full one
 * for close zooms (lib/lineDetail.ts). Both stay built, and they cross-fade, one
 * fading out as the other fades in, so the switch can't be seen. The shader's work
 * grows with the number of points, so zoomed out it does about half as much.
 *
 * The lines sit GEO_LINE_HEIGHT above the surface and use the depth buffer, so the
 * globe hides the ones on its far side.
 */

import { useLayoutEffect, useMemo, useRef, type ComponentRef } from "react";
import { Line } from "@react-three/drei";
import { useFrame, useLoader } from "@react-three/fiber";
import type { FeatureCollection } from "geojson";
import { FileLoader, MathUtils } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useFade } from "../hooks/useFade";
import { stepFade } from "../lib/fade";
import { geoLineSegments } from "../lib/geoLines";
import { wantsDetail } from "../lib/lineDetail";
import { easedMorph } from "../lib/morph";
import { zoomFromAltitude } from "../lib/zoom";
import type { GeoBuffer } from "../types/geo";
import { makeGeoLineMaterial, type GeoLineUniforms } from "./shaders/geoLine";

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
  // FileLoader returns text unless it's given another responseType.
  const [lowText, detailText] = useLoader(FileLoader, [url, detailUrl]) as string[];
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
}

export function GeoLineLayer({
  segments,
  color,
  opacity,
  lineWidth,
  visible = true,
  share,
}: GeoLineLayerProps) {
  // <Line> takes a plain number array. It copies it into its own buffer once.
  const points = useMemo(() => Array.from(segments), [segments]);
  const lineRef = useRef<ComponentRef<typeof Line>>(null);
  const uniforms = useRef<GeoLineUniforms | null>(null);

  // Runs after drei's <Line> has created its material, before the first frame draws it.
  useLayoutEffect(() => {
    const line = lineRef.current;
    if (line) uniforms.current = makeGeoLineMaterial(line.material);
  }, []);

  const fade = useFade(visible);

  useFrame(() => {
    const line = lineRef.current;
    if (line) {
      const shown = fade.current * (share ? share() : 1);
      line.visible = shown > 0;
      line.material.opacity = opacity * shown;
    }
    // CameraRig advances the morph earlier in the frame, so these are the values the globe uses.
    const u = uniforms.current;
    if (!u) return;
    const s = useMapStore.getState();
    u.uMorph.value = easedMorph(s);
    u.uCentralMeridian.value = s.centralMeridian * MathUtils.DEG2RAD;
    u.uOriginLat.value = s.originLat * MathUtils.DEG2RAD;
  });

  return (
    <Line
      ref={lineRef}
      points={points}
      segments
      color={color}
      lineWidth={lineWidth}
      transparent
      opacity={opacity}
      // Overlapping lines blend instead of hiding each other.
      depthWrite={false}
      // three computes the bounds from the raw (lat, lng, height) numbers, which would cull wrongly.
      frustumCulled={false}
    />
  );
}

/** Starts downloading a layer's files before it first renders, like useTexture.preload. */
GeoLines.preload = (...urls: string[]) => urls.forEach((url) => useLoader.preload(FileLoader, url));
