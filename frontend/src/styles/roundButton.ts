/*
 * roundButton: the round icon button style shared by the panel buttons and the
 * panels' close buttons (Panel.tsx). A css block rather than a component, so each
 * button keeps its own styled component and sets its own background and place.
 */

import { css } from "styled-components";

import { ROUND_BUTTON_SIZE_PX } from "../lib/overlay/placement";

/**
 * A round icon button that lights up and presses in under the finger, and stays lit while
 * its panel is open. The caller sets its background.
 */
export const roundButton = css`
  display: grid;
  place-items: center;
  width: ${ROUND_BUTTON_SIZE_PX}px;
  height: ${ROUND_BUTTON_SIZE_PX}px;
  border: 1px solid ${({ theme }) => theme.colors.controlBorder};
  border-radius: ${({ theme }) => theme.radiusPercent.round}%;
  /*
   * The release: a short glow after the finger lifts. The press has its own, faster
   * timing (:active).
   */
  transition:
    background-color 0.25s ease-out,
    color 0.25s ease-out,
    transform 0.2s ease-out;

  /*
   * A button whose panel is open stays lit, so you can see which window is active.
   * Every panel button marks this (aria-expanded, or aria-pressed for debug mode);
   * the attribute selector also outranks the background the caller sets.
   */
  &[aria-expanded="true"],
  &[aria-pressed="true"] {
    background-color: ${({ theme }) => theme.colors.text};
    color: ${({ theme }) => theme.colors.background};
  }

  /* Only on devices that really hover (a mouse), or a touch would leave it stuck lit. */
  @media (hover: hover) {
    &:hover {
      background-color: ${({ theme }) => theme.colors.text};
      color: ${({ theme }) => theme.colors.background};
    }
  }

  /*
   * The touchscreen's version of hover: lights up and presses in under the finger.
   * It lights up at once, as a quick tap is over before a fade would be.
   */
  &:active {
    background-color: ${({ theme }) => theme.colors.text};
    color: ${({ theme }) => theme.colors.background};
    transform: scale(0.88);
    transition:
      background-color 0s,
      color 0s,
      transform 0.06s ease-out;
  }
`;
