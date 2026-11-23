/*
 * Labels: country and city names on the map (see lib/labels.ts for which show).
 *
 * Every name is a quad with its own texture (lib/labelTexture.ts), standing upright
 * and facing the camera like the markers do, at the same size on screen at every
 * zoom. One useFrame places them all: it reserves the space of the pins and
 * clusters first, then gives each name, in priority order, a place if it fits,
 * and fades the names that don't fit out. Names fade at the horizon like pins.
 *
 * Names are drawn on top of the map lines and under the markers, without the depth
 * test (see MapMarker). They're never hit by taps, so a tap on a name reaches the
 * map behind it.
 *
 * Country names are in the screen's language (Intl.DisplayNames), and city names
 * come with the activities, in the same language.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { FileLoader, MeshBasicMaterial, PlaneGeometry, type Mesh, type Quaternion } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { useMapMarkers } from "../hooks/useMapMarkers";
import {
  horizonOpacity,
  latLngToPosition,
  latLngToScreen,
  MIN_TAPPABLE_OPACITY,
  toFrame,
} from "../lib/geo";
import {
  boxAt,
  CITY_MIN_ZOOM,
  fadeToward,
  isOnScreen,
  LABEL_PADDING_PX,
  LabelPlacer,
  parseCountryLabels,
  type ScreenBox,
} from "../lib/labels";
import { labelImage, type LabelImage } from "../lib/labelTexture";
import { easedMorph } from "../lib/morph";
import { clusterSizePx, EXPANDED_SCALE } from "../lib/pinMarker";
import { unitsPerPixel, zoomFromAltitude } from "../lib/zoom";
import type { Activity } from "../sanity/groq/activities";
import type { MapMarkerItem } from "../types/clusters";
import type { LatLng } from "../types/geo";
import type { MapLocation } from "../types/locations";
import type { ScreenPoint } from "../types/screen";
import { PIN_RENDER_ORDER } from "./Pin";

const COUNTRY_LABELS_URL = "/geo/country-labels.json";

// Starts the download when this file is imported, before the Canvas first renders.
useLoader.preload(FileLoader, COUNTRY_LABELS_URL);

/** Under the pins, over the map. City names over country names. */
const COUNTRY_RENDER_ORDER = PIN_RENDER_ORDER - 2;
const CITY_RENDER_ORDER = PIN_RENDER_ORDER - 1;

/**
 * The space a pin takes up around its tip: its head and the count badge up and to
 * the right (see lib/pinMarker.ts). It ends at the tip, so a city name under the
 * pin doesn't count as overlapping its own pin.
 */
const PIN_BOX = { left: -14, right: 17, top: -40, bottom: 0 };

/**
 * Space between a pin's tip and the city name under it: clear of the tip's shadow,
 * and more than a label's padding, which would otherwise reach into its own pin's box.
 */
const CITY_GAP_PX = LABEL_PADDING_PX + 1;

/**
 * A label drawn at this opacity or less doesn't take up space, so a name fading out
 * at the horizon doesn't push out the clearly visible names next to it.
 */
const MIN_PLACED_OPACITY = MIN_TAPPABLE_OPACITY;

/** Never hit by taps. */
const NO_RAYCAST = () => {};

/** One name to place. */
interface LabelItem {
  key: string;
  position: LatLng;
  image: LabelImage;
  /** The label's top-left corner, from the point it names. */
  offset: ScreenPoint;
  minZoom: number;
  renderOrder: number;
}

interface LabelsProps {
  locations: readonly MapLocation<Activity>[];
}

export function Labels({ locations }: LabelsProps) {
  // FileLoader returns text unless it's given another responseType.
  const text = useLoader(FileLoader, COUNTRY_LABELS_URL) as string;
  // Our own file, made by scripts/build-country-labels.mjs.
  const countries = useMemo(() => parseCountryLabels(JSON.parse(text)), [text]);
  const { locale } = useLanguage();
  const { markers, expanded, byId } = useMapMarkers(locations);

  // In priority order: city names, then country names, most important first.
  const items = useMemo(() => {
    const countryNames = new Intl.DisplayNames(locale, { type: "region" });
    const list: LabelItem[] = [];
    for (const marker of markers) {
      if (marker.kind !== "location") continue;
      const city = byId.get(marker.locationId)?.location.city;
      if (!city) continue;
      const image = labelImage(city, "city");
      list.push({
        key: `city:${marker.locationId}`,
        position: marker.position,
        image,
        offset: { x: -image.width / 2, y: CITY_GAP_PX },
        minZoom: CITY_MIN_ZOOM,
        renderOrder: CITY_RENDER_ORDER,
      });
    }
    for (const country of countries) {
      const name = countryNames.of(country.code);
      // Without a name in this browser, DisplayNames returns the code, which means nothing to a passer-by.
      if (!name || name === country.code) continue;
      const image = labelImage(name.toLocaleUpperCase(locale), "country", country.rank);
      list.push({
        key: `country:${country.code}`,
        position: country.position,
        image,
        offset: { x: -image.width / 2, y: -image.height / 2 },
        minZoom: country.minZoom,
        renderOrder: COUNTRY_RENDER_ORDER,
      });
    }
    return list;
  }, [markers, byId, countries, locale]);

  const meshes = useRef(new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>());
  // How far each label has faded in (0–1), by key. Kept when a label is re-created,
  // e.g. for the other language, so its name changes without fading out and in.
  const fades = useRef(new Map<string, number>());
  const [placer] = useState(() => new LabelPlacer());

  useFrame(({ camera, size }, delta) => {
    const s = useMapStore.getState();
    const morph = easedMorph(s);
    const zoom = zoomFromAltitude(s.altitude, size.height);
    const scale = unitsPerPixel(s.altitude, size.height);
    // CameraRig moved the camera this frame, and projecting needs its matrices.
    camera.updateMatrixWorld();

    // Where a point is on screen, or null when it's (nearly) over the horizon.
    const project = ({ lat, lng }: LatLng) => {
      const at = toFrame(lat, lng, s);
      const opacity = horizonOpacity(at.lat, at.lng, morph, camera.position);
      if (opacity <= MIN_PLACED_OPACITY) return null;
      return { point: latLngToScreen(at.lat, at.lng, morph, camera, size), opacity, at };
    };

    placer.reset();
    for (const marker of markers) {
      const seen = project(marker.position);
      if (seen) placer.block(markerBox(marker, seen.point));
    }
    for (const location of expanded) {
      const seen = project(location.position);
      if (seen) placer.block(markerBox(null, seen.point, EXPANDED_SCALE));
    }

    for (const item of items) {
      const mesh = meshes.current.get(item.key);
      if (!mesh) continue;
      const seen = zoom >= item.minZoom ? project(item.position) : null;
      let placed = false;
      if (seen) {
        const { width, height } = item.image;
        const box = boxAt(seen.point, item.offset, width, height);
        placed = isOnScreen(box, size.width, size.height) && placer.tryPlace(box);
      }
      const fade = fadeToward(fades.current.get(item.key) ?? 0, placed ? 1 : 0, delta);
      fades.current.set(item.key, fade);

      const at = seen?.at ?? toFrame(item.position.lat, item.position.lng, s);
      const opacity = fade * horizonOpacity(at.lat, at.lng, morph, camera.position);
      mesh.visible = opacity > 0;
      if (!mesh.visible) continue;
      mesh.material.opacity = opacity;
      // A new name (e.g. the other language) only swaps the texture: same shader, no recompile.
      mesh.material.map = item.image.texture;
      placeBillboard(mesh, at, morph, camera.quaternion, scale);
    }
  });

  return (
    <>
      {items.map((item) => (
        <Label
          key={item.key}
          item={item}
          register={(mesh) => {
            meshes.current.set(item.key, mesh);
            return () => {
              if (meshes.current.get(item.key) === mesh) meshes.current.delete(item.key);
            };
          }}
        />
      ))}
    </>
  );
}

/** The space a marker takes up on screen around the point it marks: a cluster's disc, or a pin `scale` times its size. */
function markerBox(marker: MapMarkerItem | null, point: ScreenPoint, scale = 1): ScreenBox {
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

/** Stands the label at a point in the scene's frame, facing the camera, at a constant size on screen. */
function placeBillboard(mesh: Mesh, at: LatLng, morph: number, facing: Quaternion, scale: number) {
  latLngToPosition(at.lat, at.lng, morph, mesh.position);
  mesh.quaternion.copy(facing);
  mesh.scale.setScalar(scale);
}

interface LabelProps {
  item: LabelItem;
  /** Hands the parent the mesh to place every frame. Returns the cleanup. */
  register: (mesh: Mesh<PlaneGeometry, MeshBasicMaterial>) => () => void;
}

function Label({ item: { image, offset, renderOrder }, register }: LabelProps) {
  // Measured in CSS pixels, with the named point at the origin (y points up in the scene).
  const geometry = useMemo(
    () =>
      new PlaneGeometry(image.width, image.height).translate(
        offset.x + image.width / 2,
        -(offset.y + image.height / 2),
        0,
      ),
    [image, offset.x, offset.y],
  );
  // Its own material, for its own opacity. Created once: useFrame swaps in a new name's texture.
  const [material] = useState(
    () =>
      new MeshBasicMaterial({
        map: image.texture,
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
      }),
  );
  // R3F only disposes objects declared in JSX, not ones passed in as props. Textures are shared.
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh
      ref={register}
      geometry={geometry}
      material={material}
      renderOrder={renderOrder}
      raycast={NO_RAYCAST}
      // Hidden until the parent has placed it.
      visible={false}
    />
  );
}
