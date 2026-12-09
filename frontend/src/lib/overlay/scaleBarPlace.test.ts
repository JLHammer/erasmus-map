import { describe, expect, it } from "vitest";

import { SCALE_BAR_LEFT_PX, SCREEN_MARGIN_PX } from "./placement";
import {
  clampScaleBarOffset,
  isScaleBarHome,
  isScaleBarInCorner,
  SCALE_BAR_HOME,
  scaleBarScreenY,
} from "./scaleBarPlace";

const screen = { width: 1280, height: 720 };
/** The bar in its corner: 200 × 44, its bottom 16 px above the screen's. */
const home = { left: SCALE_BAR_LEFT_PX, top: 660, right: SCALE_BAR_LEFT_PX + 200, bottom: 704 };
const ORIGIN = { x: 0, y: 0 };

describe("isScaleBarHome and isScaleBarInCorner", () => {
  it("is home in its corner lying flat, not moved or upright", () => {
    expect(isScaleBarHome(SCALE_BAR_HOME)).toBe(true);
    expect(isScaleBarHome({ offset: { x: 1, y: 0 }, vertical: false })).toBe(false);
    expect(isScaleBarHome({ offset: ORIGIN, vertical: true })).toBe(false);
  });

  it("is in its corner either way it lies, until it's moved", () => {
    expect(isScaleBarInCorner(SCALE_BAR_HOME)).toBe(true);
    expect(isScaleBarInCorner({ offset: ORIGIN, vertical: true })).toBe(true);
    expect(isScaleBarInCorner({ offset: { x: 0, y: -1 }, vertical: true })).toBe(false);
  });
});

describe("clampScaleBarOffset", () => {
  it("leaves an offset inside the screen as it is", () => {
    expect(
      clampScaleBarOffset({ x: 300, y: -200 }, home, ORIGIN, screen, SCALE_BAR_LEFT_PX),
    ).toEqual({
      x: 300,
      y: -200,
    });
  });

  it("keeps it inside the margins on every side", () => {
    const far = clampScaleBarOffset({ x: 5000, y: 5000 }, home, ORIGIN, screen, SCALE_BAR_LEFT_PX);
    expect(home.right + far.x).toBe(screen.width - SCREEN_MARGIN_PX);
    expect(home.bottom + far.y).toBe(screen.height - SCREEN_MARGIN_PX);
    const near = clampScaleBarOffset(
      { x: -5000, y: -5000 },
      home,
      ORIGIN,
      screen,
      SCALE_BAR_LEFT_PX,
    );
    expect(home.left + near.x).toBe(SCREEN_MARGIN_PX);
    expect(home.top + near.y).toBe(SCREEN_MARGIN_PX);
  });

  it("works from where it is now, not only from its corner", () => {
    const current = { x: 100, y: -300 };
    const box = {
      left: home.left + 100,
      right: home.right + 100,
      top: home.top - 300,
      bottom: home.bottom - 300,
    };
    expect(clampScaleBarOffset({ x: 5000, y: 0 }, box, current, screen, SCALE_BAR_LEFT_PX).x).toBe(
      screen.width - SCREEN_MARGIN_PX - home.right,
    );
  });

  it("stays right of the news drawer while that's open", () => {
    const push = 400;
    const pushed = { ...home, left: home.left + push, right: home.right + push };
    const offset = clampScaleBarOffset(
      { x: -5000, y: 0 },
      pushed,
      ORIGIN,
      screen,
      SCALE_BAR_LEFT_PX,
    );
    expect(pushed.left + offset.x).toBe(push + SCREEN_MARGIN_PX);
  });
});

it("keeps the upright bar off the left margin, from its own corner", () => {
  const upright = { left: SCREEN_MARGIN_PX, top: 400, right: SCREEN_MARGIN_PX + 110, bottom: 648 };
  const offset = clampScaleBarOffset({ x: -500, y: 0 }, upright, ORIGIN, screen, SCREEN_MARGIN_PX);
  expect(upright.left + offset.x).toBe(SCREEN_MARGIN_PX);
});

describe("scaleBarScreenY", () => {
  it("is the middle of the bar in its corner, and follows it up", () => {
    expect(scaleBarScreenY(ORIGIN, 720)).toBe(720 - 16 - 22);
    expect(scaleBarScreenY({ x: 50, y: -300 }, 720)).toBe(720 - 16 - 22 - 300);
  });
});
