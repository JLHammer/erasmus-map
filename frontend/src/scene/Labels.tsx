/*
 * Labels: country and city names on the map (see lib/labels.ts for which show).
 *
 * Every name is a quad with its own texture (lib/labelTexture.ts), standing upright
 * and facing the camera like the markers do, at the same size on screen at every
 * zoom. One useFrame places them all: it reserves the space of the open panels and
 * the controls over the map (UiBounds in lib/placement.ts), the pins and the clusters
 * first, then gives each name, in priority order, a place if it fits, and fades the
 * names that don't fit out. Names fade at the horizon like pins.
 *
 * Names are drawn on top of the map lines and under the markers, without the depth
 * test (see MapMarker). They're never hit by taps, so a tap on a name reaches the
 * map behind it.
 *
 * Country names are in the screen's language (i18n/countryNames.ts), and city names
 * come with the activities, in the same language.
 *
 * The dock's name switch (the `labels` setting) fades all of them out, and the pin
 * switch the city names and captions, which belong to the pins (see useFade). Country
 * names then take the space they leave. They stay built, but while they're all off
 * nothing is placed.
 *
 * In builds with the debug tools it also lists the boxes it placed and left out, for the
 * name boxes overlay (scene/debug/NameBoxes.tsx), through window.__nameBoxes.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { FileLoader, MeshBasicMaterial, PlaneGeometry, type Mesh, type Quaternion } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useFade } from "../hooks/useFade";
import { useLanguage } from "../hooks/useLanguage";
import { useMapMarkers } from "../hooks/useMapMarkers";
import { countryNames } from "../i18n/countryNames";
import { overlayMaterial } from "../lib/canvasTexture";
import {
  horizonOpacity,
  latLngToPosition,
  latLngToScreen,
  MIN_TAPPABLE_OPACITY,
  toFrame,
} from "../lib/geo";
import {
  boxAt,
  captionMaxZoom,
  CITY_MIN_ZOOM,
  countryCaptions,
  isOnScreen,
  LABEL_PADDING_PX,
  LabelPlacer,
  parseCountryLabels,
  stepLabelFade,
} from "../lib/labels";
import { labelImage } from "../lib/labelTexture";
import { easedMorph } from "../lib/morph";
import { noRaycast } from "../lib/noRaycast";
import { EXPANDED_SCALE, markerBox } from "../lib/pinMarker";
import { UiBounds } from "../lib/placement";
import { RENDER_ORDER } from "../lib/renderOrder";
import { unitsPerPixel, zoomFromAltitude } from "../lib/zoom";
import type { Activity } from "../sanity/groq/activities";
import type { LatLng } from "../types/geo";
import type { LabelImage } from "../types/labels";
import type { MapLocation } from "../types/locations";
import type { ScreenBox, ScreenPoint } from "../types/screen";

const COUNTRY_LABELS_URL = "/geo/country-labels.json";

// Starts the download when this file is imported, before the Canvas first renders.
useLoader.preload(FileLoader, COUNTRY_LABELS_URL);

/**
 * Space between a marker and the name under it: clear of a pin tip's shadow, and more
 * than a label's padding, which would otherwise reach into its own marker's box.
 */
const MARKER_GAP_PX = LABEL_PADDING_PX + 1;

/**
 * A label drawn at this opacity or less doesn't take up space, so a name fading out
 * at the horizon doesn't push out the clearly visible names next to it.
 */
const MIN_PLACED_OPACITY = MIN_TAPPABLE_OPACITY;

/** One name to place. */
interface LabelItem {
  key: string;
  kind: "city" | "caption" | "country";
  /** The country it names, ISO 3166-1 alpha-2. Null for a city. */
  country: string | null;
  position: LatLng;
  image: LabelImage;
  /** The label's top-left corner, from the point it names. */
  offset: ScreenPoint;
  /** Shown from this zoom level, up to (but not at) maxZoom. */
  minZoom: number;
  maxZoom: number;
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

  // In priority order: city names, the names of the countries with activities, their
  // captions, then the other countries. Countries come most important first.
  const items = useMemo(() => {
    const countryName = countryNames(locale);
    // Without a name in this browser it's the code, which means nothing to a passer-by.
    const countryImage = (code: string, rank?: number) => {
      const name = countryName(code);
      return name === code ? null : labelImage(name.toLocaleUpperCase(locale), "country", rank);
    };
    const list: LabelItem[] = [];
    for (const marker of markers) {
      if (marker.kind !== "location") continue;
      const city = byId.get(marker.locationId)?.location.city;
      if (!city) continue;
      const image = labelImage(city, "city");
      list.push({
        key: `city:${marker.locationId}`,
        kind: "city",
        country: null,
        position: marker.position,
        image,
        offset: { x: -image.width / 2, y: MARKER_GAP_PX },
        minZoom: CITY_MIN_ZOOM,
        maxZoom: Infinity,
        renderOrder: RENDER_ORDER.cityLabel,
      });
    }
    const withActivities: LabelItem[] = [];
    const others: LabelItem[] = [];
    const activityCountries = new Set<string | null>(locations.map((l) => l.location.country));
    for (const country of countries) {
      const image = countryImage(country.code, country.rank);
      if (!image) continue;
      (activityCountries.has(country.code) ? withActivities : others).push({
        key: `country:${country.code}`,
        kind: "country",
        country: country.code,
        position: country.position,
        image,
        offset: { x: -image.width / 2, y: -image.height / 2 },
        minZoom: country.minZoom,
        maxZoom: Infinity,
        renderOrder: RENDER_ORDER.countryLabel,
      });
    }
    const captions: LabelItem[] = [];
    for (const { code, marker } of countryCaptions(
      markers,
      (id) => byId.get(id)?.location.country,
    )) {
      const image = countryImage(code);
      if (!image) continue;
      const { bottom } = markerBox(marker, { x: 0, y: 0 });
      captions.push({
        // With the marker, so a caption that moves to another one fades in there.
        key: `caption:${code}:${marker.kind === "cluster" ? marker.key : marker.locationId}`,
        kind: "caption",
        country: code,
        position: marker.position,
        image,
        offset: { x: -image.width / 2, y: bottom + MARKER_GAP_PX },
        minZoom: -Infinity,
        maxZoom: captionMaxZoom(marker),
        renderOrder: RENDER_ORDER.cityLabel,
      });
    }
    return [...list, ...withActivities, ...captions, ...others];
  }, [markers, byId, countries, locations, locale]);

  const meshes = useRef(new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>());
  // How far each label has faded in (0–1), by key. Kept when a label is re-created,
  // e.g. for the other language, so its name changes without fading out and in.
  const fades = useRef(new Map<string, number>());
  // Captions come and go with their markers: forget the ones that are gone, so they fade in anew.
  useEffect(() => {
    const keys = new Set(items.map((item) => item.key));
    for (const key of fades.current.keys()) if (!keys.has(key)) fades.current.delete(key);
  }, [items]);
  const [placer] = useState(() => new LabelPlacer());
  const [ui] = useState(() => new UiBounds());
  // The countries named at their own label point this frame, which need no caption.
  const [named] = useState(() => new Set<string>());

  const pinsShown = useSettingsStore((s) => s.pins);
  const pinsFade = useFade(pinsShown);
  const labelsShown = useSettingsStore((s) => s.labels);
  const labelsFade = useFade(labelsShown);
  // Last frame's fades, which are below 1 while a layer is being switched on. This
  // frame's isn't with reduced motion: that goes straight from 0 to 1.
  const lastFades = useRef({ pins: 1, labels: 1 });

  useFrame(({ camera, size }, delta) => {
    // The name boxes debug overlay's list, while it's on: this frame's boxes, from scratch.
    const debugBoxes = __DEBUG_TOOLS__ ? window.__nameBoxes : undefined;
    if (debugBoxes) debugBoxes.length = 0;
    const labelsComing = labelsShown && lastFades.current.labels < 1;
    const pinsComing = pinsShown && lastFades.current.pins < 1;
    lastFades.current.labels = labelsFade.current;
    lastFades.current.pins = pinsFade.current;
    if (labelsFade.current === 0) {
      for (const mesh of meshes.current.values()) mesh.visible = false;
      // Places are given out anew when they're switched back on.
      fades.current.clear();
      return;
    }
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
    named.clear();
    for (const box of ui.get(delta)) {
      placer.block(box);
      debugBoxes?.push({ kind: "ui", box });
    }
    const blockMarker = (box: ScreenBox) => {
      placer.block(box);
      debugBoxes?.push({ kind: "marker", box });
    };
    if (pinsShown) {
      for (const marker of markers) {
        const seen = project(marker.position);
        if (seen) blockMarker(markerBox(marker, seen.point));
      }
      for (const location of expanded) {
        const seen = project(location.position);
        if (seen) blockMarker(markerBox(null, seen.point, EXPANDED_SCALE));
      }
    }

    for (const item of items) {
      const mesh = meshes.current.get(item.key);
      if (!mesh) continue;
      // City names and captions belong to the pins.
      const ofPins = item.kind !== "country";
      const on =
        (pinsShown || !ofPins) &&
        zoom >= item.minZoom &&
        zoom < item.maxZoom &&
        !(item.kind === "caption" && item.country !== null && named.has(item.country));
      const seen = on ? project(item.position) : null;
      let placed = false;
      if (seen) {
        const { width, height } = item.image;
        const box = boxAt(seen.point, item.offset, width, height);
        const onScreen = isOnScreen(box, size.width, size.height);
        placed = onScreen && placer.tryPlace(box);
        if (onScreen) debugBoxes?.push({ kind: placed ? "placed" : "leftOut", box });
      }
      if (placed && item.kind === "country" && item.country !== null) named.add(item.country);
      const placedFade = stepLabelFade(
        fades.current.get(item.key) ?? 0,
        placed,
        delta,
        labelsComing || (ofPins && pinsComing),
      );
      fades.current.set(item.key, placedFade);
      // The smallest, so fades that run together aren't slower than one on its own.
      const pinFade = ofPins ? pinsFade.current : 1;
      const fade = Math.min(placedFade, labelsFade.current, pinFade);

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

/**
 * Stands the label at a point in the scene's frame, facing the camera, at a constant size
 * on screen.
 */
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
  const [material] = useState(() => overlayMaterial(image.texture));
  // R3F only disposes objects declared in JSX, not ones passed in as props. Textures are shared.
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh
      ref={register}
      geometry={geometry}
      material={material}
      renderOrder={renderOrder}
      raycast={noRaycast}
      // Hidden until the parent has placed it.
      visible={false}
    />
  );
}
