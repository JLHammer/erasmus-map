/*
 * Pin: the marker for one location on the map.
 *
 * Every frame it stands on the surface at its lat/lng for the current morph, so it
 * unfolds with the globe, and scales with the altitude so it stays the same size on
 * screen at every zoom. As the globe turns a pin towards the horizon it fades out,
 * and fades back in as it turns towards the camera again, instead of popping. Pins
 * that are (nearly) faded out can't be tapped. Tapping a pin expands its location:
 * its activities fan out as chips. Picking a chip opens the info box.
 *
 * All pins share one set of geometries, measured in CSS pixels. The pin's scale
 * (world units per pixel) turns them into world units. Materials are per pin,
 * because each pin has its own opacity.
 */

import { useEffect, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  CircleGeometry,
  Color,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type Group,
} from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { TAP_SLOP_PX } from "../lib/controls";
import { cameraFacing, placeOnSurface } from "../lib/geo";
import { GEO_LINE_HEIGHT } from "../lib/geoLines";
import { easedMorph } from "../lib/morph";
import { unitsPerPixel } from "../lib/zoom";
import { theme } from "../styles/theme";

/** Radius of the visible pin, in CSS pixels. */
const PIN_RADIUS_PX = 9;
const OUTLINE_WIDTH_PX = 2.5;
/** Radius of the tappable area. Bigger than the pin, so a finger doesn't have to hit it exactly. */
const HIT_RADIUS_PX = 24;
/** The pin of the expanded location is drawn this much bigger. */
const EXPANDED_SCALE = 1.4;
/** Height above the surface in world units, so pins sit on top of borders and coastlines. */
const PIN_HEIGHT = 2 * GEO_LINE_HEIGHT;

/**
 * Pins fade out as the surface under them turns away from the camera: fully visible
 * while it faces the camera at least this squarely (see cameraFacing), gone at the
 * horizon. Raise it for a longer fade.
 */
const FADE_START_FACING = 0.4;
/** A pin fainter than this can't be tapped, so a tap near the horizon doesn't pick a pin you can barely see. */
const MIN_TAPPABLE_OPACITY = 0.25;

const dotGeometry = new CircleGeometry(PIN_RADIUS_PX - OUTLINE_WIDTH_PX, 32);
const outlineGeometry = new RingGeometry(PIN_RADIUS_PX - OUTLINE_WIDTH_PX, PIN_RADIUS_PX, 32);
const hitGeometry = new CircleGeometry(HIT_RADIUS_PX, 16);
/** The hit area is never drawn, so its material doesn't matter. */
const hitMaterial = new MeshBasicMaterial();

// The Canvas is `flat` (no tone mapping), so these are the exact theme colours.
const PIN_COLOR = new Color(theme.colors.pin);
const PIN_EXPANDED_COLOR = new Color(theme.colors.pinExpanded);

/** Always transparent, so fading in and out never changes the shader program. */
function createMaterials() {
  return {
    dot: new MeshBasicMaterial({ color: PIN_COLOR, transparent: true }),
    outline: new MeshBasicMaterial({ color: theme.colors.pinOutline, transparent: true }),
  };
}

/** Makes a mesh invisible to the raycaster, so it never receives pointer events. */
const NO_RAYCAST = () => {};

interface PinProps {
  locationId: string;
  lat: number;
  lng: number;
}

export function Pin({ locationId, lat, lng }: PinProps) {
  const groupRef = useRef<Group>(null);
  const hitRef = useRef<Mesh>(null);
  // useFrame changes the materials through these refs, not through `materials`.
  const dotRef = useRef<Mesh<CircleGeometry, MeshBasicMaterial>>(null);
  const outlineRef = useRef<Mesh<RingGeometry, MeshBasicMaterial>>(null);
  const [materials] = useState(createMaterials);

  // R3F only disposes objects declared in JSX, not ones passed in as props. So the
  // shared geometries are never disposed, and this pin's own materials are disposed here.
  useEffect(
    () => () => {
      materials.dot.dispose();
      materials.outline.dispose();
    },
    [materials],
  );

  useFrame(({ camera, size }) => {
    const group = groupRef.current;
    const hit = hitRef.current;
    const dot = dotRef.current?.material;
    const outline = outlineRef.current?.material;
    if (!group || !hit || !dot || !outline) return;
    const s = useMapStore.getState();
    const morph = easedMorph(s);
    const expanded = s.expandedLocationId === locationId;

    placeOnSurface(group, lat, lng, morph, PIN_HEIGHT);
    group.scale.setScalar(unitsPerPixel(s.altitude, size.height) * (expanded ? EXPANDED_SCALE : 1));
    dot.color.copy(expanded ? PIN_EXPANDED_COLOR : PIN_COLOR);

    const facing = cameraFacing(lat, lng, morph, camera.position);
    const opacity = MathUtils.smoothstep(facing, 0, FADE_START_FACING);
    dot.opacity = opacity;
    outline.opacity = opacity;
    group.visible = opacity > 0;

    // The raycaster ignores `visible`, and the globe doesn't block taps, so without
    // this a tap on the globe could expand a faded pin near or behind the horizon.
    hit.raycast = opacity >= MIN_TAPPABLE_OPACITY ? Mesh.prototype.raycast : NO_RAYCAST;
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    // delta is how far the pointer moved between down and up, in pixels.
    // A drag that happens to end on a pin isn't a tap.
    if (event.delta > TAP_SLOP_PX) return;
    // The nearest pin takes the tap: pins behind it and BackgroundTap don't get it.
    event.stopPropagation();
    useMapStore.getState().expandLocation(locationId);
  };

  return (
    <group ref={groupRef} onClick={handleClick}>
      <mesh
        ref={outlineRef}
        geometry={outlineGeometry}
        material={materials.outline}
        raycast={NO_RAYCAST}
      />
      <mesh ref={dotRef} geometry={dotGeometry} material={materials.dot} raycast={NO_RAYCAST} />
      {/* Never drawn, but still raycast: the raycaster ignores `visible`. */}
      <mesh ref={hitRef} geometry={hitGeometry} material={hitMaterial} visible={false} />
    </group>
  );
}
