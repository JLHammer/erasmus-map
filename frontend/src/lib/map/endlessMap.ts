/*
 * endlessMap.ts: the endless flat map (the `endlessMap` setting), which can be dragged
 * sideways all the way round the earth.
 *
 * The map isn't drawn twice. At its furthest zoom its full width just fits the screen
 * (flatMaxAltitude), so there's never more than one earth to see. Instead the central
 * meridian follows the camera, which keeps the map's left and right edges 180° either
 * side of the middle of the screen: at its edges, or beyond them. Moving it only
 * changes where the map is cut, off screen, so nothing is seen to move.
 *
 * That also means there's nothing to animate. Switched off, the map keeps the edges it
 * has. And a view switch starts from an ordinary flat map, centred on where the user is
 * (see viewSwitch.ts).
 */

import type { MapView } from "../../types/map";
import { targetProgress } from "./morph";

interface RestingMap {
  view: MapView;
  morphProgress: number;
  center: { lng: number };
  centralMeridian: number;
}

/**
 * The central meridian for this frame: under the camera on the finished flat map while
 * it's endless, and left as it is otherwise (view switches set it themselves).
 */
export function endlessMeridian(s: RestingMap, endless: boolean) {
  const flatAtRest = s.view === "flat" && s.morphProgress === targetProgress("flat");
  return endless && flatAtRest ? s.center.lng : s.centralMeridian;
}
