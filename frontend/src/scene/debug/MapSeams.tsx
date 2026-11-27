/*
 * MapSeams: the debug overlay that shows where the globe is cut open, and where
 * the map image wraps round, drawn on top of everything (through the globe), so it
 * can be seen from any angle, in both views and during the switch.
 *
 * Two seams (full lines), and the meridian each one is the antimeridian of (dashed
 * lines: nothing is joined there). Each line has its own colour, and its name beside
 * it in the same colour:
 * - Cut (magenta): the frame's antimeridian, 180° from the projection centre, where
 *   the globe is cut open (see toFrame in lib/geo.ts). On the flat map it's the left
 *   and right edges.
 * - Central meridian (green): opposite the cut, through the projection centre.
 * - Image's edge (cyan): the true antimeridian (180°), where the map texture wraps
 *   round. Before the projection frame existed it was the same line as the cut.
 * - Prime meridian (orange): 0°, opposite it, the middle of the map image.
 * And three dots:
 * - Yellow: the frame's poles, which stretch into the flat map's top and bottom edges.
 * - Green: the projection centre (originLat, centralMeridian), the middle of the unfold.
 *
 * The central meridian only shows once the globe starts to unfold, and on the flat map.
 * On the globe the cut is right behind it, so they're the same line on screen, and the
 * green dot already shows where it runs.
 *
 * What it shows depends on the state:
 * - On the globe at rest: a live preview of the cut the next press would make, with
 *   the projection centre under the camera and the cut right behind it. (The real
 *   projection centre only moves when the toggle is pressed.) Turn the globe and it
 *   follows.
 * - During a switch and on the flat map: the real cut, as the scene uses it.
 * On the endless flat map (lib/endlessMap.ts) the cut and the central meridian follow
 * the camera: the meridian stays mid-screen, and the cut 180° either side of it.
 * The image's edge and the prime meridian are fixed to the texture, so they only ever
 * turn with the globe.
 * Everything is drawn through the globe; the parts on its far side are faded.
 *
 * Mounted by DebugScene, only while debug mode and its switch in the debug panel
 * are on. Its colours are theme.colors.debug in styles/theme.ts, and the names are in
 * i18n/strings.ts.
 */

import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  CircleGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  type Camera,
  type InterleavedBufferAttribute,
} from "three";

import { useMapStore } from "../../hooks/store/mapStore";
import { useLanguage } from "../../hooks/useLanguage";
import { cameraFacing, fromFrame, latLngToPosition, latLngToScreen, toFrame } from "../../lib/geo";
import { PRIME_MERIDIAN } from "../../lib/graticule";
import { LabelPlacer, type ScreenBox } from "../../lib/labels";
import { lineLabelImage } from "../../lib/labelTexture";
import { placeLineLabel, type LabelSide, type ScreenSegment } from "../../lib/lineLabels";
import { easedMorph } from "../../lib/morph";
import { viewShiftOf } from "../../lib/newsDrawer";
import { unitsPerPixel } from "../../lib/zoom";
import { theme } from "../../styles/theme";
import type { SeamLine } from "../../types/debug";
import type { LatLng } from "../../types/geo";
import type { ProjectionFrame } from "../../types/map";
import type { ScreenSize } from "../../types/screen";

/** Points along each line, pole to pole. */
const STEPS = 180;
/** Above everything else in the scene, pins and clusters included. */
const RENDER_ORDER = 1000;
/**
 * The seams over the meridians, so a seam shows where they cross. But everything in
 * front over everything on the far side.
 */
const MERIDIAN_RENDER_ORDER = RENDER_ORDER - 1;
/** How far under the parts in front the ones on the far side are drawn. */
const HIDDEN_ORDER_STEP = 2;
const DOT_RENDER_ORDER = RENDER_ORDER + 1;
const LABEL_RENDER_ORDER = RENDER_ORDER + 2;
const SEAM_WIDTH_PX = 3;
const MERIDIAN_WIDTH_PX = 2;
/** About this long on screen: the real length keeps to steps (see dashLength). */
const DASH_PX = 12;
const DOT_RADIUS_PX = 7;
/** How strongly the parts on the globe's far side are drawn. */
const HIDDEN_OPACITY = 0.3;
/** The same for a name beside a part on the far side, which has to stay readable. */
const HIDDEN_LABEL_OPACITY = 0.85;
/** Seconds between looking at where the panels are, so the names stay out from under them. */
const PANELS_INTERVAL = 0.5;

/** A frame-longitude jump bigger than this between two points means the line crossed the cut. */
const MAX_STEP_LNG = 90;

const colors = theme.colors.debug;

interface LineStyle {
  id: SeamLine;
  seam: boolean;
  /** Where its name goes (see lib/lineLabels.ts). */
  side: LabelSide;
  preferredHeight: number;
}

/** In the order their names are placed. */
const LINES: readonly LineStyle[] = [
  { id: "imageEdge", seam: true, side: "right", preferredHeight: 0.2 },
  { id: "cut", seam: true, side: "left", preferredHeight: 0.36 },
  { id: "centralMeridian", seam: false, side: "right", preferredHeight: 0.3 },
  { id: "primeMeridian", seam: false, side: "left", preferredHeight: 0.66 },
];

const dotGeometry = new CircleGeometry(DOT_RADIUS_PX, 24);
/** One per dot, as each fades on its own. */
const dotMaterial = (color: string) =>
  new MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false });
const materials = {
  north: dotMaterial(colors.framePole),
  south: dotMaterial(colors.framePole),
  projectionCenter: dotMaterial(colors.projectionCenter),
};

const _a = new Vector3();
const _b = new Vector3();

/** The parts of a line on one side of the globe, filled in every frame. */
interface LinePart {
  /** 6 numbers per segment. */
  positions: number[];
  /** Each segment's two ends measured along the line, for the dashes. */
  distances: number[];
  screen: ScreenSegment[];
}

const emptyPart = (): LinePart => ({ positions: [], distances: [], screen: [] });

/** A line with nothing to draw, and so no name either. */
const emptyLine = () => ({ front: emptyPart(), hidden: emptyPart() });

const joinParts = (a: LinePart, b: LinePart): LinePart => ({
  positions: [...a.positions, ...b.positions],
  distances: [...a.distances, ...b.distances],
  screen: [...a.screen, ...b.screen],
});

/** The most segments a line holds: the cut's two edges, each pole to pole. */
const MAX_SEGMENTS = 2 * STEPS;
/**
 * Zeros for MAX_SEGMENTS segments, so <Line> allocates each line's buffers at full
 * size once. setSegments then only fills them in.
 */
const CAPACITY: [number, number, number][] = Array.from({ length: 2 * MAX_SEGMENTS }, () => [
  0, 0, 0,
]);

/**
 * Draws a part of a line with a line made from CAPACITY.
 *
 * Not geometry.setPositions(): three caches an instanced geometry's segment count
 * the first time it draws it (_maxInstanceCount) and never draws more, while
 * setPositions makes a new buffer and leaves instanceCount alone. So a line that
 * started short stayed short, showing only its first segments from the south pole.
 * Writing into the full-size buffers and setting instanceCount draws them all.
 */
function setSegments(line: ComponentRef<typeof Line> | null, part: LinePart) {
  if (!line) return;
  const { attributes } = line.geometry;
  const fill = (name: string, values: number[]) => {
    const buffer = (attributes[name] as InterleavedBufferAttribute).data;
    (buffer.array as Float32Array).set(values);
    buffer.needsUpdate = true;
  };
  fill("instanceStart", part.positions);
  // drei's <Line> always makes this one, with its computeLineDistances.
  fill("instanceDistanceStart", part.distances);
  line.geometry.instanceCount = part.positions.length / 6;
}

/**
 * A dash's length in radians along the line, which is world units, for dashes of about
 * DASH_PX. In steps of two, so the dashes stay put while zooming instead of sliding
 * along the line.
 */
function dashLength(scale: number) {
  return DASH_PX * 2 ** Math.round(Math.log2(scale));
}

/** Places a quad measured in CSS pixels at a box on screen, facing the camera. */
function placeOnScreen(
  mesh: Mesh,
  box: ScreenBox,
  camera: Camera,
  screen: ScreenSize,
  altitude: number,
) {
  // On the plane through the middle of the picture (the screen's, unless the news
  // drawer has shifted it: lib/newsDrawer.ts), where a pixel is `scale` units.
  const scale = unitsPerPixel(altitude, screen.height);
  const x = (box.left + box.right) / 2 - screen.width / 2 - viewShiftOf(camera);
  const y = (box.top + box.bottom) / 2 - screen.height / 2;
  mesh.position
    .set(x * scale, -y * scale, -altitude)
    .applyQuaternion(camera.quaternion)
    .add(camera.position);
  mesh.quaternion.copy(camera.quaternion);
  mesh.scale.setScalar(scale);
}

/** Where the open panels are. The canvas fills the page, so page and canvas positions are the same. */
function panelBoxes(): ScreenBox[] {
  return Array.from(document.querySelectorAll("aside, article"), (panel) =>
    panel.getBoundingClientRect(),
  );
}

/** What's drawn for one line. */
interface LineObjects {
  front: ComponentRef<typeof Line> | null;
  hidden: ComponentRef<typeof Line> | null;
  label: Mesh<PlaneGeometry, MeshBasicMaterial> | null;
}

const noObjects = (): LineObjects => ({ front: null, hidden: null, label: null });

export function MapSeams() {
  const objects = useRef<Record<SeamLine, LineObjects>>({
    cut: noObjects(),
    centralMeridian: noObjects(),
    imageEdge: noObjects(),
    primeMeridian: noObjects(),
  });
  const northRef = useRef<Mesh>(null);
  const southRef = useRef<Mesh>(null);
  const projectionCenterRef = useRef<Mesh>(null);
  const [placer] = useState(() => new LabelPlacer());
  const panels = useRef<{ boxes: ScreenBox[]; age: number }>({ boxes: [], age: Infinity });
  const { t } = useLanguage();

  useFrame(({ camera, size }, delta) => {
    const s = useMapStore.getState();
    const morph = easedMorph(s);
    // CameraRig moved the camera this frame, and projecting needs its matrices.
    camera.updateMatrixWorld();
    // On the globe at rest, preview the cut a press would make now: unfolding around
    // the camera's centre. Otherwise the scene's real cut.
    const atRestOnGlobe = s.view === "globe" && s.morphProgress === 0 && s.returnTo === null;
    const shown: ProjectionFrame = atRestOnGlobe
      ? { originLat: s.center.lat, centralMeridian: s.center.lng }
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
     * A meridian, pole to pole, split into the parts in front and the parts on the far
     * side, skipping the step where it crosses the cut. `toScene` gives the point at a
     * latitude along it, in the scene's frame.
     */
    const meridian = (toScene: (lat: number) => LatLng) => {
      const front = emptyPart();
      const hidden = emptyPart();
      const points = Array.from({ length: STEPS + 1 }, (_, i) => toScene(-90 + (180 * i) / STEPS));
      const onScreen = points.map((p) => latLngToScreen(p.lat, p.lng, morph, camera, size));
      const stepLength = (180 / STEPS) * MathUtils.DEG2RAD;
      for (let i = 1; i < points.length; i++) {
        const from = points[i - 1];
        const to = points[i];
        // There's only a cut to cross once the globe has started to unfold.
        if (morph > 0 && Math.abs(to.lng - from.lng) > MAX_STEP_LNG) continue;
        const part = inFront(to) ? front : hidden;
        latLngToPosition(from.lat, from.lng, morph, _a);
        latLngToPosition(to.lat, to.lng, morph, _b);
        part.positions.push(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z);
        part.distances.push((i - 1) * stepLength, i * stepLength);
        part.screen.push({ from: onScreen[i - 1], to: onScreen[i] });
      }
      return { front, hidden };
    };

    // The cut: the shown frame's longitude ±180. On the flat map they're its two sides.
    // On the globe both are the same line, so it's drawn once: twice would fade it less.
    const west = meridian((lat) => place(lat, -180));
    const east = morph > 0 ? meridian((lat) => place(lat, 180)) : emptyLine();
    const parts: Record<SeamLine, { front: LinePart; hidden: LinePart }> = {
      cut: {
        front: joinParts(west.front, east.front),
        hidden: joinParts(west.hidden, east.hidden),
      },
      // On the globe it would only cover the cut, which is right behind it.
      centralMeridian: morph > 0 ? meridian((lat) => place(lat, 0)) : emptyLine(),
      // The image's edge is the true antimeridian (180°).
      imageEdge: meridian((lat) => toFrame(lat, 180, s)),
      primeMeridian: meridian((lat) => toFrame(lat, PRIME_MERIDIAN, s)),
    };

    const scale = unitsPerPixel(s.altitude, size.height);
    const dash = dashLength(scale);
    panels.current.age += delta;
    if (panels.current.age >= PANELS_INTERVAL) panels.current = { boxes: panelBoxes(), age: 0 };
    placer.reset();
    for (const box of panels.current.boxes) placer.block(box);

    for (const { id, side, preferredHeight } of LINES) {
      const { front, hidden } = parts[id];
      const drawn = objects.current[id];
      setSegments(drawn.front, front);
      setSegments(drawn.hidden, hidden);
      // Only used by the dashed lines.
      for (const line of [drawn.front, drawn.hidden]) {
        if (!line) continue;
        line.material.dashSize = dash;
        line.material.gapSize = dash;
      }

      if (!drawn.label) continue;
      const { width, height } = drawn.label.geometry.parameters;
      const placeBeside = (line: ScreenSegment[]) =>
        placeLineLabel({ line, label: { width, height }, side, preferredHeight }, size, placer);
      const inFrontBox = placeBeside(front.screen);
      const box = inFrontBox ?? placeBeside(hidden.screen);
      drawn.label.visible = box !== null;
      if (!box) continue;
      drawn.label.material.opacity = inFrontBox ? 1 : HIDDEN_LABEL_OPACITY;
      placeOnScreen(drawn.label, box, camera, size, s.altitude);
    }

    // Dots, facing the camera and the same size on screen at every zoom.
    const dots: [Mesh | null, LatLng][] = [
      [northRef.current, place(90, 0)],
      [southRef.current, place(-90, 0)],
      [projectionCenterRef.current, place(0, 0)],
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
      {LINES.map(({ id, seam }) => {
        const shared = {
          points: CAPACITY,
          segments: true,
          color: colors[id],
          lineWidth: seam ? SEAM_WIDTH_PX : MERIDIAN_WIDTH_PX,
          dashed: !seam,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          frustumCulled: false,
        };
        const order = seam ? RENDER_ORDER : MERIDIAN_RENDER_ORDER;
        return (
          <group key={id}>
            <Line
              ref={(line) => {
                objects.current[id].hidden = line;
              }}
              {...shared}
              opacity={HIDDEN_OPACITY}
              renderOrder={order - HIDDEN_ORDER_STEP}
            />
            <Line
              ref={(line) => {
                objects.current[id].front = line;
              }}
              {...shared}
              renderOrder={order}
            />
            <LineLabel
              text={t.debug.seamLines[id]}
              color={colors[id]}
              register={(mesh) => {
                objects.current[id].label = mesh;
              }}
            />
          </group>
        );
      })}
      <mesh
        ref={northRef}
        geometry={dotGeometry}
        material={materials.north}
        renderOrder={DOT_RENDER_ORDER}
        frustumCulled={false}
      />
      <mesh
        ref={southRef}
        geometry={dotGeometry}
        material={materials.south}
        renderOrder={DOT_RENDER_ORDER}
        frustumCulled={false}
      />
      <mesh
        ref={projectionCenterRef}
        geometry={dotGeometry}
        material={materials.projectionCenter}
        renderOrder={DOT_RENDER_ORDER}
        frustumCulled={false}
      />
    </>
  );
}

interface LineLabelProps {
  text: string;
  color: string;
  /** Hands the parent the mesh to place every frame, and null when it goes. */
  register: (mesh: Mesh<PlaneGeometry, MeshBasicMaterial> | null) => void;
}

function LineLabel({ text, color, register }: LineLabelProps) {
  const image = lineLabelImage(text, color);
  const [material] = useState(
    () =>
      new MeshBasicMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
      }),
  );
  // R3F only disposes objects declared in JSX, not ones passed in as props. The texture is shared.
  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh
      ref={register}
      material={material}
      material-map={image.texture}
      renderOrder={LABEL_RENDER_ORDER}
      frustumCulled={false}
      // Hidden until the parent has placed it.
      visible={false}
    >
      <planeGeometry args={[image.width, image.height]} />
    </mesh>
  );
}
