/*
 * upperCaseHeading: the small, spaced-out, upper-case headings over a group of things in
 * a panel (the settings' groups, the credits, the debug readout, the chips' groups). The
 * caller sets the size.
 */

import { css } from "styled-components";

export const upperCaseHeading = css`
  color: ${({ theme }) => theme.colors.textMuted};
  font-weight: ${({ theme }) => theme.fontWeight.semibold};
  letter-spacing: ${({ theme }) => theme.upperCaseLetterSpacing};
  text-transform: uppercase;
`;
