/*
 * rangeSlider: the thin slider bar for a numeric range (the Advanced settings, the sky
 * calendar's time of day, the debug panel's map brightness). The caller sets its place.
 */

import { css } from "styled-components";

export const rangeSlider = css`
  width: 100%;
  /* Tall enough for a finger, though the bar itself is thin. */
  height: 32px;
  accent-color: ${({ theme }) => theme.colors.text};
  touch-action: none;
`;
