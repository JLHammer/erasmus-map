import { describe, expect, it } from "vitest";

import { besidePoint, PIN_GAP_PX, SCREEN_MARGIN_PX, sidePanelPosition } from "./placement";

const screen = { width: 1920, height: 1080 };

describe("sidePanelPosition", () => {
  it("puts the panel against the right margin, vertically centred", () => {
    expect(sidePanelPosition({ width: 400, height: 600 }, screen)).toEqual({
      x: 1920 - SCREEN_MARGIN_PX - 400,
      y: (1080 - 600) / 2,
    });
  });

  it("aligns a panel bigger than the screen to the top-left margin", () => {
    expect(sidePanelPosition({ width: 2000, height: 2000 }, screen)).toEqual({
      x: SCREEN_MARGIN_PX,
      y: SCREEN_MARGIN_PX,
    });
  });
});

describe("besidePoint", () => {
  const chips = { width: 280, height: 200 };

  it("puts the chips left of the point, vertically centred on it", () => {
    expect(besidePoint({ x: 960, y: 540 }, chips, screen)).toEqual({
      x: 960 - PIN_GAP_PX - 280,
      y: 540 - 100,
    });
  });

  it("goes right of the point when there's no room on the left", () => {
    expect(besidePoint({ x: 100, y: 540 }, chips, screen).x).toBe(100 + PIN_GAP_PX);
  });

  it("keeps the chips inside the screen near the top", () => {
    expect(besidePoint({ x: 960, y: 20 }, chips, screen).y).toBe(SCREEN_MARGIN_PX);
  });
});
