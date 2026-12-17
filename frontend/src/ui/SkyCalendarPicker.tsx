/*
 * SkyCalendarPicker: what the sky calendar (ui/SkyCalendar.tsx) unfolds: the month page
 * with its days, the time-of-day slider, the picked day's activities (ui/DayActivities.tsx)
 * and a "Now" button beside them.
 *
 * A dot under a day says activities start on it, as in the iPhone's calendar. Only current
 * and upcoming activities are loaded (sanity/groq/activities.ts), so one that has ended
 * leaves no dot on its start day.
 */

import { useId, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import styled from "styled-components";

import { useMapLocations } from "../hooks/queries/useActivities";
import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { localDate } from "../lib/content/dates";
import { ROUND_BUTTON_SIZE_PX } from "../lib/overlay/placement";
import {
  isSameDay,
  LAST_MINUTE_OF_DAY,
  minutesOfDay,
  monthGrid,
  SKY_TIME_STEP_MINUTES,
  withMinutes,
} from "../lib/sky/skyTime";
import type { Activity } from "../sanity/groq/activities";
import { focusRing } from "../styles/focusRing";
import { pillButton } from "../styles/pillButton";
import { rangeFill, rangeSlider } from "../styles/rangeSlider";
import { theme } from "../styles/theme";
import type { DayEntry } from "../types/locations";
import { DayActivities } from "./DayActivities";

/** A day in the calendar: as big as a round button, for a finger. */
const DAY_SIZE_PX = ROUND_BUTTON_SIZE_PX;
const DAY_GAP_PX = 4;

interface SkyCalendarPickerProps {
  /** The sky's moment. */
  sky: Date;
  /** The sky's offset from the real time (skyTimeOffsetMs). */
  offset: number;
}

/** The month page, the days and the time slider for the sky's moment, and "Now" beside them. */
export function SkyCalendarPicker({ sky, offset }: SkyCalendarPickerProps) {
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
        location.activities.map((activity): DayEntry<Activity> => ({
          activity,
          location,
        })),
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
        <RotateCcw size={theme.iconPx.inline} aria-hidden="true" />
        {t.resetToNow}
      </NowButton>
    </>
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
      <Icon size={theme.iconPx.monthArrow} aria-hidden="true" />
    </ArrowButton>
  );
}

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
