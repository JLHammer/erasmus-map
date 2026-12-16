/*
 * ZoomButtons: a −, a reset and a + button, side by side in one dark glass pill at the bottom
 * centre of the screen, below the globe (so they move over with it when the news
 * drawer opens), and on the globe a spin button after them. They zoom without a pinch, for visitors who can't pinch or
 * don't know they can (WCAG 2.5.1, Pointer Gestures). The bottom centre is the one
 * spot no panel covers, and the lowest, so a seated visitor reaches it too.
 *
 * The zoom starts the moment a button is pressed. A tap zooms one ZOOM_STEP, quick
 * taps add up, and a hold keeps zooming and stops where it's let go (lib/camera/zoomMotion.ts). The two
 * buttons share one movement, so pressing the other one turns it round. It stops at
 * the zoom limits, where that button greys out. With reduced motion a press jumps a
 * step at once instead, and a hold zooms on at a steady speed.
 *
 * The reset button between them glides back to the default zoom (lib/camera/zoom.ts) over
 * the spot where the camera is, or jumps there with reduced motion. It greys out at
 * the default zoom. A press on − or + stops its glide, and it stops theirs.
 *
 * They wait during a 2D/3D switch or another flight (e.g. to an expanded location),
 * as a pinch does. A press counts as using the screen even when the same touch closed
 * the docks, and a hold keeps counting, so the idle reset waits. Like every button they
 * never stop the idle spin, which only a touch on the map does: the globe keeps
 * turning while they zoom.
 */

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { EarthLock, Minus, Plus, Rotate3d, ScanSearch } from "lucide-react";
import styled, { css } from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useLanguage } from "../hooks/useLanguage";
import { MAX_FRAME_SECONDS, STILL } from "../lib/camera/controls";
import {
  atDefaultZoom,
  atZoomLimit,
  clampAltitude,
  defaultAltitude,
  steppedAltitude,
  ZOOM_STEP,
} from "../lib/camera/zoom";
import {
  pressZoom,
  releaseZoom,
  resetZoomAltitude,
  stepZoomMotion,
  ZOOM_HOLD_DELAY_MS,
  ZOOM_RESET_SECONDS,
} from "../lib/camera/zoomMotion";
import { easedMorph, isMorphing } from "../lib/map/morph";
import { MAP_CENTER_LEFT, mapAspect } from "../lib/overlay/newsDrawer";
import {
  KEEP_CLEAR_ATTRIBUTE,
  SCREEN_MARGIN_PX,
  ZOOM_BUTTON_SIZE_PX,
  ZOOM_ICON_SIZE_PX,
} from "../lib/overlay/placement";
import { darkGlass } from "../styles/darkGlass";
import { focusRing } from "../styles/focusRing";
import type { ZoomDirection, ZoomMotion } from "../types/zoom";

/**
 * The map fills the window, less the news drawer when that's open (lib/overlay/newsDrawer.ts),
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
  // The reset button's glide: where it started (null until the camera is free) and
  // how far in it is, in seconds.
  const glide = useRef<{ from: number | null; elapsed: number } | null>(null);

  const tick = (now: number) => {
    const dt = Math.min((now - lastFrameAt.current) / 1000, MAX_FRAME_SECONDS);
    lastFrameAt.current = now;
    const m = motion.current;
    const g = glide.current;
    const s = useMapStore.getState();
    if (g && !cameraBusy()) {
      g.from ??= s.altitude;
      g.elapsed += dt;
      const target = defaultAltitude(easedMorph(s), screenAspect());
      s.setCamera({ altitude: resetZoomAltitude(g.from, target, g.elapsed), flickVelocity: STILL });
      if (g.elapsed >= ZOOM_RESET_SECONDS) glide.current = null;
    }
    if (m?.held) s.claimTouch(now);
    if (m && !cameraBusy()) {
      const { reduceMotion } = useSettingsStore.getState();
      const { steps, motion: next } = stepZoomMotion(m, dt, reduceMotion);
      const factor = ZOOM_STEP ** (m.direction === "in" ? -steps : steps);
      const altitude = clampAltitude(s.altitude * factor, easedMorph(s), screenAspect());
      if (altitude !== s.altitude) s.setCamera({ altitude, flickVelocity: STILL });
      // At the limit it has nowhere left to go.
      motion.current = steps > 0 && altitude === s.altitude ? null : next;
    }
    frame.current = motion.current || glide.current ? requestAnimationFrame(tick) : 0;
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
    glide.current = null;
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

  /** The reset button: back to the default zoom, gliding or, with reduced motion, at once. */
  const reset = () => {
    useMapStore.getState().claimTouch();
    clearTimeout(holdTimer.current);
    pointer.current = null;
    motion.current = null;
    // With reduced motion, the glide is already over: it jumps on its first frame.
    const elapsed = useSettingsStore.getState().reduceMotion ? ZOOM_RESET_SECONDS : 0;
    glide.current = { from: null, elapsed };
    run();
  };

  useEffect(
    () => () => {
      clearTimeout(holdTimer.current);
      cancelAnimationFrame(frame.current);
    },
    [],
  );

  const handlers = { press, release };
  const spin = useSpin();

  return (
    <Anchor {...{ [KEEP_CLEAR_ATTRIBUTE]: "" }}>
      <Pill>
        <Group role="group" aria-label={t.zoom}>
          <ZoomButton direction="out" {...handlers} />
          <Divider aria-hidden="true" />
          <ResetButton reset={reset} />
          <Divider aria-hidden="true" />
          <ZoomButton direction="in" {...handlers} />
        </Group>
        {spin.shown && (
          <>
            <SpinDivider aria-hidden="true" />
            <SpinButton {...spin} />
          </>
        )}
      </Pill>
      {spin.shown && (
        <Name
          id={spin.nameId}
          $shown={spin.explained}
          $long={spin.disabled}
          data-spin-name=""
          aria-hidden="true"
        >
          {spin.name}
        </Name>
      )}
    </Anchor>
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

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (atLimit || event.button !== 0) return;
    // So the release reaches this button even if the finger or mouse slides off it.
    event.currentTarget.setPointerCapture(event.pointerId);
    press(direction, event.pointerId);
  };

  const handlePointerEnd = (event: PointerEvent<HTMLButtonElement>) => release(event.pointerId);

  // Enter and Space: a tap. A held key repeats it, so it zooms on step by step.
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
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
      // Not `disabled`: it stays focusable, and a touch on it still lands on it rather
      // than the map.
      aria-disabled={atLimit}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      onKeyDown={handleKeyDown}
    >
      {direction === "in" ? (
        <Plus size={ZOOM_ICON_SIZE_PX} aria-hidden="true" />
      ) : (
        <Minus size={ZOOM_ICON_SIZE_PX} aria-hidden="true" />
      )}
    </Button>
  );
}

function ResetButton({ reset }: { reset: () => void }) {
  const { t } = useLanguage();
  // Re-renders only when the zoom reaches or leaves the default.
  const atDefault = useMapStore((s) =>
    atDefaultZoom(s.altitude, easedMorph(s), screenAspect(s.viewShiftPx)),
  );

  return (
    <Button
      type="button"
      aria-label={t.zoomReset}
      // Not `disabled`, as with the other two.
      aria-disabled={atDefault}
      onClick={() => {
        if (!atDefault) reset();
      }}
    >
      <ScanSearch size={24} aria-hidden="true" />
    </Button>
  );
}

/** How long the spin button's explanation stays up after a tap while it's disabled. */
const EXPLAIN_MS = 4000;

/**
 * The idle spin's switch (lib/camera/idleSpin.ts), only on the globe: the flat map has nothing
 * to turn. It follows whether the globe turns right now, not the setting, and shows what
 * a tap does: the earth with a lock while the globe spins, the spin while it stands
 * still, and its name above the pill says it too. A tap on a spinning globe switches
 * the setting off. A tap on a still one starts it at once, also in the wait after a
 * touch on the map with the setting on, so one tap always does what the button says.
 * With reduced motion it's disabled and off, keeping the setting's value, and a tap
 * shows how to get it back. Like the zoom buttons, a press counts as using the screen,
 * but it doesn't stop the spin.
 */
function useSpin() {
  const { t } = useLanguage();
  const spinning = useMapStore((s) => s.spinning);
  // The setting too, so switching it off shows at once, not a frame later.
  const spin = useSettingsStore((s) => s.idleSpin);
  const disabled = useSettingsStore((s) => s.reduceMotion);
  const shown = useMapStore((s) => s.view === "globe");
  const [explaining, setExplaining] = useState(false);
  const nameId = useId();
  useEffect(() => {
    if (!explaining) return;
    const timer = setTimeout(() => setExplaining(false), EXPLAIN_MS);
    return () => clearTimeout(timer);
  }, [explaining]);
  const on = spinning && spin && !disabled;

  const toggle = () => {
    const map = useMapStore.getState();
    map.claimTouch();
    if (disabled) return setExplaining(true);
    const settings = useSettingsStore.getState();
    if (map.spinning && settings.idleSpin) return settings.setSetting("idleSpin", false);
    map.startSpin();
    if (!settings.idleSpin) settings.setSetting("idleSpin", true);
  };

  return {
    shown,
    on,
    disabled,
    // Only while it's disabled: leaving reduced motion takes the explanation down.
    explained: explaining && disabled,
    nameId,
    name: disabled ? t.spin.needsMotion : t.spin[on ? "on" : "off"],
    toggle,
  };
}

function SpinButton({ on, disabled, nameId, toggle }: ReturnType<typeof useSpin>) {
  const { t } = useLanguage();
  return (
    <Button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={t.settingLabels.idleSpin}
      // Not `disabled`, as with the others: a tap on it still explains.
      aria-disabled={disabled}
      aria-describedby={disabled ? nameId : undefined}
      data-spin=""
      onClick={toggle}
    >
      {on ? <EarthLock size={24} aria-hidden="true" /> : <Rotate3d size={24} aria-hidden="true" />}
    </Button>
  );
}

/** Holds the pill below the globe's middle, and the spin button's name above it. */
const Anchor = styled.div`
  position: fixed;
  bottom: ${SCREEN_MARGIN_PX}px;
  /* Below the globe's middle, sliding along with it as the news drawer opens. */
  left: ${MAP_CENTER_LEFT};
  transform: translateX(-50%);
`;

/**
 * Dark glass, like the round buttons: it sits over the globe, and white icons on
 * light glass vanish over bright clouds and ice. Over the dark sea and space, where
 * the fill blends in, the brighter edge (controlBorder) shows its shape.
 */
const Pill = styled.div`
  display: flex;
  align-items: center;
  border: 1px solid ${({ theme }) => theme.colors.controlBorder};
  border-radius: ${({ theme }) => theme.radiusPx.pill}px;
  ${darkGlass}
  /* The buttons' own background shows the press, so it keeps to the pill's round ends. */
  overflow: hidden;
`;

const Group = styled.div`
  display: flex;
  align-items: center;
`;

const Divider = styled.span`
  width: 1px;
  height: ${ZOOM_BUTTON_SIZE_PX / 2}px;
  background-color: ${({ theme }) => theme.colors.glassBorder};
`;

/** Full height, in the pill's edge colour: the spin button isn't one of the zoom buttons. */
const SpinDivider = styled.span`
  align-self: stretch;
  width: 1px;
  background-color: ${({ theme }) => theme.colors.controlBorder};
`;

/** Lights up under the finger like the round buttons (styles/roundButton.ts). */
const Button = styled.button`
  display: grid;
  place-items: center;
  width: ${ZOOM_BUTTON_SIZE_PX}px;
  height: ${ZOOM_BUTTON_SIZE_PX}px;
  border: none;
  color: ${({ theme }) => theme.colors.text};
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
  ${focusRing(-4)}
  &:focus-visible {
    border-radius: ${({ theme }) => theme.radiusPx.pill}px;
  }
`;

/**
 * What a tap on the spin button does, or why it does nothing, above the pill's end:
 * under a mouse, at keyboard focus, and after a tap while it's disabled. Outside the
 * pill, whose overflow: hidden would clip it.
 */
const Name = styled.span<{ $shown: boolean; $long: boolean }>`
  position: absolute;
  right: 0;
  bottom: calc(100% + 10px);
  padding: 6px 12px;
  border-radius: ${({ theme }) => theme.radiusPx.card}px;
  background-color: ${({ theme }) => theme.colors.panel};
  box-shadow: 0 2px 8px ${({ theme }) => theme.colors.shadow};
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.12s ease-out;

  /* An explanation wraps. */
  ${({ $long }) =>
    $long &&
    css`
      width: max-content;
      max-width: 260px;
      white-space: normal;
      text-wrap: balance;
    `}

  ${({ $shown }) =>
    $shown &&
    css`
      opacity: 1;
    `}

  ${Anchor}:has([data-spin]:focus-visible) > & {
    opacity: 1;
  }

  @media (hover: hover) {
    ${Anchor}:has([data-spin]:hover) > & {
      opacity: 1;
    }
  }
`;
