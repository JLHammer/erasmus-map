/*
 * Pin: the marker for one location on the map.
 *
 * An upright teardrop (see lib/markers/pinMarker.ts for its look), with a count badge when
 * the location has several activities. MapMarker places it, keeps it upright and
 * fades it at the horizon.
 *
 * Tapping a pin expands its location: the camera flies it to the centre of the
 * screen and its activities fan out as chips (ActivityChips). Picking a chip opens
 * the activity panel. The expanded location's pin turns red-orange, grows and gets a halo.
 */

import { useMemo } from "react";
import { CircleGeometry, PlaneGeometry } from "three";

import { useMapStore, type MapState } from "../hooks/store/mapStore";
import { RENDER_ORDER } from "../lib/map/renderOrder";
import {
  EXPANDED_SCALE,
  PIN_HEAD_HEIGHT_PX,
  PIN_SIZE_PX,
  PIN_TIP_PX,
  pinTexture,
} from "../lib/markers/pinMarker";
import { MapMarker } from "./MapMarker";

/** Radius of the tappable area: 48px across, a comfortable finger target. */
const HIT_RADIUS_PX = 24;

// Shared by all pins and measured in CSS pixels, with the tip at the origin.
const pinGeometry = new PlaneGeometry(PIN_SIZE_PX.width, PIN_SIZE_PX.height).translate(
  PIN_SIZE_PX.width / 2 - PIN_TIP_PX.x,
  PIN_TIP_PX.y - PIN_SIZE_PX.height / 2,
  0,
);
// Centred a little below the head, so it covers the whole pin down to the tip.
const hitGeometry = new CircleGeometry(HIT_RADIUS_PX, 16).translate(0, PIN_HEAD_HEIGHT_PX - 4, 0);

interface PinProps {
  locationId: string;
  lat: number;
  lng: number;
  /** How many activities the location has. A badge shows it when there's more than one. */
  activityCount: number;
}

export function Pin({ locationId, lat, lng, activityCount }: PinProps) {
  const textures = useMemo(
    () => ({
      normal: pinTexture(activityCount, false),
      expanded: pinTexture(activityCount, true),
    }),
    [activityCount],
  );

  const look = (s: MapState) =>
    s.expandedLocationIds.includes(locationId)
      ? { texture: textures.expanded, scale: EXPANDED_SCALE }
      : { texture: textures.normal, scale: 1 };

  return (
    <MapMarker
      lat={lat}
      lng={lng}
      geometry={pinGeometry}
      hitGeometry={hitGeometry}
      texture={textures.normal}
      look={look}
      renderOrder={RENDER_ORDER.pin}
      onTap={() =>
        useMapStore.getState().expandLocation(locationId, {
          flyTo: { lat, lng },
          hasOneActivity: activityCount === 1,
        })
      }
    />
  );
}
