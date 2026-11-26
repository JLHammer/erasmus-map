import { describe, expect, it } from "vitest";

import { dragKnob, dragSide, grabPoint, knobRest, tapSide } from "./slider";

const WIDTH = 44;
const HALF = WIDTH / 2;

describe("grabPoint", () => {
  it("keeps the spot where the finger took hold of the knob", () => {
    expect(grabPoint(10, false, WIDTH)).toBe(10);
    expect(grabPoint(WIDTH + 30, true, WIDTH)).toBe(30);
  });

  it("takes the knob by the middle when the press is beside it", () => {
    expect(grabPoint(WIDTH + 30, false, WIDTH)).toBe(HALF);
    expect(grabPoint(10, true, WIDTH)).toBe(HALF);
  });
});

describe("dragKnob", () => {
  it("follows the finger", () => {
    expect(dragKnob(10, 10, WIDTH)).toBe(0);
    expect(dragKnob(25, 10, WIDTH)).toBe(15);
  });

  it("stops at both ends", () => {
    expect(dragKnob(-500, 10, WIDTH)).toBe(knobRest(false, WIDTH));
    expect(dragKnob(500, 10, WIDTH)).toBe(knobRest(true, WIDTH));
  });
});

describe("dragSide", () => {
  it("changes as the knob passes halfway", () => {
    expect(dragSide(knobRest(false, WIDTH), WIDTH)).toBe(false);
    expect(dragSide(HALF - 1, WIDTH)).toBe(false);
    expect(dragSide(HALF + 1, WIDTH)).toBe(true);
    expect(dragSide(knobRest(true, WIDTH), WIDTH)).toBe(true);
  });
});

describe("tapSide", () => {
  it("is the option under the finger", () => {
    expect(tapSide(WIDTH / 2, WIDTH)).toBe(false);
    expect(tapSide(WIDTH * 1.5, WIDTH)).toBe(true);
  });
});
