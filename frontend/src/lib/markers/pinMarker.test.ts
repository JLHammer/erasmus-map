import { describe, expect, it } from "vitest";

import type { MapMarkerItem } from "../../types/clusters";
import { clusterSizePx, markerBox } from "./pinMarker";

const at = { x: 100, y: 200 };
const position = { lat: 57, lng: 10 };

describe("markerBox", () => {
  it("ends at a pin's tip, so the city name under it has room", () => {
    const box = markerBox({ kind: "location", locationId: "a", position }, at);
    expect(box.bottom).toBe(at.y);
    expect(box.top).toBeLessThan(at.y);
  });

  it("grows around the tip with the pin", () => {
    const normal = markerBox(null, at);
    const big = markerBox(null, at, 2);
    expect(big.right - at.x).toBe(2 * (normal.right - at.x));
    expect(big.bottom).toBe(at.y);
  });

  it("is centred on a cluster's disc", () => {
    const locationIds = ["a", "b", "c", "d", "e"];
    const cluster: MapMarkerItem = {
      kind: "cluster",
      key: "cluster:a",
      position,
      locationIds,
      expansionZoom: 3,
    };
    const box = markerBox(cluster, at);
    expect(box.right - box.left).toBe(clusterSizePx(locationIds.length));
    expect((box.left + box.right) / 2).toBe(at.x);
    expect((box.top + box.bottom) / 2).toBe(at.y);
  });
});
