/*
 * darkGlass: the surface of the controls over the map (the round panel buttons, the
 * two corner toggles, the zoom pill and the map status). Dark enough that the white
 * icons and text keep their contrast over any part of the map, bright clouds and ice
 * included.
 */

import { css } from "styled-components";

export const darkGlass = css`
  background-color: ${({ theme }) => theme.colors.glassDark};
  backdrop-filter: blur(${({ theme }) => theme.blurPx.glass}px);
  box-shadow: 0 4px 16px ${({ theme }) => theme.colors.shadow};
`;
