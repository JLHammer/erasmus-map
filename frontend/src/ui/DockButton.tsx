/*
 * DockButton: the layers icon in the middle of the bottom edge, on its own without a
 * round button, so the screen stays as calm as it can. A tap opens the dock
 * (Dock.tsx) in its place: the icon goes and the dock unfolds out of where it was.
 * When the dock closes, the icon comes back. Lucide's `layers` is what map apps use
 * for their display options.
 *
 * It sits a little lower than the corner buttons, as it has no circle round it. Like
 * the dock, a tap on it doesn't count as using the screen (see useTouchTracking), so
 * opening the dock doesn't stop the idle spin.
 */

import type { MouseEvent } from "react";
import { Layers } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { DOCK_ATTRIBUTE, DOCK_BUTTON_ID, DOCK_ID } from "../lib/dock";
import { REDUCED_MOTION } from "../lib/motion";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { ROUND_BUTTON_SIZE_PX } from "./panelStyles";

/** How much lower than the corner buttons it sits. */
const LOWER_PX = 8;

const FADE = REDUCED_MOTION ? { duration: 0 } : { duration: 0.15 };

const open = (event: MouseEvent) => {
  useMapStore.getState().setDockOpen(true);
  // From the keyboard (detail 0), the focus moves on to the dock's first switch.
  if (event.detail === 0) {
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`#${DOCK_ID} [role="switch"]`)?.focus(),
    );
  }
};

export function DockButton() {
  const dockOpen = useMapStore((s) => s.dockOpen);
  const { t } = useLanguage();

  return (
    <AnimatePresence initial={false}>
      {!dockOpen && (
        <Button
          key="dock-button"
          id={DOCK_BUTTON_ID}
          type="button"
          {...{ [DOCK_ATTRIBUTE]: "" }}
          aria-label={t.dock}
          onClick={open}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={FADE}
        >
          <Layers size={26} aria-hidden="true" />
        </Button>
      )}
    </AnimatePresence>
  );
}

/** Just the icon, with a finger-sized tap area round it and a soft shadow so it reads over a bright map. */
const Button = styled(motion.button)`
  position: fixed;
  left: 50%;
  bottom: ${SCREEN_MARGIN_PX - LOWER_PX}px;
  /* Centred with a margin, not a transform: the press uses the transform. */
  margin-left: -${ROUND_BUTTON_SIZE_PX / 2}px;
  display: grid;
  place-items: center;
  width: ${ROUND_BUTTON_SIZE_PX}px;
  height: ${ROUND_BUTTON_SIZE_PX}px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: ${({ theme }) => theme.colors.text};
  filter: drop-shadow(0 1px 3px ${({ theme }) => theme.colors.shadow});
  cursor: pointer;
  transition: transform 0.1s ease-out;

  &:active {
    transform: scale(0.88);
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.text};
    outline-offset: 2px;
  }
`;
