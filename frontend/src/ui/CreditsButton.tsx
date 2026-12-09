/*
 * CreditsButton: the round © in the bottom-left corner. It opens and closes the
 * credits panel (CreditsPanel), which opens just above it. It slides out beside the
 * news drawer while that's open (lib/overlay/newsDrawer.ts).
 */

import { Copyright } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { besideNewsDrawer } from "../lib/overlay/newsDrawer";
import { SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { CREDITS_PANEL_ID } from "./CreditsPanel";
import { PanelButton } from "./PanelButton";

export function CreditsButton() {
  const creditsOpen = useMapStore((s) => s.creditsOpen);
  const toggleCredits = useMapStore((s) => s.toggleCredits);
  const { t } = useLanguage();

  return (
    <Placed
      icon={Copyright}
      label={t.credits}
      open={creditsOpen}
      panelId={CREDITS_PANEL_ID}
      onClick={toggleCredits}
    />
  );
}

const Placed = styled(PanelButton)`
  left: ${besideNewsDrawer(SCREEN_MARGIN_PX)};
  bottom: ${SCREEN_MARGIN_PX}px;
`;
