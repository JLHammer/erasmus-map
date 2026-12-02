import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import {
  applyViewShift,
  followNewsDrawer,
  mapAspect,
  NEWS_DRAWER_MIN_SCREEN_PX,
  NEWS_DRAWER_WIDTH_PX,
  roomBesideNewsDrawer,
  viewShiftOf,
  viewShiftPx,
} from "./newsDrawer";

describe("followNewsDrawer", () => {
  const page = (value: number | null) => () => value;

  it("takes the page's progress while it slides", () => {
    expect(followNewsDrawer(0, true, page(0.3))).toBe(0.3);
    expect(followNewsDrawer(0.3, true, page(0.6))).toBe(0.6);
    expect(followNewsDrawer(1, false, page(0.8))).toBe(0.8);
  });

  it("waits for the page when its slide starts late", () => {
    expect(followNewsDrawer(0, true, page(0))).toBe(0);
  });

  it("doesn't read the page once there", () => {
    const unread = () => {
      throw new Error("read");
    };
    expect(followNewsDrawer(1, true, unread)).toBe(1);
    expect(followNewsDrawer(0, false, unread)).toBe(0);
  });

  it("reads it on the first frame", () => {
    expect(followNewsDrawer(Number.NaN, true, page(0))).toBe(0);
  });

  it("goes straight there when the page can't say", () => {
    expect(followNewsDrawer(0.4, true, page(null))).toBe(1);
  });
});

describe("viewShiftPx", () => {
  const wide = 1920;

  it("moves the map to the middle of the space beside the open drawer", () => {
    expect(viewShiftPx(0, wide)).toBe(0);
    expect(viewShiftPx(1, wide)).toBe(NEWS_DRAWER_WIDTH_PX / 2);
    // The middle of what's left: half-way between the drawer's edge and the screen's.
    expect(wide / 2 + viewShiftPx(1, wide)).toBe((NEWS_DRAWER_WIDTH_PX + wide) / 2);
  });

  it("follows the page's progress, eased already", () => {
    expect(viewShiftPx(0.5, wide)).toBe(NEWS_DRAWER_WIDTH_PX / 4);
  });

  it("leaves the map alone on a narrow screen, where the drawer opens over it", () => {
    expect(roomBesideNewsDrawer(NEWS_DRAWER_MIN_SCREEN_PX - 1)).toBe(false);
    expect(viewShiftPx(1, NEWS_DRAWER_MIN_SCREEN_PX - 1)).toBe(0);
  });
});

describe("mapAspect", () => {
  it("is the aspect of the space beside the drawer", () => {
    expect(mapAspect(1920, 1080, 0)).toBeCloseTo(1920 / 1080);
    expect(mapAspect(1920, 1080, 208)).toBeCloseTo((1920 - 416) / 1080);
  });
});

describe("applyViewShift", () => {
  /** Where a point straight ahead of the camera lands on screen, in CSS pixels from the left. */
  const screenX = (camera: PerspectiveCamera, width: number) =>
    ((new Vector3(0, 0, -5).project(camera).x + 1) / 2) * width;

  it("moves the middle of the picture right by the shift", () => {
    const camera = new PerspectiveCamera(45, 1920 / 1080, 0.01, 100);
    applyViewShift(camera, 1920, 1080, 200);
    camera.updateMatrixWorld();
    expect(screenX(camera, 1920)).toBeCloseTo(960 + 200);
    expect(viewShiftOf(camera)).toBe(200);
  });

  it("clears the shift at 0", () => {
    const camera = new PerspectiveCamera(45, 1920 / 1080, 0.01, 100);
    applyViewShift(camera, 1920, 1080, 200);
    applyViewShift(camera, 1920, 1080, 0);
    expect(screenX(camera, 1920)).toBeCloseTo(960);
    expect(viewShiftOf(camera)).toBe(0);
  });
});
