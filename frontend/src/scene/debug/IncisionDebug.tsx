/*
 * Debug overlay: where the globe is cut open, and where the map image
 * wraps round, drawn on top of everything (through the globe), so it can be seen
 * from any angle, in both views and during the switch.
 *
 * - Magenta line: the incision. The frame's meridian 180° from the unfold point,
 *   where the globe is cut open (see toFrame in lib/geo.ts). On the flat map it's
 *   the left and right edges.
 * - Yellow dots: the frame's poles, which stretch into the flat map's top and
 *   bottom edges.
 * - Green dot: the unfold point (unfoldLat, unfoldLng), the middle of the unfold.
 * - Cyan line: the image's edge, the date line (180°), where the map texture
 *   wraps round. Before the unfold frame existed it was the same line as the
 *   incision.
 *
 * What it shows depends on the state:
 * - On the globe at rest: a live preview of the cut the next press would make, with
 *   the unfold point under the camera and the incision right behind it. (The real
 *   unfold point only moves when the toggle is pressed.) Turn the globe and it follows.
 * - During a switch and on the flat map: the real cut, as the scene uses it.
 * The image's edge is fixed to the texture, so it only ever turns with the globe.
 * Everything is drawn through the globe; the parts on its far side are faded.
 *
 * It's only mounted while debug mode is on (the "Debug mode" button, debugStore.ts),
 * so it costs nothing otherwise. Its colours are theme.colors.debug in styles/theme.ts.
 */

import { useRef, type ComponentRef } from "react";
import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  CircleGeometry,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type InterleavedBufferAttribute,
} from "three";

import { useMapStore } from "../../hooks/store/mapStore";
import {
  cameraFacing,
  directionToLatLng,
  latLngToDirection,
  latLngToPosition,
  toFrame,
  wrapLng,
} from "../../lib/geo";
import { easedMorph } from "../../lib/morph";
import { unitsPerPixel } from "../../lib/zoom";
import { theme } from "../../styles/theme";
import type { LatLng } from "../../types/geo";
import type { UnfoldFrame } from "../../types/map";

/** Points along each line, pole to pole. */
const STEPS = 180;
/** Above everything else in the scene, pins and clusters included. */
const RENDER_ORDER = 1000;
const LINE_WIDTH_PX = 3;
const DOT_RADIUS_PX = 7;
/** How strongly the parts on the globe's far side are drawn. */
const HIDDEN_OPACITY = 0.3;

/** A frame-longitude jump bigger than this between two points means the line crossed the cut. */
const MAX_STEP_LNG = 90;

const dotGeometry = new CircleGeometry(DOT_RADIUS_PX, 24);
/** One per dot, as each fades on its own. */
const dotMaterial = (color: string) =>
  new MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false });
const materials = {
  north: dotMaterial(theme.colors.debug.framePole),
  south: dotMaterial(theme.colors.debug.framePole),
  unfoldPoint: dotMaterial(theme.colors.debug.unfoldPoint),
};

const _dir = new Vector3();

/** Inverse of toFrame: a position in `frame` back to a plain lat/lng. */
function fromFrame(lat: number, lng: number, frame: UnfoldFrame): LatLng {
  latLngToDirection(lat, lng, _dir);
  const turn = (frame.unfoldLat * Math.PI) / 180;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const { x, y, z } = _dir;
  const plain = directionToLatLng(_dir.set(x, y * c + z * s, -y * s + z * c));
  return { lat: plain.lat, lng: wrapLng(plain.lng + frame.unfoldLng) };
}

const _a = new Vector3();
const _b = new Vector3();

/** Pushes a segment from frame (lat, lng) a to b, at the current morph. */
function pushSegment(
  out: number[],
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
  morph: number,
) {
  latLngToPosition(a.lat, a.lng, morph, _a);
  latLngToPosition(b.lat, b.lng, morph, _b);
  out.push(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z);
}

/** The most segments a line holds: the incision's two edges, each pole to pole. */
const MAX_SEGMENTS = 2 * STEPS;
/**
 * Zeros for MAX_SEGMENTS segments, so <Line> allocates each line's buffer at full
 * size once. setSegments then only fills it in.
 */
const CAPACITY: [number, number, number][] = Array.from({ length: 2 * MAX_SEGMENTS }, () => [
  0, 0, 0,
]);

/**
 * Draws `positions` (6 numbers per segment) with a line made from CAPACITY.
 *
 * Not geometry.setPositions(): three caches an instanced geometry's segment count
 * the first time it draws it (_maxInstanceCount) and never draws more, while
 * setPositions makes a new buffer and leaves instanceCount alone. So a line that
 * started short stayed short, showing only its first segments from the south pole.
 * Writing into the full-size buffer and setting instanceCount draws them all.
 */
function setSegments(line: ComponentRef<typeof Line> | null, positions: number[]) {
  if (!line) return;
  const geometry = line.geometry;
  const buffer = (geometry.attributes.instanceStart as InterleavedBufferAttribute).data;
  (buffer.array as Float32Array).set(positions);
  buffer.needsUpdate = true;
  geometry.instanceCount = positions.length / 6;
}

export function IncisionDebug() {
  const incisionRef = useRef<ComponentRef<typeof Line>>(null);
  const incisionHiddenRef = useRef<ComponentRef<typeof Line>>(null);
  const imageEdgeRef = useRef<ComponentRef<typeof Line>>(null);
  const imageEdgeHiddenRef = useRef<ComponentRef<typeof Line>>(null);
  const northRef = useRef<Mesh>(null);
  const southRef = useRef<Mesh>(null);
  const unfoldPointRef = useRef<Mesh>(null);

  useFrame(({ camera, size }) => {
    const s = useMapStore.getState();
    const morph = easedMorph(s);
    // On the globe at rest, preview the cut a press would make now: unfolding around
    // the camera's centre. Otherwise the scene's real cut.
    const atRestOnGlobe = s.view === "globe" && s.morphProgress === 0 && s.returnTo === null;
    const shown: UnfoldFrame = atRestOnGlobe
      ? { unfoldLat: s.center.lat, unfoldLng: s.center.lng }
      : s;
    /** A point given in the shown frame, placed in the scene's own frame. */
    // Only the preview needs the round trip through plain lat/lng. Otherwise the shown
    // frame is the scene's own, so points go in as they are: right on the cut, the
    // round trip's rounding would put some at +180° and others at −180° (the other edge).
    const place = (lat: number, lng: number): LatLng => {
      if (!atRestOnGlobe) return { lat, lng };
      const plain = fromFrame(lat, lng, shown);
      return toFrame(plain.lat, plain.lng, s);
    };

    /** Whether a point (scene frame) is on the side of the surface facing the camera. */
    const inFront = (p: LatLng) => cameraFacing(p.lat, p.lng, morph, camera.position) >= 0;

    /**
     * A line through `points` (scene frame), split into the parts in front and the parts
     * on the far side, skipping the step where it crosses the cut.
     */
    const segments = (points: LatLng[]) => {
      const front: number[] = [];
      const back: number[] = [];
      for (let i = 1; i < points.length; i++) {
        // There's only a cut to cross once the globe has started to unfold.
        if (morph > 0 && Math.abs(points[i].lng - points[i - 1].lng) > MAX_STEP_LNG) continue;
        pushSegment(inFront(points[i]) ? front : back, points[i - 1], points[i], morph);
      }
      return { front, back };
    };
    const meridian = (toScene: (lat: number) => LatLng) =>
      Array.from({ length: STEPS + 1 }, (_, i) => toScene(-90 + (180 * i) / STEPS));

    // The incision: the shown frame's longitude ±180, pole to pole. On the globe both
    // edges are the same line; on the flat map they're its two sides.
    const west = segments(meridian((lat) => place(lat, -180)));
    const east = segments(meridian((lat) => place(lat, 180)));
    setSegments(incisionRef.current, [...west.front, ...east.front]);
    setSegments(incisionHiddenRef.current, [...west.back, ...east.back]);

    // The image's edge is a real meridian (the date line).
    const edge = segments(meridian((lat) => toFrame(lat, 180, s)));
    setSegments(imageEdgeRef.current, edge.front);
    setSegments(imageEdgeHiddenRef.current, edge.back);

    // Dots, facing the camera and the same size on screen at every zoom.
    const scale = unitsPerPixel(s.altitude, size.height);
    const dots: [Mesh | null, LatLng][] = [
      [northRef.current, place(90, 0)],
      [southRef.current, place(-90, 0)],
      [unfoldPointRef.current, place(0, 0)],
    ];
    for (const [dot, at] of dots) {
      if (!dot) continue;
      (dot.material as MeshBasicMaterial).opacity = inFront(at) ? 1 : HIDDEN_OPACITY;
      latLngToPosition(at.lat, at.lng, morph, dot.position);
      dot.quaternion.copy(camera.quaternion);
      dot.scale.setScalar(scale);
    }
  });

  return (
    <>
      <Line
        ref={incisionHiddenRef}
        points={CAPACITY}
        segments
        color={theme.colors.debug.incision}
        lineWidth={LINE_WIDTH_PX}
        transparent
        opacity={HIDDEN_OPACITY}
        depthTest={false}
        depthWrite={false}
        renderOrder={RENDER_ORDER - 1}
        frustumCulled={false}
      />
      <Line
        ref={incisionRef}
        points={CAPACITY}
        segments
        color={theme.colors.debug.incision}
        lineWidth={LINE_WIDTH_PX}
        depthTest={false}
        depthWrite={false}
        renderOrder={RENDER_ORDER}
        frustumCulled={false}
      />
      <Line
        ref={imageEdgeHiddenRef}
        points={CAPACITY}
        segments
        color={theme.colors.debug.imageEdge}
        lineWidth={LINE_WIDTH_PX}
        transparent
        opacity={HIDDEN_OPACITY}
        depthTest={false}
        depthWrite={false}
        renderOrder={RENDER_ORDER - 1}
        frustumCulled={false}
      />
      <Line
        ref={imageEdgeRef}
        points={CAPACITY}
        segments
        color={theme.colors.debug.imageEdge}
        lineWidth={LINE_WIDTH_PX}
        depthTest={false}
        depthWrite={false}
        renderOrder={RENDER_ORDER}
        frustumCulled={false}
      />
      <mesh
        ref={northRef}
        geometry={dotGeometry}
        material={materials.north}
        renderOrder={RENDER_ORDER + 1}
        frustumCulled={false}
      />
      <mesh
        ref={southRef}
        geometry={dotGeometry}
        material={materials.south}
        renderOrder={RENDER_ORDER + 1}
        frustumCulled={false}
      />
      <mesh
        ref={unfoldPointRef}
        geometry={dotGeometry}
        material={materials.unfoldPoint}
        renderOrder={RENDER_ORDER + 1}
        frustumCulled={false}
      />
    </>
  );
}
