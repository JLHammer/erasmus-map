/*
 * SettingsButton: the round gear in the bottom-right corner. It opens and closes the
 * settings panel (SettingsPanel), which opens just above it.
 *
 * It looks like the info and news buttons.
 */

import { Settings } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { roundButton } from "./panelStyles";
import { SETTINGS_PANEL_ID } from "./SettingsPanel";

export function SettingsButton() {
  const settingsOpen = useMapStore((s) => s.settingsOpen);
  const toggleSettings = useMapStore((s) => s.toggleSettings);
  const { t } = useLanguage();

  return (
    <Button
      type="button"
      aria-label={t.settings}
      aria-expanded={settingsOpen}
      aria-controls={SETTINGS_PANEL_ID}
      onClick={toggleSettings}
    >
      <Settings size={22} aria-hidden="true" />
    </Button>
  );
}

const Button = styled.button`
  ${roundButton}
  position: fixed;
  right: ${SCREEN_MARGIN_PX}px;
  bottom: ${SCREEN_MARGIN_PX}px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
`;
