/*
 * focusRing: the white outline round a control reached with the keyboard. Only for
 * keyboard focus (:focus-visible), so a tap never leaves it showing.
 */

import { css } from "styled-components";

/** `offsetPx` from the control's edge: negative to draw it inside, where overflow would clip it. */
export const focusRing = (offsetPx = 2) => css`
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.text};
    outline-offset: ${offsetPx}px;
  }
`;
