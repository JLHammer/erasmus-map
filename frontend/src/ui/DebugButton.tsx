/*
 * DebugButton: the round bug just left of the accessibility button, in the bottom-right
 * corner. Dev-only; only in builds with the debug tools (__DEBUG_TOOLS__ in vite.config.ts): App
 * loads it lazily.
 */

import { Bug } from "lucide-react";
import styled from "styled-components";

import { useDebugStore } from "../hooks/store/debugStore";
import { useLanguage } from "../hooks/useLanguage";
import { BUTTON_GAP_PX, ROUND_BUTTON_SIZE_PX, SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { DEBUG_PANEL_ID } from "./DebugPanel";
import { PanelButton } from "./PanelButton";

export function DebugButton() {
  const on = useDebugStore((s) => s.on);
  const toggleDebug = useDebugStore((s) => s.toggleDebug);
  const { t } = useLanguage();

  return (
    <Placed
      icon={Bug}
      label={t.debug.mode}
      open={on}
      panelId={DEBUG_PANEL_ID}
      onClick={toggleDebug}
      pressed
    />
  );
}

const Placed = styled(PanelButton)`
  right: ${SCREEN_MARGIN_PX + 2 * (ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX)}px;
  bottom: ${SCREEN_MARGIN_PX}px;
`;
