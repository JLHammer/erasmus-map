/*
 * Labels: country and city names on the map (see lib/markers/labels.ts for which show).
 *
 * Every name is a quad with its own texture (lib/markers/labelTexture.ts), standing upright
 * and facing the camera like the markers do, at the same size on screen at every
 * zoom. One useFrame places them all: it reserves the space of the open panels and
 * the controls over the map (UiBounds in lib/overlay/placement.ts), the pins and the clusters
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
 * The sun-time lines' hours (lib/sky/sunTime.ts) are placed here too, before the names,
 * so the names make room for them. They're a row that follows a line of latitude: the
 * one that crosses the middle of the view a little under the screen's middle on the
 * globe, and near the bottom on the flat map, like a printed world map's strip of
 * hours. Each hour stands upright just east of where its line crosses the row, so the
 * row curves with the globe while the hours stay level. As the globe unfolds, the row
 * slides down and straightens out. An hour shows as soon as its
 * line comes over the horizon at the row, and never anywhere else, so none jumps in
 * from the top or bottom as the globe turns. Near the edge, where the lines bunch up,
 * the ones that don't fit are left out. Near a pole, where all the lines meet, the row
 * moves towards the equator until the hours have room, so they make a ring round it. They come and go with the lines' own switch
 * (`sunTime`), not the name switch.
 *
 * The heatmap's regions (lib/map/heatmap.ts) are named here too, after the hours and before
 * the names: each in the middle of its band, where the meridian through the middle of
 * the view crosses it, or further along the band on either side where that spot is
 * taken by a pin, a panel or a button. They come and go with the heatmap's switch.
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
import {
  FileLoader,
  MathUtils,
  MeshBasicMaterial,
  PlaneGeometry,
  type Mesh,
  type Quaternion,
} from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useFade } from "../hooks/useFade";
import { useLanguage } from "../hooks/useLanguage";
import { useMapMarkers } from "../hooks/useMapMarkers";
import { countryNames } from "../i18n/countryNames";
import { unitsPerPixel, zoomFromAltitude } from "../lib/camera/zoom";
import { overlayMaterial } from "../lib/map/canvasTexture";
import {
  GLOBE_RADIUS,
  horizonOpacity,
  latLngToPosition,
  latLngToScreen,
  MIN_TAPPABLE_OPACITY,
  toFrame,
  wrapLng,
} from "../lib/map/geo";
import { HEAT_ZONE_SHIFTS_DEG, HEAT_ZONES } from "../lib/map/heatmap";
import { besideLineBox, placeOnScreen } from "../lib/map/lineLabels";
import { easedMorph } from "../lib/map/morph";
import { noRaycast } from "../lib/map/noRaycast";
import { RENDER_ORDER } from "../lib/map/renderOrder";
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
} from "../lib/markers/labels";
import { heatZoneLabelImage, labelImage } from "../lib/markers/labelTexture";
import { EXPANDED_SCALE, markerBox } from "../lib/markers/pinMarker";
import { UiBounds } from "../lib/overlay/placement";
import { skyDate } from "../lib/sky/skyTime";
import {
  formatSunHour,
  HOUR_DEG,
  noonLongitude,
  SUN_TIME_OFFSETS,
  sunTimeHour,
} from "../lib/sky/sunTime";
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

/**
 * Where the row of sun-time hours crosses the middle of the view: on the globe this far
 * down the screen, a little under the middle the camera looks at...
 */
const HOUR_ROW_GLOBE = 0.55;
/** ...and on the flat map this far above the bottom edge, clear of the zoom buttons. */
const HOUR_ROW_FLAT_FROM_BOTTOM_PX = 96;
/**
 * Towards the poles the lines crowd together, as all of them meet there. Where two
 * neighbouring hours would be closer than this on screen, the row moves towards the
 * equator until they aren't: looking down on a pole, the hours make a ring round it...
 */
const HOUR_MIN_SPACING_PX = 56;
/**
 * ...or closer than this share of the most two lines are ever apart (at the equator,
 * facing the camera), on a globe zoomed out so far that they never get 56 px apart.
 */
const HOUR_MIN_SPACING_SHARE = 0.7;
/** The row's latitude is found along the meridian through the middle of the view, in these steps. */
const HOUR_ROW_STEP_DEG = 1;
/** The row is looked for up to this close to the poles. */
const HOUR_ROW_MAX_LAT = 89;
/**
 * An hour only goes where its line is at least this far faded in over the horizon (see
 * horizonOpacity), like the pins and names: half, so it comes in close to the globe's
 * edge, but not on the very rim.
 */
const HOUR_MIN_OPACITY = 0.5;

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
  const { locale, t } = useLanguage();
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
  // The sun-time hours, one per line, as degrees east of the noon line.
  const hours = useMemo(
    () =>
      SUN_TIME_OFFSETS.map((offset) => ({
        key: `hour:${offset}`,
        offset,
        image: labelImage(formatSunHour(sunTimeHour(offset), locale), "sunTimeHour"),
      })),
    [locale],
  );
  // The heatmap's region names, one per band.
  const zones = useMemo(
    () =>
      HEAT_ZONES.map((zone) => ({
        ...zone,
        image: heatZoneLabelImage(t.heatZones[zone.name].toLocaleUpperCase(locale), zone.name),
      })),
    [t, locale],
  );
  const zoneMeshes = useRef(new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>());
  const zoneFades = useRef(new Map<string, number>());
  const zoneBoxes = useRef(new Map<string, ScreenBox>());
  const hourMeshes = useRef(new Map<string, Mesh<PlaneGeometry, MeshBasicMaterial>>());
  const hourFades = useRef(new Map<string, number>());
  // Where each hour was last placed, so one that's left out fades out where it was.
  const hourBoxes = useRef(new Map<string, ScreenBox>());
  const [placer] = useState(() => new LabelPlacer());
  const [ui] = useState(() => new UiBounds());
  // The countries named at their own label point this frame, which need no caption.
  const [named] = useState(() => new Set<string>());

  const pinsShown = useSettingsStore((s) => s.pins);
  const pinsFade = useFade(pinsShown);
  const labelsShown = useSettingsStore((s) => s.labels);
  const labelsFade = useFade(labelsShown);
  const sunTimeShown = useSettingsStore((s) => s.sunTime);
  const sunTimeFade = useFade(sunTimeShown);
  const heatmapShown = useSettingsStore((s) => s.heatmap);
  const heatmapFade = useFade(heatmapShown);
  // Last frame's fades, which are below 1 while a layer is being switched on. This
  // frame's isn't with reduced motion: that goes straight from 0 to 1.
  const lastFades = useRef({ pins: 1, labels: 1, sunTime: 1, heatmap: 1 });

  useFrame(({ camera, size }, delta) => {
    // The name boxes debug overlay's list, while it's on: this frame's boxes, from scratch.
    const debugBoxes = __DEBUG_TOOLS__ ? window.__nameBoxes : undefined;
    if (debugBoxes) debugBoxes.length = 0;
    const labelsComing = labelsShown && lastFades.current.labels < 1;
    const pinsComing = pinsShown && lastFades.current.pins < 1;
    const sunTimeComing = sunTimeShown && lastFades.current.sunTime < 1;
    const heatmapComing = heatmapShown && lastFades.current.heatmap < 1;
    lastFades.current.labels = labelsFade.current;
    lastFades.current.pins = pinsFade.current;
    lastFades.current.sunTime = sunTimeFade.current;
    lastFades.current.heatmap = heatmapFade.current;
    const namesOff = labelsFade.current === 0;
    const hoursOff = sunTimeFade.current === 0;
    const zonesOff = heatmapFade.current === 0;
    // Places are given out anew when they're switched back on.
    if (namesOff) {
      for (const mesh of meshes.current.values()) mesh.visible = false;
      fades.current.clear();
    }
    if (hoursOff) {
      for (const mesh of hourMeshes.current.values()) mesh.visible = false;
      hourFades.current.clear();
      hourBoxes.current.clear();
    }
    if (zonesOff) {
      for (const mesh of zoneMeshes.current.values()) mesh.visible = false;
      zoneFades.current.clear();
      zoneBoxes.current.clear();
    }
    if (namesOff && hoursOff && zonesOff) return;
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

    // The latitude at height `y` on screen along the meridian `lng`, or null where it
    // doesn't get there on this side of the horizon.
    const latitudeAt = (lng: number, y: number) => {
      let last: ScreenPoint | null = null;
      for (let lat = -HOUR_ROW_MAX_LAT; lat <= HOUR_ROW_MAX_LAT; lat += HOUR_ROW_STEP_DEG) {
        const point = project({ lat, lng })?.point ?? null;
        if (point && last && last.y >= y !== point.y >= y) {
          return lat - HOUR_ROW_STEP_DEG * (1 - (last.y - y) / (last.y - point.y));
        }
        last = point;
      }
      return null;
    };

    // How far apart two neighbouring hours would be on the row at `lat`, in the middle of
    // the view. 0 where either is over the horizon.
    const hourSpacing = (lat: number) => {
      const a = project({ lat, lng: s.center.lng });
      const b = project({ lat, lng: s.center.lng + HOUR_DEG });
      return a && b ? Math.hypot(b.point.x - a.point.x, b.point.y - a.point.y) : 0;
    };

    // The row's latitude: where the meridian through the middle of the view crosses
    // height `y`, or nearest the pole the camera is over when it doesn't (looking down on
    // a pole). Then moved towards the equator while the hours would be too close.
    const rowLatitude = (y: number) => {
      let lat = latitudeAt(s.center.lng, y) ?? Math.sign(s.center.lat) * HOUR_ROW_MAX_LAT;
      const widest = (GLOBE_RADIUS * HOUR_DEG * MathUtils.DEG2RAD) / scale;
      const minSpacing = Math.min(HOUR_MIN_SPACING_PX, HOUR_MIN_SPACING_SHARE * widest);
      while (lat !== 0 && hourSpacing(lat) < minSpacing) {
        const step = Math.min(HOUR_ROW_STEP_DEG, Math.abs(lat));
        lat -= Math.sign(lat) * step;
      }
      return lat;
    };

    // Places an hour upright just east of its line (west where there's no room), where
    // the line crosses the row's latitude, clear of the line however it runs on screen.
    // Returns its box, or null where it doesn't fit.
    const placeHour = (lat: number, lng: number, image: LabelImage) => {
      const seen = project({ lat, lng });
      if (!seen || seen.opacity < HOUR_MIN_OPACITY) return null;
      const at = (dLat: number, dLng: number) => {
        const p = toFrame(lat + dLat, lng + dLng, s);
        return latLngToScreen(p.lat, p.lng, morph, camera, size);
      };
      const north = at(HOUR_ROW_STEP_DEG, 0);
      const south = at(-HOUR_ROW_STEP_DEG, 0);
      const direction = { x: north.x - south.x, y: north.y - south.y };
      const east = at(0, HOUR_ROW_STEP_DEG);
      for (const otherSide of [false, true]) {
        const box = besideLineBox(seen.point, direction, east, image, otherSide);
        const whole =
          box.left >= 0 && box.right <= size.width && box.top >= 0 && box.bottom <= size.height;
        if (whole && placer.tryPlace(box)) return box;
      }
      return null;
    };

    if (!hoursOff) {
      const noon = noonLongitude(skyDate(s.skyTimeOffsetMs));
      const rowY = MathUtils.lerp(
        HOUR_ROW_GLOBE * size.height,
        size.height - HOUR_ROW_FLAT_FROM_BOTTOM_PX,
        morph,
      );
      const rowLat = rowLatitude(rowY);
      for (const hour of hours) {
        const mesh = hourMeshes.current.get(hour.key);
        if (!mesh) continue;
        const box = placeHour(rowLat, wrapLng(noon + hour.offset), hour.image);
        if (box) {
          hourBoxes.current.set(hour.key, box);
          debugBoxes?.push({ kind: "placed", box });
        }
        const placedFade = stepLabelFade(
          hourFades.current.get(hour.key) ?? 0,
          box !== null,
          delta,
          sunTimeComing,
        );
        hourFades.current.set(hour.key, placedFade);
        const shown = box ?? hourBoxes.current.get(hour.key);
        const opacity = Math.min(placedFade, sunTimeFade.current);
        mesh.visible = opacity > 0 && shown !== undefined;
        if (!mesh.visible || !shown) continue;
        mesh.material.opacity = opacity;
        // A new language only swaps the texture, as for the names.
        mesh.material.map = hour.image.texture;
        placeOnScreen(mesh, shown, camera, size, s.altitude);
      }
    }

    // Each region's name, centred on its band at the first spot along it that's free:
    // the middle of the view, then further out on either side.
    const placeZone = (lat: number, image: LabelImage) => {
      for (const shift of HEAT_ZONE_SHIFTS_DEG) {
        const seen = project({ lat, lng: wrapLng(s.center.lng + shift) });
        if (!seen || seen.opacity < HOUR_MIN_OPACITY) continue;
        const { width, height } = image;
        const box = boxAt(seen.point, { x: -width / 2, y: -height / 2 }, width, height);
        const whole =
          box.left >= 0 && box.right <= size.width && box.top >= 0 && box.bottom <= size.height;
        if (whole && placer.tryPlace(box)) return box;
      }
      return null;
    };

    if (!zonesOff) {
      for (const zone of zones) {
        const mesh = zoneMeshes.current.get(zone.key);
        if (!mesh) continue;
        const box = placeZone(zone.lat, zone.image);
        if (box) {
          zoneBoxes.current.set(zone.key, box);
          debugBoxes?.push({ kind: "placed", box });
        }
        const placedFade = stepLabelFade(
          zoneFades.current.get(zone.key) ?? 0,
          box !== null,
          delta,
          heatmapComing,
        );
        zoneFades.current.set(zone.key, placedFade);
        const shown = box ?? zoneBoxes.current.get(zone.key);
        const opacity = Math.min(placedFade, heatmapFade.current);
        mesh.visible = opacity > 0 && shown !== undefined;
        if (!mesh.visible || !shown) continue;
        mesh.material.opacity = opacity;
        mesh.material.map = zone.image.texture;
        placeOnScreen(mesh, shown, camera, size, s.altitude);
      }
    }

    if (namesOff) return;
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
      {zones.map((zone) => (
        <Label
          key={zone.key}
          item={{
            image: zone.image,
            // Centred on its box: placeOnScreen puts the middle there.
            offset: { x: -zone.image.width / 2, y: -zone.image.height / 2 },
            renderOrder: RENDER_ORDER.heatZoneLabel,
          }}
          register={(mesh) => {
            zoneMeshes.current.set(zone.key, mesh);
            return () => {
              if (zoneMeshes.current.get(zone.key) === mesh) zoneMeshes.current.delete(zone.key);
            };
          }}
        />
      ))}
      {hours.map((hour) => (
        <Label
          key={hour.key}
          item={{
            image: hour.image,
            // Centred on its box: placeOnScreen puts the middle there.
            offset: { x: -hour.image.width / 2, y: -hour.image.height / 2 },
            renderOrder: RENDER_ORDER.sunTimeLabel,
          }}
          register={(mesh) => {
            hourMeshes.current.set(hour.key, mesh);
            return () => {
              if (hourMeshes.current.get(hour.key) === mesh) hourMeshes.current.delete(hour.key);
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
  item: Pick<LabelItem, "image" | "offset" | "renderOrder">;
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
