/*
 * CreditsButton: the round © in the bottom-left corner. It opens and closes the
 * credits panel (CreditsPanel), which opens just above it. It slides out beside the
 * news drawer while that's open (lib/newsDrawer.ts).
 */

import { Copyright } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { CREDITS_PANEL_ID } from "./CreditsPanel";
import { besideNewsDrawer, roundButton } from "./panelStyles";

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
  left: ${besideNewsDrawer(SCREEN_MARGIN_PX)};
  bottom: ${SCREEN_MARGIN_PX}px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
`;
