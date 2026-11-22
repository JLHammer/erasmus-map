/*
 * InfoButton: the round info icon in the top-right corner of the screen. It opens
 * and closes the information panel (InfoPanel), which opens just below it.
 *
 * It looks like the view toggle (glass over the map) and is the size of the info
 * box's close button, with the same tap feedback.
 */

import { Info } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { INFO_PANEL_ID } from "./InfoPanel";
import { roundButton } from "./panelStyles";

export function InfoButton() {
  const infoOpen = useMapStore((s) => s.infoOpen);
  const toggleInfo = useMapStore((s) => s.toggleInfo);
  const { t } = useLanguage();

  return (
    <Button
      type="button"
      aria-label={t.info}
      aria-expanded={infoOpen}
      aria-controls={INFO_PANEL_ID}
      onClick={toggleInfo}
    >
      <Info size={24} aria-hidden="true" />
    </Button>
  );
}

const Button = styled.button`
  ${roundButton}
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  right: ${SCREEN_MARGIN_PX}px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
`;
