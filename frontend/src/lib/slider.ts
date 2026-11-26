/*
 * slider.ts: the maths for dragging the knob of a two-sided slider (ui/Slider.tsx).
 *
 * Positions are in CSS pixels from the left edge of the left option. The knob is as
 * wide as one option, so its left edge goes from 0 (left option) to one option's
 * width (right option).
 */

/** How far a finger moves before a press counts as a drag instead of a tap. */
export const DRAG_SLOP_PX = 4;

/** Where the knob rests for the option that's on. */
export const knobRest = (onRight: boolean, optionWidth: number) => (onRight ? optionWidth : 0);

/**
 * How far into the knob the finger took hold of it. The knob keeps that spot under
 * the finger. A press beside the knob takes it by the middle.
 */
export function grabPoint(x: number, onRight: boolean, optionWidth: number) {
  const into = x - knobRest(onRight, optionWidth);
  return into >= 0 && into <= optionWidth ? into : optionWidth / 2;
}

/** The dragged knob's left edge, kept between its two ends. */
export const dragKnob = (x: number, grab: number, optionWidth: number) =>
  Math.min(Math.max(x - grab, 0), optionWidth);

/** Whether a knob dragged to `knob` is over the right option: past halfway. */
export const dragSide = (knob: number, optionWidth: number) => knob > optionWidth / 2;

/** Whether a tap at `x` is on the right option. */
export const tapSide = (x: number, optionWidth: number) => x >= optionWidth;
