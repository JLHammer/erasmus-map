import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import type { ClusterFrame } from "../../types/clusters";
import { useMapStore } from "./mapStore";

/**
 * The frame to lay out the clusters in (see lib/clusterProjection.ts), matching the
 * view. Rounded to a 10° grid, so it only changes, and the cluster index is only
 * rebuilt, when the camera has really moved: not on every frame of a drag. The globe
 * frame is then at most about 7° off the screen's centre, which changes distances
 * by well under a per cent.
 */
const GRID_DEG = 10;
const snap = (deg: number) => Math.round(deg / GRID_DEG) * GRID_DEG;

export function useClusterFrame(): ClusterFrame {
  // A plain tuple, compared item by item, so the component only re-renders when it changes.
  const [flat, a, b] = useMapStore(
    useShallow((s) =>
      // Halfway through the morph is where the globe stops being the better match.
      s.morphProgress >= 0.5
        ? [true, snap(s.centralMeridian), 0]
        : [false, snap(s.center.lat), snap(s.center.lng)],
    ),
  );
  return useMemo(
    (): ClusterFrame =>
      flat ? { view: "flat", centralMeridian: a } : { view: "globe", center: { lat: a, lng: b } },
    [flat, a, b],
  );
}
