/*
 * AccessibilityButton: the round button just left of the settings gear in the
 * bottom-right corner. It opens and closes the accessibility panel.
 */

import { CirclePersonArmsSpread } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { BUTTON_GAP_PX, ROUND_BUTTON_SIZE_PX, SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { ACCESSIBILITY_PANEL_ID } from "./AccessibilityPanel";
import { PanelButton } from "./PanelButton";

export function AccessibilityButton() {
  const accessibilityOpen = useMapStore((s) => s.accessibilityOpen);
  const toggleAccessibility = useMapStore((s) => s.toggleAccessibility);
  const { t } = useLanguage();

  return (
    <Placed
      icon={CirclePersonArmsSpread}
      label={t.settingGroups.accessibility}
      open={accessibilityOpen}
      panelId={ACCESSIBILITY_PANEL_ID}
      onClick={toggleAccessibility}
    />
  );
}

const Placed = styled(PanelButton)`
  right: ${SCREEN_MARGIN_PX + ROUND_BUTTON_SIZE_PX + BUTTON_GAP_PX}px;
  bottom: ${SCREEN_MARGIN_PX}px;
`;
