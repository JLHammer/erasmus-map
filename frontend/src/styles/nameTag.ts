/*
 * nameTag: the small dark tag that names a button beside it (a dock icon's name, the
 * spin button's), shown while it's pressed or `$shown`, and on keyboard focus where
 * the component adds that rule. The component places it.
 */

import { css } from "styled-components";

export const nameTag = css<{ $shown: boolean }>`
  padding: 6px 12px;
  border-radius: ${({ theme }) => theme.radiusPx.card}px;
  background-color: ${({ theme }) => theme.colors.panel};
  box-shadow: 0 2px 8px ${({ theme }) => theme.colors.shadow};
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  white-space: nowrap;
  pointer-events: none;
  opacity: ${({ $shown }) => ($shown ? 1 : 0)};
  transition: opacity 0.12s ease-out;
`;
