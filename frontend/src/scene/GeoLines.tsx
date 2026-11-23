/*
 * GeoLines: one layer of lines on the map, such as coastlines or country borders.
 *
 * Loads a GeoJSON file from public/geo/, cuts it into short segments that hug the
 * surface (geoLineSegments) and draws them with drei's <Line segments>, which has
 * real line widths. The points stay as (lat, lng, height): the patched line shader
 * (shaders/geoLine.ts) places them, so the lines unfold together with the globe
 * without any per-frame work in JavaScript.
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
import { geoLineSegments } from "../lib/geoLines";
import { easedMorph } from "../lib/morph";
import { makeGeoLineMaterial, type GeoLineUniforms } from "./shaders/geoLine";

interface GeoLinesProps {
  /** A GeoJSON FeatureCollection in public/, e.g. "/geo/coastlines.json". */
  url: string;
  color: string;
  opacity: number;
  /** In CSS pixels. */
  lineWidth: number;
}

export function GeoLines({ url, color, opacity, lineWidth }: GeoLinesProps) {
  const lineRef = useRef<ComponentRef<typeof Line>>(null);
  const uniforms = useRef<GeoLineUniforms | null>(null);

  // FileLoader returns text unless it's given another responseType.
  const text = useLoader(FileLoader, url) as string;

  const points = useMemo(() => {
    // An unchecked cast: the files are our own, prepared from Natural Earth (see README),
    // so they're trusted to be valid GeoJSON rather than validated at runtime.
    const collection = JSON.parse(text) as FeatureCollection;
    // <Line> takes a plain number array. It copies it into its own buffer once.
    return Array.from(geoLineSegments(collection));
  }, [text]);

  // Runs after drei's <Line> has created its material, before the first frame draws it.
  useLayoutEffect(() => {
    const line = lineRef.current;
    if (line) uniforms.current = makeGeoLineMaterial(line.material);
  }, []);

  useFrame(() => {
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

/** Starts downloading a layer's file before it first renders, like useTexture.preload. */
GeoLines.preload = (url: string) => useLoader.preload(FileLoader, url);
