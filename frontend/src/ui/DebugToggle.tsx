/*
 * DebugToggle: the "Debug mode" button, just right of the DA/EN slider. Turns the
 * debug overlays in the scene on and off (debugStore.ts). It has the same glass
 * look as the other buttons, and its colours turn round (white with dark text)
 * while debug mode is on.
 *
 * A developer tool, so its name isn't translated.
 */

import styled from "styled-components";

import { useDebugStore } from "../hooks/store/debugStore";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { BUTTON_GAP_PX, LANGUAGE_TOGGLE_WIDTH_PX, ROUND_BUTTON_SIZE_PX } from "./panelStyles";

export function DebugToggle() {
  const debug = useDebugStore((s) => s.debug);
  const toggleDebug = useDebugStore((s) => s.toggleDebug);

  return (
    <Button type="button" lang="en" aria-pressed={debug} $on={debug} onClick={toggleDebug}>
      Debug mode
    </Button>
  );
}

const Button = styled.button<{ $on: boolean }>`
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  left: ${SCREEN_MARGIN_PX + LANGUAGE_TOGGLE_WIDTH_PX + BUTTON_GAP_PX}px;
  height: ${ROUND_BUTTON_SIZE_PX}px;
  padding: 0 20px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 999px;
  background-color: ${({ theme, $on }) => ($on ? theme.colors.text : theme.colors.glass)};
  color: ${({ theme, $on }) => ($on ? theme.colors.background : theme.colors.text)};
  backdrop-filter: blur(8px);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
  transition:
    background-color 0.15s ease-out,
    color 0.15s ease-out,
    transform 0.1s ease-out;

  /* The same press-in as the other buttons. */
  &:active {
    transform: scale(0.95);
  }
`;
