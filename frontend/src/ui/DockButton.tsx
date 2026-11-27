/*
 * DockButton: a dock's folded icon, centred on its edge of the screen, on its own
 * without a round button, so the screen stays as calm as it can. A tap opens the dock
 * (Dock.tsx) in its place: the icon goes and the dock unfolds out of where it was.
 * When the dock closes, the icon comes back.
 *
 * A dock with nothing to show in this view (the left one on the flat map) has no icon.
 * The left one sits beside the news drawer while that's open (lib/newsDrawer.ts).
 */

import type { MouseEvent } from "react";
import { Layers, Move } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useLanguage } from "../hooks/useLanguage";
import { DOCK_ATTRIBUTE, dockButtonId, dockId } from "../lib/dock";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { dockKeys, type DockSide } from "../lib/settings";
import { besideNewsDrawer, ROUND_BUTTON_SIZE_PX } from "./panelStyles";

/** How much closer to the edge than the corner buttons it sits. */
const CLOSER_PX = 8;

const FADE = { duration: 0.15 };
const INSTANT = { duration: 0 };

const ICONS = { left: Move, right: Layers } as const satisfies Record<DockSide, unknown>;

export function DockButton({ side }: { side: DockSide }) {
  const dockOpen = useMapStore((s) => s.docksOpen[side]);
  const empty = useMapStore((s) => dockKeys(side, s.view).length === 0);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const { t } = useLanguage();
  const Icon = ICONS[side];

  const open = (event: MouseEvent) => {
    useMapStore.getState().setDockOpen(side, true);
    // From the keyboard (detail 0), the focus moves on to the dock's first switch.
    if (event.detail === 0) {
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(`#${dockId(side)} [role="switch"]`)?.focus(),
      );
    }
  };

  return (
    <AnimatePresence initial={false}>
      {!dockOpen && !empty && (
        <Button
          key="dock-button"
          id={dockButtonId(side)}
          type="button"
          $side={side}
          {...{ [DOCK_ATTRIBUTE]: side }}
          aria-label={t.docks[side]}
          onClick={open}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={reduceMotion ? INSTANT : FADE}
        >
          <Icon size={26} aria-hidden="true" />
        </Button>
      )}
    </AnimatePresence>
  );
}

/** Just the icon, with a finger-sized tap area round it and a soft shadow so it reads over a bright map. */
const Button = styled(motion.button)<{ $side: DockSide }>`
  position: fixed;
  top: 50%;
  ${({ $side }) =>
    $side === "left"
      ? `left: ${besideNewsDrawer(SCREEN_MARGIN_PX - CLOSER_PX)};`
      : `right: ${SCREEN_MARGIN_PX - CLOSER_PX}px;`}
  /* Centred with a margin, not a transform: the press uses the transform. */
  margin-top: -${ROUND_BUTTON_SIZE_PX / 2}px;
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
  transition: transform 0.2s ease-out;

  /* The same quick press-in and slower release as the round buttons. */
  &:active {
    transform: scale(0.88);
    transition-duration: 0.06s;
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.text};
    outline-offset: 2px;
  }
`;
