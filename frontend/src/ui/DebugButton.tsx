/*
 * DebugButton: the round bug just left of the accessibility button, in the bottom-right
 * corner. Dev-only; only in builds with the debug tools (__DEBUG_TOOLS__ in vite.config.ts): App
 * loads it lazily.
 */

import { Bug, BugOff } from "lucide-react";
import styled from "styled-components";

import { useDebugStore } from "../hooks/store/debugStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { DEBUG_PANEL_ID } from "./DebugPanel";
import { BUTTON_GAP_PX, ROUND_BUTTON_SIZE_PX, roundButton } from "./panelStyles";

export function DebugButton() {
  const on = useDebugStore((s) => s.on);
  const toggleDebug = useDebugStore((s) => s.toggleDebug);
  const { t } = useLanguage();
  const Icon = on ? BugOff : Bug;

  return (
    <Button
      type="button"
      aria-label={t.debug.mode}
      aria-pressed={on}
      aria-controls={DEBUG_PANEL_ID}
      onClick={toggleDebug}
    >
      <Icon size={22} aria-hidden="true" />
    </Button>
  );
}

const Button = styled.button`
  ${roundButton}
  position: fixed;
  right: ${SCREEN_MARGIN_PX + 2 * (ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX)}px;
  bottom: ${SCREEN_MARGIN_PX}px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
`;
