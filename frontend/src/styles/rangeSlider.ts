/*
 * rangeSlider: the thin slider bar for a numeric range (the Advanced settings, the sky
 * calendar's time of day, the debug panel's map brightness). The caller sets its place.
 *
 * Drawn by hand, so every browser shows the same pill-shaped knob, centred on the bar.
 * The bar fills up to the knob: in Firefox with its progress part, elsewhere with a
 * gradient up to the knob's centre, from the --fill that rangeFill gives the slider.
 */

import type { CSSProperties } from "react";
import { css } from "styled-components";

import { focusRing } from "./focusRing";

const TRACK_PX = 6;
const KNOB_WIDTH_PX = 24;
const KNOB_HEIGHT_PX = 14;

/** The slider's inline style: how far along the bar `value` is, for the fill. */
export function rangeFill(value: number, min: number, max: number): CSSProperties {
  return { "--fill": (value - min) / (max - min) } as CSSProperties;
}

const knob = css`
  box-sizing: border-box;
  width: ${KNOB_WIDTH_PX}px;
  height: ${KNOB_HEIGHT_PX}px;
  border: 2px solid ${({ theme }) => theme.colors.background};
  border-radius: ${KNOB_HEIGHT_PX / 2}px;
  background: ${({ theme }) => theme.colors.text};
`;

export const rangeSlider = css`
  ${focusRing()}
  width: 100%;
  /* Tall enough for a finger, though the bar itself is thin. */
  height: 32px;
  appearance: none;
  background: transparent;
  cursor: pointer;
  touch-action: none;

  &::-webkit-slider-runnable-track {
    height: ${TRACK_PX}px;
    border-radius: ${TRACK_PX / 2}px;
    background: linear-gradient(
      to right,
      ${({ theme }) => theme.colors.text} 0
        calc(${KNOB_WIDTH_PX / 2}px + (100% - ${KNOB_WIDTH_PX}px) * var(--fill, 0)),
      ${({ theme }) => theme.colors.glassBorder} 0
    );
  }

  &::-webkit-slider-thumb {
    ${knob}
    appearance: none;
    /* Chromium puts the knob at the top of the bar: pull it up to sit on its middle. */
    margin-top: ${(TRACK_PX - KNOB_HEIGHT_PX) / 2}px;
  }

  &::-moz-range-track {
    height: ${TRACK_PX}px;
    border-radius: ${TRACK_PX / 2}px;
    background: ${({ theme }) => theme.colors.glassBorder};
  }

  &::-moz-range-progress {
    height: ${TRACK_PX}px;
    border-radius: ${TRACK_PX / 2}px;
    background: ${({ theme }) => theme.colors.text};
  }

  &::-moz-range-thumb {
    ${knob}
  }
`;
