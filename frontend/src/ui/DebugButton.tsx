/*
 * DebugButton: the round bug just left of the settings gear, in the bottom-right
 * corner. It switches debug mode on and off (hooks/store/debugStore.ts). The icon
 * shows what a click does: a bug while it's off (click to open), a crossed-out bug
 * while it's on (click to close). Debug mode shows the debug panel
 * (DebugPanel), where each debug tool is switched on and off.
 *
 * Only in builds with the debug tools (__DEBUG_TOOLS__ in vite.config.ts): App
 * loads it lazily. It looks like the other round buttons.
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
  right: ${SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX}px;
  bottom: ${SCREEN_MARGIN_PX}px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
`;
