/*
 * PanelButton: a round icon button on dark glass that opens and closes a panel, and
 * stays lit while it's open (roundButton). Shared by the buttons round the screen's
 * edges (InfoButton, NewsButton, SettingsButton, AccessibilityButton, CreditsButton,
 * DebugButton), which each place it with styled(PanelButton).
 */

import type { LucideIcon } from "lucide-react";
import styled from "styled-components";

import { KEEP_CLEAR_ATTRIBUTE } from "../lib/overlay/placement";
import { darkGlass } from "../styles/darkGlass";
import { roundButton } from "../styles/roundButton";

/** The icon's size, the same for every panel button. */
const ICON_SIZE_PX = 24;

interface PanelButtonProps {
  icon: LucideIcon;
  label: string;
  /** Its panel is open (or, with `pressed`, its mode is on). */
  open: boolean;
  /** The id of the panel it opens, for screen readers. */
  panelId: string;
  onClick: () => void;
  /**
   * It switches a mode on and off rather than opening a panel (debug mode), so it's
   * marked aria-pressed instead of aria-expanded.
   */
  pressed?: boolean;
  className?: string;
}

export function PanelButton({
  icon: Icon,
  label,
  open,
  panelId,
  onClick,
  pressed = false,
  className,
}: PanelButtonProps) {
  return (
    <Button
      type="button"
      className={className}
      {...{ [KEEP_CLEAR_ATTRIBUTE]: "" }}
      aria-label={label}
      aria-expanded={pressed ? undefined : open}
      aria-pressed={pressed ? open : undefined}
      aria-controls={panelId}
      onClick={onClick}
    >
      <Icon size={ICON_SIZE_PX} aria-hidden="true" />
    </Button>
  );
}

const Button = styled.button`
  ${roundButton}
  ${darkGlass}
  position: fixed;
`;
