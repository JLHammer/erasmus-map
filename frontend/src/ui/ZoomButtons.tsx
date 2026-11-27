/*
 * ZoomButtons: a − and a + button, side by side in one glass pill at the bottom
 * centre of the screen, below the globe (so they move over with it when the news
 * drawer opens). They zoom without a pinch, for visitors who can't pinch or
 * don't know they can (WCAG 2.5.1, Pointer Gestures). The bottom centre is the one
 * spot no panel covers, and the lowest, so a seated visitor reaches it too.
 *
 * The zoom starts the moment a button is pressed. A tap zooms one ZOOM_STEP, quick
 * taps add up, and a hold keeps zooming and stops where it's let go (lib/zoomMotion.ts). The two
 * buttons share one movement, so pressing the other one turns it round. It stops at
 * the zoom limits, where that button greys out. With reduced motion a press jumps a
 * step at once instead, and a hold zooms on at a steady speed.
 *
 * It waits during a 2D/3D switch or another flight (e.g. to an expanded location),
 * as a pinch does. A press counts as using the screen even when the same touch closed
 * the docks, like the 2D/3D toggle, and a hold keeps counting, so the idle spin waits.
 */

import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { Minus, Plus } from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useLanguage } from "../hooks/useLanguage";
import { STILL } from "../lib/controls";
import { easedMorph, isMorphing } from "../lib/morph";
import { mapAspect } from "../lib/newsDrawer";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import {
  atZoomLimit,
  clampAltitude,
  steppedAltitude,
  ZOOM_STEP,
  type ZoomDirection,
} from "../lib/zoom";
import {
  pressZoom,
  releaseZoom,
  stepZoomMotion,
  ZOOM_HOLD_DELAY_MS,
  type ZoomMotion,
} from "../lib/zoomMotion";

/** Each button's size: bigger than the round buttons, as zooming is the map's main control. */
const BUTTON_SIZE_PX = 56;

/** Longest step one frame may take, so a stalled frame doesn't jump (as in CameraRig). */
const MAX_DT = 0.1;

/**
 * The map fills the window, less the news drawer when that's open (lib/newsDrawer.ts),
 * as in the camera rig's limits.
 */
const screenAspect = (viewShiftPx = useMapStore.getState().viewShiftPx) =>
  mapAspect(window.innerWidth, window.innerHeight, viewShiftPx);

/** Something else is moving the camera: a 2D/3D switch or a flight. */
const cameraBusy = () => {
  const s = useMapStore.getState();
  return isMorphing(s) || s.returnTo !== null;
};

export function ZoomButtons() {
  const { t } = useLanguage();
  const motion = useRef<ZoomMotion | null>(null);
  const frame = useRef(0);
  const lastFrameAt = useRef(0);
  // The pointer whose release ends the hold: the last one to press.
  const pointer = useRef<number | null>(null);
  // With reduced motion, the wait between a press's jump and the hold's steady zoom.
  const holdTimer = useRef(0);

  const tick = (now: number) => {
    const dt = Math.min((now - lastFrameAt.current) / 1000, MAX_DT);
    lastFrameAt.current = now;
    const m = motion.current;
    if (!m) {
      frame.current = 0;
      return;
    }
    const s = useMapStore.getState();
    if (m.held) s.claimTouch(now);
    if (!cameraBusy()) {
      const { reduceMotion } = useSettingsStore.getState();
      const { steps, motion: next } = stepZoomMotion(m, dt, reduceMotion);
      const factor = ZOOM_STEP ** (m.direction === "in" ? -steps : steps);
      const altitude = clampAltitude(s.altitude * factor, easedMorph(s), screenAspect());
      if (altitude !== s.altitude) s.setCamera({ altitude, flickVelocity: STILL });
      // At the limit it has nowhere left to go.
      motion.current = steps > 0 && altitude === s.altitude ? null : next;
    }
    frame.current = motion.current ? requestAnimationFrame(tick) : 0;
  };

  const run = () => {
    if (frame.current) return;
    lastFrameAt.current = performance.now();
    frame.current = requestAnimationFrame(tick);
  };

  /** A button pressed, by `pointerId` (null for a key). */
  const press = (direction: ZoomDirection, pointerId: number | null) => {
    pointer.current = pointerId;
    const s = useMapStore.getState();
    s.claimTouch();
    clearTimeout(holdTimer.current);
    if (!useSettingsStore.getState().reduceMotion) {
      motion.current = pressZoom(motion.current, direction);
      run();
      return;
    }
    // Reduced motion: one step at once, then a steady zoom if still held.
    motion.current = null;
    if (!cameraBusy()) {
      const altitude = steppedAltitude(s.altitude, direction, easedMorph(s), screenAspect());
      s.setCamera({ altitude, flickVelocity: STILL });
    }
    holdTimer.current = window.setTimeout(() => {
      motion.current = pressZoom(null, direction);
      run();
    }, ZOOM_HOLD_DELAY_MS);
  };

  /** A press let go. Only the last pointer to press ends the hold. */
  const release = (pointerId: number | null) => {
    if (pointerId !== pointer.current) return;
    clearTimeout(holdTimer.current);
    pointer.current = null;
    if (motion.current) motion.current = releaseZoom(motion.current);
  };

  useEffect(
    () => () => {
      clearTimeout(holdTimer.current);
      cancelAnimationFrame(frame.current);
    },
    [],
  );

  const handlers = { press, release };

  return (
    <Pill role="group" aria-label={t.zoom}>
      <ZoomButton direction="out" {...handlers} />
      <Divider aria-hidden="true" />
      <ZoomButton direction="in" {...handlers} />
    </Pill>
  );
}

interface ZoomButtonProps {
  direction: ZoomDirection;
  press: (direction: ZoomDirection, pointerId: number | null) => void;
  release: (pointerId: number | null) => void;
}

function ZoomButton({ direction, press, release }: ZoomButtonProps) {
  const { t } = useLanguage();
  // Re-renders only when the button reaches or leaves its limit, not on every frame.
  const atLimit = useMapStore((s) =>
    atZoomLimit(s.altitude, direction, easedMorph(s), screenAspect(s.viewShiftPx)),
  );

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (atLimit || event.button !== 0) return;
    // So the release reaches this button even if the finger or mouse slides off it.
    event.currentTarget.setPointerCapture(event.pointerId);
    press(direction, event.pointerId);
  };

  const onPointerEnd = (event: PointerEvent<HTMLButtonElement>) => release(event.pointerId);

  // Enter and Space: a tap. A held key repeats it, so it zooms on step by step.
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault(); // no click as well
    if (atLimit) return;
    press(direction, null);
    release(null);
  };

  return (
    <Button
      type="button"
      aria-label={direction === "in" ? t.zoomIn : t.zoomOut}
      // Not `disabled`: it stays focusable, and a touch on it still lands on it rather than the map.
      aria-disabled={atLimit}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onKeyDown={onKeyDown}
      // A long press is a hold here, not a call for the browser's menu.
      onContextMenu={(event) => event.preventDefault()}
    >
      {direction === "in" ? (
        <Plus size={28} aria-hidden="true" />
      ) : (
        <Minus size={28} aria-hidden="true" />
      )}
    </Button>
  );
}

/** Glass, like the round buttons and the sliders. */
const Pill = styled.div`
  position: fixed;
  bottom: ${SCREEN_MARGIN_PX}px;
  /*
   * Below the globe's middle: with the news drawer open the map moves right by half
   * the drawer (lib/newsDrawer.ts viewShiftPx), and so do these, sliding along with it.
   */
  left: calc(50% + var(--news-progress) * var(--news-push) / 2);
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 999px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
  /* The buttons' own background shows the press, so it keeps to the pill's round ends. */
  overflow: hidden;
`;

const Divider = styled.span`
  width: 1px;
  height: ${BUTTON_SIZE_PX / 2}px;
  background-color: ${({ theme }) => theme.colors.glassBorder};
`;

/** Lights up under the finger like the round buttons (roundButton in panelStyles.ts). */
const Button = styled.button`
  display: grid;
  place-items: center;
  width: ${BUTTON_SIZE_PX}px;
  height: ${BUTTON_SIZE_PX}px;
  border: none;
  color: ${({ theme }) => theme.colors.text};
  -webkit-touch-callout: none;
  transition:
    background-color 0.25s ease-out,
    color 0.25s ease-out;

  svg {
    transition: transform 0.2s ease-out;
  }

  @media (hover: hover) {
    &:hover:not([aria-disabled="true"]) {
      background-color: ${({ theme }) => theme.colors.text};
      color: ${({ theme }) => theme.colors.background};
    }
  }

  /* Lights up at once and presses in, and stays lit while held. */
  &:active:not([aria-disabled="true"]) {
    background-color: ${({ theme }) => theme.colors.text};
    color: ${({ theme }) => theme.colors.background};
    transition-duration: 0s;

    svg {
      transform: scale(0.85);
      transition-duration: 0.06s;
    }
  }

  &[aria-disabled="true"] {
    color: ${({ theme }) => theme.colors.disabled};
    cursor: default;
  }

  /* Inside the pill, as overflow: hidden would clip an outline outside it. */
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.text};
    outline-offset: -4px;
    border-radius: 999px;
  }
`;
