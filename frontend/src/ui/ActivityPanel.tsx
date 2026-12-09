/*
 * ActivityPanel: the details of one activity, in a panel on the right of the screen.
 *
 * It is an R3F component: an HtmlOverlay (drei's <Html>) inside the Canvas, which
 * places it on the right, lined up with the info button (see placement.ts), and
 * fades it out as the activity's pin turns towards the horizon.
 */

import { useId, useMemo } from "react";
import { PortableText } from "@portabletext/react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { countryNames } from "../i18n/countryNames";
import { formatDateRange, isUpcoming } from "../lib/content/dates";
import { activityDurationInWeeks } from "../lib/content/duration";
import { sidePanelPosition } from "../lib/overlay/placement";
import type { Activity } from "../sanity/groq/activities";
import { HtmlOverlay } from "../scene/HtmlOverlay";
import type { MapLocation } from "../types/locations";
import { CloseButton, Content, Panel, Photos, RichText, Scroller, Title } from "./Panel";

interface ActivityPanelProps {
  locations: readonly MapLocation<Activity>[];
}

export function ActivityPanel({ locations }: ActivityPanelProps) {
  const expandedIds = useMapStore((s) => s.expandedLocationIds);
  const selectedActivityId = useMapStore((s) => s.selectedActivityId);

  const entries = locations
    .filter((l) => expandedIds.includes(l.id))
    .flatMap((location) => location.activities.map((activity) => ({ activity, location })));
  const entry = selectedActivityId
    ? entries.find((e) => e.activity._id === selectedActivityId)
    : entries.length === 1
      ? entries[0]
      : undefined;
  // Also closes by itself when a refresh drops the activity (its stop date passed).
  if (!entry) return null;
  const { activity, location } = entry;

  return (
    // Keyed by activity, so a different activity starts scrolled to the top.
    // Over the dock on the right, like the panels that share its column.
    <HtmlOverlay key={activity._id} place={sidePanelPosition} fadeAt={location.position} layer={1}>
      <ActivityDetails activity={activity} />
    </HtmlOverlay>
  );
}

/** Back to the chips when an activity was picked from them, otherwise collapse the location. */
function close() {
  const s = useMapStore.getState();
  if (s.selectedActivityId) s.selectActivity(null);
  else s.expandLocation(null);
}

/** The panel itself: photos, title, facts and description. */
function ActivityDetails({ activity }: { activity: Activity }) {
  const titleId = useId();
  const { locale, t } = useLanguage();
  // Country names in the chosen language ("Tyskland" / "Germany").
  const countryName = useMemo(() => countryNames(locale), [locale]);
  const { title, description, startDate, stopDate, education, location } = activity;
  const images = activity.images ?? [];
  const weeks = activityDurationInWeeks(activity);
  const place = [location.city, countryName(location.country)].filter(Boolean).join(", ");

  return (
    <Frame aria-labelledby={titleId}>
      <CloseButton onClick={close} />

      <Scroller>
        {images.length > 0 && <Photos images={images} />}

        <Content $clearCloseButton={images.length === 0}>
          {isUpcoming(startDate) && <Badge>{t.upcoming}</Badge>}
          {education?.name && <Eyebrow>{education.name}</Eyebrow>}
          <Title id={titleId}>{title}</Title>

          <Facts>
            <li>
              <strong>{location.name}</strong>
              {place && <> · {place}</>}
            </li>
            <li>
              {formatDateRange(startDate, stopDate, locale)}
              {weeks !== null && <> · {t.weeks(weeks)}</>}
            </li>
          </Facts>

          {description && (
            <RichText>
              <PortableText value={description} />
            </RichText>
          )}
        </Content>
      </Scroller>
    </Frame>
  );
}

/** Fits between the screen's top and bottom margins, as it's centred vertically. */
const Frame = styled(Panel)`
  max-height: min(640px, calc(100dvh - 32px));
`;

const Badge = styled.span`
  align-self: flex-start;
  padding: 2px 10px;
  border-radius: ${({ theme }) => theme.radiusPx.pill}px;
  background-color: ${({ theme }) => theme.colors.pin};
  color: ${({ theme }) => theme.colors.background};
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
  font-weight: ${({ theme }) => theme.fontWeight.bold};
  text-transform: uppercase;
  letter-spacing: ${({ theme }) => theme.upperCaseLetterSpacing};
`;

const Eyebrow = styled.p`
  margin-bottom: -8px;
  color: ${({ theme }) => theme.colors.pin};
  font-size: ${({ theme }) => theme.fontSizePx.detail}px;
  font-weight: ${({ theme }) => theme.fontWeight.semibold};
`;

const Facts = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizePx.body}px;

  strong {
    color: ${({ theme }) => theme.colors.text};
    font-weight: ${({ theme }) => theme.fontWeight.semibold};
  }
`;
