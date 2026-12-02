/*
 * Toggle: a pill that picks one of two values, both shown on it, with a knob that's
 * tapped or dragged across. Shared by the DA/EN toggle (LanguageToggle) and the 2D/3D
 * toggle (ViewToggle). On/off controls are switches instead (SettingSwitch).
 */

import { useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import styled from "styled-components";

import { SPIN_IGNORE_ATTRIBUTE } from "../lib/idleSpin";
import { KEEP_CLEAR_ATTRIBUTE, ROUND_BUTTON_SIZE_PX } from "../lib/placement";
import { DRAG_SLOP_PX, dragKnob, dragSide, grabPoint, knobRest, tapSide } from "../lib/toggle";
import { darkGlass } from "../styles/darkGlass";

/** One side's width, and the space round the knob. */
const OPTION_WIDTH_PX = 44;
const KNOB_INSET_PX = 4;

/** A press on the toggle, from the finger landing until it lifts. */
interface Press {
  pointerId: number;
  /** Where the finger landed, on the screen. */
  startX: number;
  /** How far into the knob the finger holds it. */
  grab: number;
}

/**
 * Where a pointer is, from the left edge of the left option. Measured each time, as the
 * press scales the toggle.
 */
function optionX(event: MouseEvent<HTMLElement>) {
  const track = event.currentTarget;
  const rect = track.getBoundingClientRect();
  const scale = rect.width / track.offsetWidth;
  return (event.clientX - rect.left) / scale - track.clientLeft - KNOB_INSET_PX;
}

interface ToggleProps {
  /** The two sides' texts or icons, left to right. */
  options: [ReactNode, ReactNode];
  /** Whether the right-hand option is the one that's on. */
  onRight: boolean;
  /** What it switches to, for screen readers and the browser checks. */
  label: string;
  /** The label's language, when it isn't the page's (the language toggle's). */
  lang?: string;
  onToggle: () => void;
  className?: string;
}

export function Toggle({ options, onRight, label, lang, onToggle, className }: ToggleProps) {
  const [left, right] = options;
  const press = useRef<Press | null>(null);
  /** The last press became a drag, so the click that may follow it isn't a tap. */
  const wasDrag = useRef(false);
  /** The dragged knob's left edge; null when it rests. */
  const [knob, setKnob] = useState<number | null>(null);
  const dragging = knob !== null;
  /**
   * The option the knob is over: its text or icon is the dark one, also before the finger
   * lifts.
   */
  const overRight = dragging ? dragSide(knob, OPTION_WIDTH_PX) : onRight;

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    // One finger at a time, and only the mouse's main button.
    if (press.current || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      grab: grabPoint(optionX(event), onRight, OPTION_WIDTH_PX),
    };
    wasDrag.current = false;
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const held = press.current;
    if (held?.pointerId !== event.pointerId) return;
    if (!wasDrag.current && Math.abs(event.clientX - held.startX) < DRAG_SLOP_PX) return;
    wasDrag.current = true;
    setKnob(dragKnob(optionX(event), held.grab, OPTION_WIDTH_PX));
  };

  /**
   * The finger lifted: a dragged knob switches to the option it's over. A tap is left to
   * the click.
   */
  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const held = press.current;
    if (held?.pointerId !== event.pointerId) return;
    press.current = null;
    if (!wasDrag.current) return;
    setKnob(null);
    const knobLeft = dragKnob(optionX(event), held.grab, OPTION_WIDTH_PX);
    if (dragSide(knobLeft, OPTION_WIDTH_PX) !== onRight) onToggle();
  };

  /** The browser took the touch over: the knob slides back without switching. */
  const cancel = (event: PointerEvent<HTMLButtonElement>) => {
    if (press.current?.pointerId !== event.pointerId) return;
    press.current = null;
    setKnob(null);
  };

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    // A key press (detail 0) has no side: it always switches.
    if (event.detail === 0) {
      onToggle();
      return;
    }
    if (wasDrag.current) return;
    if (tapSide(optionX(event), OPTION_WIDTH_PX) !== onRight) onToggle();
  };

  return (
    <Track
      type="button"
      className={className}
      lang={lang}
      aria-label={label}
      data-dragging={dragging || undefined}
      {...{ [SPIN_IGNORE_ATTRIBUTE]: "", [KEEP_CLEAR_ATTRIBUTE]: "" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onClick={handleClick}
    >
      <Knob
        aria-hidden="true"
        style={{ transform: `translateX(${knob ?? knobRest(onRight, OPTION_WIDTH_PX)}px)` }}
        $dragging={dragging}
      />
      <Option $active={!overRight} aria-hidden="true">
        {left}
      </Option>
      <Option $active={overRight} aria-hidden="true">
        {right}
      </Option>
    </Track>
  );
}

const Track = styled.button`
  /* Holds the knob; the caller's position: fixed replaces it. */
  position: relative;
  display: flex;
  height: ${ROUND_BUTTON_SIZE_PX}px;
  padding: 0 ${KNOB_INSET_PX}px;
  border: 1px solid ${({ theme }) => theme.colors.controlBorder};
  border-radius: ${({ theme }) => theme.radiusPx.pill}px;
  /* Dark glass, like the round buttons, so the dimmed option reads over a bright map. */
  ${darkGlass}
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  font-weight: ${({ theme }) => theme.fontWeight.bold};
  letter-spacing: ${({ theme }) => theme.upperCaseLetterSpacing};
  transition: transform 0.2s ease-out;
  /* A finger on it drags the knob, so the browser leaves the touch alone. */
  touch-action: none;

  /*
   * The same quick press-in and slower release as the round buttons, but shallower, as
   * it's wider. It stays in for a drag, when a touch is no longer :active.
   */
  &:active,
  &[data-dragging] {
    transform: scale(0.94);
    transition-duration: 0.06s;
  }
`;

/**
 * The white pill under the option that's on. While it's dragged, a very short slide
 * brings it under a finger that pressed beside it.
 */
const Knob = styled.span<{ $dragging: boolean }>`
  position: absolute;
  top: ${KNOB_INSET_PX - 1}px;
  bottom: ${KNOB_INSET_PX - 1}px;
  left: ${KNOB_INSET_PX}px;
  width: ${OPTION_WIDTH_PX}px;
  border-radius: ${({ theme }) => theme.radiusPx.pill}px;
  background-color: ${({ theme }) => theme.colors.text};
  transition: transform ${({ $dragging }) => ($dragging ? "0.06s" : "0.2s")} ease-out;

  html[data-reduce-motion] & {
    transition: none;
  }
`;

const Option = styled.span<{ $active: boolean }>`
  position: relative;
  display: grid;
  place-items: center;
  width: ${OPTION_WIDTH_PX}px;
  color: ${({ theme, $active }) => ($active ? theme.colors.background : theme.colors.text)};
  /* Dimmed as a whole: a see-through colour would show where an icon's lines overlap. */
  opacity: ${({ $active }) => ($active ? 1 : 0.7)};
  transition:
    color 0.2s ease-out,
    opacity 0.2s ease-out;
`;
