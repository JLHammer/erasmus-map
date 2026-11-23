import { describe, expect, it } from "vitest";

import type { ClusterFrame, ClusterInput } from "../types/clusters";
import type { LatLng } from "../types/geo";
import { fromClusterSpace, toClusterSpace } from "./clusterProjection";
import { buildClusterIndex, markersAt } from "./clusters";

/** Two places `arcDeg` apart east–west along latitude `lat`, measured along the surface. */
function pairAt(lat: number, arcDeg: number): ClusterInput[] {
  // A degree of longitude shrinks by cos(lat), so it takes more of them to cover the same arc.
  const dLng = arcDeg / Math.cos((lat * Math.PI) / 180);
  return [
    { locationId: "a", position: { lat, lng: 10 } },
    { locationId: "b", position: { lat, lng: 10 + dLng } },
  ];
}

const clustered = (points: ClusterInput[], frame: ClusterFrame, zoom: number) =>
  markersAt(buildClusterIndex(points, frame), zoom).length === 1;

describe("cluster space", () => {
  const points: LatLng[] = [
    { lat: 57.05, lng: 9.92 },
    { lat: -43.5, lng: 172.6 },
    { lat: 64.1, lng: -21.9 },
  ];
  const frames: ClusterFrame[] = [
    { view: "globe", center: { lat: 50, lng: 10 } },
    { view: "flat", centralMeridian: 10 },
    { view: "flat", centralMeridian: -170 },
  ];

  it.each(frames)("turns back into the same place (%o)", (frame) => {
    for (const p of points) {
      const back = fromClusterSpace(toClusterSpace(p, frame), frame);
      expect(back.lat).toBeCloseTo(p.lat, 6);
      expect(back.lng).toBeCloseTo(p.lng, 6);
    }
  });
});

describe("markersAt", () => {
  // Supercluster's radius at zoom z covers 2π · 40 / (512 · 2^z) radians: 1.76° at zoom 4, 0.88° at 5.
  const arc = 1.2;

  it.each([
    ["the globe", (lat: number): ClusterFrame => ({ view: "globe", center: { lat, lng: 10 } })],
    ["the flat map", (): ClusterFrame => ({ view: "flat", centralMeridian: 10 })],
  ])("clusters the same way far north as at the equator on %s", (_, frameAt) => {
    // The same distance on screen: on the globe the same arc, on the flat map the same longitude gap.
    const equator = pairAt(0, arc);
    const north =
      frameAt(60).view === "globe"
        ? pairAt(60, arc)
        : pairAt(0, arc).map((p) => ({
            ...p,
            position: { ...p.position, lat: 60 },
          }));
    for (const zoom of [4, 5]) {
      expect(clustered(north, frameAt(60), zoom)).toBe(clustered(equator, frameAt(0), zoom));
    }
    // And it really is the radius that decides it.
    expect(clustered(equator, frameAt(0), 4)).toBe(true);
    expect(clustered(equator, frameAt(0), 5)).toBe(false);
  });

  it("describes a cluster: its places, its middle and where it splits", () => {
    const [marker] = markersAt(
      buildClusterIndex(pairAt(0, arc), { view: "globe", center: { lat: 0, lng: 10 } }),
      4,
    );
    expect(marker).toMatchObject({
      kind: "cluster",
      key: "cluster:a,b",
      locationIds: ["a", "b"],
      expansionZoom: 5,
    });
    if (marker.kind !== "cluster") throw new Error("expected a cluster");
    expect(marker.position.lat).toBeCloseTo(0, 6);
    expect(marker.position.lng).toBeCloseTo(10 + arc / 2, 6);
  });

  it("gives single places their exact positions", () => {
    const markers = markersAt(
      buildClusterIndex(pairAt(0, arc), { view: "flat", centralMeridian: 0 }),
      8,
    );
    expect(markers).toContainEqual({
      kind: "location",
      locationId: "a",
      position: { lat: 0, lng: 10 },
    });
  });
});
