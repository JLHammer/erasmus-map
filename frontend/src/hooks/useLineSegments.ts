/*
 * useLineSegments: wide line segments, with real widths in CSS pixels (THREE.LineSegments
 * is always 1px), from three's own LineSegments2. Every two points in `positions` are one
 * segment. Render the line it returns with <primitive object={line} />.
 *
 * Not drei's <Line>: it doesn't take a Float32Array, so the points had to become a plain
 * array, which it then copied twice more, and it always works out the distances along
 * the line that only dashes need. For the map lines that took about 80–100 ms at load;
 * this way it takes about 5 ms.
 *
 * The geometry keeps `positions` as its buffer, without copying it, so a line whose
 * points are rewritten in place (the debug map seams) needs an array of its own.
 * Memoise it: a new array rebuilds the geometry.
 */

import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import { LineMaterial, type LineMaterialParameters } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";

import type { WideLine } from "../types/shaders";

/**
 * `material` is read once, when the line is made: set what changes (e.g. the opacity) on
 * line.material in useFrame. With `dashed`, the distances the dashes need are worked out too.
 */
export function useLineSegments(positions: Float32Array, material: LineMaterialParameters) {
  const geometry = useMemo(() => new LineSegmentsGeometry().setPositions(positions), [positions]);
  const [line] = useState(
    () => new LineSegments2(geometry, new LineMaterial(material)) as WideLine,
  );

  // Before the first frame draws it, and again whenever the points change.
  useLayoutEffect(() => {
    line.geometry = geometry;
    if (line.material.dashed) line.computeLineDistances();
    return () => geometry.dispose();
  }, [line, geometry]);

  // The line widths are in CSS pixels, so the material needs the canvas's size. three
  // doesn't keep it up to date for us.
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    line.material.resolution.set(size.width, size.height);
  }, [line, size]);

  // R3F doesn't dispose a <primitive>'s objects.
  useEffect(() => () => line.material.dispose(), [line]);

  return line;
}
