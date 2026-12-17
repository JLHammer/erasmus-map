/*
 * SkyCalendar: the clock at the top centre, above the globe, which is also the sky
 * calendar's button. The clock always shows the real time (lib/sky/clock.ts), on the turn
 * of every minute, and beside it the day: today's, or the sky's while a moment is
 * picked. A tap unfolds a date picker with a time-of-day slider and
 * a "Now" button beside it. The sun, the moon, the stars and day and night then show
 * the picked moment, and run on from it at the normal speed (lib/sky/skyTime.ts). "Now"
 * puts the sky back to the real time, and so does the idle reset, for the next visitor.
 *
 * The button is centred over the globe like the map's status line (ui/MapStatus.tsx),
 * sliding along with it as the news drawer opens.
 *
 * What it unfolds is ui/SkyCalendarPicker.tsx: the days, with a dot under each one
 * activities start on, and under the time slider the picked day's activities
 * (ui/DayActivities.tsx), a tap on which shows that activity on the map.
 *
 * The calendar closes on its button, Escape, a touch outside it and the idle reset. The
 * touch outside doesn't stop the idle spin, like the one that folds a dock away
 * (useTouchTracking). A custom calendar rather than the browser's date input, which
 * ignores the DA/EN toggle, differs from browser to browser and is too small for a finger.
 */

import { useEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useClock } from "../hooks/useClock";
import { useLanguage } from "../hooks/useLanguage";
import { unfoldTransition } from "../lib/overlay/dock";
import { MAP_CENTER_LEFT } from "../lib/overlay/newsDrawer";
import {
  BUTTON_GAP_PX,
  KEEP_CLEAR_ATTRIBUTE,
  SCREEN_MARGIN_PX,
  ZOOM_PILL_END_PADDING_PX,
  ZOOM_PILL_HEIGHT_PX,
} from "../lib/overlay/placement";
import { formatClockDate, formatClockDateLong, formatClockTime } from "../lib/sky/clock";
import { SKY_CALENDAR_ATTRIBUTE, skyDate } from "../lib/sky/skyTime";
import { darkGlass } from "../styles/darkGlass";
import { focusRing } from "../styles/focusRing";
import { roundButton } from "../styles/roundButton";
import { theme } from "../styles/theme";
import { SkyCalendarPicker } from "./SkyCalendarPicker";

/** For the button's aria-controls. */
export const SKY_CALENDAR_ID = "sky-calendar";

/** How often the shown time is brought up to date: the sky runs on, a minute at a time. */
const TICK_MS = 15_000;

/** The calendar unfolds down out of its button, like a dock out of its icon. */
const FOLDED = { opacity: 0, scale: 0.9, y: -8 };
const UNFOLDED = { opacity: 1, scale: 1, y: 0 };

const close = () => useMapStore.getState().setCalendarOpen(false);

/** Re-renders every TICK_MS while `on`, so a shown time keeps up with the running sky. */
function useTick(on: boolean) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => setTick((n) => n + 1), TICK_MS);
    return () => clearInterval(timer);
  }, [on]);
}

export function SkyCalendar() {
  const open = useMapStore((s) => s.calendarOpen);
  const offset = useMapStore((s) => s.skyTimeOffsetMs);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const { locale, t } = useLanguage();
  const placedRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const picked = offset !== 0;
  useTick(open || picked);
  const now = useClock();

  // While it's open: a touch outside it, or Escape, closes it.
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: Event) => {
      if (event.target instanceof Node && placedRef.current?.contains(event.target)) return;
      close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const focusWasHere =
        event.target instanceof Node && placedRef.current?.contains(event.target) === true;
      close();
      if (focusWasHere) buttonRef.current?.focus();
    };
    // Capture: before the touch does anything else, which it still does.
    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [open]);

  const sky = skyDate(offset);
  const time = formatClockTime(now, locale);
  // The day beside the clock: the sky's while a moment is picked, else today.
  const day = picked ? sky : now;
  const label = [
    `${t.calendar}.`,
    `${t.timeNow} ${time}.`,
    picked
      ? `${t.sky}: ${formatClockDateLong(sky, locale)}, ${formatClockTime(sky, locale)}.`
      : `${formatClockDateLong(now, locale)}.`,
  ].join(" ");

  return (
    <Placed ref={placedRef} {...{ [SKY_CALENDAR_ATTRIBUTE]: "" }}>
      <Button
        ref={buttonRef}
        {...{ [KEEP_CLEAR_ATTRIBUTE]: "" }}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={SKY_CALENDAR_ID}
        onClick={() => useMapStore.getState().toggleCalendar()}
      >
        <CalendarDays size={theme.iconPx.calendarButton} aria-hidden="true" />
        <Clock aria-hidden="true">
          <ClockTime>{time}</ClockTime>
          <Muted>{formatClockDate(day, locale)}</Muted>
        </Clock>
      </Button>
      <AnimatePresence>
        {open && (
          <Card
            key="calendar"
            id={SKY_CALENDAR_ID}
            role="group"
            aria-label={t.calendar}
            initial={FOLDED}
            animate={UNFOLDED}
            exit={FOLDED}
            transition={unfoldTransition(reduceMotion)}
            {...{ [KEEP_CLEAR_ATTRIBUTE]: "" }}
          >
            <SkyCalendarPicker sky={sky} offset={offset} />
          </Card>
        )}
      </AnimatePresence>
    </Placed>
  );
}

const Placed = styled.div`
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  /* Over the globe's middle, sliding along with it as the news drawer opens. */
  left: ${MAP_CENTER_LEFT};
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
`;

/**
 * A pill: the calendar icon, the clock and the day. As tall as the zoom pill at the
 * bottom, with the same space at its ends.
 */
const Button = styled.button`
  ${roundButton}
  ${darkGlass}
  width: auto;
  min-width: ${ZOOM_PILL_HEIGHT_PX}px;
  height: ${ZOOM_PILL_HEIGHT_PX}px;
  gap: 12px;
  grid-auto-flow: column;
  align-items: center;
  padding: 0 ${ZOOM_PILL_END_PADDING_PX}px;
  border-radius: ${({ theme }) => theme.radiusPx.pill}px;
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  font-weight: ${({ theme }) => theme.fontWeight.semibold};
  white-space: nowrap;
  cursor: pointer;

  ${focusRing()}
`;

const Clock = styled.span`
  display: flex;
  align-items: baseline;
  gap: 10px;
  font-variant-numeric: tabular-nums;
`;

const ClockTime = styled.span`
  font-size: ${({ theme }) => theme.fontSizePx.clock}px;
  font-weight: ${({ theme }) => theme.fontWeight.bold};
  line-height: 1;
`;

/**
 * The day beside the clock: softer than the time. Through opacity rather than a
 * colour, so it also reads on the lit button (dark text on white).
 */
const Muted = styled.span`
  opacity: 0.75;
  font-weight: normal;
`;

const Card = styled(motion.div)`
  position: absolute;
  top: calc(100% + ${BUTTON_GAP_PX}px);
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 16px;
  border: 1px solid ${({ theme }) => theme.colors.controlBorder};
  border-radius: ${({ theme }) => theme.radiusPx.panel}px;
  ${darkGlass}
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  transform-origin: 50% 0;
`;
