/*
 * pillButton: a text button with fully rounded ends that presses in under the finger
 * (the settings' choices and Reset, the debug panel's tools). The caller sets its size,
 * background and colour.
 */

import { css } from "styled-components";

export const pillButton = css`
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: ${({ theme }) => theme.radiusPx.pill}px;
  font-weight: ${({ theme }) => theme.fontWeight.semibold};
  transition:
    background-color 0.15s ease-out,
    color 0.15s ease-out,
    transform 0.1s ease-out;

  &:active {
    transform: scale(0.95);
  }
`;
