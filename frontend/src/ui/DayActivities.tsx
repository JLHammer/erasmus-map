/*
 * DayActivities: the sky calendar's list of the activities that start on the picked day,
 * under its time slider (ui/SkyCalendarPicker.tsx). A tap on one closes the calendar and
 * opens that activity on the map, as a tap on its pin and chip would.
 */

import { useId, useMemo } from "react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { countryNames } from "../i18n/countryNames";
import type { Activity } from "../sanity/groq/activities";
import { focusRing } from "../styles/focusRing";
import type { DayEntry } from "../types/locations";

/**
 * Closes the calendar and opens the activity on the map, as a tap on its pin would:
 * the camera flies its place to the middle, and its panel opens.
 */
function showOnMap({ activity, location }: DayEntry<Activity>) {
  const s = useMapStore.getState();
  s.setCalendarOpen(false);
  s.expandLocation(location.id, {
    flyTo: location.position,
    hasOneActivity: location.activities.length === 1,
  });
  s.selectActivity(activity._id);
}

interface DayActivitiesProps {
  heading: string;
  entries: DayEntry<Activity>[];
}

/** The picked day's activities, under the time slider. A tap on one shows it on the map. */
export function DayActivities({ heading, entries }: DayActivitiesProps) {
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
