import { Object3D, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { CAMERA_FOV } from "../camera/zoom";
import {
  cameraFacing,
  centroid,
  directionToLatLng,
  fromFrame,
  GLOBE_RADIUS,
  isFacingCamera,
  latLngToDirection,
  latLngToPosition,
  latLngToScreen,
  parseLatLng,
  placeOnSurface,
  relativeLng,
  surfaceNormal,
  toFrame,
  unitsToDegrees,
  wrapLng,
  writePositions,
} from "./geo";
import { placeCamera } from "./morph";

describe("latLngToDirection / directionToLatLng", () => {
  it("points lng 0 at +z, north at +y and east at +x", () => {
    close(latLngToDirection(0, 0), 0, 0, 1);
    close(latLngToDirection(90, 0), 0, 1, 0);
    close(latLngToDirection(0, 90), 1, 0, 0);
  });

  it("round-trips", () => {
    const p = directionToLatLng(latLngToDirection(57.05, 9.92));
    expect(p.lat).toBeCloseTo(57.05);
    expect(p.lng).toBeCloseTo(9.92);
  });

  it("accepts vectors that aren't unit length", () => {
    expect(directionToLatLng(new Vector3(0, 5, 5)).lat).toBeCloseTo(45);
  });
});

describe("unitsToDegrees", () => {
  it("turns a quarter of the circumference into 90°", () => {
    expect(unitsToDegrees((2 * Math.PI) / 4)).toBeCloseTo(90);
  });
});

const close = (v: Vector3, x: number, y: number, z: number) => {
  expect(v.x).toBeCloseTo(x);
  expect(v.y).toBeCloseTo(y);
  expect(v.z).toBeCloseTo(z);
};

describe("latLngToPosition", () => {
  it("places points on the globe", () => {
    close(latLngToPosition(0, 0), 0, 0, 1);
    close(latLngToPosition(90, 0), 0, 1, 0);
    close(latLngToPosition(0, 90), 1, 0, 0);
  });

  it("places points on the flat map", () => {
    close(latLngToPosition(0, 180, 1), Math.PI, 0, 0);
    close(latLngToPosition(-90, 0, 1), 0, -Math.PI / 2, 0);
  });
});

describe("surfaceNormal", () => {
  it("is the sphere normal on the globe and +z on the flat map", () => {
    close(surfaceNormal(0, 90, 0), 1, 0, 0);
    close(surfaceNormal(45, 170, 1), 0, 0, 1);
  });

  it("stays unit length mid-morph, even on the far side", () => {
    expect(surfaceNormal(30, 179, 0.5).length()).toBeCloseTo(1);
  });
});

describe("placeOnSurface", () => {
  const outwards = (o: Object3D) => new Vector3(0, 0, 1).applyQuaternion(o.quaternion);

  it("lifts the object off the globe and turns its +z outwards", () => {
    const o = placeOnSurface(new Object3D(), 57.05, 9.92, 0, 0.1);
    const n = latLngToDirection(57.05, 9.92);
    const p = n.clone().multiplyScalar(GLOBE_RADIUS + 0.1);
    close(o.position, p.x, p.y, p.z);
    close(outwards(o), n.x, n.y, n.z);
  });

  it("lies flat on the map, facing +z", () => {
    const o = placeOnSurface(new Object3D(), 45, 90, 1, 0.1);
    close(o.position, (Math.PI / 2) * GLOBE_RADIUS, (Math.PI / 4) * GLOBE_RADIUS, 0.1);
    close(outwards(o), 0, 0, 1);
  });

  it("handles the point facing straight away from +z", () => {
    const o = placeOnSurface(new Object3D(), 0, 180, 0);
    close(outwards(o), 0, 0, -1);
  });
});

describe("isFacingCamera", () => {
  const camera = new Vector3(0, 0, 3);
  it("hides the far side of the globe", () => {
    expect(isFacingCamera(0, 0, 0, camera)).toBe(true);
    expect(isFacingCamera(0, 180, 0, camera)).toBe(false);
  });
  it("shows everything on the flat map", () => {
    expect(isFacingCamera(0, 180, 1, camera)).toBe(true);
  });
});

describe("cameraFacing", () => {
  const camera = new Vector3(0, 0, 3);
  it("is 1 straight below the camera", () => {
    expect(cameraFacing(0, 0, 0, camera)).toBeCloseTo(1);
  });
  it("falls to 0 at the horizon and goes negative beyond it", () => {
    // Seen from distance 3, the horizon is acos(1/3) ≈ 70.53° from the point below the camera.
    const horizon = Math.acos(1 / 3) * (180 / Math.PI);
    expect(cameraFacing(0, horizon, 0, camera)).toBeCloseTo(0);
    expect(cameraFacing(0, 40, 0, camera)).toBeGreaterThan(cameraFacing(0, 60, 0, camera));
    expect(cameraFacing(0, 90, 0, camera)).toBeLessThan(0);
  });
  it("faces the camera everywhere on the flat map", () => {
    expect(cameraFacing(0, 180, 1, new Vector3(0, 0, 3))).toBeGreaterThan(0);
  });
});

describe("parseLatLng", () => {
  it("accepts valid points", () => {
    expect(parseLatLng({ lat: 57.05, lng: 9.92 })).toEqual({ lat: 57.05, lng: 9.92 });
  });
  it.each([
    null,
    undefined,
    {},
    { lat: 57 },
    { lat: null, lng: 9 },
    { lat: NaN, lng: 9 },
    { lat: 91, lng: 9 },
    { lat: 57, lng: -181 },
    { lat: 0, lng: 0 },
  ])("rejects %j", (p) => {
    expect(parseLatLng(p)).toBeNull();
  });
});

describe("wrapLng", () => {
  it("wraps into [-180, 180)", () => {
    expect(wrapLng(190)).toBe(-170);
    expect(wrapLng(-190)).toBe(170);
    expect(wrapLng(180)).toBe(-180);
    expect(wrapLng(720 + 10)).toBe(10);
  });
});

describe("centroid", () => {
  it("averages nearby points", () => {
    expect(
      centroid([
        { lat: 41.4, lng: 2.17 },
        { lat: 41.38, lng: 2.17 },
      ]),
    ).toEqual({ lat: 41.39, lng: 2.17 });
  });

  it("stays on the near side across the antimeridian", () => {
    const c = centroid([
      { lat: 0, lng: 179 },
      { lat: 0, lng: -179 },
    ]);
    expect(Math.abs(c.lng)).toBeCloseTo(180);
  });
});

describe("relativeLng", () => {
  it("measures from the central meridian, wrapped into [-180, 180)", () => {
    expect(relativeLng(30, 10)).toBe(20);
    expect(relativeLng(-170, 170)).toBe(20); // across the antimeridian
    expect(relativeLng(10, -170)).toBe(-180); // right on the antimeridian
  });
});

describe("toFrame", () => {
  it("is just the relative longitude at latitude of origin 0", () => {
    expect(toFrame(57, 30, { centralMeridian: 10, originLat: 0 })).toEqual({ lat: 57, lng: 20 });
  });

  it("puts the projection centre at the origin", () => {
    const at = toFrame(57, 10, { centralMeridian: 10, originLat: 57 });
    expect(at.lat).toBeCloseTo(0);
    expect(at.lng).toBeCloseTo(0);
  });

  it("puts the point opposite the user on the cut, behind them", () => {
    // The antipode of 57°N 10°E is 57°S 170°W.
    const at = toFrame(-57, -170, { centralMeridian: 10, originLat: 57 });
    expect(Math.abs(at.lng)).toBeCloseTo(180);
    expect(at.lat).toBeCloseTo(0);
  });

  it("moves the pole away from the user, 90° along the frame", () => {
    const pole = toFrame(90, 0, { centralMeridian: 10, originLat: 57 });
    expect(pole.lat).toBeCloseTo(33); // 90° − 57°: no longer a frame pole
  });
});

describe("fromFrame", () => {
  const frames = [
    { centralMeridian: 0, originLat: 0 },
    { centralMeridian: 10, originLat: 0 },
    { centralMeridian: 10, originLat: 57 },
    { centralMeridian: -170, originLat: -33 },
  ];
  const points = [
    { lat: 0, lng: 0 },
    { lat: 57, lng: 10 },
    { lat: -41, lng: 174 },
    { lat: 12, lng: -179 },
  ];

  it("undoes toFrame", () => {
    for (const frame of frames) {
      for (const p of points) {
        const at = toFrame(p.lat, p.lng, frame);
        const back = fromFrame(at.lat, at.lng, frame);
        expect(back.lat).toBeCloseTo(p.lat);
        expect(wrapLng(back.lng - p.lng)).toBeCloseTo(0);
      }
    }
  });

  it("is undone by toFrame", () => {
    for (const frame of frames) {
      for (const p of points) {
        const plain = fromFrame(p.lat, p.lng, frame);
        const again = toFrame(plain.lat, plain.lng, frame);
        expect(again.lat).toBeCloseTo(p.lat);
        expect(wrapLng(again.lng - p.lng)).toBeCloseTo(0);
      }
    }
  });

  it("takes the frame's origin to the projection centre", () => {
    const centre = fromFrame(0, 0, { centralMeridian: 10, originLat: 57 });
    expect(centre.lat).toBeCloseTo(57);
    expect(centre.lng).toBeCloseTo(10);
  });
});

describe("writePositions", () => {
  it("lifts each vertex by its height", () => {
    const out = writePositions(new Float32Array([0, 0, 0.5, 0, 90, 0]), 0);
    close(new Vector3(out[0], out[1], out[2]), 0, 0, 1.5);
    close(new Vector3(out[3], out[4], out[5]), 1, 0, 0);
  });
});

describe("latLngToScreen", () => {
  const screen = { width: 1000, height: 500 };
  const camera = new PerspectiveCamera(CAMERA_FOV, screen.width / screen.height, 0.01, 100);
  placeCamera(camera, { lat: 10, lng: 20 }, 2, 0);
  camera.updateMatrixWorld();

  it("puts the point the camera looks at in the middle of the screen", () => {
    const p = latLngToScreen(10, 20, 0, camera, screen);
    expect(p.x).toBeCloseTo(500);
    expect(p.y).toBeCloseTo(250);
  });

  it("puts east to the right and north up (smaller y)", () => {
    expect(latLngToScreen(10, 30, 0, camera, screen).x).toBeGreaterThan(500);
    expect(latLngToScreen(20, 20, 0, camera, screen).y).toBeLessThan(250);
  });
});
