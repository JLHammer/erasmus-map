/*
 * SettingsButton: the round gear in the bottom-right corner. It opens and closes the
 * settings panel, which opens just above it.
 */

import { Settings } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { PanelButton } from "./PanelButton";
import { SETTINGS_PANEL_ID } from "./SettingsPanel";

export function SettingsButton() {
  const settingsOpen = useMapStore((s) => s.settingsOpen);
  const toggleSettings = useMapStore((s) => s.toggleSettings);
  const { t } = useLanguage();

  return (
    <Placed
      icon={Settings}
      label={t.settings}
      open={settingsOpen}
      panelId={SETTINGS_PANEL_ID}
      onClick={toggleSettings}
    />
  );
}

const Placed = styled(PanelButton)`
  right: ${SCREEN_MARGIN_PX}px;
  bottom: ${SCREEN_MARGIN_PX}px;
`;
