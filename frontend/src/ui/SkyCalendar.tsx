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
 * A dot under a day says activities start on it, as in the iPhone's calendar. Under the
 * time slider, the activities starting on the picked day are listed; a tap on one closes
 * the calendar and opens that activity on the map, as a tap on its pin and chip would.
 * Only current and upcoming activities are loaded (sanity/groq/activities.ts), so one
 * that has ended leaves no dot on its start day.
 *
 * The calendar closes on its button, Escape, a touch outside it and the idle reset. The
 * touch outside doesn't stop the idle spin, like the one that folds a dock away
 * (useTouchTracking). A
 * custom calendar rather than the browser's date input, which ignores the DA/EN toggle,
 * differs from browser to browser and is too small for a finger.
 */

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import styled from "styled-components";

import { useMapLocations } from "../hooks/queries/useActivities";
import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useClock } from "../hooks/useClock";
import { useLanguage } from "../hooks/useLanguage";
import { countryNames } from "../i18n/countryNames";
import { localDate } from "../lib/content/dates";
import { INSTANT_TRANSITION } from "../lib/overlay/dock";
import { MAP_CENTER_LEFT } from "../lib/overlay/newsDrawer";
import { panelTouchHandlers } from "../lib/overlay/panelTouch";
import {
  BUTTON_GAP_PX,
  KEEP_CLEAR_ATTRIBUTE,
  ROUND_BUTTON_SIZE_PX,
  SCREEN_MARGIN_PX,
  ZOOM_PILL_END_PADDING_PX,
  ZOOM_PILL_HEIGHT_PX,
} from "../lib/overlay/placement";
import { formatClockDate, formatClockDateLong, formatClockTime } from "../lib/sky/clock";
import {
  isSameDay,
  LAST_MINUTE_OF_DAY,
  minutesOfDay,
  monthGrid,
  SKY_CALENDAR_ATTRIBUTE,
  SKY_TIME_STEP_MINUTES,
  skyDate,
  withMinutes,
} from "../lib/sky/skyTime";
import type { Activity } from "../sanity/groq/activities";
import { darkGlass } from "../styles/darkGlass";
import { focusRing } from "../styles/focusRing";
import { pillButton } from "../styles/pillButton";
import { rangeFill, rangeSlider } from "../styles/rangeSlider";
import { roundButton } from "../styles/roundButton";
import type { MapLocation } from "../types/locations";

/** For the button's aria-controls. */
export const SKY_CALENDAR_ID = "sky-calendar";

/** How often the shown time is brought up to date: the sky runs on, a minute at a time. */
const TICK_MS = 15_000;

/** The calendar unfolds down out of its button, like a dock out of its icon. */
const UNFOLD = { duration: 0.2, ease: "easeOut" as const };
const FOLDED = { opacity: 0, scale: 0.9, y: -8 };
const UNFOLDED = { opacity: 1, scale: 1, y: 0 };

const ICON_SIZE_PX = 22;
/** A day in the calendar: as big as a round button, for a finger. */
const DAY_SIZE_PX = ROUND_BUTTON_SIZE_PX;
const DAY_GAP_PX = 4;

const close = () => useMapStore.getState().setCalendarOpen(false);

/** An activity with the place on the map it belongs to. */
interface Entry {
  activity: Activity;
  location: MapLocation<Activity>;
}

/**
 * Closes the calendar and opens the activity on the map, as a tap on its pin would:
 * the camera flies its place to the middle, and its panel opens.
 */
function showOnMap({ activity, location }: Entry) {
  const s = useMapStore.getState();
  s.setCalendarOpen(false);
  s.expandLocation(location.id, location.position, location.activities.length === 1);
  s.selectActivity(activity._id);
}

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
        <CalendarDays size={ICON_SIZE_PX} aria-hidden="true" />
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
            transition={reduceMotion ? INSTANT_TRANSITION : UNFOLD}
            {...{ [KEEP_CLEAR_ATTRIBUTE]: "" }}
            {...panelTouchHandlers}
          >
            <Picker sky={sky} offset={offset} />
          </Card>
        )}
      </AnimatePresence>
    </Placed>
  );
}

/**
 * The month page, the days and the time slider for the sky's moment `sky`, and "Now"
 * beside them. `offset`: the sky's offset from the real time (skyTimeOffsetMs).
 */
function Picker({ sky, offset }: { sky: Date; offset: number }) {
  const { locale, t } = useLanguage();
  const sliderId = useId();
  // The month on show: the sky's month when it opens, and this month again after "Now".
  const [page, setPage] = useState({ year: sky.getFullYear(), month: sky.getMonth() });
  const backToNow = () => {
    useMapStore.getState().resetSkyTime();
    const now = new Date();
    setPage({ year: now.getFullYear(), month: now.getMonth() });
  };

  const turn = (months: number) =>
    setPage(({ year, month }) => {
      const first = new Date(year, month + months, 1);
      return { year: first.getFullYear(), month: first.getMonth() };
    });

  const { data: locations } = useMapLocations();
  // Only activities with a place on the map: one without can't be shown there.
  const entries = useMemo(
    () =>
      (locations ?? []).flatMap((location) =>
        location.activities.map((activity): Entry => ({ activity, location })),
      ),
    [locations],
  );
  /** The activities starting on `day`. Sanity's start dates are "YYYY-MM-DD", like localDate. */
  const startingOn = (day: Date) => {
    const key = localDate(day);
    return entries.filter((e) => e.activity.startDate === key);
  };
  const pickedDayEntries = startingOn(sky);

  const setSkyTime = useMapStore((s) => s.setSkyTime);
  const minutes = minutesOfDay(sky);
  const timeOfDay = sky.getHours() * 60 + sky.getMinutes();
  // The real day, from the same reading of the clock as the sky.
  const today = new Date(sky.getTime() - offset);
  const weeks = monthGrid(page.year, page.month);
  const monthTitle = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
    new Date(page.year, page.month, 1),
  );
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  const fullDate = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const dayHeading = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(sky);
  const timeText = (m: number) =>
    new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(
      withMinutes(sky, m),
    );

  return (
    <>
      <Column>
        <Header>
          <Arrow icon={ChevronsLeft} label={t.previousYear} onClick={() => turn(-12)} />
          <Arrow icon={ChevronLeft} label={t.previousMonth} onClick={() => turn(-1)} />
          <MonthTitle aria-live="polite">{monthTitle}</MonthTitle>
          <Arrow icon={ChevronRight} label={t.nextMonth} onClick={() => turn(1)} />
          <Arrow icon={ChevronsRight} label={t.nextYear} onClick={() => turn(12)} />
        </Header>
        <Grid role="grid" aria-label={monthTitle}>
          <div role="row">
            {weeks[0]!.map((day) => (
              <Weekday key={day.getDay()} role="columnheader" aria-hidden="true">
                {weekday.format(day)}
              </Weekday>
            ))}
          </div>
          {weeks.map((week) => (
            <div key={week[0]!.getTime()} role="row">
              {week.map((day) => {
                const count = startingOn(day).length;
                return (
                  <span key={day.getTime()} role="gridcell">
                    <Day
                      type="button"
                      $outside={day.getMonth() !== page.month}
                      $today={isSameDay(day, today)}
                      aria-pressed={isSameDay(day, sky)}
                      aria-label={
                        count > 0
                          ? `${fullDate.format(day)}, ${t.activities(count)}`
                          : fullDate.format(day)
                      }
                      onClick={() => setSkyTime(withMinutes(day, timeOfDay))}
                    >
                      {day.getDate()}
                      {count > 0 && (
                        <Dot $outside={day.getMonth() !== page.month} aria-hidden="true" />
                      )}
                    </Day>
                  </span>
                );
              })}
            </div>
          ))}
        </Grid>
        <TimeLine>
          <label htmlFor={sliderId}>{t.timeOfDay}</label>
          <time>{timeText(minutes)}</time>
        </TimeLine>
        <Range
          id={sliderId}
          type="range"
          min={0}
          max={LAST_MINUTE_OF_DAY}
          step={SKY_TIME_STEP_MINUTES}
          value={minutes}
          aria-valuetext={timeText(minutes)}
          style={rangeFill(minutes, 0, LAST_MINUTE_OF_DAY)}
          onChange={(event) => setSkyTime(withMinutes(sky, Number(event.target.value)))}
        />
        <DayActivities heading={dayHeading} entries={pickedDayEntries} />
      </Column>
      <NowButton type="button" disabled={offset === 0} onClick={backToNow}>
        <RotateCcw size={18} aria-hidden="true" />
        {t.resetToNow}
      </NowButton>
    </>
  );
}

/** The picked day's activities, under the time slider. A tap on one shows it on the map. */
function DayActivities({ heading, entries }: { heading: string; entries: Entry[] }) {
  const headingId = useId();
  const { locale, t } = useLanguage();
  // Country names in the chosen language ("Tyskland" / "Germany").
  const countryName = useMemo(() => countryNames(locale), [locale]);

  return (
    <DaySection aria-labelledby={headingId}>
      <DayHeading id={headingId}>{heading}</DayHeading>
      {entries.length === 0 ? (
        <Empty>{t.noActivitiesOnDay}</Empty>
      ) : (
        <ActivityList>
          {entries.map((entry) => {
            const { activity } = entry;
            const place = [activity.location.city, countryName(activity.location.country)]
              .filter(Boolean)
              .join(", ");
            return (
              <li key={activity._id}>
                <ActivityButton type="button" onClick={() => showOnMap(entry)}>
                  <ActivityTitle>{activity.title}</ActivityTitle>
                  <ActivityMeta>
                    {[activity.education?.name, place].filter(Boolean).join(" · ")}
                  </ActivityMeta>
                </ActivityButton>
              </li>
            );
          })}
        </ActivityList>
      )}
    </DaySection>
  );
}

function Arrow({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <ArrowButton type="button" aria-label={label} onClick={onClick}>
      <Icon size={20} aria-hidden="true" />
    </ArrowButton>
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

const Column = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: ${7 * DAY_SIZE_PX + 6 * DAY_GAP_PX}px;
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  gap: ${DAY_GAP_PX}px;
`;

const MonthTitle = styled.span`
  flex: 1;
  text-align: center;
  font-size: ${({ theme }) => theme.fontSizePx.subheading}px;
  font-weight: ${({ theme }) => theme.fontWeight.semibold};
  /* "december 2026" in Danish: the month as a heading. */
  &::first-letter {
    text-transform: uppercase;
  }
`;

const ArrowButton = styled.button`
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: ${ROUND_BUTTON_SIZE_PX}px;
  height: ${ROUND_BUTTON_SIZE_PX}px;
  padding: 0;
  border: none;
  border-radius: ${({ theme }) => theme.radiusPercent.round}%;
  background: none;
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
  transition: background-color 0.15s ease-out;

  &:active {
    background-color: ${({ theme }) => theme.colors.glass};
  }

  ${focusRing(-2)}
`;

const Grid = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${DAY_GAP_PX}px;

  & > [role="row"] {
    display: grid;
    grid-template-columns: repeat(7, ${DAY_SIZE_PX}px);
    gap: ${DAY_GAP_PX}px;
  }
`;

const Weekday = styled.span`
  text-align: center;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
  text-transform: uppercase;
`;

const Day = styled.button<{ $outside: boolean; $today: boolean }>`
  position: relative;
  width: ${DAY_SIZE_PX}px;
  height: ${DAY_SIZE_PX}px;
  padding: 0;
  border: 1px solid ${({ theme, $today }) => ($today ? theme.colors.controlBorder : "transparent")};
  border-radius: ${({ theme }) => theme.radiusPercent.round}%;
  background: none;
  color: ${({ theme, $outside }) => ($outside ? theme.colors.disabled : theme.colors.text)};
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition:
    background-color 0.15s ease-out,
    color 0.15s ease-out;

  &:active {
    background-color: ${({ theme }) => theme.colors.glass};
  }

  &[aria-pressed="true"] {
    background-color: ${({ theme }) => theme.colors.text};
    color: ${({ theme }) => theme.colors.background};
    font-weight: ${({ theme }) => theme.fontWeight.bold};
  }

  ${focusRing()}
`;

/** Under a day with activities, in the pins' colour, as in the iPhone's calendar. */
const Dot = styled.span<{ $outside: boolean }>`
  position: absolute;
  bottom: 5px;
  left: 50%;
  width: 5px;
  height: 5px;
  border-radius: ${({ theme }) => theme.radiusPercent.round}%;
  background-color: ${({ theme }) => theme.colors.pin};
  transform: translateX(-50%);
  /* Dimmed with its day's number on the days of the months before and after. */
  opacity: ${({ $outside }) => ($outside ? 0.4 : 1)};

  /* On the picked day's white circle, dark like its number, as orange barely shows there. */
  [aria-pressed="true"] > & {
    background-color: currentColor;
    opacity: 1;
  }
`;

const TimeLine = styled.div`
  display: flex;
  justify-content: space-between;
  margin-top: 8px;

  time {
    font-variant-numeric: tabular-nums;
    font-weight: ${({ theme }) => theme.fontWeight.semibold};
  }
`;

const Range = styled.input`
  ${rangeSlider}
  margin: 0;
`;

const DaySection = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
  padding-top: 12px;
  border-top: 1px solid ${({ theme }) => theme.colors.controlBorder};
`;

const DayHeading = styled.h2`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  font-weight: ${({ theme }) => theme.fontWeight.semibold};
  /* "fredag 4. december" in Danish: the day as a heading. */
  &::first-letter {
    text-transform: uppercase;
  }
`;

const Empty = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.textMuted};
`;

/** About three activities fit. More than that scroll. */
const ActivityList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 200px;
  margin: 0;
  padding: 0;
  list-style: none;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  scrollbar-width: thin;
  scrollbar-color: ${({ theme }) => theme.colors.glassBorder} transparent;
`;

/** Like a chip beside a pin (ui/ActivityChips.tsx), with a dot in the pins' colour. */
const ActivityButton = styled.button`
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  min-height: 48px;
  padding: 8px 12px 8px 16px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: ${({ theme }) => theme.radiusPx.card}px;
  background: none;
  box-shadow: inset 4px 0 0 ${({ theme }) => theme.colors.pin};
  color: ${({ theme }) => theme.colors.text};
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease-out,
    transform 0.1s ease-out;

  /* Only on devices that really hover (a mouse), or a touch would leave it stuck lit. */
  @media (hover: hover) {
    &:hover {
      background-color: ${({ theme }) => theme.colors.glass};
    }
  }

  &:active {
    background-color: ${({ theme }) => theme.colors.glass};
    transform: scale(0.98);
  }

  ${focusRing()}
`;

const ActivityTitle = styled.span`
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  font-weight: ${({ theme }) => theme.fontWeight.semibold};
  line-height: ${({ theme }) => theme.lineHeight.snug};
`;

const ActivityMeta = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
  line-height: ${({ theme }) => theme.lineHeight.snug};
`;

/** Beside the calendar: back to the real time. Greyed out while the sky already shows it. */
const NowButton = styled.button`
  ${pillButton}
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: ${ROUND_BUTTON_SIZE_PX}px;
  padding: 0 16px;
  background-color: ${({ theme }) => theme.colors.glass};
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  white-space: nowrap;
  cursor: pointer;

  &:disabled {
    color: ${({ theme }) => theme.colors.disabled};
    cursor: default;
  }

  ${focusRing()}
`;
