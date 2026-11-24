/*
 * CreditsButton: the round © in the bottom-left corner. It opens and closes the
 * credits panel (CreditsPanel), which opens just above it.
 *
 * It looks like the info, news and settings buttons.
 */

import { Copyright } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { CREDITS_PANEL_ID } from "./CreditsPanel";
import { roundButton } from "./panelStyles";

export function CreditsButton() {
  const creditsOpen = useMapStore((s) => s.creditsOpen);
  const toggleCredits = useMapStore((s) => s.toggleCredits);
  const { t } = useLanguage();

  return (
    <Button
      type="button"
      aria-label={t.credits}
      aria-expanded={creditsOpen}
      aria-controls={CREDITS_PANEL_ID}
      onClick={toggleCredits}
    >
      <Copyright size={22} aria-hidden="true" />
    </Button>
  );
}

const Button = styled.button`
  ${roundButton}
  position: fixed;
  left: ${SCREEN_MARGIN_PX}px;
  bottom: ${SCREEN_MARGIN_PX}px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
`;
