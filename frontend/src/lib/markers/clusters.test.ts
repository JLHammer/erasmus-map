import { describe, expect, it } from "vitest";

import type { ClusterFrame } from "../../types/clusters";
import type { LatLng } from "../../types/geo";
import { FLAT_MIN_ALTITUDE, GLOBE_ALTITUDE, zoomFromAltitude } from "../camera/zoom";
import { HOME } from "../map/geo";
import { clusterCenter, fromClusterSpace, toClusterSpace } from "./clusterProjection";
import {
  buildClusterIndex,
  clusterLevel,
  clusterSplitZoom,
  markersAt,
  type ClusterInput,
} from "./clusters";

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

describe("clusterCenter", () => {
  it("is the middle of the places, also across the antimeridian", () => {
    const middle = clusterCenter([
      { lat: 0, lng: 170 },
      { lat: 0, lng: -170 },
    ]);
    expect(middle.lat).toBeCloseTo(0, 6);
    expect(Math.abs(middle.lng)).toBeCloseTo(180, 6);
  });

  it("stays by the many when one is far away", () => {
    const europe = [50, 45, 55, 48, 52].map((lat) => ({ lat, lng: 10 }));
    const middle = clusterCenter([...europe, { lat: -41.3, lng: 174.8 }]);
    expect(middle.lat).toBeGreaterThan(45);
    expect(middle.lat).toBeLessThan(62);
    expect(Math.abs(middle.lng - 10)).toBeLessThan(10);
  });

  it("is home without places, or when they cancel out", () => {
    expect(clusterCenter([])).toEqual(HOME);
    expect(
      clusterCenter([
        { lat: 0, lng: 0 },
        { lat: 0, lng: 180 },
      ]),
    ).toEqual(HOME);
  });
});

describe("clusterLevel", () => {
  it("changes at the zoom level where clusters split", () => {
    const split = clusterSplitZoom(3);
    expect(clusterLevel(split - 0.001)).toBe(2);
    expect(clusterLevel(split + 0.001)).toBe(3);
  });

  it.each([720, 1080, 1440, 2160])(
    "is well clear of changing in the default view at %i px",
    (h) => {
      const zoom = zoomFromAltitude(GLOBE_ALTITUDE.default, h);
      expect(clusterLevel(zoom - 0.09)).toBe(clusterLevel(zoom));
      expect(clusterLevel(zoom + 0.09)).toBe(clusterLevel(zoom));
    },
  );

  it.each([720, 1080, 1440, 2160])("still reaches the last whole level zoomed in at %i px", (h) => {
    for (const altitude of [GLOBE_ALTITUDE.min, FLAT_MIN_ALTITUDE]) {
      const closest = zoomFromAltitude(altitude, h);
      expect(clusterLevel(closest)).toBe(Math.floor(closest));
    }
  });
});

describe("markersAt", () => {
  // Supercluster's radius at zoom z covers 2π · 40 / (512 · 2^z) radians:
  // 1.76° at zoom 4, 0.88° at 5.
  const arc = 1.2;

  it.each([
    ["the globe", (lat: number): ClusterFrame => ({ view: "globe", center: { lat, lng: 10 } })],
    ["the flat map", (): ClusterFrame => ({ view: "flat", centralMeridian: 10 })],
  ])("clusters the same way far north as at the equator on %s", (_, frameAt) => {
    // The same distance on screen: on the globe the same arc, on the flat map the same
    // longitude gap.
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
    if (marker?.kind !== "cluster") throw new Error("expected a cluster");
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
