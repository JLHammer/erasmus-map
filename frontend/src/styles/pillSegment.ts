/*
 * pillSegment: a button inside a dark-glass pill (the zoom pill's, the scale bar's). It
 * lights up white under a mouse and at once under the finger, its icon pressing in, and
 * stays lit while held. Greyed out with aria-disabled. The component sets its size.
 *
 * Its focus ring is inside it, as the pill's overflow: hidden would clip one outside.
 */

import { css } from "styled-components";

import { focusRing } from "./focusRing";

export const pillSegment = css`
  display: grid;
  place-items: center;
  border: none;
  color: ${({ theme }) => theme.colors.text};
  transition:
    background-color 0.25s ease-out,
    color 0.25s ease-out;

  svg {
    transition: transform 0.2s ease-out;
  }

  @media (hover: hover) {
    &:hover:not([aria-disabled="true"]) {
      background-color: ${({ theme }) => theme.colors.text};
      color: ${({ theme }) => theme.colors.background};
    }
  }

  &:active:not([aria-disabled="true"]) {
    background-color: ${({ theme }) => theme.colors.text};
    color: ${({ theme }) => theme.colors.background};
    transition-duration: 0s;

    svg {
      transform: scale(0.85);
      transition-duration: 0.06s;
    }
  }

  &[aria-disabled="true"] {
    color: ${({ theme }) => theme.colors.disabled};
    cursor: default;
  }

  ${focusRing(-4)}
`;
