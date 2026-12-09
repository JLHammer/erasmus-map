/*
 * InfoButton: the round info icon in the top-right corner of the screen. It opens
 * and closes the information panel (InfoPanel), which opens just below it.
 */

import { Info } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { INFO_PANEL_ID } from "./InfoPanel";
import { PanelButton } from "./PanelButton";

export function InfoButton() {
  const infoOpen = useMapStore((s) => s.infoOpen);
  const toggleInfo = useMapStore((s) => s.toggleInfo);
  const { t } = useLanguage();

  return (
    <Placed
      icon={Info}
      label={t.info}
      open={infoOpen}
      panelId={INFO_PANEL_ID}
      onClick={toggleInfo}
    />
  );
}

const Placed = styled(PanelButton)`
  top: ${SCREEN_MARGIN_PX}px;
  right: ${SCREEN_MARGIN_PX}px;
`;
