/*
 * DockButton: a dock's folded icon, centred on its edge of the screen, on its own
 * without a round button, so the screen stays as calm as it can. A tap opens the dock
 * (Dock.tsx) in its place: the icon goes and the dock unfolds out of where it was.
 * When the dock closes, the icon comes back.
 *
 * A dock with nothing to show in this view has no icon.
 * The left one sits beside the news drawer while that's open (lib/overlay/newsDrawer.ts).
 */

import type { MouseEvent } from "react";
import { CloudSun, Layers } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useLanguage } from "../hooks/useLanguage";
import { DOCK_ATTRIBUTE, dockButtonId, dockId, INSTANT_TRANSITION } from "../lib/overlay/dock";
import { besideNewsDrawer } from "../lib/overlay/newsDrawer";
import {
  KEEP_CLEAR_ATTRIBUTE,
  ROUND_BUTTON_SIZE_PX,
  SCREEN_MARGIN_PX,
} from "../lib/overlay/placement";
import { dockKeys } from "../lib/overlay/settings";
import { focusRing } from "../styles/focusRing";
import type { DockSide } from "../types/settings";

/** How much closer to the edge than the corner buttons it sits. */
const CLOSER_PX = 8;

const FADE = { duration: 0.15 };

const ICONS = { left: Layers, right: CloudSun } as const satisfies Record<DockSide, unknown>;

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
          {...{ [DOCK_ATTRIBUTE]: side, [KEEP_CLEAR_ATTRIBUTE]: "" }}
          aria-label={t.docks[side]}
          onClick={open}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={reduceMotion ? INSTANT_TRANSITION : FADE}
        >
          <Icon size={26} aria-hidden="true" />
        </Button>
      )}
    </AnimatePresence>
  );
}

/**
 * Just the icon, with a finger-sized tap area round it. Four 1px shadows, one to each
 * side, add up to a solid dark rim round its lines, so the white keeps well over 3:1
 * contrast (WCAG 1.4.11) over bright clouds, ice and desert too, without a disc behind
 * it. The soft shadow after them lifts it off the map.
 */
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
  border-radius: ${({ theme }) => theme.radiusPercent.round}%;
  background: none;
  color: ${({ theme }) => theme.colors.text};
  filter: ${({ theme }) => `
    drop-shadow(1px 0 0 ${theme.colors.iconRim})
    drop-shadow(-1px 0 0 ${theme.colors.iconRim})
    drop-shadow(0 1px 0 ${theme.colors.iconRim})
    drop-shadow(0 -1px 0 ${theme.colors.iconRim})
    drop-shadow(0 1px 3px ${theme.colors.shadow})
  `};
  cursor: pointer;
  transition: transform 0.2s ease-out;

  /* The same quick press-in and slower release as the round buttons. */
  &:active {
    transform: scale(0.88);
    transition-duration: 0.06s;
  }

  ${focusRing()}
`;
