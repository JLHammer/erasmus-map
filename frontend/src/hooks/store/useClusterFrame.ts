import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { snapToFrameGrid } from "../../lib/markers/clusterProjection";
import type { ClusterFrame } from "../../types/clusters";
import type { LatLng } from "../../types/geo";
import { useMapStore } from "./mapStore";

/**
 * The frame to lay out the clusters in (see lib/markers/clusterProjection.ts), matching the
 * view. On the globe it's always around `center`, the middle of the places, so turning
 * the globe never changes the clusters: only zooming does. On the flat map it's rounded
 * to a grid (snapToFrameGrid), so the cluster index is only rebuilt when the central
 * meridian has really moved.
 */
export function useClusterFrame(center: LatLng): ClusterFrame {
  // A plain tuple, compared item by item, so the component only re-renders when it changes.
  const [flat, centralMeridian] = useMapStore(
    useShallow((s) =>
      // Halfway through the morph is where the globe stops being the better match.
      s.morphProgress >= 0.5 ? [true, snapToFrameGrid(s.centralMeridian)] : [false, 0],
    ),
  );
  return useMemo(
    (): ClusterFrame => (flat ? { view: "flat", centralMeridian } : { view: "globe", center }),
    [flat, centralMeridian, center],
  );
}
