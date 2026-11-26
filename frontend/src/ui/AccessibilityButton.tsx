/*
 * AccessibilityButton: the round button just left of the settings gear in the
 * bottom-right corner. It opens and closes the accessibility panel.
 */

import { CirclePersonArmsSpread } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { ACCESSIBILITY_PANEL_ID } from "./AccessibilityPanel";
import { BUTTON_GAP_PX, ROUND_BUTTON_SIZE_PX, roundButton } from "./panelStyles";

export function AccessibilityButton() {
  const accessibilityOpen = useMapStore((s) => s.accessibilityOpen);
  const toggleAccessibility = useMapStore((s) => s.toggleAccessibility);
  const { t } = useLanguage();

  return (
    <Button
      type="button"
      aria-label={t.settingGroups.accessibility}
      aria-expanded={accessibilityOpen}
      aria-controls={ACCESSIBILITY_PANEL_ID}
      onClick={toggleAccessibility}
    >
      <CirclePersonArmsSpread size={24} aria-hidden="true" />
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
