/*
 * panelStyles: the sizes and the round button style shared by the panels
 * (Panel.tsx) and the info button. Kept apart from Panel.tsx, which only exports
 * components, so hot reload keeps working.
 */

import { css } from "styled-components";

import { PANEL_WIDTH_PX, SCREEN_MARGIN_PX } from "../lib/placement";

/** A panel's width, and a photo's size inside it, in CSS pixels. Photos are fetched at twice that, for a high-DPI screen. */
export { PANEL_WIDTH_PX };
export const PHOTO_HEIGHT_PX = 225;

/** Round icon buttons: big enough for a finger. */
export const ROUND_BUTTON_SIZE_PX = 44;

/** Space between buttons that sit side by side along the screen's top edge. */
export const BUTTON_GAP_PX = 12;

/**
 * A `left` for something on the left-hand side that moves out with the news drawer
 * (lib/newsDrawer.ts): `px` from the screen edge with the drawer closed, the same
 * distance from the drawer's edge with it open. It slides along with the drawer, as
 * both follow --news-progress (GlobalStyle). On a narrow screen it stays put.
 */
export const besideNewsDrawer = (px: number) =>
  `calc(${px}px + var(--news-progress) * var(--news-push))`;

/** The top of a panel docked below the buttons along the screen's top edge (the news, information and settings panels). */
export const DOCKED_PANEL_TOP_PX = SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX;

/**
 * The bottom of a panel docked just above the buttons in the bottom corners: the
 * credits panel, and the news and settings columns that fill each side.
 */
export const DOCKED_PANEL_BOTTOM_PX = SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX;

/** The two-sided sliders (Slider.tsx: DA/EN and 2D/3D): one side's width, and the space round the knob. */
export const SLIDER_OPTION_WIDTH_PX = 44;
export const SLIDER_KNOB_INSET_PX = 4;
/** The DA/EN slider sits just right of the news button (or in the corner when there's no news), measured with the news drawer closed. */
export const LANGUAGE_TOGGLE_LEFT_PX = SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX;

/** A round icon button that lights up and presses in under the finger, and stays lit while its panel is open. The caller sets its background. */
export const roundButton = css`
  display: grid;
  place-items: center;
  width: ${ROUND_BUTTON_SIZE_PX}px;
  height: ${ROUND_BUTTON_SIZE_PX}px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 50%;
  /* The release: a short glow after the finger lifts. The press has its own, faster timing (:active). */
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
