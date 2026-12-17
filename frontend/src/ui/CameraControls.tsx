/*
 * CameraControls: the camera's buttons, in one dark glass pill at the bottom centre of
 * the screen, below the globe (so they move over with it when the news drawer opens):
 * −, reset and + to zoom, and on the globe the idle spin's button after them. They zoom
 * without a pinch, for visitors who can't pinch or don't know they can (WCAG 2.5.1,
 * Pointer Gestures). The bottom centre is the one spot no panel covers, and the lowest,
 * so a seated visitor reaches it too.
 *
 * The zoom starts the moment a button is pressed. A tap zooms one ZOOM_STEP, quick taps
 * add up, and a hold keeps zooming and stops where it's let go (lib/camera/zoomMotion.ts).
 * The two buttons share one movement, so pressing the other one turns it round. It stops
 * at the zoom limits, where that button greys out. With reduced motion a press jumps a
 * step at once instead, and a hold zooms on at a steady speed.
 *
 * The reset button between them glides back to the default zoom (lib/camera/zoom.ts)
 * over the spot where the camera is, or jumps there with reduced motion. It greys out at
 * the default zoom. A press on − or + stops its glide, and it stops theirs.
 *
 * The buttons only press and release (the map store's pressZoomButton and the rest): the
 * camera rig moves the camera, on the same frames as every other camera movement, with
 * reduced motion too. A press waits out a 2D/3D switch or another flight (e.g. to an
 * expanded location), as a pinch does, and zooms when it's over. A press counts as using the screen even when the same touch closed the
 * docks. Like every button they never stop the idle spin, which only a touch on the map
 * does: the globe keeps turning while they zoom.
 */

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { EarthLock, Minus, Plus, Rotate3d, ScanSearch } from "lucide-react";
import styled, { css } from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useLanguage } from "../hooks/useLanguage";
import { atDefaultZoom, atZoomLimit } from "../lib/camera/zoom";
import { easedMorph } from "../lib/map/morph";
import { MAP_CENTER_LEFT, mapAspect } from "../lib/overlay/newsDrawer";
import {
  KEEP_CLEAR_ATTRIBUTE,
  SCREEN_MARGIN_PX,
  ZOOM_BUTTON_SIZE_PX,
} from "../lib/overlay/placement";
import { darkGlass } from "../styles/darkGlass";
import { nameTag } from "../styles/nameTag";
import { pillSegment } from "../styles/pillSegment";
import { theme } from "../styles/theme";
import type { ZoomDirection } from "../types/zoom";

/**
 * The map fills the window, less the news drawer when that's open (lib/overlay/newsDrawer.ts),
 * as in the camera rig's limits.
 */
const screenAspect = (viewShiftPx: number) =>
  mapAspect(window.innerWidth, window.innerHeight, viewShiftPx);

export function CameraControls() {
  const { t } = useLanguage();
  // The pointer whose release ends the hold: the last one to press.
  const pointer = useRef<number | null>(null);

  /** A button pressed, by `pointerId` (null for a key). */
  const press = (direction: ZoomDirection, pointerId: number | null) => {
    pointer.current = pointerId;
    const s = useMapStore.getState();
    s.claimTouch();
    s.pressZoomButton(direction);
  };

  /** A press let go. Only the last pointer to press ends the hold. */
  const release = (pointerId: number | null) => {
    if (pointerId !== pointer.current) return;
    pointer.current = null;
    useMapStore.getState().releaseZoomButton();
  };

  /** The reset button: back to the default zoom, gliding or, with reduced motion, at once. */
  const reset = () => {
    const s = useMapStore.getState();
    s.claimTouch();
    pointer.current = null;
    s.glideToDefaultZoom();
  };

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
        <Plus size={theme.iconPx.zoomButton} aria-hidden="true" />
      ) : (
        <Minus size={theme.iconPx.zoomButton} aria-hidden="true" />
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
      <ScanSearch size={theme.iconPx.pillButton} aria-hidden="true" />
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
      {on ? (
        <EarthLock size={theme.iconPx.pillButton} aria-hidden="true" />
      ) : (
        <Rotate3d size={theme.iconPx.pillButton} aria-hidden="true" />
      )}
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
  ${pillSegment}
  width: ${ZOOM_BUTTON_SIZE_PX}px;
  height: ${ZOOM_BUTTON_SIZE_PX}px;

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
  ${nameTag}

  /* An explanation wraps. */
  ${({ $long }) =>
    $long &&
    css`
      width: max-content;
      max-width: 260px;
      white-space: normal;
      text-wrap: balance;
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
